package com.guardian.web.advisor;

import com.fasterxml.jackson.databind.JsonNode;
import com.guardian.web.catalog.*;
import com.guardian.web.catalog.CatalogDtos.ProductCard;
import com.guardian.web.catalog.CatalogDtos.ProductDetail;
import com.guardian.web.common.TextUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Bộ công cụ CHỈ ĐỌC mà mô hình AI được phép gọi. Mô hình không bao giờ gửi SQL hay ghi dữ liệu:
 * mỗi công cụ là một thao tác có kiểu, được kiểm tra tham số và chạy trên repository/service sẵn có.
 * Kết quả trả cho mô hình được rút gọn (facts) để tiết kiệm token; thẻ sản phẩm đầy đủ trả riêng cho FE.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdvisorTools {
    private final ProductRepository productRepo;
    private final InventoryRepository inventoryRepo;
    private final StoreRepository storeRepo;
    private final ProductService products;
    private final AdvisorService advisor;
    /** Tuỳ chọn để các test đơn vị cũ vẫn khởi tạo được bằng 5 tham số. */
    private AdvisorKnowledge knowledge;

    @Autowired(required = false)
    void setKnowledge(AdvisorKnowledge knowledge) { this.knowledge = knowledge; }

    public record Result(Object data, List<ProductCard> cards) {}

    static final Set<String> SEARCH_TOOLS = Set.of("searchProducts", "getStoreProducts", "adviseSkincare");
    private static final Set<String> SKINS = Set.of("DRY", "OILY", "NORMAL", "COMBINATION", "SENSITIVE", "UNKNOWN");
    private static final Set<String> CONCERNS = Set.of("ACNE_PRONE", "TIGHT_DRY", "EXCESS_OIL", "IRRITATION", "UNEVEN_TONE",
            "POST_ACNE_MARK", "LARGE_PORES", "AGING", "ROUGH_TEXTURE");
    private static final Set<String> EFFECTS = Set.of("CLEANSE", "HYDRATE", "OIL", "ACNE", "BRIGHTEN", "SUN", "AGING", "REPAIR");
    private static final List<String> SORTS = List.of("relevance", "price_asc", "price_desc", "popular", "rating", "discount", "price_per_ml");
    private static final int DEFAULT_LIMIT = 6, MAX_LIMIT = 8;

    private static final Map<String, Object> STRING = Map.of("type", "string");
    private static final Map<String, Object> INTEGER = Map.of("type", "integer");
    private static final Map<String, Object> BOOL = Map.of("type", "boolean");
    private static final Map<String, Object> STRINGS = Map.of("type", "array", "items", STRING);
    private static final Map<String, Object> CATEGORY = Map.of("type", "string",
            "enum", Arrays.stream(ProductCategory.values()).map(Enum::name).toList());
    private static final Map<String, Object> SKIN = Map.of("type", "string", "enum", List.copyOf(new TreeSet<>(SKINS)));
    private static final Map<String, Object> CONCERN_LIST = Map.of("type", "array",
            "items", Map.of("type", "string", "enum", List.copyOf(new TreeSet<>(CONCERNS))));
    private static final Map<String, Object> SEARCH = Map.ofEntries(
            Map.entry("query", desc(STRING, "Từ khóa tự do: tên sản phẩm, thương hiệu, thành phần, công dụng (vd 'niacinamide', 'gội khô', 'tẩy tế bào chết')")),
            Map.entry("category", CATEGORY), Map.entry("productType", desc(STRING, "Loại cụ thể trong nhóm, vd 'sữa tắm', 'son kem', 'xịt khoáng'")),
            Map.entry("brand", STRING), Map.entry("keywords", desc(STRING, "Giống query (giữ để tương thích)")),
            Map.entry("minPrice", desc(INTEGER, "VND")), Map.entry("maxPrice", desc(INTEGER, "VND")),
            Map.entry("skinType", SKIN), Map.entry("concerns", CONCERN_LIST),
            Map.entry("inStockOnly", BOOL), Map.entry("storeId", INTEGER),
            Map.entry("saleOnly", desc(BOOL, "Chỉ sản phẩm đang giảm giá")), Map.entry("giftOnly", desc(BOOL, "Chỉ sản phẩm đang có quà tặng")),
            Map.entry("memberPriceOnly", desc(BOOL, "Chỉ sản phẩm có giá Hội Cam")),
            Map.entry("cheapest", BOOL), Map.entry("excludeId", INTEGER),
            Map.entry("sort", Map.of("type", "string", "enum", SORTS)),
            Map.entry("limit", desc(INTEGER, "1-8, mặc định 6")),
            Map.entry("scentPreference", Map.of("type", "string", "enum", List.of("FRAGRANT", "UNSCENTED", "FRAGRANCE_FREE"))),
            Map.entry("audiencePreference", Map.of("type", "string", "enum", List.of("WOMEN", "MEN"))));

    public static List<Map<String, Object>> definitions() {
        return List.of(
                tool("searchProducts", "Tìm sản phẩm thật trong danh mục. Kết hợp bộ lọc có cấu trúc (category, giá VND, loại da, vấn đề da, thương hiệu) với query tự do. "
                        + "Mã vấn đề da: ACNE_PRONE mụn, TIGHT_DRY khô căng, EXCESS_OIL dầu nhờn, IRRITATION kích ứng/nhạy cảm, UNEVEN_TONE không đều màu, POST_ACNE_MARK thâm mụn, LARGE_PORES lỗ chân lông to, AGING lão hóa, ROUGH_TEXTURE sần sùi. "
                        + "scentPreference/audiencePreference là ưu tiên xếp hạng, không đưa vào query. Chỉ đặt storeId khi khách đã chọn hoặc nêu rõ cửa hàng; inStockOnly cần cửa hàng. "
                        + "Kết quả có 'relaxedKeywords'=true nghĩa là không khớp đủ mọi từ khóa.", SEARCH, List.of()),
                tool("getStoreProducts", "Liệt kê sản phẩm CÒN HÀNG tại cửa hàng đang chọn (hoặc storeId đã xác minh), có thể kèm mọi bộ lọc như searchProducts.", SEARCH, List.of()),
                tool("adviseSkincare", "Chuyên gia chăm sóc da: chấm điểm và chọn tối đa 3 sản phẩm theo loại da, vấn đề da, nhu cầu, ngân sách; trả lý do phù hợp và lưu ý cho từng món. "
                        + "Không truyền categories = gợi ý các bước chăm sóc da mặt. effects: CLEANSE làm sạch, HYDRATE cấp ẩm, OIL kiềm dầu, ACNE mụn, BRIGHTEN sáng da, SUN chống nắng, AGING chống lão hóa, REPAIR phục hồi.",
                        Map.of("skinType", SKIN, "concerns", CONCERN_LIST,
                                "categories", Map.of("type", "array", "items", CATEGORY),
                                "effects", Map.of("type", "array", "items", Map.of("type", "string", "enum", List.copyOf(new TreeSet<>(EFFECTS)))),
                                "minPrice", INTEGER, "maxPrice", INTEGER, "excludeId", INTEGER), List.of("skinType")),
                tool("getProductDetails", "Chi tiết một sản phẩm (ID lấy từ kết quả công cụ, lịch sử hoặc trang đang xem): mô tả, công dụng, thành phần, cách dùng, lưu ý, "
                        + "các dung tích khác, sản phẩm hay mua cùng, khuyến mãi, điểm và vài đánh giá của khách.", Map.of("productId", INTEGER, "storeId", INTEGER), List.of("productId")),
                tool("checkStock", "Kiểm tra tồn kho một sản phẩm. Có storeId (hoặc cửa hàng đang chọn) -> số lượng tại cửa hàng đó; không có -> danh sách chi nhánh còn hàng.",
                        Map.of("productId", INTEGER, "storeId", INTEGER, "allStores", desc(BOOL, "true để liệt kê mọi chi nhánh còn hàng dù đã chọn cửa hàng")), List.of("productId")),
                tool("compareProducts", "So sánh hai sản phẩm: giá, giá/ml, quy cách, độ hợp loại da/vấn đề da, thành phần.",
                        Map.of("productA", INTEGER, "productB", INTEGER, "skinType", SKIN, "concern", STRING), List.of("productA", "productB")),
                tool("getPromotions", "Ưu đãi: có productId -> giảm giá, giá Hội Cam, quà tặng của sản phẩm đó; luôn kèm voucher đang chạy. Không có productId -> các deal nổi bật (có thể lọc category).",
                        Map.of("productId", INTEGER, "category", CATEGORY), List.of()),
                tool("findStores", "Tìm cửa hàng Guardian theo tên, quận/huyện, thành phố hoặc địa chỉ; trả ID, địa chỉ, giờ mở cửa. Không bao giờ tự đoán ID cửa hàng.",
                        Map.of("query", STRING), List.of()),
                tool("getCatalogOverview", "Tổng quan danh mục: các nhóm sản phẩm, số lượng, khoảng giá, thương hiệu tiêu biểu. Dùng khi khách hỏi 'có những loại/thương hiệu nào'.",
                        Map.of("category", CATEGORY), List.of()),
                tool("getShoppingInfo", "Chính sách mua hàng của web: giao hàng, nhận tại cửa hàng (Click & Collect), thanh toán, Hội Cam, tra cứu đơn, nhắc mua lại, đổi trả.",
                        Map.of("topic", Map.of("type", "string", "enum", List.of("ALL", "DELIVERY", "PICKUP", "PAYMENT", "MEMBERSHIP", "ORDER_TRACKING", "REFILL", "RETURNS"))), List.of()),
                tool("trackOrder", "Tra cứu trạng thái đơn hàng. CHỈ gọi khi khách đã tự cung cấp cả mã đơn và số điện thoại đặt hàng trong hội thoại.",
                        Map.of("orderCode", STRING, "phone", STRING), List.of("orderCode", "phone")));
    }

    private static Map<String, Object> desc(Map<String, Object> type, String description) {
        var m = new LinkedHashMap<>(type);
        m.put("description", description);
        return m;
    }

    private static Map<String, Object> tool(String name, String description, Map<String, Object> properties, List<String> required) {
        return Map.of("type", "function", "function", Map.of("name", name, "description", description,
                "parameters", Map.of("type", "object", "properties", properties, "required", required)));
    }

    public Result execute(String name, JsonNode args, Long selectedStore, Set<Long> knownProducts) {
        if (args == null || !args.isObject()) throw new IllegalArgumentException("Invalid arguments");
        return switch (name) {
            case "searchProducts", "recommendProducts" -> search(args, selectedStore, false);
            case "getStoreProducts" -> search(args, selectedStore, true);
            case "adviseSkincare" -> adviseSkincare(args, selectedStore);
            case "getProductDetails" -> {
                Long store = store(args, selectedStore);
                var detail = products.detail(knownId(args, "productId", knownProducts), store);
                var related = new ArrayList<ProductCard>();
                related.addAll(detail.variants());
                related.addAll(detail.boughtTogether());
                yield new Result(detailFacts(detail), withRelated(detail.product(), related));
            }
            case "checkStock" -> {
                Long id = knownId(args, "productId", knownProducts);
                Long store = store(args, selectedStore);
                if (store != null && !flag(args, "allStores")) {
                    var card = products.detail(id, store).product();
                    yield new Result(Map.of("product", facts(card, null), "stock", stockFacts(card)), List.of(card));
                }
                var stores = products.availability(id, null, null);
                var inStock = stores.stream().filter(CatalogDtos.StockInfo::available)
                        .sorted(Comparator.comparingInt(CatalogDtos.StockInfo::quantity).reversed())
                        .limit(10).map(s -> Map.<String, Object>of("storeId", s.storeId(), "store", s.storeName(),
                                "district", Objects.toString(s.district(), ""), "city", Objects.toString(s.city(), ""), "quantity", s.quantity()))
                        .toList();
                yield new Result(Map.of("productId", id, "storesChecked", stores.size(),
                        "storesInStock", stores.stream().filter(CatalogDtos.StockInfo::available).count(), "inStock", inStock,
                        "note", "Tồn kho là dữ liệu mô phỏng của bản mẫu"), List.of());
            }
            case "compareProducts" -> {
                Long a = knownId(args, "productA", knownProducts), b = knownId(args, "productB", knownProducts);
                String skin = optionalText(args, "skinType");
                if (skin != null && (!SKINS.contains(skin) || skin.equals("UNKNOWN"))) skin = null;
                String concern = optionalText(args, "concern");
                if (concern != null && !CONCERNS.contains(concern)) concern = null;
                var comparison = advisor.compare(new AdvisorDtos.CompareRequest(a, b, skin, concern));
                var cards = List.of(products.detail(a, selectedStore).product(), products.detail(b, selectedStore).product());
                yield new Result(Map.of("rows", comparison.rows(), "verdict", comparison.verdict(),
                        "A", facts(cards.get(0), null), "B", facts(cards.get(1), null)), cards);
            }
            case "getPromotions" -> promotions(args, selectedStore, knownProducts);
            case "findStores" -> {
                String q = TextUtils.fold(optionalText(args, "query"));
                List<String> terms = TextUtils.terms(q).stream()
                        .filter(t -> !Set.of("cua", "hang", "guardian", "chi", "nhanh", "o", "tai", "gan", "quan", "q").contains(t)).toList();
                var stores = storeRepo.findAll().stream()
                        .filter(s -> terms.isEmpty() || terms.stream().allMatch(TextUtils.fold(s.getName() + " " + s.getAddress() + " "
                                + s.getArea() + " " + s.getCity() + " " + s.getDistrict() + " " + s.getCode())::contains))
                        .sorted(Comparator.comparing(Store::getId)).limit(12)
                        .map(s -> Map.<String, Object>of("storeId", s.getId(), "name", nz(s.getName()), "address", nz(s.getAddress()),
                                "district", nz(s.getDistrict()), "city", nz(s.getCity()), "openHours", nz(s.getOpenHours())))
                        .toList();
                yield new Result(Map.of("total", stores.size(), "stores", stores,
                        "selectedStoreId", selectedStore == null ? (Object) "none" : (Object) selectedStore), List.of());
            }
            case "getCatalogOverview" -> overview(args);
            case "getShoppingInfo" -> {
                if (knowledge == null) yield new Result(Map.of("error", "UNAVAILABLE"), List.of());
                yield new Result(knowledge.shoppingInfo(optionalText(args, "topic")), List.of());
            }
            case "trackOrder" -> {
                if (knowledge == null) yield new Result(Map.of("error", "UNAVAILABLE"), List.of());
                yield new Result(knowledge.trackOrder(optionalText(args, "orderCode"), optionalText(args, "phone")), List.of());
            }
            default -> throw new IllegalArgumentException("Unknown tool");
        };
    }

    public List<CatalogDtos.StoreDto> allStores() {
        return storeRepo.findAll().stream().sorted(Comparator.comparing(Store::getId)).map(CatalogMapper::toStore).toList();
    }

    /** Thẻ sản phẩm cho các ID đã xác minh (vd. ID trong lịch sử hội thoại mà mô hình muốn hiển thị lại). */
    public List<ProductCard> cards(List<Long> ids, Long storeId) {
        if (ids.isEmpty()) return List.of();
        Map<Long, Product> found = productRepo.findAllById(ids).stream().filter(Product::isActive)
                .collect(Collectors.toMap(Product::getId, p -> p));
        return products.toCards(ids.stream().map(found::get).filter(Objects::nonNull).toList(), storeId);
    }

    public Optional<String> storeName(Long storeId) {
        return storeId == null ? Optional.empty() : storeRepo.findById(storeId).map(s -> s.getName() + " (" + nz(s.getAddress()) + ")");
    }

    // ------------------------------------------------------------------ search

    private Result search(JsonNode args, Long selectedStore, boolean forceStock) {
        Long store = store(args, selectedStore);
        boolean stockOnly = forceStock || flag(args, "inStockOnly");
        if (stockOnly && store == null) return new Result(Map.of("error", "STORE_REQUIRED",
                "message", "Khách chưa chọn cửa hàng. Hỏi khách muốn kiểm tra ở chi nhánh nào (dùng findStores) hoặc bỏ yêu cầu còn hàng."), List.of());
        String category = optionalText(args, "category");
        ProductCategory cat = category == null ? null : parseCategory(category);
        String brand = TextUtils.fold(optionalText(args, "brand"));
        String type = TextUtils.fold(optionalText(args, "productType"));
        String freeText = Objects.toString(optionalText(args, "query"), "") + " " + Objects.toString(optionalText(args, "keywords"), "");
        List<String> terms = TextUtils.terms(freeText).stream().distinct().toList();
        String scent = optionalText(args, "scentPreference");
        String audience = optionalText(args, "audiencePreference");
        if (scent != null && !Set.of("FRAGRANT", "UNSCENTED", "FRAGRANCE_FREE").contains(scent)) throw new IllegalArgumentException("Invalid scent preference");
        if (audience != null && !Set.of("WOMEN", "MEN").contains(audience)) throw new IllegalArgumentException("Invalid audience preference");
        String skin = optionalText(args, "skinType");
        if (skin != null && !SKINS.contains(skin)) throw new IllegalArgumentException("Invalid skin type");
        List<String> concerns = stringList(args, "concerns");
        if (!CONCERNS.containsAll(concerns)) throw new IllegalArgumentException("Invalid concern");
        Long min = number(args, "minPrice"), max = number(args, "maxPrice"), exclude = number(args, "excludeId");
        if ((min != null && (min < 0 || min > Integer.MAX_VALUE)) || (max != null && (max < 0 || max > Integer.MAX_VALUE))
                || (min != null && max != null && min > max)) throw new IllegalArgumentException("Invalid price range");
        String sort = optionalText(args, "sort");
        if (sort == null) sort = flag(args, "cheapest") ? "price_asc" : "relevance";
        if (!SORTS.contains(sort)) throw new IllegalArgumentException("Invalid sort");
        Long requestedLimit = number(args, "limit");
        int limit = requestedLimit == null ? DEFAULT_LIMIT : (int) Math.max(1, Math.min(MAX_LIMIT, requestedLimit));
        boolean giftOnly = flag(args, "giftOnly"), memberOnly = flag(args, "memberPriceOnly"), saleOnly = flag(args, "saleOnly");
        Set<Long> gifts = giftOnly && knowledge != null ? knowledge.giftProductIds() : Set.of();

        Set<Long> available = stockOnly ? new HashSet<>(inventoryRepo.findAvailableProductIds(store)) : Set.of();
        // Lọc cứng TRƯỚC khi xếp hạng / cắt số lượng.
        var filtered = productRepo.findByActiveTrue().stream()
                .filter(p -> !stockOnly || available.contains(p.getId()))
                .filter(p -> cat == null || p.getCategory() == cat)
                .filter(p -> brand.isEmpty() || TextUtils.fold(p.getBrand()).contains(brand))
                .filter(p -> type.isEmpty() || TextUtils.fold(p.getName() + " " + p.getProductType()).contains(type))
                // Không hương liệu / không mùi là tiêu chí cứng, không suy ra từ việc thiếu mô tả.
                .filter(p -> scent == null || scent.equals("FRAGRANT") || scentEvidence(p, scent))
                .filter(p -> skin == null || skin.equals("UNKNOWN") || p.hasSkinType(skin))
                .filter(p -> concerns.isEmpty() || concerns.stream().allMatch(p::hasConcern))
                .filter(p -> min == null || p.getPrice() >= min).filter(p -> max == null || p.getPrice() <= max)
                .filter(p -> !Objects.equals(exclude, p.getId()))
                .filter(p -> !saleOnly || p.discountPercent() > 0)
                .filter(p -> !memberOnly || (p.getMemberPrice() != null && p.getMemberPrice() < p.getPrice()))
                .filter(p -> !giftOnly || gifts.contains(p.getId()))
                .toList();

        // Từ khóa: ưu tiên khớp đủ mọi từ; nếu không có, chấp nhận khớp phần lớn số từ (tìm "mềm" như nhân viên tư vấn).
        Map<Long, Integer> hits = new HashMap<>();
        for (var p : filtered) {
            String text = searchable(p);
            hits.put(p.getId(), (int) terms.stream().filter(text::contains).count());
        }
        boolean relaxed = false;
        List<Product> matched = filtered.stream().filter(p -> hits.get(p.getId()) == terms.size()).toList();
        if (matched.isEmpty() && terms.size() > 1) {
            int need = (terms.size() + 1) / 2;
            matched = filtered.stream().filter(p -> hits.get(p.getId()) >= need).toList();
            relaxed = !matched.isEmpty();
        }

        Comparator<Product> preference = Comparator.comparingInt((Product p) ->
                (scent != null && scentEvidence(p, scent) ? 2 : 0) + (audience != null && audienceEvidence(p, audience) ? 1 : 0)).reversed();
        Comparator<Product> relevance = Comparator.comparingInt((Product p) -> hits.getOrDefault(p.getId(), 0)).reversed()
                .thenComparing(preference)
                .thenComparing(Comparator.comparingInt((Product p) -> (int) concerns.stream().filter(p::hasConcern).count()).reversed())
                .thenComparing(Comparator.comparingInt(Product::getPopularity).reversed());
        List<Product> selected;
        List<ProductCard> cards;
        if (sort.equals("rating")) {
            // Điểm đánh giá nằm ở thẻ sản phẩm, nên xếp sau khi map.
            cards = products.toCards(matched, store).stream()
                    .sorted(Comparator.comparingDouble(ProductCard::rating).reversed().thenComparing(Comparator.comparingLong(ProductCard::ratingCount).reversed()))
                    .limit(limit).toList();
        } else {
            Comparator<Product> order = switch (sort) {
                case "price_asc" -> Comparator.comparingInt(Product::getPrice).thenComparing(preference);
                case "price_desc" -> Comparator.comparingInt(Product::getPrice).reversed();
                case "popular" -> Comparator.comparingInt(Product::getPopularity).reversed();
                case "discount" -> Comparator.comparingInt(Product::discountPercent).reversed().thenComparing(relevance);
                case "price_per_ml" -> Comparator.comparingDouble((Product p) -> p.hasLiquidVolume() && p.getVolumeMl() > 0
                        ? (double) p.getPrice() / p.getVolumeMl() : Double.MAX_VALUE);
                default -> relevance;
            };
            selected = matched.stream().sorted(order.thenComparing(Product::getId)).limit(limit).toList();
            cards = products.toCards(selected, store);
        }
        Map<Long, Product> byId = matched.stream().collect(Collectors.toMap(Product::getId, p -> p, (a, b) -> a));
        var facts = cards.stream().map(c -> {
            var f = facts(c, byId.get(c.id()));
            if (scent != null) f.put("scentPreferenceVerified", byId.containsKey(c.id()) && scentEvidence(byId.get(c.id()), scent));
            if (audience != null) f.put("audiencePreferenceVerified", byId.containsKey(c.id()) && audienceEvidence(byId.get(c.id()), audience));
            return f;
        }).toList();
        var data = new LinkedHashMap<String, Object>();
        data.put("total", matched.size());
        data.put("products", facts);
        if (relaxed) data.put("relaxedKeywords", true);
        if (matched.isEmpty()) data.put("hint", "Không có kết quả. Có thể thử bỏ bớt từ khóa/thương hiệu, hoặc hỏi khách có muốn đổi ngân sách/nhóm sản phẩm không. Không tự đổi tiêu chí cứng.");
        data.put("inventoryScope", store == null ? "store_not_selected" : "store_" + store + "_demo_inventory");
        return new Result(data, cards);
    }

    private Result adviseSkincare(JsonNode args, Long selectedStore) {
        String skin = optionalText(args, "skinType");
        if (skin == null || !SKINS.contains(skin)) skin = "UNKNOWN";
        List<String> concerns = stringList(args, "concerns");
        if (!CONCERNS.containsAll(concerns)) throw new IllegalArgumentException("Invalid concern");
        List<String> categories = stringList(args, "categories");
        categories.forEach(AdvisorTools::parseCategory);
        List<String> effects = stringList(args, "effects").stream().filter(EFFECTS::contains).toList();
        Long min = number(args, "minPrice"), max = number(args, "maxPrice"), exclude = number(args, "excludeId");
        if ((min != null && min < 0) || (max != null && max < 0) || (min != null && max != null && min > max))
            throw new IllegalArgumentException("Invalid price range");
        var response = advisor.recommend(new AdvisorDtos.RecommendRequest(skin, concerns, categories, effects,
                min == null ? null : min.intValue(), max == null ? null : max.intValue(), selectedStore, exclude));
        var items = response.items().stream().map(r -> {
            var f = facts(r.product(), null);
            f.put("keyIngredients", clip(r.keyIngredients(), 160));
            f.put("whyItFits", r.reasons());
            f.put("cautions", r.cautions());
            return f;
        }).toList();
        return new Result(Map.of("summary", response.summary(), "recommendations", items, "notes", response.notes()),
                response.items().stream().map(AdvisorDtos.Recommendation::product).toList());
    }

    private Result promotions(JsonNode args, Long selectedStore, Set<Long> known) {
        var data = new LinkedHashMap<String, Object>();
        List<ProductCard> cards;
        if (args.hasNonNull("productId")) {
            var detail = products.detail(knownId(args, "productId", known), selectedStore);
            var p = detail.product();
            data.put("product", facts(p, null));
            data.put("promotions", detail.promotions().stream().map(pr -> Map.of("title", nz(pr.title()), "gift", nz(pr.giftName()),
                    "giftValue", TextUtils.money(pr.giftValue()), "until", String.valueOf(pr.endsOn()))).toList());
            cards = List.of(p);
        } else {
            String category = optionalText(args, "category");
            ProductCategory cat = category == null ? null : parseCategory(category);
            Set<Long> gifts = knowledge == null ? Set.of() : knowledge.giftProductIds();
            var deals = productRepo.findByActiveTrue().stream()
                    .filter(p -> cat == null || p.getCategory() == cat)
                    .filter(p -> p.discountPercent() > 0 || gifts.contains(p.getId()))
                    .sorted(Comparator.comparingInt((Product p) -> p.discountPercent() + (gifts.contains(p.getId()) ? 15 : 0)).reversed()
                            .thenComparing(Comparator.comparingInt(Product::getPopularity).reversed()))
                    .limit(6).toList();
            cards = products.toCards(deals, selectedStore);
            data.put("topDeals", cards.stream().map(c -> facts(c, null)).toList());
        }
        if (knowledge != null) data.put("vouchers", knowledge.activeVouchers());
        data.put("note", "Ưu đãi, quà tặng và giá Hội Cam là dữ liệu mô phỏng của bản mẫu");
        return new Result(data, cards);
    }

    private Result overview(JsonNode args) {
        String category = optionalText(args, "category");
        ProductCategory only = category == null ? null : parseCategory(category);
        var groups = productRepo.findByActiveTrue().stream()
                .filter(p -> only == null || p.getCategory() == only)
                .collect(Collectors.groupingBy(Product::getCategory, () -> new EnumMap<>(ProductCategory.class), Collectors.toList()));
        var list = groups.entrySet().stream().map(e -> {
            var items = e.getValue();
            var brands = items.stream().collect(Collectors.groupingBy(Product::getBrand, Collectors.counting()))
                    .entrySet().stream().sorted(Map.Entry.<String, Long>comparingByValue().reversed()).limit(only == null ? 5 : 15)
                    .map(Map.Entry::getKey).toList();
            var m = new LinkedHashMap<String, Object>();
            m.put("category", e.getKey().name());
            m.put("label", e.getKey().getLabel());
            m.put("count", items.size());
            m.put("priceFrom", TextUtils.money(items.stream().mapToInt(Product::getPrice).min().orElse(0)));
            m.put("priceTo", TextUtils.money(items.stream().mapToInt(Product::getPrice).max().orElse(0)));
            m.put("topBrands", brands);
            if (only != null) m.put("productTypes", items.stream().map(Product::getProductType).filter(Objects::nonNull)
                    .distinct().limit(15).toList());
            return m;
        }).toList();
        return new Result(Map.of("categories", list), List.of());
    }

    // ------------------------------------------------------------------ facts (gọn cho mô hình)

    /** Dữ kiện rút gọn của một sản phẩm; {@code p} (tuỳ chọn) bổ sung thành phần & công dụng nổi bật. */
    static LinkedHashMap<String, Object> facts(ProductCard c, Product p) {
        var f = new LinkedHashMap<String, Object>();
        f.put("id", c.id());
        f.put("name", (nz(c.brand()) + " " + nz(c.name()) + " " + nz(c.volumeLabel())).replaceAll("\\s+", " ").strip());
        if (c.category() != null) {
            try { f.put("category", ProductCategory.valueOf(c.category()).getLabel()); }
            catch (IllegalArgumentException ignored) { f.put("category", c.category()); }
        }
        f.put("price", TextUtils.money(c.price()));
        if (c.originalPrice() != null && c.originalPrice() > c.price()) {
            f.put("originalPrice", TextUtils.money(c.originalPrice()));
            f.put("discountPercent", c.discountPercent());
        }
        if (c.memberPrice() != null && c.memberPrice() < c.price()) f.put("hoiCamPrice", TextUtils.money(c.memberPrice()));
        if (c.liquidVolume() && c.volumeMl() > 0) f.put("pricePerMl", TextUtils.money(Math.round((float) c.price() / c.volumeMl())));
        if (c.ratingCount() > 0) f.put("rating", c.rating() + "/5 (" + c.ratingCount() + " đánh giá)");
        if (c.skinTypes() != null && !c.skinTypes().isEmpty())
            f.put("skinTypes", c.skinTypes().stream().map(CatalogDtos.Option::name).toList());
        if (c.concerns() != null && !c.concerns().isEmpty())
            f.put("concerns", c.concerns().stream().map(CatalogDtos.Option::name).toList());
        if (c.hasGift()) f.put("hasGift", true);
        if (c.exclusive()) f.put("exclusive", true);
        if (c.stock() != null) f.put("stock", stockFacts(c));
        if (p != null) {
            if (p.getKeyIngredients() != null) f.put("keyIngredients", clip(p.getKeyIngredients(), 140));
            String benefits = p.getBenefits() == null ? null : p.getBenefits().split("\n")[0];
            if (benefits != null && !benefits.isBlank()) f.put("highlight", clip(benefits, 140));
        }
        return f;
    }

    private static Map<String, Object> stockFacts(ProductCard c) {
        var s = c.stock();
        if (s == null) return Map.of("status", "store_not_selected");
        return Map.of("store", nz(s.storeName()), "available", s.available(), "quantity", s.quantity(), "level", nz(s.label()));
    }

    private Map<String, Object> detailFacts(ProductDetail d) {
        var f = new LinkedHashMap<String, Object>(facts(d.product(), null));
        f.put("description", clip(d.description(), 600));
        f.put("benefits", d.benefits());
        f.put("keyIngredients", clip(d.keyIngredients(), 400));
        if (d.ingredients() != null && !d.ingredients().isEmpty())
            f.put("ingredientRoles", d.ingredients().stream().filter(i -> i.role() != null).limit(8)
                    .map(i -> i.name() + ": " + i.role()).toList());
        f.put("usage", clip(d.usageGuide(), 400));
        if (d.cautions() != null) f.put("cautions", clip(d.cautions(), 300));
        if (d.storage() != null) f.put("storage", clip(d.storage(), 160));
        if (d.origin() != null || d.madeIn() != null) f.put("origin", nz(d.origin()) + (d.madeIn() == null ? "" : " · sản xuất tại " + d.madeIn()));
        if (d.defaultDoseMl() != null && d.defaultTimesPerDay() > 0 && d.product().liquidVolume() && d.product().volumeMl() > 0) {
            double perDay = d.defaultDoseMl().doubleValue() * d.defaultTimesPerDay();
            if (perDay > 0) f.put("estimatedDaysOfUse", (int) Math.floor(d.product().volumeMl() / perDay));
        }
        if (!d.promotions().isEmpty())
            f.put("promotions", d.promotions().stream().map(p -> nz(p.title()) + (p.giftName() == null ? "" : " – quà: " + p.giftName())).toList());
        var variants = d.variants().stream().filter(v -> !v.id().equals(d.product().id())).limit(4)
                .map(v -> Map.of("id", v.id(), "size", nz(v.volumeLabel()), "price", TextUtils.money(v.price()))).toList();
        if (!variants.isEmpty()) f.put("otherSizes", variants);
        var pairs = d.boughtTogether().stream().limit(3)
                .map(v -> Map.of("id", v.id(), "name", nz(v.brand()) + " " + nz(v.name()), "price", TextUtils.money(v.price()))).toList();
        if (!pairs.isEmpty()) f.put("ORDERS".equals(d.pairingSource()) ? "oftenBoughtTogether" : "suggestedComplements", pairs);
        if (knowledge != null) {
            var reviews = knowledge.reviewSnippets(d.product().id(), 3);
            if (!reviews.isEmpty()) f.put("recentReviews", reviews);
        }
        return f;
    }

    private static List<ProductCard> withRelated(ProductCard main, List<ProductCard> related) {
        var all = new ArrayList<ProductCard>();
        all.add(main);
        related.stream().filter(r -> !r.id().equals(main.id())).forEach(all::add);
        return all;
    }

    // ------------------------------------------------------------------ heuristics

    private static boolean scentEvidence(Product p, String preference) {
        String text = " " + TextUtils.fold(p.getName()) + " " + TextUtils.fold(p.getDescription()) + " " + TextUtils.fold(p.getBenefits()) + " ";
        boolean fragranceFree = text.matches(".*\\b(khong (chua |co |them )?huong lieu|fragrance[- ]free|no added fragrance)\\b.*");
        boolean unscented = text.matches(".*\\b(khong mui( huong)?|unscented|khong thom)\\b.*");
        return switch (preference) {
            case "FRAGRANCE_FREE" -> fragranceFree;
            case "UNSCENTED" -> unscented;
            case "FRAGRANT" -> !fragranceFree && !unscented && text.matches(".*\\b(mui thom|huong thom|thom mat|thom lau|luu huong|huong nuoc hoa|mui nuoc hoa|huong hoa|mui hoa|fragrant|perfumed|scented)\\b.*");
            default -> false;
        };
    }

    private static boolean audienceEvidence(Product p, String audience) {
        String text = " " + TextUtils.fold(p.getName()) + " " + TextUtils.fold(p.getDescription()) + " ";
        return audience.equals("WOMEN") ? text.matches(".*\\b(danh cho nu|cho nu|phu nu|for women|women's)\\b.*")
                : text.matches(".*\\b(danh cho nam|cho nam|nam gioi|for men|men's)\\b.*");
    }

    private static String searchable(Product p) {
        return TextUtils.fold(String.join(" ", Arrays.asList(p.getName(), p.getBrand(), p.getProductType(), p.getSearchText(),
                p.getDescription(), p.getKeyIngredients(), p.getBenefits(), p.getSku(),
                p.getCategory() == null ? null : p.getCategory().getLabel()).stream().filter(Objects::nonNull).toList()));
    }

    // ------------------------------------------------------------------ argument parsing

    private static ProductCategory parseCategory(String value) {
        try { return ProductCategory.valueOf(value.toUpperCase(Locale.ROOT)); }
        catch (IllegalArgumentException e) { throw new IllegalArgumentException("Invalid category"); }
    }

    private Long store(JsonNode args, Long selected) {
        Long id = number(args, "storeId");
        if (id == null) id = selected;
        if (id != null && (id <= 0 || !storeRepo.existsById(id))) throw new IllegalArgumentException("Unknown store ID; use findStores");
        return id;
    }

    private static Long knownId(JsonNode args, String field, Set<Long> known) {
        Long id = number(args, field);
        if (id == null || id <= 0 || !known.contains(id)) throw new IllegalArgumentException("Search catalog for a verified product ID first");
        return id;
    }

    private static Long number(JsonNode args, String key) {
        var n = args.get(key);
        if (n == null || n.isNull()) return null;
        // Một số mô hình gửi số dạng "200000" hoặc 200000.0
        if (n.isTextual() && n.textValue().strip().matches("\\d{1,12}")) return Long.parseLong(n.textValue().strip());
        if (n.isFloatingPointNumber() && n.doubleValue() == Math.rint(n.doubleValue()) && Math.abs(n.doubleValue()) < 1e12) return (long) n.doubleValue();
        if (!n.isIntegralNumber() || !n.canConvertToLong()) throw new IllegalArgumentException("Invalid " + key);
        return n.longValue();
    }

    private static String optionalText(JsonNode args, String key) {
        var n = args.get(key);
        if (n == null || n.isNull()) return null;
        if (!n.isTextual() || n.textValue().length() > 200) throw new IllegalArgumentException("Invalid " + key);
        String v = n.textValue().strip();
        return v.isEmpty() ? null : v;
    }

    private static boolean flag(JsonNode args, String key) {
        var n = args.get(key);
        if (n == null || n.isNull()) return false;
        if (!n.isBoolean()) throw new IllegalArgumentException("Invalid " + key);
        return n.booleanValue();
    }

    private static List<String> stringList(JsonNode args, String key) {
        var n = args.get(key);
        if (n == null || n.isNull()) return List.of();
        if (n.isTextual()) return n.textValue().isBlank() ? List.of() : List.of(n.textValue().strip());
        if (!n.isArray() || n.size() > 10) throw new IllegalArgumentException("Invalid " + key);
        List<String> result = new ArrayList<>();
        for (var x : n) {
            if (!x.isTextual() || x.textValue().length() > 50) throw new IllegalArgumentException("Invalid " + key);
            result.add(x.textValue().strip());
        }
        return result;
    }

    private static String clip(String s, int max) {
        if (s == null) return null;
        String t = s.strip();
        return t.length() <= max ? t : t.substring(0, max - 1) + "…";
    }

    private static String nz(String s) { return s == null ? "" : s; }
}
