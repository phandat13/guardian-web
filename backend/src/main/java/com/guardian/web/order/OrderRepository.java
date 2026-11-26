package com.guardian.web.order;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<CustomerOrder, Long> {
    Optional<CustomerOrder> findByCode(String code);
    boolean existsByCode(String code);
    List<CustomerOrder> findByCustomerIdOrderByCreatedAtDesc(Long customerId);
}
