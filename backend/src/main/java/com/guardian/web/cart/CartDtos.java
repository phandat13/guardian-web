package com.guardian.web.cart;

import com.guardian.web.catalog.CatalogDtos.StoreDto;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public final class CartDtos {
    private CartDtos() {}

    public record AddItem(@NotNull Long productId, @Min(1) @Max(20) Integer quantity) {}

    public record UpdateQty(@NotNull @Min(0) @Max(20) Integer quantity) {}

    public record UpdateDelivery(@NotNull DeliveryMode mode, Long storeId) {}

    public record ApplyVoucher(@NotNull String code) {}

    public record CartLine(Long productId, String brand, String name, String volumeLabel, String imageUrl,
                           String tint, int unitPrice, int quantity, int lineTotal,
                           int availableAtStore, boolean enoughAtStore) {}

    /** Thông tin voucher kèm điều kiện, số tiền còn thiếu -> hiển thị rõ ngay trong giỏ. */
    public record VoucherInfo(String code, String title, String description, int discountAmount,
                              int minSubtotal, boolean memberOnly, boolean applied,
                              boolean eligible, int missingAmount, String message) {}

    public record CartDto(String id, List<CartLine> items, int itemCount,
                          DeliveryMode deliveryMode, StoreDto store, boolean storeCanFulfill,
                          boolean member, List<VoucherInfo> vouchers,
                          int subtotal, int discount, int fee, int total,
                          boolean canCheckout, String blockingReason) {}

    public record StoreFulfillment(StoreDto store, boolean canFulfill, List<String> missingItems) {}
}
