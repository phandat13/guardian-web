package com.guardian.web.catalog;

import jakarta.persistence.criteria.*;
import org.springframework.data.jpa.domain.Specification;

import java.util.List;

/** Các điều kiện lọc sản phẩm, ghép bằng AND giữa các nhóm, OR trong cùng một nhóm. */
public final class ProductSpecs {
    private ProductSpecs() {}

    public static Specification<Product> active() {
        return (root, q, cb) -> cb.isTrue(root.<Boolean>get("active"));
    }

    /** Mỗi từ khóa (đã bỏ dấu) phải xuất hiện trong search_text. */
    public static Specification<Product> keywords(List<String> terms) {
        return (root, q, cb) -> cb.and(terms.stream()
                .map(t -> cb.like(root.<String>get("searchText"), "%" + t + "%"))
                .toArray(Predicate[]::new));
    }

    public static Specification<Product> skinTypeIn(List<String> codes) {
        return (root, q, cb) -> {
            Subquery<Long> sub = q.subquery(Long.class);
            Root<Product> p = sub.from(Product.class);
            Join<Product, SkinType> s = p.join("skinTypes");
            sub.select(p.<Long>get("id")).where(cb.equal(p.get("id"), root.get("id")), s.get("code").in(codes));
            return cb.exists(sub);
        };
    }

    public static Specification<Product> concernIn(List<String> codes) {
        return (root, q, cb) -> {
            Subquery<Long> sub = q.subquery(Long.class);
            Root<Product> p = sub.from(Product.class);
            Join<Product, Concern> c = p.join("concerns");
            sub.select(p.<Long>get("id")).where(cb.equal(p.get("id"), root.get("id")), c.get("code").in(codes));
            return cb.exists(sub);
        };
    }

    public static Specification<Product> category(ProductCategory category) {
        return (root, q, cb) -> cb.equal(root.get("category"), category);
    }

    public static Specification<Product> brandIn(List<String> brands) {
        return (root, q, cb) -> root.get("brand").in(brands);
    }

    public static Specification<Product> priceBetween(Integer min, Integer max) {
        return (root, q, cb) -> {
            Predicate p = cb.conjunction();
            if (min != null) p = cb.and(p, cb.ge(root.<Integer>get("price"), min));
            if (max != null) p = cb.and(p, cb.le(root.<Integer>get("price"), max));
            return p;
        };
    }

    /** Còn hàng (số lượng > 0) tại cửa hàng đã chọn. */
    public static Specification<Product> inStockAt(Long storeId) {
        return (root, q, cb) -> {
            Subquery<Long> sub = q.subquery(Long.class);
            Root<Inventory> i = sub.from(Inventory.class);
            sub.select(i.<Long>get("id")).where(
                    cb.equal(i.get("product").get("id"), root.get("id")),
                    cb.equal(i.get("store").get("id"), storeId),
                    cb.gt(i.<Integer>get("quantity"), 0));
            return cb.exists(sub);
        };
    }
}
