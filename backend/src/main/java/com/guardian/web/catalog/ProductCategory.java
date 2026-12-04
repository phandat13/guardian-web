package com.guardian.web.catalog;

public enum ProductCategory {
    MAKEUP_REMOVER("Tẩy trang", Department.FACE),
    CLEANSER("Rửa mặt", Department.FACE),
    TONER("Toner", Department.FACE),
    SERUM("Serum", Department.FACE),
    MOISTURIZER("Kem dưỡng", Department.FACE),
    SUNSCREEN("Chống nắng", Department.FACE),
    MASK("Mặt nạ", Department.FACE),
    FACE_MAKEUP("Trang điểm mặt", Department.MAKEUP),
    LIP("Son môi", Department.MAKEUP),
    EYE_MAKEUP("Trang điểm mắt", Department.MAKEUP),
    BODY("Chăm sóc cơ thể", Department.BODY),
    SUPPLEMENT("Thực phẩm bổ sung", Department.HEALTH),
    ORAL_CARE("Chăm sóc cá nhân", Department.HEALTH),
    SHAMPOO("Dầu gội", Department.HAIR),
    HAIR_TREATMENT("Dưỡng tóc", Department.HAIR),
    BABY_CARE("Mẹ và bé", Department.MOM_BABY),
    MEN_CARE("Chăm sóc nam", Department.MEN);

    private final String label;
    private final Department department;

    ProductCategory(String label, Department department) { this.label = label; this.department = department; }
    public String getLabel() { return label; }
    public Department getDepartment() { return department; }
}
