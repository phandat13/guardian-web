package com.guardian.web.catalog;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {
    Optional<Product> findBySku(String sku);

    Optional<Product> findByBarcode(String barcode);
    List<Product> findByCategoryAndActiveTrueAndIdNot(ProductCategory category, Long id);
    List<Product> findByVariantGroupAndActiveTrueOrderByVolumeMl(String variantGroup);
    List<Product> findByActiveTrue();
    List<Product> findByCategoryInAndActiveTrue(Collection<ProductCategory> categories);
}
