package com.guardian.web.catalog;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Các DTO trả về cho FE của module catalog (record = class bất biến gọn nhẹ). */
public final class CatalogDtos {
    private CatalogDtos() {}

    public record Option(String code, String name) {}

    public record StockInfo(Long storeId, String storeName, String area, String level, String label, boolean available,
                            String address, String city, String district, Double distanceKm, int quantity) {}

    public record ProductCard(Long id, String sku, String brand, String name, String productType,
                              String category, String department, int volumeMl, String volumeLabel, boolean liquidVolume,
                              int price, Integer originalPrice, int discountPercent, Integer memberPrice,
                              double rating, long ratingCount, boolean exclusive, boolean hasGift,
                              String imageUrl, String tint,
                              List<Option> skinTypes, List<Option> concerns,
                              StockInfo stock) {}

    public record IngredientInfo(String name, String role) {}

    public record PromotionDto(Long id, String title, String giftName, int giftValue, LocalDate startsOn, LocalDate endsOn) {}

    /** ratingCounts: số đánh giá theo 1..5 sao. */
    public record ProductDetail(ProductCard product, String barcode, String sourceUrl, String detailSourceUrl,
                                String description, List<String> benefits,
                                String keyIngredients, List<IngredientInfo> ingredients, String usageGuide,
                                String storage, String cautions,
                                BigDecimal defaultDoseMl, int defaultTimesPerDay,
                                String origin, String madeIn, String shelfLife, String features,
                                List<ProductCard> variants, List<PromotionDto> promotions,
                                List<ProductCard> boughtTogether, String pairingSource, List<Long> ratingCounts,
                                List<ProductCard> related) {}

    public record ReviewDto(Long id, int rating, String content, String author, LocalDateTime createdAt, boolean demo) {}

    // ---------- Tìm kiếm thông minh ----------

    /** Một lựa chọn trong bộ lọc kèm số sản phẩm sẽ có nếu chọn nó. */
    public record FacetValue(String code, String name, long count, boolean selected) {}

    /** Cửa hàng còn hàng: số sản phẩm (trong kết quả hiện tại) còn hàng tại cửa hàng đó. */
    public record StoreFacet(Long id, String name, String area, long count, boolean selected) {}

    public record Facets(List<FacetValue> skinTypes, List<FacetValue> concerns, List<FacetValue> categories,
                         List<FacetValue> brands, List<FacetValue> priceRanges, List<FacetValue> volumes,
                         List<FacetValue> discounts, long inStockCount, List<StoreFacet> stores,
                         int minPrice, int maxPrice) {}

    /** Bộ lọc hiểu được từ câu gõ tự nhiên. type = skin | concern | category | minPrice | maxPrice */
    public record Interpreted(String type, String code, String label) {}

    /** Gợi ý nới bộ lọc khi ít / không có kết quả. group = nhóm cần bỏ. */
    public record Suggestion(String group, String label, long count) {}

    public record SmartResult(int total, List<ProductCard> items, Facets facets,
                              List<Interpreted> interpreted, String keywords, List<Suggestion> suggestions) {}

    /** personalized = true khi gợi ý dựa trên lịch sử xem / tìm / mua. */
    public record Recommended(boolean personalized, List<ProductCard> items) {}

    public record StoreDto(Long id, String code, String name, String area, String address, String openHours,
                           String city, String district, Double latitude, Double longitude, Double distanceKm) {}

    public record DepartmentDto(String code, String slug, String name, List<Option> categories) {}

    public record Meta(List<Option> skinTypes, List<Option> concerns, List<Option> categories,
                       List<DepartmentDto> departments, List<StoreDto> stores, List<Integer> budgets,
                       int shippingFee) {}
}
