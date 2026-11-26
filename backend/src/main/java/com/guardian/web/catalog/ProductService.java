package com.guardian.web.catalog;

import com.guardian.web.catalog.CatalogDtos.*;
import com.guardian.web.common.ApiException;
import com.guardian.web.common.TextUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProductService {

    private final ProductRepository productRepo;
    private final InventoryRepository inventoryRepo;
    private final StoreRepository storeRepo;

    public record SearchQuery(String q, List<String> skin, List<String> concern, String category,
                              List<String> brand, Integer minPrice, Integer maxPrice,
                              Long storeId, boolean inStockOnly, String sort) {}

    public SearchResult search(SearchQuery query) {
        Specification<Product> spec = ProductSpecs.active();

        List<String> terms = TextUtils.terms(query.q());
        if (!terms.isEmpty()) spec = spec.and(ProductSpecs.keywords(terms));
        if (notEmpty(query.skin())) spec = spec.and(ProductSpecs.skinTypeIn(query.skin()));
        if (notEmpty(query.concern())) spec = spec.and(ProductSpecs.concernIn(query.concern()));
        if (notEmpty(query.brand())) spec = spec.and(ProductSpecs.brandIn(query.brand()));
        if (query.category() != null && !query.category().isBlank()) {
            spec = spec.and(ProductSpecs.category(parseCategory(query.category())));
        }
        if (query.minPrice() != null || query.maxPrice() != null) {
            spec = spec.and(ProductSpecs.priceBetween(query.minPrice(), query.maxPrice()));
        }
        if (query.inStockOnly() && query.storeId() != null) {
            spec = spec.and(ProductSpecs.inStockAt(query.storeId()));
        }

        Sort sort = switch (query.sort() == null ? "" : query.sort()) {
            case "price_asc" -> Sort.by("price").ascending();
            case "price_desc" -> Sort.by("price").descending();
            default -> Sort.by("id").ascending();
        };

        List<Product> products = productRepo.findAll(spec, sort);
        List<ProductCard> cards = toCards(products, query.storeId());
        return new SearchResult(cards.size(), cards);
    }

    public ProductDetail detail(Long id, Long storeId) {
        Product p = productRepo.findById(id).orElseThrow(() -> ApiException.notFound("Sản phẩm"));
        return buildDetail(p, storeId);
    }

    /** Quét mã vạch trên app -> mở đúng trang sản phẩm. */
    public ProductDetail byBarcode(String barcode, Long storeId) {
        Product p = productRepo.findByBarcode(barcode)
                .orElseThrow(() -> new ApiException(org.springframework.http.HttpStatus.NOT_FOUND,
                        "BARCODE_NOT_FOUND", "Không tìm thấy sản phẩm cho mã vạch này. Bạn có thể tìm thủ công."));
        return buildDetail(p, storeId);
    }

    /** Tình trạng hàng của 1 sản phẩm tại tất cả cửa hàng. */
    public List<StockInfo> availability(Long productId) {
        if (!productRepo.existsById(productId)) throw ApiException.notFound("Sản phẩm");
        Map<Long, Integer> qtyByStore = inventoryRepo.findByProduct(productId).stream()
                .collect(Collectors.toMap(i -> i.getStore().getId(), Inventory::getQuantity));
        return storeRepo.findAll(Sort.by("id")).stream()
                .map(s -> CatalogMapper.stock(s, qtyByStore.getOrDefault(s.getId(), 0)))
                .toList();
    }

    // ----------------------------------------------------------------

    private ProductDetail buildDetail(Product p, Long storeId) {
        List<Product> relatedProducts = productRepo
                .findByCategoryAndActiveTrueAndIdNot(p.getCategory(), p.getId())
                .stream().limit(3).toList();
        ProductCard card = toCards(List.of(p), storeId).get(0);
        return new ProductDetail(card, p.getBarcode(), p.getDescription(), p.getKeyIngredients(),
                p.getUsageGuide(), p.getDefaultDoseMl(), p.getDefaultTimesPerDay(),
                toCards(relatedProducts, storeId));
    }

    /** Map danh sách sản phẩm sang card, kèm tồn kho tại cửa hàng đang chọn (nếu có). */
    public List<ProductCard> toCards(List<Product> products, Long storeId) {
        if (products.isEmpty()) return List.of();
        if (storeId == null) {
            return products.stream().map(p -> CatalogMapper.toCard(p, null)).toList();
        }
        Store store = storeRepo.findById(storeId).orElseThrow(() -> ApiException.notFound("Cửa hàng"));
        Set<Long> ids = products.stream().map(Product::getId).collect(Collectors.toSet());
        Map<Long, Integer> qty = inventoryRepo.findByProducts(ids).stream()
                .filter(i -> i.getStore().getId().equals(storeId))
                .collect(Collectors.toMap(i -> i.getProduct().getId(), Inventory::getQuantity));
        return products.stream()
                .map(p -> CatalogMapper.toCard(p, CatalogMapper.stock(store, qty.getOrDefault(p.getId(), 0))))
                .toList();
    }

    public static ProductCategory parseCategory(String value) {
        try {
            return ProductCategory.valueOf(value.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("INVALID_CATEGORY", "Danh mục không hợp lệ: " + value);
        }
    }

    private static boolean notEmpty(List<String> l) {
        return l != null && !l.isEmpty();
    }
}
