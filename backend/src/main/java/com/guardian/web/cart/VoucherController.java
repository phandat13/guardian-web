package com.guardian.web.cart;

import lombok.RequiredArgsConstructor;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Comparator;
import java.util.List;

/** Cổng voucher: danh sách mã đang chạy (mã Hội Cam cần đăng nhập mới dùng được ở giỏ hàng). */
@RestController
@RequestMapping("/api/vouchers")
@RequiredArgsConstructor
public class VoucherController {

    private final VoucherRepository voucherRepo;

    public record VoucherInfo(String code, String title, String description, int discountAmount, int minSubtotal, boolean memberOnly) {}

    @GetMapping
    @Transactional(readOnly = true)
    public List<VoucherInfo> list() {
        return voucherRepo.findByActiveTrue().stream()
                .sorted(Comparator.comparing(Voucher::isMemberOnly).reversed().thenComparingInt(Voucher::getMinSubtotal))
                .map(v -> new VoucherInfo(v.getCode(), v.getTitle(), v.getDescription(), v.getDiscountAmount(), v.getMinSubtotal(), v.isMemberOnly()))
                .toList();
    }
}
