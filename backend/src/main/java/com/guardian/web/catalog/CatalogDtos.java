package com.guardian.web.catalog;

import java.math.BigDecimal;
import java.util.List;

/** Các DTO trả về cho FE của module catalog (record = class bất biến gọn nhẹ). */
public final class CatalogDtos {
    private CatalogDtos() {}

    public record Option(String code, String name) {}

    public record StockInfo(Long storeId, String storeName, String area, String level, String label, boolean available) {}

    public record ProductCard(Long id, String sku, String brand, String name, String productType,
                              String category, int volumeMl, String volumeLabel, int price,
                              String imageUrl, String tint,
                              List<Option> skinTypes, List<Option> concerns,
                              StockInfo stock) {}

    public record ProductDetail(ProductCard product, String barcode, String description,
                                String keyIngredients, String usageGuide,
                                BigDecimal defaultDoseMl, int defaultTimesPerDay,
                                List<ProductCard> related) {}

    public record SearchResult(int total, List<ProductCard> items) {}

    // ---------- Tìm kiếm thông minh ----------

    /** Một lựa chọn trong bộ lọc kèm số sản phẩm sẽ có nếu chọn nó. */
    public record FacetValue(String code, String name, long count, boolean selected) {}

    /** Cửa hàng còn hàng: số sản phẩm (trong kết quả hiện tại) còn hàng tại cửa hàng đó. */
    public record StoreFacet(Long id, String name, String area, long count, boolean selected) {}

    public record Facets(List<FacetValue> skinTypes, List<FacetValue> concerns, List<FacetValue> categories,
                         List<FacetValue> brands, List<FacetValue> priceRanges, long inStockCount,
                         List<StoreFacet> stores) {}

    /** Bộ lọc hiểu được từ câu gõ tự nhiên. type = skin | concern | category | minPrice | maxPrice */
    public record Interpreted(String type, String code, String label) {}

    /** Gợi ý nới bộ lọc khi ít / không có kết quả. group = nhóm cần bỏ. */
    public record Suggestion(String group, String label, long count) {}

    public record SmartResult(int total, List<ProductCard> items, Facets facets,
                              List<Interpreted> interpreted, String keywords, List<Suggestion> suggestions) {}

    public record StoreDto(Long id, String code, String name, String area, String address, String openHours) {}

    public record Meta(List<Option> skinTypes, List<Option> concerns, List<Option> categories,
                       List<StoreDto> stores, List<Integer> budgets) {}
}
