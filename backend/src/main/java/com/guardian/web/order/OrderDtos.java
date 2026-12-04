package com.guardian.web.order;

import com.guardian.web.cart.DeliveryMode;
import com.guardian.web.catalog.CatalogDtos.ProductCard;
import com.guardian.web.catalog.CatalogDtos.StoreDto;
import jakarta.validation.constraints.*;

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
            @NotNull PaymentMethod paymentMethod,
            @Email(message = "Email chưa đúng định dạng") @Size(max = 254) String email,
            @Size(max = 100) String pickupPersonName,
            @Pattern(regexp = "^$|^0\\d{9}$", message = "Số điện thoại người nhận thay chưa đúng") String pickupPersonPhone,
            PaymentChannel paymentChannel, @Pattern(regexp = "^\\d{6}$") String demoConfirmation,
            @PositiveOrZero Integer expectedTotal) {}

    public record OrderLine(Long productId, String productName, String sku, int volumeMl, String volumeLabel,
                            String brand, String category, String imageUrl, String tint, int unitPrice, int quantity, int lineTotal) {}

    public record StatusStep(String status, String label, boolean done, boolean current, LocalDateTime at) {}

    public record OrderEvent(String status, String label, String note, LocalDateTime at) {}

    /** Hết hàng khi đang soạn: khách chọn đổi cửa hàng, đổi sản phẩm hoặc chuyển giao tận nơi. */
    public record StockIssue(Long productId, String productName, List<StoreDto> otherStores, List<ProductCard> alternatives) {}

    public record ResolveIssue(@NotNull Action action, Long storeId, Long newProductId, @Size(max = 255) String address) {
        public enum Action { CHANGE_STORE, REPLACE_ITEM, DELIVERY }
    }

    public record OrderDto(String code, String status, String statusLabel, DeliveryMode deliveryMode,
                           StoreDto store, String recipientName, String phoneMasked, String address,
                           String pickupPersonName,
                           PaymentMethod paymentMethod, PaymentChannel paymentChannel, boolean paid,
                           int subtotal, int discount, int fee, int total, String voucherCode,
                           String pickupCode, LocalDateTime holdUntil, LocalDateTime createdAt,
                           List<OrderLine> items, List<StatusStep> timeline, List<OrderEvent> events,
                           List<String> nextActions, StockIssue issue, String notification, String safetyNotice) {}
}
