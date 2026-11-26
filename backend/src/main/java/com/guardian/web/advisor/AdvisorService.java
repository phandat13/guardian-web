package com.guardian.web.advisor;

import com.guardian.web.advisor.AdvisorDtos.*;
import com.guardian.web.catalog.*;
import com.guardian.web.catalog.CatalogDtos.ProductCard;
import com.guardian.web.common.ApiException;
import com.guardian.web.common.TextUtils;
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

    private static final int MAX_RESULTS = 3;

    private final ProductRepository productRepo;
    private final ProductService productService;
    private final SkinTypeRepository skinTypeRepo;
    private final ConcernRepository concernRepo;

    public RecommendResponse recommend(RecommendRequest req) {
        ProductCategory category = req.category() == null || req.category().isBlank()
                ? ProductCategory.CLEANSER : ProductService.parseCategory(req.category());
        boolean unknownSkin = "UNKNOWN".equalsIgnoreCase(req.skinType());
        String skinName = unknownSkin ? "chưa xác định"
                : skinTypeRepo.findById(req.skinType()).map(SkinType::getName)
                .orElseThrow(() -> ApiException.badRequest("INVALID_SKIN", "Loại da không hợp lệ"));
        String concern = req.concern() == null || req.concern().isBlank() ? null : req.concern();
        String concernName = concern == null ? null
                : concernRepo.findById(concern).map(Concern::getName)
                .orElseThrow(() -> ApiException.badRequest("INVALID_CONCERN", "Vấn đề da không hợp lệ"));

        // 1. Lọc cứng: đúng nhóm sản phẩm, trong ngân sách, hợp loại da
        List<Product> candidates = productRepo.findByActiveTrue().stream()
                .filter(p -> p.getCategory() == category)
                .filter(p -> p.getPrice() <= req.budget())
                .filter(p -> unknownSkin || p.hasSkinType(req.skinType()))
                .toList();

        // 2. Lấy tồn kho tại cửa hàng đang chọn
        Map<Long, ProductCard> cards = new HashMap<>();
        productService.toCards(candidates, req.storeId()).forEach(c -> cards.put(c.id(), c));

        // 3. Chấm điểm + giải thích
        List<Recommendation> ranked = candidates.stream().map(p -> {
            ProductCard card = cards.get(p.getId());
            int score = 0;
            List<String> reasons = new ArrayList<>();
            List<String> cautions = new ArrayList<>();

            if (!unknownSkin) {
                score += 3;
                reasons.add("Nhãn sản phẩm ghi phù hợp da " + skinName.toLowerCase());
            } else {
                cautions.add("Bạn chưa xác định loại da – nên thử soi da tại Skin Lab hoặc hỏi dược sĩ");
            }
            if (concern != null) {
                if (p.hasConcern(concern)) {
                    score += 4;
                    reasons.add("Có nhãn hỗ trợ “" + concernName + "”");
                } else {
                    cautions.add("Chưa có nhãn khớp mối quan tâm “" + concernName + "”");
                }
            }
            reasons.add("Giá " + TextUtils.money(p.getPrice()) + " – trong ngân sách " + TextUtils.money(req.budget()));
            int perMl = Math.round((float) p.getPrice() / p.getVolumeMl());
            reasons.add("Khoảng " + TextUtils.money(perMl) + "/ml (" + p.getVolumeLabel() + ")");

            if (card.stock() != null) {
                if (card.stock().available()) score += 1;
                else cautions.add("Tạm hết tại " + card.stock().storeName() + " – có thể đổi điểm nhận hoặc giao tận nơi");
            }
            if (p.getKeyIngredients() != null && p.getKeyIngredients().toLowerCase().contains("salicylic")) {
                cautions.add("Có BHA (Salicylic Acid): bắt đầu tần suất thấp, đọc kỹ hướng dẫn trên nhãn");
            }
            return new Recommendation(card, score, reasons, cautions);
        }).sorted(Comparator.comparingInt(Recommendation::score).reversed()
                        .thenComparingInt(r -> r.product().price()))
                .limit(MAX_RESULTS)
                .toList();

        String summary = "Da " + skinName.toLowerCase()
                + (concernName != null ? " · " + concernName : "")
                + " · Tối đa " + TextUtils.money(req.budget());

        List<String> notes = new ArrayList<>();
        notes.add("Gợi ý dựa trên nhãn sản phẩm Guardian đã kiểm duyệt, không thay thế tư vấn y khoa.");
        notes.add("Nếu bạn đang bị kích ứng nặng hoặc dị ứng, hãy hỏi dược sĩ tại cửa hàng.");
        if (ranked.isEmpty()) notes.add("Chưa có sản phẩm khớp. Thử tăng ngân sách hoặc bỏ bớt tiêu chí.");
        return new RecommendResponse(summary, ranked, notes);
    }

    /** Tình huống "Nên chọn A hay B?": so giá, giá/ml, độ khớp loại da & vấn đề da. */
    public CompareResponse compare(CompareRequest req) {
        Product a = productRepo.findById(req.productA()).orElseThrow(() -> ApiException.notFound("Sản phẩm A"));
        Product b = productRepo.findById(req.productB()).orElseThrow(() -> ApiException.notFound("Sản phẩm B"));
        List<CompareRow> rows = new ArrayList<>();

        rows.add(new CompareRow("Giá", TextUtils.money(a.getPrice()), TextUtils.money(b.getPrice()),
                a.getPrice() == b.getPrice() ? "=" : a.getPrice() < b.getPrice() ? "A" : "B"));
        double pa = (double) a.getPrice() / a.getVolumeMl(), pb = (double) b.getPrice() / b.getVolumeMl();
        rows.add(new CompareRow("Giá / ml", TextUtils.money((int) Math.round(pa)), TextUtils.money((int) Math.round(pb)),
                Math.abs(pa - pb) < 1 ? "=" : pa < pb ? "A" : "B"));
        rows.add(new CompareRow("Dung tích", a.getVolumeLabel(), b.getVolumeLabel(),
                a.getVolumeMl() == b.getVolumeMl() ? "=" : a.getVolumeMl() > b.getVolumeMl() ? "A" : "B"));
        if (req.skinType() != null) {
            boolean ma = a.hasSkinType(req.skinType()), mb = b.hasSkinType(req.skinType());
            rows.add(new CompareRow("Hợp loại da đã chọn", ma ? "Có" : "Không", mb ? "Có" : "Không",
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

    private static String nz(String s) { return s == null ? "—" : s; }
}
