package com.guardian.web.cart;

import com.guardian.web.catalog.CatalogDtos.StoreDto;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class CartDtos {
    private CartDtos() {}

    public record AddItem(@NotNull Long productId, @Min(1) @Max(20) Integer quantity, DeliveryMode deliveryMode) {}

    public record UpdateQty(@NotNull @Min(0) @Max(20) Integer quantity) {}

    public record UpdateDelivery(@NotNull DeliveryMode mode, Long storeId) {}

    public record ApplyVoucher(@NotNull String code) {}

    public record AddBulk(@NotEmpty @Size(max = 10) List<@NotNull Long> productIds) {}

    /** unitPrice = giá thực tính (đã áp giá Hội Cam nếu là thành viên). listPrice = giá bán thường. */
    public record CartLine(Long productId, String sku, String brand, String name, String category, String volumeLabel, String imageUrl,
                           String tint, int unitPrice, int listPrice, Integer originalPrice, Integer memberPrice,
                           int quantity, int lineTotal, int availableAtStore, boolean enoughAtStore, boolean active,
                           List<String> gifts) {}

    /** Thông tin voucher kèm điều kiện, số tiền còn thiếu -> hiển thị rõ ngay trong giỏ. */
    public record VoucherInfo(String code, String title, String description, int discountAmount,
                              int minSubtotal, boolean memberOnly, boolean applied,
                              boolean eligible, int missingAmount, String message) {}

    /** memberSaving = số tiền tiết kiệm thêm nếu xác thực Hội Cam (0 nếu đã là thành viên). */
    public record CartDto(String id, List<CartLine> items, int itemCount,
                          DeliveryMode deliveryMode, StoreDto store, boolean storeCanFulfill,
                          boolean member, int memberSaving, List<VoucherInfo> vouchers,
                          int subtotal, int discount, int fee, int total,
                          boolean canCheckout, String blockingReason) {}

    public record StoreFulfillment(StoreDto store, boolean canFulfill, List<String> missingItems,
                                   String level, String label) {}
}
