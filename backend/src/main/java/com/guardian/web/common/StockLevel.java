package com.guardian.web.common;

/**
 * Tài liệu đề xuất chỉ hiển thị 3 mức tồn (không hiện số lượng chính xác)
 * để sai lệch tồn kho không biến thành chuyến đi uổng.
 */
public enum StockLevel {
    IN_STOCK("Còn hàng"),
    LOW_STOCK("Sắp hết hàng"),
    OUT_OF_STOCK("Hết hàng");

    public static final int LOW_THRESHOLD = 3;
    private final String label;

    StockLevel(String label) { this.label = label; }
    public String getLabel() { return label; }

    public static StockLevel of(int quantity) {
        if (quantity <= 0) return OUT_OF_STOCK;
        if (quantity <= LOW_THRESHOLD) return LOW_STOCK;
        return IN_STOCK;
    }
}
