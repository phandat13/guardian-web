package com.guardian.web.order;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<CustomerOrder, Long> {
    Optional<CustomerOrder> findByCode(String code);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from CustomerOrder o where o.code = :code")
    Optional<CustomerOrder> findForUpdate(@Param("code") String code);

    boolean existsByCode(String code);
    List<CustomerOrder> findByCustomerIdOrderByCreatedAtDesc(Long customerId);
}
