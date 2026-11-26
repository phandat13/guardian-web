package com.guardian.web.advisor;

import com.guardian.web.catalog.CatalogDtos.ProductCard;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public final class AdvisorDtos {
    private AdvisorDtos() {}

    /**
     * Câu trả lời của khách sau 3 câu hỏi.
     * skinType = "UNKNOWN" nếu khách chưa biết loại da.
     * category mặc định CLEANSER (mockup hỏi về sản phẩm làm sạch).
     */
    public record RecommendRequest(@NotNull String skinType, String concern,
                                   @NotNull @Min(0) Integer budget, String category, Long storeId) {}

    public record Recommendation(ProductCard product, int score, List<String> reasons, List<String> cautions) {}

    public record RecommendResponse(String summary, List<Recommendation> items, List<String> notes) {}

    public record CompareRequest(@NotNull Long productA, @NotNull Long productB, String skinType, String concern) {}

    public record CompareRow(String criterion, String a, String b, String better) {}

    public record CompareResponse(ProductCard a, ProductCard b, List<CompareRow> rows, String verdict) {}
}
