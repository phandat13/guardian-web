package com.guardian.web.advisor;

import java.util.stream.Collectors;
import com.guardian.web.advisor.AdvisorDtos.*;
import com.guardian.web.catalog.*;
import com.guardian.web.catalog.CatalogDtos.ProductCard;
import com.guardian.web.common.ApiException;
import com.guardian.web.common.TextUtils;
import com.guardian.web.skin.SkinProfileService.Profile;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * "AI Beauty Advisor" dạng có khung (rule-based), đúng lộ trình năm 1 trong đề xuất:
 *  - Chỉ gợi ý từ sản phẩm Guardian đang bán, dựa trên nhãn loại da / vấn đề da đã gắn.
 *  - Tối đa 3 lựa chọn, có lý do + điểm cần lưu ý + tình trạng hàng tại cửa hàng đã chọn.
 *  - Không tuyên bố công dụng điều trị; giá/tồn kho lấy từ DB, không "đoán".
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdvisorService {

    private final ProductRepository productRepo;
    private final ProductService productService;
    private final SkinTypeRepository skinTypeRepo;
    private final ConcernRepository concernRepo;

    /** Mặc định khi khách chưa chọn nhóm: các bước chăm sóc da mặt. */
    private static final Set<ProductCategory> SKINCARE = EnumSet.of(ProductCategory.MAKEUP_REMOVER, ProductCategory.CLEANSER,
            ProductCategory.TONER, ProductCategory.SERUM, ProductCategory.MOISTURIZER, ProductCategory.SUNSCREEN, ProductCategory.MASK);

    private record Effect(String label, Set<String> concerns, Set<ProductCategory> categories, List<String> ingredients) {}

    private static final Map<String, Effect> EFFECTS = Map.of(
            "CLEANSE", new Effect("Làm sạch", Set.of(), EnumSet.of(ProductCategory.CLEANSER, ProductCategory.MAKEUP_REMOVER), List.of()),
            "HYDRATE", new Effect("Cấp ẩm", Set.of("TIGHT_DRY"), Set.of(), List.of("hyaluronic", "glycerin", "ceramide")),
            "OIL", new Effect("Kiểm soát dầu", Set.of("EXCESS_OIL"), Set.of(), List.of("zinc")),
            "ACNE", new Effect("Hỗ trợ da mụn", Set.of("ACNE_PRONE"), Set.of(), List.of("salicylic", "bha", "tea tree")),
            "BRIGHTEN", new Effect("Làm sáng, đều màu", Set.of("UNEVEN_TONE", "POST_ACNE_MARK"), Set.of(), List.of("niacinamide", "vitamin c")),
            "SUN", new Effect("Chống nắng", Set.of(), EnumSet.of(ProductCategory.SUNSCREEN), List.of()),
            "AGING", new Effect("Chống lão hóa", Set.of("AGING"), Set.of(), List.of("retinol", "peptide")),
            "REPAIR", new Effect("Phục hồi", Set.of("IRRITATION"), Set.of(), List.of("panthenol", "ceramide", "centella")));

    public RecommendResponse forSkinProfile(Profile profile, Long storeId) {
        return recommend(new RecommendRequest(profile.skinType(), profile.concerns(), List.of(), List.of(),
                null, null, storeId, null), true);
    }

    public RecommendResponse recommend(RecommendRequest req) {
        return recommend(req, false);
    }

    private RecommendResponse recommend(RecommendRequest req, boolean fromProfile) {
        boolean unknownSkin = "UNKNOWN".equalsIgnoreCase(req.skinType());
        String skinName = unknownSkin ? "chưa xác định"
                : skinTypeRepo.findById(req.skinType()).map(SkinType::getName)
                .orElseThrow(() -> ApiException.badRequest("INVALID_SKIN", "Loại da không hợp lệ"));

        Map<String, String> concerns = new LinkedHashMap<>();
        for (String code : orEmpty(req.concerns())) {
            concerns.put(code, concernRepo.findById(code).map(Concern::getName)
                    .orElseThrow(() -> ApiException.badRequest("INVALID_CONCERN", "Vấn đề da không hợp lệ")));
        }
        Set<ProductCategory> categories = orEmpty(req.categories()).isEmpty() ? SKINCARE
                : req.categories().stream().map(ProductService::parseCategory).collect(Collectors.toSet());
        List<Effect> effects = orEmpty(req.effects()).stream().map(EFFECTS::get).filter(Objects::nonNull).toList();

        // 1. Lọc cứng: đúng nhóm sản phẩm, trong ngân sách; sản phẩm đã gắn nhãn loại da thì phải khớp
        List<Product> candidates = productRepo.findByActiveTrue().stream()
                .filter(p -> categories.contains(p.getCategory()))
                .filter(p -> req.budget() == null || p.getPrice() <= req.budget())
                .filter(p -> req.minBudget() == null || p.getPrice() >= req.minBudget())
                .filter(p -> !p.getId().equals(req.excludeId()))
                .filter(p -> unknownSkin || (!fromProfile && p.getSkinTypes().isEmpty()) || p.hasSkinType(req.skinType()))
                .filter(p -> p.getCategory().getDepartment() != Department.FACE
                        || concerns.isEmpty() || concerns.keySet().stream().anyMatch(p::hasConcern))
                .filter(p -> effects.isEmpty() || effects.stream().anyMatch(effect -> matchesEffect(p, effect)))
                .toList();

        // 2. Lấy tồn kho tại cửa hàng đang chọn
        Map<Long, ProductCard> cards = new HashMap<>();
        productService.toCards(candidates, req.storeId()).forEach(c -> cards.put(c.id(), c));

        // 3. Chấm điểm + giải thích
        List<Recommendation> ranked = candidates.stream()
                .filter(p -> !fromProfile || cards.get(p.getId()).stock() == null || cards.get(p.getId()).stock().available())
                .map(p -> {
            ProductCard card = cards.get(p.getId());
            int score = 0;
            List<String> reasons = new ArrayList<>();
            List<String> cautions = new ArrayList<>();
            String ingredients = p.getKeyIngredients() == null ? "" : p.getKeyIngredients().toLowerCase(Locale.ROOT);

            if (unknownSkin) {
                cautions.add("Bạn chưa xác định loại da – nên hỏi dược sĩ tại cửa hàng");
            } else if (p.getSkinTypes().isEmpty()) {
                cautions.add("Chưa có dữ liệu loại da cho sản phẩm này");
            } else {
                score += 3;
                reasons.add("Nhãn sản phẩm ghi phù hợp da " + skinName.toLowerCase());
            }
            for (var concern : concerns.entrySet()) {
                if (p.hasConcern(concern.getKey())) {
                    score += 4;
                    reasons.add("Có nhãn hỗ trợ “" + concern.getValue() + "”");
                }
            }
            if (!concerns.isEmpty() && concerns.keySet().stream().noneMatch(p::hasConcern)) {
                cautions.add("Chưa có nhãn khớp mối quan tâm bạn chọn");
            }
            for (Effect e : effects) {
                if (matchesEffect(p, e)) {
                    score += 2;
                    reasons.add("Đúng nhu cầu: " + e.label().toLowerCase());
                }
            }
            if (req.budget() != null) reasons.add("Giá " + TextUtils.money(p.getPrice()) + " – trong ngân sách");
            if (card.stock() != null) {
                if (card.stock().available()) score += 1;
                    else cautions.add("Tạm hết trong dữ liệu demo tại " + card.stock().storeName() + " – có thể đổi điểm nhận hoặc giao tận nơi");
            }
            if (ingredients.isBlank()) cautions.add("Chưa có dữ liệu thành phần");
            if (ingredients.contains("salicylic") || ingredients.contains("retinol")) {
                cautions.add("Có hoạt chất BHA/Retinol: bắt đầu tần suất thấp, đọc kỹ hướng dẫn trên nhãn");
            }
            if (p.getCategory() == ProductCategory.SUPPLEMENT) {
                cautions.add("Thực phẩm bổ sung không phải thuốc – hỏi dược sĩ trước khi dùng");
            }
            return new Recommendation(card, score, p.getKeyIngredients(), reasons, cautions);
        }).sorted(Comparator.comparingInt(Recommendation::score).reversed()
                        .thenComparing(r -> r.product().rating(), Comparator.reverseOrder())
                        .thenComparingInt(r -> r.product().price()))
                .limit(fromProfile ? 5 : AdvisorCatalogSearch.LIMIT)
                .toList();

        String budget = req.minBudget() != null && req.budget() != null
                ? TextUtils.money(req.minBudget()) + " – " + TextUtils.money(req.budget())
                : req.minBudget() != null ? "Từ " + TextUtils.money(req.minBudget())
                : req.budget() != null ? "Tối đa " + TextUtils.money(req.budget()) : "Ngân sách linh hoạt";
        String summary = "Da " + skinName.toLowerCase()
                + (concerns.isEmpty() ? "" : " · " + String.join(", ", concerns.values()))
                + " · " + budget;

        List<String> notes = new ArrayList<>();
        notes.add("Gợi ý dựa trên nhãn sản phẩm đã kiểm duyệt, không thay thế tư vấn y khoa.");
        notes.add("Nếu bạn đang bị kích ứng nặng hoặc dị ứng, hãy hỏi dược sĩ tại cửa hàng.");
        if (ranked.isEmpty()) notes.add("Chưa có sản phẩm khớp. Thử tăng ngân sách hoặc bỏ bớt tiêu chí.");
        return new RecommendResponse(summary, ranked, notes);
    }

    private static boolean matchesEffect(Product product, Effect effect) {
        return effect.categories().contains(product.getCategory())
                || effect.concerns().stream().anyMatch(product::hasConcern)
                || effect.ingredients().stream().anyMatch(TextUtils.fold(product.getKeyIngredients())::contains);
    }

    private static <T> List<T> orEmpty(List<T> list) {
        return list == null ? List.of() : list;
    }

    /** Tình huống "Nên chọn A hay B?": so giá, giá/ml, độ khớp loại da & vấn đề da. */
    public CompareResponse compare(CompareRequest req) {
        Product a = productService.findActive(req.productA());
        Product b = productService.findActive(req.productB());
        List<CompareRow> rows = new ArrayList<>();

        rows.add(new CompareRow("Giá", TextUtils.money(a.getPrice()), TextUtils.money(b.getPrice()),
                a.getPrice() == b.getPrice() ? "=" : a.getPrice() < b.getPrice() ? "A" : "B"));
        if (a.hasLiquidVolume() && b.hasLiquidVolume()) {
            double pa = (double) a.getPrice() / a.getVolumeMl(), pb = (double) b.getPrice() / b.getVolumeMl();
            rows.add(new CompareRow("Giá / ml", TextUtils.money((int) Math.round(pa)), TextUtils.money((int) Math.round(pb)),
                    Math.abs(pa - pb) < 1 ? "=" : pa < pb ? "A" : "B"));
        }
        rows.add(new CompareRow("Quy cách", nz(a.getVolumeLabel()), nz(b.getVolumeLabel()), "-"));
        if (req.skinType() != null) {
            boolean ma = a.hasSkinType(req.skinType()), mb = b.hasSkinType(req.skinType());
            rows.add(new CompareRow("Hợp loại da đã chọn", skinMatch(a, ma), skinMatch(b, mb),
                    ma == mb ? "=" : ma ? "A" : "B"));
        }
        if (req.concern() != null) {
            boolean ma = a.hasConcern(req.concern()), mb = b.hasConcern(req.concern());
            rows.add(new CompareRow("Khớp vấn đề da", ma ? "Có" : "Không", mb ? "Có" : "Không",
                    ma == mb ? "=" : ma ? "A" : "B"));
        }
        rows.add(new CompareRow("Thành phần nổi bật", nz(a.getKeyIngredients()), nz(b.getKeyIngredients()), "-"));

        long winsA = rows.stream().filter(r -> r.better().equals("A")).count();
        long winsB = rows.stream().filter(r -> r.better().equals("B")).count();
        String verdict = winsA == winsB ? "Hai lựa chọn tương đương – ưu tiên món có sẵn ở cửa hàng gần bạn."
                : (winsA > winsB ? a.getName() : b.getName()) + " khớp nhiều tiêu chí hơn.";

        List<ProductCard> cards = productService.toCards(List.of(a, b), null);
        return new CompareResponse(cards.get(0), cards.get(1), rows, verdict);
    }

    private static String skinMatch(Product p, boolean matches) {
        return p.getSkinTypes().isEmpty() ? "Chưa có dữ liệu" : matches ? "Có" : "Không";
    }

    private static String nz(String s) { return s == null || s.isBlank() ? "—" : s; }
}
