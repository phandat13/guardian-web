package com.guardian.web.catalog;

public enum ProductCategory {
    CLEANSER("Làm sạch"),
    SERUM("Serum / Đặc trị"),
    MOISTURIZER("Dưỡng ẩm"),
    SUNSCREEN("Chống nắng"),
    BODY("Chăm sóc cơ thể");

    private final String label;
    ProductCategory(String label) { this.label = label; }
    public String getLabel() { return label; }
}
