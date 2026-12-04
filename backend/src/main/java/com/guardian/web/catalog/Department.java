package com.guardian.web.catalog;

/** Ngành hàng đúng theo menu trên website Guardian. slug dùng cho đường dẫn FE: /c/{slug}. */
public enum Department {
    FACE("cham-soc-da-mat", "Chăm Sóc Da Mặt"),
    MAKEUP("trang-diem", "Trang Điểm"),
    BODY("cham-soc-co-the", "Chăm Sóc Cơ Thể"),
    HEALTH("cham-soc-suc-khoe", "Chăm Sóc Sức Khỏe"),
    HAIR("cham-soc-toc", "Chăm Sóc Tóc"),
    MOM_BABY("me-va-be", "Mẹ Và Bé"),
    MEN("goc-nam-gioi", "Góc Nam Giới");

    private final String slug;
    private final String label;

    Department(String slug, String label) { this.slug = slug; this.label = label; }
    public String getSlug() { return slug; }
    public String getLabel() { return label; }
}
