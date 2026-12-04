package com.guardian.web.catalog;

import com.guardian.web.common.TextUtils;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;

import java.math.BigDecimal;
import java.util.LinkedHashSet;
import java.util.Set;

@Entity
@Table(name = "products")
@Getter @Setter @NoArgsConstructor
public class Product {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String sku;
    private String barcode;
    private String brand;
    private String name;

    @Enumerated(EnumType.STRING)
    private ProductCategory category;

    @Column(name = "product_type")
    private String productType;

    @Column(name = "volume_ml")
    private int volumeMl;

    @Column(name = "volume_label")
    private String volumeLabel;

    private int price;

    @Column(name = "image_url")
    private String imageUrl;

    @Column(name = "source_url")
    private String sourceUrl;

    @Column(name = "detail_source_url")
    private String detailSourceUrl;

    private String tint;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "key_ingredients", columnDefinition = "TEXT")
    private String keyIngredients;

    @Column(name = "usage_guide", columnDefinition = "TEXT")
    private String usageGuide;

    @Column(name = "storage_instructions", columnDefinition = "TEXT")
    private String storage;

    @Column(name = "usage_cautions", columnDefinition = "TEXT")
    private String cautions;

    @Column(name = "default_dose_ml", precision = 4, scale = 1)
    private BigDecimal defaultDoseMl;

    @Column(name = "default_times_per_day")
    private int defaultTimesPerDay;

    @Column(name = "search_text")
    private String searchText;

    private boolean active = true;

    @Column(name = "original_price")
    private Integer originalPrice;

    @Column(name = "member_price")
    private Integer memberPrice;

    @Column(columnDefinition = "TEXT")
    private String benefits;

    private String origin;

    @Column(name = "made_in")
    private String madeIn;

    @Column(name = "shelf_life")
    private String shelfLife;

    private String features;

    @Column(name = "variant_group")
    private String variantGroup;

    private boolean exclusive;
    private int popularity;

    public boolean hasLiquidVolume() {
        return volumeMl > 0 && volumeLabel.endsWith("ml");
    }

    /** % giảm so với giá niêm yết (0 nếu không giảm). */
    public int discountPercent() {
        if (originalPrice == null || originalPrice <= price) return 0;
        return (int) Math.round((originalPrice - price) * 100.0 / originalPrice);
    }

    /** Giá thực trả: thành viên Hội Cam được giá riêng nếu sản phẩm có. */
    public int priceFor(boolean member) {
        return member && memberPrice != null && memberPrice < price ? memberPrice : price;
    }

    @ManyToMany
    @JoinTable(name = "product_skin_types",
            joinColumns = @JoinColumn(name = "product_id"),
            inverseJoinColumns = @JoinColumn(name = "skin_type_code"))
    @BatchSize(size = 50)
    private Set<SkinType> skinTypes = new LinkedHashSet<>();

    @ManyToMany
    @JoinTable(name = "product_concerns",
            joinColumns = @JoinColumn(name = "product_id"),
            inverseJoinColumns = @JoinColumn(name = "concern_code"))
    @BatchSize(size = 50)
    private Set<Concern> concerns = new LinkedHashSet<>();

    public boolean hasSkinType(String code) {
        return skinTypes.stream().anyMatch(s -> s.getCode().equals(code));
    }

    public boolean hasConcern(String code) {
        return concerns.stream().anyMatch(c -> c.getCode().equals(code));
    }

    /** Tự cập nhật chuỗi tìm kiếm không dấu khi thêm/sửa sản phẩm qua JPA. */
    @PrePersist
    @PreUpdate
    void buildSearchText() {
        StringBuilder sb = new StringBuilder()
                .append(brand).append(' ').append(name).append(' ')
                .append(productType).append(' ').append(volumeLabel).append(' ')
                .append(category);
        skinTypes.forEach(s -> sb.append(' ').append(s.getName()));
        concerns.forEach(c -> sb.append(' ').append(c.getName()));
        this.searchText = TextUtils.fold(sb.toString());
    }
}
