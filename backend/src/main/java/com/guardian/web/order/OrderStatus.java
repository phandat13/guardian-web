package com.guardian.web.order;

public enum OrderStatus {
    RECEIVED("Đã nhận yêu cầu"),
    PREPARING("Cửa hàng đang soạn hàng"),
    READY_FOR_PICKUP("Sẵn sàng nhận tại quầy"),
    SHIPPING("Đang giao hàng"),
    COMPLETED("Hoàn tất"),
    CANCELLED("Đã hủy");

    private final String label;
    OrderStatus(String label) { this.label = label; }
    public String getLabel() { return label; }
}
