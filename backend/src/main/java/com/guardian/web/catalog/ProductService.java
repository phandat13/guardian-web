package com.guardian.web.catalog;

import com.guardian.web.catalog.CatalogDtos.*;
import com.guardian.web.common.ApiException;
import com.guardian.web.common.TextUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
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
    private final CatalogExtras extras;

    public ProductDetail detail(Long id, Long storeId) {
        Product p = findActive(id);
        return buildDetail(p, storeId);
    }

    /** Quét mã vạch trên app -> mở đúng trang sản phẩm. */
    public ProductDetail byBarcode(String barcode, Long storeId) {
        Product p = productRepo.findByBarcode(barcode).or(() -> productRepo.findBySku(barcode))
                .or(() -> productRepo.findBySku("GDN-" + barcode)).filter(Product::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                        "BARCODE_NOT_FOUND", "Không tìm thấy sản phẩm cho mã vạch này. Bạn có thể tìm thủ công."));
        return buildDetail(p, storeId);
    }

    /** Tình trạng hàng của 1 sản phẩm tại tất cả cửa hàng; có toạ độ thì xếp theo gần nhất. */
    public List<StockInfo> availability(Long productId, Double lat, Double lng) {
        findActive(productId);
        Map<Long, Integer> qtyByStore = inventoryRepo.findByProduct(productId).stream()
                .collect(Collectors.toMap(i -> i.getStore().getId(), Inventory::getQuantity));
        List<StockInfo> list = storeRepo.findAll(Sort.by("id")).stream()
                .map(s -> CatalogMapper.stock(s, qtyByStore.getOrDefault(s.getId(), 0), lat, lng))
                .collect(Collectors.toList());
        if (lat != null && lng != null) {
            list.sort(Comparator.comparing(StockInfo::distanceKm, Comparator.nullsLast(Comparator.naturalOrder())));
        }
        return list;
    }

    /**
     * "Lựa chọn cho bạn": dựa trên sản phẩm vừa xem, từ khóa tìm gần đây và lịch sử mua (nếu đăng nhập).
     * Chưa có tín hiệu nào -> trả sản phẩm phổ biến và personalized = false.
     */
    public Recommended recommended(List<Long> viewed, String q, Long customerId, Long storeId, int limit) {
        List<Product> all = productRepo.findByActiveTrue();
        Set<Long> seen = new LinkedHashSet<>(viewed == null ? List.of() : viewed);
        if (customerId != null) seen.addAll(extras.purchasedProductIds(customerId));
        List<Product> history = all.stream().filter(p -> seen.contains(p.getId())).toList();
        List<String> terms = TextUtils.terms(q);
        boolean personalized = !history.isEmpty() || !terms.isEmpty();

        List<Product> ranked = all.stream()
                .filter(p -> !seen.contains(p.getId()))
                .sorted(Comparator.<Product>comparingDouble(p -> -affinity(p, history, terms))
                        .thenComparing(Comparator.comparingInt(Product::getPopularity).reversed()))
                .limit(Math.max(1, Math.min(limit, 20)))
                .toList();
        return new Recommended(personalized, toCards(ranked, storeId));
    }

    private static double affinity(Product p, List<Product> history, List<String> terms) {
        double score = 0;
        for (Product h : history) {
            if (h.getCategory() == p.getCategory()) score += 2;
            if (h.getCategory().getDepartment() == p.getCategory().getDepartment()) score += 1;
            if (h.getBrand().equals(p.getBrand())) score += 2;
            score += h.getConcerns().stream().filter(c -> p.hasConcern(c.getCode())).count();
        }
        score += 4 * terms.stream().filter(t -> p.getSearchText().contains(t)).count();
        return score;
    }

    // ----------------------------------------------------------------

    private ProductDetail buildDetail(Product p, Long storeId) {
        List<Product> related = productRepo
                .findByCategoryAndActiveTrueAndIdNot(p.getCategory(), p.getId()).stream()
                .sorted(Comparator.<Product, Boolean>comparing(x -> !x.getBrand().equals(p.getBrand()))
                        .thenComparing(Comparator.comparingInt(Product::getPopularity).reversed()))
                .limit(10)
                .toList();
        List<Product> variants = p.getVariantGroup() == null ? List.of()
                : productRepo.findByVariantGroupAndActiveTrueOrderByVolumeMl(p.getVariantGroup());
        List<Product> pairs = productRepo.findAllById(extras.pairIds(p.getId())).stream().filter(Product::isActive).limit(2).toList();

        ProductCard card = toCards(List.of(p), storeId).get(0);
        List<String> benefits = p.getBenefits() != null
                ? Arrays.stream(p.getBenefits().split("\n")).filter(s -> !s.isBlank()).toList()
                : List.of();
        return new ProductDetail(card, p.getBarcode(), p.getSourceUrl(), p.getDescription(), benefits,
                p.getKeyIngredients(), extras.ingredients(p.getKeyIngredients()), p.getUsageGuide(),
                p.getStorage(), p.getCautions(), p.getDefaultDoseMl(), p.getDefaultTimesPerDay(),
                p.getOrigin(), p.getMadeIn(), p.getShelfLife(), p.getFeatures(),
                toCards(variants, storeId), extras.promotions(p.getId()), toCards(pairs, storeId),
                extras.ratingCounts(p.getId()), toCards(related, storeId));
    }

    public Product findActive(Long id) {
        return productRepo.findById(id).filter(Product::isActive).orElseThrow(() -> ApiException.notFound("Sản phẩm"));
    }

    /** Map danh sách sản phẩm sang card, kèm đánh giá, quà tặng và tồn kho tại cửa hàng đang chọn (nếu có). */
    public List<ProductCard> toCards(List<Product> products, Long storeId) {
        if (products.isEmpty()) return List.of();
        Map<Long, CatalogExtras.Rating> ratings = extras.ratings();
        Set<Long> gifts = extras.giftProductIds();
        Store store = null;
        Map<Long, Integer> qty = Map.of();
        if (storeId != null) {
            store = storeRepo.findById(storeId).orElseThrow(() -> ApiException.notFound("Cửa hàng"));
            Set<Long> ids = products.stream().map(Product::getId).collect(Collectors.toSet());
            qty = inventoryRepo.findByProducts(ids).stream()
                    .filter(i -> i.getStore().getId().equals(storeId))
                    .collect(Collectors.toMap(i -> i.getProduct().getId(), Inventory::getQuantity));
        }
        Store s = store;
        Map<Long, Integer> q = qty;
        return products.stream().map(p -> {
            CatalogExtras.Rating r = ratings.getOrDefault(p.getId(), CatalogExtras.Rating.NONE);
            StockInfo stock = s == null ? null : CatalogMapper.stock(s, q.getOrDefault(p.getId(), 0));
            return CatalogMapper.toCard(p, stock, r.average(), r.count(), gifts.contains(p.getId()));
        }).toList();
    }

    public static ProductCategory parseCategory(String value) {
        try {
            return ProductCategory.valueOf(value.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("INVALID_CATEGORY", "Danh mục không hợp lệ: " + value);
        }
    }
}
