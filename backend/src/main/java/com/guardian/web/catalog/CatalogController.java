package com.guardian.web.catalog;

import com.guardian.web.auth.CurrentCustomer;
import com.guardian.web.auth.Customer;
import com.guardian.web.catalog.CatalogDtos.*;
import com.guardian.web.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class CatalogController {

    private final ProductService productService;
    private final SmartSearchService smartSearch;
    private final SkinTypeRepository skinTypeRepo;
    private final ConcernRepository concernRepo;
    private final StoreRepository storeRepo;
    private final ProductRepository productRepo;
    private final CatalogExtras extras;

    @Value("${app.shipping-fee:0}")
    private int shippingFee;

    public record NewReview(@NotNull @Min(1) @Max(5) Integer rating, @Size(max = 1000) String content) {}

    /** Dữ liệu dùng chung cho FE: loại da, vấn đề da, danh mục, ngành hàng, cửa hàng, mức ngân sách. */
    @GetMapping("/meta")
    @Transactional(readOnly = true)
    public Meta meta() {
        List<DepartmentDto> departments = Arrays.stream(Department.values())
                .map(d -> new DepartmentDto(d.name(), d.getSlug(), d.getLabel(), Arrays.stream(ProductCategory.values())
                        .filter(c -> c.getDepartment() == d)
                        .map(c -> new Option(c.name(), c.getLabel())).toList()))
                .toList();
        return new Meta(
                skinTypeRepo.findAllByOrderBySortOrder().stream().map(s -> new Option(s.getCode(), s.getName())).toList(),
                concernRepo.findAllByOrderBySortOrder().stream().map(c -> new Option(c.getCode(), c.getName())).toList(),
                Arrays.stream(ProductCategory.values()).map(c -> new Option(c.name(), c.getLabel())).toList(),
                departments,
                storeRepo.findAll(Sort.by("id")).stream().map(CatalogMapper::toStore).toList(),
                List.of(100_000, 200_000, 500_000, 1_000_000),
                shippingFee);
    }

    /**
     * Tìm kiếm + bộ lọc thông minh.
     * GET /api/products?q=kem chống nắng da dầu dưới 400k&storeId=1
     * GET /api/products?department=cham-soc-da-mat&skin=OILY&concern=ACNE_PRONE&category=CLEANSER
     *                   &brand=CeraVe&volume=51-150&discount=gt30&minRating=4&sort=popular
     * skin / concern / category / brand / volume / discount nhận nhiều giá trị.
     * collection = AWARDS | COMBO | MEMBER | NEW | TRAVEL (bộ sưu tập ở trang chủ)
     * sort = relevance | popular | newest | discount | price_asc | price_desc | price_per_ml
     * smart=false để tắt việc tự hiểu câu gõ (chỉ tìm theo từ khóa).
     */
    @GetMapping("/products")
    public SmartResult search(@RequestParam(required = false) String q,
                              @RequestParam(required = false) List<String> skin,
                              @RequestParam(required = false) List<String> concern,
                              @RequestParam(required = false) List<String> category,
                              @RequestParam(required = false) List<String> brand,
                              @RequestParam(required = false) Integer minPrice,
                              @RequestParam(required = false) Integer maxPrice,
                              @RequestParam(required = false) Long storeId,
                              @RequestParam(defaultValue = "false") boolean inStockOnly,
                              @RequestParam(required = false) List<Long> stockStore,
                              @RequestParam(defaultValue = "any") String concernMode,
                              @RequestParam(required = false) String sort,
                              @RequestParam(defaultValue = "true") boolean smart,
                              @RequestParam(required = false) Integer limit,
                              @RequestParam(required = false) String department,
                              @RequestParam(required = false) List<String> volume,
                              @RequestParam(required = false) List<String> discount,
                              @RequestParam(required = false) Integer minRating,
                              @RequestParam(defaultValue = "false") boolean exclusive,
                              @RequestParam(defaultValue = "false") boolean gift,
                              @RequestParam(required = false) String collection) {
        return smartSearch.search(new SmartSearchService.Params(q, skin, concern, category, brand, minPrice, maxPrice,
                storeId, inStockOnly, stockStore, "all".equalsIgnoreCase(concernMode), sort, smart,
                limit == null ? null : Math.max(1, limit), department, volume, discount, minRating, exclusive, gift, collection));
    }

    /** Gợi ý khi đang gõ ở ô tìm kiếm: tối đa 5 sản phẩm + các bộ lọc hiểu được. */
    @GetMapping("/products/suggest")
    public SmartResult suggest(@RequestParam String q, @RequestParam(required = false) Long storeId) {
        return smartSearch.search(new SmartSearchService.Params(q, null, null, null, null, null, null,
                storeId, false, null, false, "relevance", true, 5, null, null, null, null, false, false, null));
    }

    /** "Lựa chọn cho bạn" / "Gợi ý dành cho bạn". */
    @GetMapping("/products/recommended")
    public Recommended recommended(@RequestParam(required = false) List<Long> viewed,
                                   @RequestParam(required = false) String q,
                                   @RequestParam(required = false) Long storeId,
                                   @RequestParam(defaultValue = "10") int limit,
                                   @CurrentCustomer(required = false) Customer customer) {
        return productService.recommended(viewed, q, customer == null ? null : customer.getId(), storeId, limit);
    }

    @GetMapping("/products/{id}")
    public ProductDetail detail(@PathVariable Long id, @RequestParam(required = false) Long storeId) {
        return productService.detail(id, storeId);
    }

    @GetMapping("/products/barcode/{barcode}")
    public ProductDetail byBarcode(@PathVariable String barcode, @RequestParam(required = false) Long storeId) {
        return productService.byBarcode(barcode, storeId);
    }

    /** lat/lng (tùy chọn) -> kèm khoảng cách và xếp gần nhất trước. */
    @GetMapping("/products/{id}/availability")
    public List<StockInfo> availability(@PathVariable Long id,
                                        @RequestParam(required = false) Double lat,
                                        @RequestParam(required = false) Double lng) {
        return productService.availability(id, lat, lng);
    }

    @GetMapping("/products/{id}/reviews")
    public List<ReviewDto> reviews(@PathVariable Long id, @RequestParam(required = false) Integer rating) {
        return extras.reviews(id, rating);
    }

    @PostMapping("/products/{id}/reviews")
    @Transactional
    public List<ReviewDto> addReview(@PathVariable Long id, @Valid @RequestBody NewReview req,
                                     @CurrentCustomer Customer customer) {
        if (!productRepo.existsById(id)) throw ApiException.notFound("Sản phẩm");
        extras.saveReview(id, customer.getId(), req.rating(), req.content() == null ? null : req.content().trim());
        return extras.reviews(id, null);
    }

    @GetMapping("/stores")
    @Transactional(readOnly = true)
    public List<StoreDto> stores() {
        return storeRepo.findAll(Sort.by("id")).stream().map(CatalogMapper::toStore).toList();
    }
}
