package com.guardian.web.advisor;

import com.fasterxml.jackson.databind.JsonNode;
import com.guardian.web.catalog.*;
import com.guardian.web.catalog.CatalogDtos.ProductCard;
import com.guardian.web.catalog.CatalogDtos.ProductDetail;
import com.guardian.web.common.TextUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/** Only read-only, typed catalog operations are exposed to the model. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdvisorTools {
    private final ProductRepository productRepo;
    private final InventoryRepository inventoryRepo;
    private final StoreRepository storeRepo;
    private final ProductService products;
    private final AdvisorService advisor;

    public record Result(Object data, List<ProductCard> cards) {}
    private static final Map<String, Object> STRING = Map.of("type", "string");
    private static final Map<String, Object> INTEGER = Map.of("type", "integer");
    private static final Map<String, Object> BOOL = Map.of("type", "boolean");
    private static final Map<String, Object> STRINGS = Map.of("type", "array", "items", STRING);
    private static final Map<String, Object> SEARCH = Map.ofEntries(
            Map.entry("category", Map.of("type", "string", "enum", Arrays.stream(ProductCategory.values()).map(Enum::name).toList())),
            Map.entry("productType", STRING), Map.entry("brand", STRING), Map.entry("keywords", STRING),
            Map.entry("minPrice", INTEGER), Map.entry("maxPrice", INTEGER), Map.entry("skinType", STRING),
            Map.entry("concerns", STRINGS), Map.entry("inStockOnly", BOOL), Map.entry("storeId", INTEGER),
            Map.entry("cheapest", BOOL), Map.entry("excludeId", INTEGER), Map.entry("saleOnly", BOOL),
            Map.entry("scentPreference", Map.of("type", "string", "enum", List.of("FRAGRANT", "UNSCENTED", "FRAGRANCE_FREE"))),
            Map.entry("audiencePreference", Map.of("type", "string", "enum", List.of("WOMEN", "MEN"))));

    public static List<Map<String, Object>> definitions() {
        return List.of(
                tool("searchProducts", "Find actual products. Use category codes, Vietnamese productType/keywords, VND prices. Skin codes DRY,OILY,NORMAL,COMBINATION,SENSITIVE. Concerns ACNE_PRONE,TIGHT_DRY,EXCESS_OIL,IRRITATION,UNEVEN_TONE,POST_ACNE_MARK,LARGE_PORES,AGING,ROUGH_TEXTURE. Use scentPreference for fragrance requests, audiencePreference for gender preferences; do not include them in keywords. Preserve prior criteria. Only set storeId for a store explicitly chosen by user. inStockOnly requires a store.", SEARCH, List.of()),
                tool("getStoreProducts", "List in-stock products, optionally matching search filters. Use selected store or a verified storeId; preserve previous criteria.", SEARCH, List.of()),
                tool("getProductDetails", "Read details for a real product ID returned by tools or supplied in page context.", Map.of("productId", INTEGER, "storeId", INTEGER), List.of("productId")),
                tool("checkStock", "Check real product inventory at selected or explicitly specified store; without store list all stores.", Map.of("productId", INTEGER, "storeId", INTEGER), List.of("productId")),
                tool("compareProducts", "Compare two verified product IDs using existing advisor rules.", Map.of("productA", INTEGER, "productB", INTEGER, "skinType", STRING, "concern", STRING), List.of("productA", "productB")),
                tool("recommendProducts", "Recommend catalog products with explicit user constraints; same filters as searchProducts.", SEARCH, List.of()),
                tool("getPromotions", "Read current promotions for a verified product.", Map.of("productId", INTEGER), List.of("productId")),
                tool("findStores", "Find store IDs, names and addresses by optional Vietnamese name/district/city. Never guess a store ID.", Map.of("query", STRING), List.of()));
    }

    private static Map<String, Object> tool(String name, String description, Map<String, Object> properties, List<String> required) {
        return Map.of("type", "function", "function", Map.of("name", name, "description", description,
                "parameters", Map.of("type", "object", "properties", properties, "required", required, "additionalProperties", false)));
    }

    public Result execute(String name, JsonNode args, Long selectedStore, Set<Long> knownProducts) {
        if (!args.isObject()) throw new IllegalArgumentException("Invalid arguments");
        return switch (name) {
            case "searchProducts", "recommendProducts", "getStoreProducts" -> search(args, selectedStore, name.equals("getStoreProducts"));
            case "getProductDetails" -> {
                var detail = products.detail(knownId(args, "productId", knownProducts), store(args, selectedStore));
                yield new Result(detailFacts(detail), List.of(detail.product()));
            }
            case "checkStock" -> {
                Long id = knownId(args, "productId", knownProducts);
                Long store = store(args, selectedStore);
                if (store == null) yield new Result(products.availability(id, null, null), List.of());
                var card = products.detail(id, store).product();
                yield new Result(card, List.of(card));
            }
            case "compareProducts" -> {
                Long a = knownId(args, "productA", knownProducts), b = knownId(args, "productB", knownProducts);
                var comparison = advisor.compare(new AdvisorDtos.CompareRequest(a, b, optionalText(args, "skinType"), optionalText(args, "concern")));
                var cards = List.of(products.detail(a, selectedStore).product(), products.detail(b, selectedStore).product());
                yield new Result(Map.of("comparison", comparison, "products", cards), cards);
            }
            case "getPromotions" -> {
                var detail = products.detail(knownId(args, "productId", knownProducts), selectedStore);
                yield new Result(Map.of("product", detail.product(), "promotions", detail.promotions()), List.of(detail.product()));
            }
            case "findStores" -> {
                String q = TextUtils.fold(optionalText(args, "query"));
                var stores = storeRepo.findAll().stream().filter(s -> TextUtils.fold(s.getName()+" "+s.getAddress()+" "+s.getArea()+" "+s.getCity()+" "+s.getDistrict()).contains(q))
                        .sorted(Comparator.comparing(Store::getId)).limit(20).map(CatalogMapper::toStore).toList();
                yield new Result(stores, List.of());
            }
            default -> throw new IllegalArgumentException("Unknown tool");
        };
    }

    public List<CatalogDtos.StoreDto> allStores() {
        return storeRepo.findAll().stream().sorted(Comparator.comparing(Store::getId)).map(CatalogMapper::toStore).toList();
    }

    private Result search(JsonNode args, Long selectedStore, boolean forceStock) {
        Long store = store(args, selectedStore);
        boolean stockOnly = forceStock || flag(args, "inStockOnly");
        if (stockOnly && store == null) return new Result(Map.of("error", "STORE_REQUIRED", "message", "Chọn cửa hàng trước khi kiểm tra tồn kho."), List.of());
        String category = optionalText(args, "category");
        ProductCategory cat = category == null ? null : ProductCategory.valueOf(category.toUpperCase(Locale.ROOT));
        String brand = TextUtils.fold(optionalText(args, "brand"));
        String type = TextUtils.fold(optionalText(args, "productType"));
        List<String> terms = TextUtils.terms(optionalText(args, "keywords"));
        String scent = optionalText(args, "scentPreference");
        String audience = optionalText(args, "audiencePreference");
        if (scent != null && !Set.of("FRAGRANT", "UNSCENTED", "FRAGRANCE_FREE").contains(scent)) throw new IllegalArgumentException("Invalid scent preference");
        if (audience != null && !Set.of("WOMEN", "MEN").contains(audience)) throw new IllegalArgumentException("Invalid audience preference");
        String skin = optionalText(args, "skinType");
        if (skin != null && !Set.of("DRY", "OILY", "NORMAL", "COMBINATION", "SENSITIVE", "UNKNOWN").contains(skin)) throw new IllegalArgumentException("Invalid skin type");
        List<String> concerns = stringList(args, "concerns");
        if (!Set.of("ACNE_PRONE","TIGHT_DRY","EXCESS_OIL","IRRITATION","UNEVEN_TONE","POST_ACNE_MARK","LARGE_PORES","AGING","ROUGH_TEXTURE").containsAll(concerns)) throw new IllegalArgumentException("Invalid concern");
        Long min = number(args, "minPrice"), max = number(args, "maxPrice"), exclude = number(args, "excludeId");
        if ((min != null && (min < 0 || min > Integer.MAX_VALUE)) || (max != null && (max < 0 || max > Integer.MAX_VALUE)) || (min != null && max != null && min > max)) throw new IllegalArgumentException("Invalid price range");
        Set<Long> available = stockOnly ? new HashSet<>(inventoryRepo.findAvailableProductIds(store)) : Set.of();
        Comparator<Product> preference = Comparator.comparingInt((Product p) ->
                (scent != null && scentEvidence(p, scent) ? 2 : 0) + (audience != null && audienceEvidence(p, audience) ? 1 : 0)).reversed();
        Comparator<Product> order = flag(args, "cheapest") ? Comparator.comparingInt(Product::getPrice).thenComparing(preference)
                : preference.thenComparing(Comparator.comparingInt((Product p) -> (int) concerns.stream().filter(p::hasConcern).count()).reversed())
                .thenComparing(Comparator.comparingInt(Product::getPopularity).reversed());
        var ranked = productRepo.findByActiveTrue().stream()
                .filter(p -> !stockOnly || available.contains(p.getId())) // BEFORE ranking/limit
                .filter(p -> cat == null || p.getCategory() == cat)
                .filter(p -> brand.isEmpty() || TextUtils.fold(p.getBrand()).contains(brand))
                .filter(p -> type.isEmpty() || TextUtils.fold(p.getName()+" "+p.getProductType()).contains(type))
                .filter(p -> terms.stream().allMatch(t -> searchable(p).contains(t)))
                // Fragrance-free and unscented are hard constraints, never inferred from absent text.
                .filter(p -> scent == null || scent.equals("FRAGRANT") || scentEvidence(p, scent))
                .filter(p -> skin == null || skin.equals("UNKNOWN") || p.hasSkinType(skin))
                .filter(p -> concerns.isEmpty() || concerns.stream().allMatch(p::hasConcern))
                .filter(p -> min == null || p.getPrice() >= min).filter(p -> max == null || p.getPrice() <= max)
                .filter(p -> !Objects.equals(exclude, p.getId()))
                .filter(p -> !flag(args, "saleOnly") || p.discountPercent() > 0)
                .sorted(order.thenComparing(Product::getId)).toList();
        var selected = ranked.stream().limit(6).toList();
        var cards = products.toCards(selected, store);
        var evidence = selected.stream().map(p -> {
            var item = new LinkedHashMap<String, Object>();
            item.put("productId", p.getId());
            if (scent != null) item.put("scentPreferenceVerified", scentEvidence(p, scent));
            if (audience != null) item.put("audiencePreferenceVerified", audienceEvidence(p, audience));
            return item;
        }).toList();
        return new Result(Map.of("total", ranked.size(), "products", cards, "preferenceEvidence", evidence,
                "inventoryScope", store == null ? "store_not_selected" : "selected_store_demo_inventory"), cards);
    }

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
        return TextUtils.fold(String.join(" ", Arrays.asList(p.getName(), p.getBrand(), p.getProductType(), p.getSearchText(), p.getDescription(), p.getKeyIngredients(), p.getBenefits(), p.getSku()).stream().filter(Objects::nonNull).toList()));
    }

    private static Map<String, Object> detailFacts(ProductDetail d) {
        Map<String, Object> facts = new LinkedHashMap<>();
        facts.put("product", d.product()); facts.put("description", d.description()); facts.put("benefits", d.benefits());
        facts.put("ingredients", d.keyIngredients()); facts.put("usage", d.usageGuide()); facts.put("cautions", d.cautions());
        facts.put("promotions", d.promotions());
        return facts;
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
        if (!n.isIntegralNumber() || !n.canConvertToLong()) throw new IllegalArgumentException("Invalid " + key);
        return n.longValue();
    }
    private static String optionalText(JsonNode args, String key) {
        var n = args.get(key);
        if (n == null || n.isNull()) return null;
        if (!n.isTextual() || n.textValue().length() > 200) throw new IllegalArgumentException("Invalid " + key);
        return n.textValue().strip();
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
        if (!n.isArray() || n.size() > 10) throw new IllegalArgumentException("Invalid " + key);
        List<String> result = new ArrayList<>();
        for (var x : n) {
            if (!x.isTextual() || x.textValue().length() > 50) throw new IllegalArgumentException("Invalid " + key);
            result.add(x.textValue());
        }
        return result;
    }
}
