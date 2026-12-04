package com.guardian.web.catalog;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface InventoryRepository extends JpaRepository<Inventory, Long> {

    @Query("select i from Inventory i where i.store.id = :storeId and i.product.id = :productId")
    Optional<Inventory> find(@Param("storeId") Long storeId, @Param("productId") Long productId);

    /** Khóa dòng tồn kho khi đặt đơn để tránh 2 đơn cùng trừ một món cuối. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Inventory i where i.store.id = :storeId and i.product.id = :productId")
    Optional<Inventory> findForUpdate(@Param("storeId") Long storeId, @Param("productId") Long productId);

    @Query("select i from Inventory i join fetch i.store where i.product.id = :productId order by i.store.id")
    List<Inventory> findByProduct(@Param("productId") Long productId);

    @Query("select i from Inventory i where i.product.id in :productIds")
    List<Inventory> findByProducts(@Param("productIds") Collection<Long> productIds);
    @Query("select i from Inventory i where i.store.id = :storeId and i.product.id in :productIds")
    List<Inventory> findAtStore(@Param("storeId") Long storeId, @Param("productIds") Collection<Long> productIds);

    @Query("select i.product.id from Inventory i where i.store.id = :storeId and i.quantity > 0 and i.product.active = true")
    List<Long> findAvailableProductIds(@Param("storeId") Long storeId);
}
