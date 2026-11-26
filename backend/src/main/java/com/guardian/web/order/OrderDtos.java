package com.guardian.web.order;

import com.guardian.web.cart.DeliveryMode;
import com.guardian.web.catalog.CatalogDtos.StoreDto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;

public final class OrderDtos {
    private OrderDtos() {}

    /** Đặt hàng không cần đăng nhập: chỉ cần tên + SĐT (+ địa chỉ nếu giao tận nơi). */
    public record PlaceOrder(
            @NotBlank String cartId,
            @NotBlank(message = "Vui lòng nhập tên người nhận") @Size(max = 100) String recipientName,
            @NotBlank(message = "Vui lòng nhập số điện thoại")
            @Pattern(regexp = "^0\\d{9}$", message = "Số điện thoại gồm 10 số, bắt đầu bằng 0") String phone,
            @Size(max = 255) String address,
            @NotNull PaymentMethod paymentMethod) {}

    public record OrderLine(Long productId, String productName, int volumeMl, int unitPrice, int quantity, int lineTotal) {}

    public record StatusStep(String status, String label, boolean done, boolean current, LocalDateTime at) {}

    public record OrderDto(String code, String status, String statusLabel, DeliveryMode deliveryMode,
                           StoreDto store, String recipientName, String phoneMasked, String address,
                           PaymentMethod paymentMethod, boolean paid,
                           int subtotal, int discount, int fee, int total, String voucherCode,
                           String pickupCode, LocalDateTime holdUntil, LocalDateTime createdAt,
                           List<OrderLine> items, List<StatusStep> timeline,
                           List<String> nextActions, String safetyNotice) {}
}
