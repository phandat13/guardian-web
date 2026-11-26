package com.guardian.web.cart;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface VoucherRepository extends JpaRepository<Voucher, String> {
    List<Voucher> findByActiveTrue();
}
