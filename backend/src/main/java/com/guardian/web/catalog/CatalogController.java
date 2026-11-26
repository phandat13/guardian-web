package com.guardian.web.catalog;

import com.guardian.web.catalog.CatalogDtos.*;
import lombok.RequiredArgsConstructor;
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

    /** Dữ liệu dùng chung cho FE: loại da, vấn đề da, danh mục, cửa hàng, mức ngân sách. */
    @GetMapping("/meta")
    @Transactional(readOnly = true)
    public Meta meta() {
        return new Meta(
                skinTypeRepo.findAllByOrderBySortOrder().stream().map(s -> new Option(s.getCode(), s.getName())).toList(),
                concernRepo.findAllByOrderBySortOrder().stream().map(c -> new Option(c.getCode(), c.getName())).toList(),
                Arrays.stream(ProductCategory.values()).map(c -> new Option(c.name(), c.getLabel())).toList(),
                storeRepo.findAll(Sort.by("id")).stream().map(CatalogMapper::toStore).toList(),
                List.of(200_000, 300_000, 500_000, 1_000_000));
    }

    /**
     * Tìm kiếm + bộ lọc thông minh.
     * GET /api/products?q=kem chống nắng da dầu dưới 400k&storeId=1
     * GET /api/products?skin=OILY&concern=ACNE_PRONE&concern=EXCESS_OIL&concernMode=all&category=CLEANSER
     *                   &brand=CeraVe&minPrice=100000&maxPrice=300000&inStockOnly=true&stockStore=4&stockStore=10&sort=relevance
     * skin / concern / category / brand nhận nhiều giá trị (?skin=DRY&skin=OILY hoặc ?skin=DRY,OILY).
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
                              @RequestParam(required = false) Integer limit) {
        return smartSearch.search(new SmartSearchService.Params(q, skin, concern, category, brand, minPrice, maxPrice,
                storeId, inStockOnly, stockStore, "all".equalsIgnoreCase(concernMode), sort, smart, limit));
    }

    /** Gợi ý khi đang gõ ở ô tìm kiếm: tối đa 5 sản phẩm + các bộ lọc hiểu được. */
    @GetMapping("/products/suggest")
    public SmartResult suggest(@RequestParam String q, @RequestParam(required = false) Long storeId) {
        return smartSearch.search(new SmartSearchService.Params(q, null, null, null, null, null, null,
                storeId, false, null, false, "relevance", true, 5));
    }

    @GetMapping("/products/{id}")
    public ProductDetail detail(@PathVariable Long id, @RequestParam(required = false) Long storeId) {
        return productService.detail(id, storeId);
    }

    @GetMapping("/products/barcode/{barcode}")
    public ProductDetail byBarcode(@PathVariable String barcode, @RequestParam(required = false) Long storeId) {
        return productService.byBarcode(barcode, storeId);
    }

    @GetMapping("/products/{id}/availability")
    public List<StockInfo> availability(@PathVariable Long id) {
        return productService.availability(id);
    }

    @GetMapping("/stores")
    @Transactional(readOnly = true)
    public List<StoreDto> stores() {
        return storeRepo.findAll(Sort.by("id")).stream().map(CatalogMapper::toStore).toList();
    }
}
