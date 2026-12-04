package com.guardian.web.advisor;

import com.guardian.web.catalog.CatalogDtos.ProductCard;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public final class AdvisorDtos {
    private AdvisorDtos() {}

    /**
     * Câu trả lời của khách theo bộ câu hỏi trong tài liệu.
     * skinType    = "UNKNOWN" nếu chưa biết.
     * concerns    = mã vấn đề da (nhiều lựa chọn).
     * categories  = mã danh mục sản phẩm; rỗng = các bước chăm sóc da mặt.
     * effects     = CLEANSE | HYDRATE | OIL | ACNE | BRIGHTEN | SUN | AGING | REPAIR
     * budget      = giá tối đa; null = linh hoạt. minBudget = giá tối thiểu (tùy chọn).
     * excludeId   = sản phẩm khách đang xem/dùng (không gợi ý lại), dùng cho "tìm lựa chọn rẻ hơn".
     */
    public record RecommendRequest(@NotNull String skinType, List<String> concerns, List<String> categories,
                                   List<String> effects, @Min(0) Integer minBudget, @Min(0) Integer budget,
                                   Long storeId, Long excludeId) {}

    public record Recommendation(ProductCard product, int score, String keyIngredients,
                                 List<String> reasons, List<String> cautions) {}

    public record AiExplanation(String text, String providerStatus) {}

    public record RecommendResponse(String summary, List<Recommendation> items, List<String> notes, AiExplanation aiExplanation) {
        public RecommendResponse(String summary, List<Recommendation> items, List<String> notes) {
            this(summary, items, notes, null);
        }
    }

    public record CompareRequest(@NotNull Long productA, @NotNull Long productB, String skinType, String concern) {}

    public record CompareRow(String criterion, String a, String b, String better) {}

    public record CompareResponse(ProductCard a, ProductCard b, List<CompareRow> rows, String verdict) {}
}
