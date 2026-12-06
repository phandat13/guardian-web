package com.guardian.web.catalog;

import com.guardian.web.catalog.CatalogDtos.*;
import com.guardian.web.common.ApiException;
import com.guardian.web.common.TextUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/**
 * Tìm kiếm + bộ lọc thông minh:
 *  1. Hiểu câu gõ tự nhiên ("kem chống nắng da dầu dưới 400k") -> bộ lọc (QueryInterpreter).
 *  2. Lọc theo nhiều nhóm: ngành hàng, loại da, vấn đề da (khớp bất kỳ / khớp tất cả), danh mục, thương hiệu,
 *     giá, dung tích, mức giảm, đánh giá, còn hàng.
 *  3. Facet: mỗi lựa chọn kèm số sản phẩm sẽ có nếu chọn nó (tính trên các bộ lọc của nhóm khác).
 *  4. Xếp hạng "Phù hợp nhất": khớp từ khóa trong tên/thương hiệu, số vấn đề da khớp, còn hàng.
 *  5. Ít/không có kết quả -> gợi ý bỏ bớt bộ lọc nào sẽ ra bao nhiêu sản phẩm.
 *
 * Lọc trong bộ nhớ vì danh mục demo ~100 sản phẩm. Danh mục lớn (hàng chục nghìn SKU) nên chuyển sang
 * Elasticsearch / OpenSearch hoặc MySQL FULLTEXT, giữ nguyên API này.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SmartSearchService {

    private final ProductRepository productRepo;
    private final InventoryRepository inventoryRepo;
    private final SkinTypeRepository skinTypeRepo;
    private final ConcernRepository concernRepo;
    private final ProductService productService;
    private final StoreRepository storeRepo;
    private final CatalogExtras extras;

    /** Khoảng giá hiển thị sẵn trong bộ lọc: [min, max] (null = không giới hạn). */
    private static final int[][] PRICE_RANGES = {
            {0, 100_000}, {100_000, 200_000}, {200_000, 300_000}, {300_000, 500_000}, {500_000, 1_000_000}, {1_000_000, -1}};

    public record Params(String q, List<String> skin, List<String> concern, List<String> category, List<String> brand,
                         Integer minPrice, Integer maxPrice, Long storeId, boolean inStockOnly, List<Long> stockStores,
                         boolean concernAll, String sort, boolean smart, Integer limit,
                         String department, List<String> volumes, List<String> discounts, Integer minRating,
                         boolean exclusive, boolean gift, String collection) {}

    /**
     * Bộ sưu tập theo các ô lối tắt của trang chủ:
     * AWARDS (top bán chạy mỗi nhóm), COMBO (bộ / set nhiều món), MEMBER (có giá Hội Cam),
     * NEW (hàng mới về), TRAVEL (dung tích nhỏ, mang đi du lịch).
     */
    private static final Set<ProductCategory> TRAVEL_SIZE = EnumSet.of(ProductCategory.MAKEUP_REMOVER, ProductCategory.CLEANSER,
            ProductCategory.TONER, ProductCategory.SUNSCREEN, ProductCategory.BODY, ProductCategory.SHAMPOO, ProductCategory.HAIR_TREATMENT,
            ProductCategory.ORAL_CARE, ProductCategory.BABY_CARE, ProductCategory.MEN_CARE);

    static Set<Long> collection(String code, List<Product> all) {
        if (code == null || code.isBlank()) return null;
        return switch (code.toUpperCase(Locale.ROOT)) {
            case "AWARDS" -> all.stream().collect(Collectors.groupingBy(Product::getCategory)).values().stream()
                    .flatMap(l -> l.stream().sorted(Comparator.comparingInt(Product::getPopularity).reversed()).limit(3))
                    .map(Product::getId).collect(Collectors.toSet());
            case "COMBO" -> all.stream().filter(p -> {
                        String name = (p.getName() + " " + p.getVolumeLabel()).toLowerCase(Locale.ROOT);
                        return name.matches("(?U).*\\b(combo|set|bộ|lốc)\\b.*") || name.matches(".*\\d+\\s*[x×]\\s*\\d+.*");
                    }).map(Product::getId).collect(Collectors.toSet());
            case "MEMBER" -> all.stream().filter(p -> p.getMemberPrice() != null && p.getMemberPrice() < p.getPrice())
                    .map(Product::getId).collect(Collectors.toSet());
            case "NEW" -> all.stream().sorted(Comparator.comparing(Product::getId).reversed()).limit(60)
                    .map(Product::getId).collect(Collectors.toSet());
            case "TRAVEL" -> all.stream().filter(p -> {
                        String label = TextUtils.fold(p.getVolumeLabel());
                        boolean liquid = label.matches("\\d+\\s?(ml|g)") && p.getVolumeMl() > 0;
                        boolean mini = TextUtils.fold(p.getName()).contains("mini");
                        // Cỡ du lịch: bản mini, hoặc chai/tuýp <= 50 ml của loại thường bán cỡ lớn
                        return mini || (liquid && p.getVolumeMl() <= 50 && TRAVEL_SIZE.contains(p.getCategory()));
                    }).map(Product::getId).collect(Collectors.toSet());
            default -> throw ApiException.badRequest("INVALID_COLLECTION", "Bộ sưu tập không hợp lệ");
        };
    }

    /** Dung tích (ml hoặc g). */
    private static final Map<String, String> VOLUMES = ordered("0-50", "Đến 50 ml/g", "51-150", "51 – 150 ml/g",
            "151-300", "151 – 300 ml/g", "301-", "Trên 300 ml/g");
    private static final Map<String, String> DISCOUNTS = ordered("lt10", "Giảm dưới 10%", "10-20", "Giảm 10% – 20%",
            "20-30", "Giảm 20% – 30%", "gt30", "Giảm trên 30%");

    public SmartResult suggest(String query, Long storeId, int limit) {
        return search(new Params(query, null, null, null, null, null, null,
                storeId, storeId != null, null, false, "relevance", true, limit, null, null, null, null, false, false, null));
    }

    public SmartResult search(Params in) {
        Map<String, String> skinNames = new LinkedHashMap<>();
        skinTypeRepo.findAllByOrderBySortOrder().forEach(s -> skinNames.put(s.getCode(), s.getName()));
        Map<String, String> concernNames = new LinkedHashMap<>();
        concernRepo.findAllByOrderBySortOrder().forEach(c -> concernNames.put(c.getCode(), c.getName()));
        Map<String, String> categoryNames = new LinkedHashMap<>();
        Arrays.stream(ProductCategory.values()).forEach(c -> categoryNames.put(c.name(), c.getLabel()));
        Department dept = parseDepartment(in.department());

        // 1. Hiểu câu gõ tự nhiên, gộp với bộ lọc người dùng chọn tay
        boolean hasQ = in.q() != null && !in.q().isBlank();
        QueryInterpreter.Interpretation it = in.smart() && hasQ
                ? QueryInterpreter.interpret(in.q(), skinNames, concernNames, categoryNames)
                : QueryInterpreter.none(in.q());
        Set<String> skins = union(in.skin(), it.skins());
        Set<String> concerns = union(in.concern(), it.concerns());
        Set<String> cats = union(in.category(), it.categories());
        Set<String> brands = union(in.brand(), Set.of());
        Integer min = in.minPrice() != null ? in.minPrice() : it.minPrice();
        Integer max = in.maxPrice() != null ? in.maxPrice() : it.maxPrice();
        List<String> terms = it.terms();
        boolean stockFilter = in.inStockOnly() && in.storeId() != null;
        Set<Long> stockStores = in.stockStores() == null ? Set.of() : new LinkedHashSet<>(in.stockStores());

        // 2. Dữ liệu: tồn kho của mọi cửa hàng, storeId -> (productId -> số lượng)
        // Ngành hàng / độc quyền / có quà là "phạm vi" của trang, áp dụng trước mọi bộ lọc
        Set<Long> giftIds = in.gift() ? extras.giftProductIds() : Set.of();
        Map<Long, CatalogExtras.Rating> ratings = extras.ratings();
        List<Product> all = productRepo.findByActiveTrue().stream()
                .filter(p -> dept == null || p.getCategory().getDepartment() == dept)
                .filter(p -> !in.exclusive() || p.isExclusive())
                .filter(p -> !in.gift() || giftIds.contains(p.getId()))
                .toList();
        Set<Long> inCollection = collection(in.collection(), all);
        if (inCollection != null) all = all.stream().filter(p -> inCollection.contains(p.getId())).toList();
        Set<String> volumes = union(in.volumes(), Set.of());
        Set<String> discounts = union(in.discounts(), Set.of());
        Set<Long> ids = all.stream().map(Product::getId).collect(Collectors.toSet());
        Map<Long, Map<Long, Integer>> stock = new HashMap<>();
        inventoryRepo.findByProducts(ids).forEach(i -> stock
                .computeIfAbsent(i.getStore().getId(), k -> new HashMap<>())
                .put(i.getProduct().getId(), i.getQuantity()));
        Map<Long, Integer> qty = in.storeId() == null ? Map.of() : stock.getOrDefault(in.storeId(), Map.of());

        // 3. Mỗi nhóm bộ lọc là một điều kiện; facet của nhóm X tính trên các nhóm còn lại
        Map<String, Predicate<Product>> groups = new LinkedHashMap<>();
        groups.put("q", p -> terms.stream().allMatch(t -> p.getSearchText().contains(t)));
        groups.put("skin", p -> skins.isEmpty() || skins.stream().anyMatch(p::hasSkinType));
        groups.put("concern", p -> concerns.isEmpty()
                || (in.concernAll() ? concerns.stream().allMatch(p::hasConcern) : concerns.stream().anyMatch(p::hasConcern)));
        groups.put("category", p -> cats.isEmpty() || cats.contains(p.getCategory().name()));
        groups.put("brand", p -> brands.isEmpty() || brands.contains(p.getBrand()));
        groups.put("price", p -> (min == null || p.getPrice() >= min) && (max == null || p.getPrice() <= max));
        groups.put("volume", p -> volumes.isEmpty() || volumes.stream().anyMatch(v -> inVolume(p, v)));
        groups.put("discount", p -> discounts.isEmpty() || discounts.stream().anyMatch(d -> inDiscount(p, d)));
        groups.put("rating", p -> in.minRating() == null
                || ratings.getOrDefault(p.getId(), CatalogExtras.Rating.NONE).average() >= in.minRating());
        groups.put("stock", p -> (!stockFilter || qty.getOrDefault(p.getId(), 0) > 0)
                && (stockStores.isEmpty() || stockStores.stream()
                        .anyMatch(sid -> stock.getOrDefault(sid, Map.of()).getOrDefault(p.getId(), 0) > 0)));

        List<Product> matched = all.stream().filter(p -> passAll(p, groups, null)).toList();

        // 4. Xếp hạng
        Comparator<Product> order = switch (in.sort() == null ? "" : in.sort()) {
            case "price_asc" -> Comparator.comparingInt(Product::getPrice);
            case "price_desc" -> Comparator.comparingInt(Product::getPrice).reversed();
            case "price_per_ml" -> Comparator.comparingDouble(p -> p.hasLiquidVolume()
                    ? (double) p.getPrice() / p.getVolumeMl() : Double.POSITIVE_INFINITY);
            case "name" -> Comparator.<Product, String>comparing(p -> p.getBrand() + " " + p.getName());
            case "popular" -> Comparator.comparingInt(Product::getPopularity).reversed();
            case "discount" -> Comparator.comparingInt(Product::discountPercent).reversed();
            case "newest" -> Comparator.<Product, Long>comparing(Product::getId).reversed();
            default -> Comparator.<Product>comparingInt(p -> -score(p, terms, skins, concerns, qty))
                    .thenComparing(Comparator.comparingInt(Product::getPopularity).reversed());
        };
        List<Product> sorted = matched.stream().sorted(order).toList();
        List<Product> page = in.limit() != null ? sorted.stream().limit(in.limit()).toList() : sorted;

        // 5. Facet
        List<Product> baseSkin = except(all, groups, "skin");
        List<Product> baseConcern = except(all, groups, "concern");
        List<Product> baseCat = except(all, groups, "category");
        List<Product> baseBrand = except(all, groups, "brand");
        List<Product> basePrice = except(all, groups, "price");
        List<Product> baseStock = except(all, groups, "stock");
        List<Product> baseStoreFacet = stockFilter
                ? baseStock.stream().filter(p -> qty.getOrDefault(p.getId(), 0) > 0).toList() : baseStock;

        List<FacetValue> skinFacet = skinNames.entrySet().stream()
                .map(e -> new FacetValue(e.getKey(), e.getValue(),
                        baseSkin.stream().filter(p -> p.hasSkinType(e.getKey())).count(), skins.contains(e.getKey())))
                .toList();
        List<FacetValue> concernFacet = concernNames.entrySet().stream()
                .map(e -> new FacetValue(e.getKey(), e.getValue(),
                        baseConcern.stream().filter(p -> p.hasConcern(e.getKey())).count(), concerns.contains(e.getKey())))
                .toList();
        List<FacetValue> catFacet = categoryNames.entrySet().stream()
                .filter(e -> dept == null || ProductCategory.valueOf(e.getKey()).getDepartment() == dept)
                .map(e -> new FacetValue(e.getKey(), e.getValue(),
                        baseCat.stream().filter(p -> p.getCategory().name().equals(e.getKey())).count(), cats.contains(e.getKey())))
                .toList();
        Map<String, Long> brandCount = baseBrand.stream().collect(Collectors.groupingBy(Product::getBrand, Collectors.counting()));
        brands.forEach(b -> brandCount.putIfAbsent(b, 0L));
        List<FacetValue> brandFacet = brandCount.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed().thenComparing(Map.Entry.<String, Long>comparingByKey()))
                .map(e -> new FacetValue(e.getKey(), e.getKey(), e.getValue(), brands.contains(e.getKey())))
                .toList();
        List<FacetValue> priceFacet = new ArrayList<>();
        for (int[] r : PRICE_RANGES) {
            int lo = r[0], hi = r[1];
            long c = basePrice.stream().filter(p -> p.getPrice() >= lo && (hi < 0 || p.getPrice() <= hi)).count();
            String code = lo + "-" + (hi < 0 ? "" : hi);
            String name = hi < 0 ? "Trên " + TextUtils.money(lo) : lo == 0 ? "Dưới " + TextUtils.money(hi)
                    : TextUtils.money(lo) + " – " + TextUtils.money(hi);
            boolean sel = Objects.equals(min == null ? 0 : min, lo) && (hi < 0 ? max == null : Objects.equals(max, hi));
            priceFacet.add(new FacetValue(code, name, c, sel && (min != null || max != null)));
        }
        List<Product> baseVolume = except(all, groups, "volume");
        List<Product> baseDiscount = except(all, groups, "discount");
        List<FacetValue> volumeFacet = VOLUMES.entrySet().stream()
                .map(e -> new FacetValue(e.getKey(), e.getValue(),
                        baseVolume.stream().filter(p -> inVolume(p, e.getKey())).count(), volumes.contains(e.getKey())))
                .toList();
        List<FacetValue> discountFacet = DISCOUNTS.entrySet().stream()
                .map(e -> new FacetValue(e.getKey(), e.getValue(),
                        baseDiscount.stream().filter(p -> inDiscount(p, e.getKey())).count(), discounts.contains(e.getKey())))
                .toList();
        int lowest = all.stream().mapToInt(Product::getPrice).min().orElse(0);
        int highest = all.stream().mapToInt(Product::getPrice).max().orElse(0);
        long inStockCount = in.storeId() == null ? 0
                : baseStock.stream().filter(p -> qty.getOrDefault(p.getId(), 0) > 0).count();
        List<StoreFacet> storeFacet = storeRepo.findAll(org.springframework.data.domain.Sort.by("id")).stream()
                .map(st -> {
                    Map<Long, Integer> q = stock.getOrDefault(st.getId(), Map.of());
                    long c = baseStoreFacet.stream().filter(p -> q.getOrDefault(p.getId(), 0) > 0).count();
                    return new StoreFacet(st.getId(), st.getName(), st.getArea(), c, stockStores.contains(st.getId()));
                })
                .toList();

        // 6. Gợi ý nới bộ lọc khi còn ít hơn 3 kết quả
        List<Suggestion> suggestions = new ArrayList<>();
        if (matched.size() < 3) {
            if (in.concernAll() && concerns.size() > 1) {
                long c = all.stream().filter(p -> passAll(p, groups, "concern")
                        && concerns.stream().anyMatch(p::hasConcern)).count();
                if (c > matched.size()) suggestions.add(new Suggestion("concernMode", "Chỉ cần khớp một vấn đề da", c));
            }
            addSuggestion(suggestions, all, groups, matched.size(), "stock", stockFilter || !stockStores.isEmpty(), "Bỏ lọc cửa hàng còn hàng");
            addSuggestion(suggestions, all, groups, matched.size(), "volume", !volumes.isEmpty(), "Bỏ lọc dung tích");
            addSuggestion(suggestions, all, groups, matched.size(), "discount", !discounts.isEmpty(), "Bỏ lọc mức giảm giá");
            addSuggestion(suggestions, all, groups, matched.size(), "rating", in.minRating() != null, "Bỏ lọc đánh giá");
            addSuggestion(suggestions, all, groups, matched.size(), "price", min != null || max != null, "Bỏ giới hạn giá");
            addSuggestion(suggestions, all, groups, matched.size(), "brand", !brands.isEmpty(), "Bỏ lọc thương hiệu");
            addSuggestion(suggestions, all, groups, matched.size(), "concern", !concerns.isEmpty(), "Bỏ lọc vấn đề da");
            addSuggestion(suggestions, all, groups, matched.size(), "skin", !skins.isEmpty(), "Bỏ lọc loại da");
            addSuggestion(suggestions, all, groups, matched.size(), "category", !cats.isEmpty(), "Bỏ lọc danh mục");
            addSuggestion(suggestions, all, groups, matched.size(), "q", !terms.isEmpty(),
                    "Bỏ từ khóa “" + String.join(" ", terms) + "”");
            suggestions.sort(Comparator.comparingLong(Suggestion::count).reversed());
        }

        return new SmartResult(matched.size(), productService.toCards(page, in.storeId()),
                new Facets(skinFacet, concernFacet, catFacet, brandFacet, priceFacet, volumeFacet, discountFacet,
                        inStockCount, storeFacet, lowest, highest),
                it.found(), String.join(" ", terms), suggestions);
    }

    // ----------------------------------------------------------------

    private static boolean inVolume(Product p, String code) {
        String label = p.getVolumeLabel();
        if (p.getVolumeMl() <= 0 || !(label.endsWith("ml") || label.endsWith(" g"))) return false;
        String[] r = code.split("-", -1);
        if (r.length != 2) return false;
        int v = p.getVolumeMl();
        return (r[0].isEmpty() || v >= Integer.parseInt(r[0])) && (r[1].isEmpty() || v <= Integer.parseInt(r[1]));
    }

    private static boolean inDiscount(Product p, String code) {
        int d = p.discountPercent();
        return switch (code) {
            case "lt10" -> d > 0 && d < 10;
            case "10-20" -> d >= 10 && d <= 20;
            case "20-30" -> d > 20 && d <= 30;
            case "gt30" -> d > 30;
            default -> false;
        };
    }

    private static Department parseDepartment(String value) {
        if (value == null || value.isBlank()) return null;
        return Arrays.stream(Department.values())
                .filter(d -> d.name().equalsIgnoreCase(value) || d.getSlug().equalsIgnoreCase(value))
                .findFirst()
                .orElseThrow(() -> ApiException.badRequest("INVALID_DEPARTMENT", "Ngành hàng không hợp lệ: " + value));
    }

    private static Map<String, String> ordered(String... kv) {
        Map<String, String> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put(kv[i], kv[i + 1]);
        return Collections.unmodifiableMap(m);
    }

    /** Điểm "Phù hợp nhất". */
    private static int score(Product p, List<String> terms, Set<String> skins, Set<String> concerns, Map<Long, Integer> qty) {
        int s = 0;
        String title = TextUtils.fold(p.getBrand() + " " + p.getName());
        for (String t : terms) s += title.contains(t) ? 3 : 1;
        s += 2 * (int) concerns.stream().filter(p::hasConcern).count();
        if (!skins.isEmpty() && skins.stream().anyMatch(p::hasSkinType)) s += 1;
        if (qty.getOrDefault(p.getId(), 0) > 0) s += 1;
        return s;
    }

    private static boolean passAll(Product p, Map<String, Predicate<Product>> groups, String skip) {
        for (Map.Entry<String, Predicate<Product>> e : groups.entrySet()) {
            if (e.getKey().equals(skip)) continue;
            if (!e.getValue().test(p)) return false;
        }
        return true;
    }

    private static List<Product> except(List<Product> all, Map<String, Predicate<Product>> groups, String skip) {
        return all.stream().filter(p -> passAll(p, groups, skip)).toList();
    }

    private static void addSuggestion(List<Suggestion> out, List<Product> all, Map<String, Predicate<Product>> groups,
                                      int current, String group, boolean active, String label) {
        if (!active) return;
        long c = all.stream().filter(p -> passAll(p, groups, group)).count();
        if (c > current) out.add(new Suggestion(group, label, c));
    }

    private static Set<String> union(Collection<String> a, Collection<String> b) {
        Set<String> s = new LinkedHashSet<>();
        if (a != null) a.stream().filter(x -> x != null && !x.isBlank()).forEach(s::add);
        if (b != null) s.addAll(b);
        return s;
    }
}
