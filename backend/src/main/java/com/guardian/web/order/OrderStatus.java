package com.guardian.web.order;

public enum OrderStatus {
    RECEIVED("Đã tiếp nhận đơn"),
    PREPARING("Đang chuẩn bị hàng"),
    READY_FOR_PICKUP("Sẵn sàng nhận"),
    SHIPPING("Đang giao hàng"),
    COMPLETED("Hoàn tất"),
    CANCELLED("Đã hủy");

    private final String label;
    OrderStatus(String label) { this.label = label; }
    public String getLabel() { return label; }
}
