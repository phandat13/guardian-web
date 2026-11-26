package com.guardian.web.catalog;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long>, JpaSpecificationExecutor<Product> {
    Optional<Product> findByBarcode(String barcode);
    List<Product> findByCategoryAndActiveTrueAndIdNot(ProductCategory category, Long id);
    List<Product> findByActiveTrue();
}
