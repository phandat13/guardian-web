package com.guardian.web.order;

import com.guardian.web.catalog.Product;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "order_items")
@Getter @Setter @NoArgsConstructor
public class OrderItem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id")
    private CustomerOrder order;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id")
    private Product product;

    /** Lưu lại tên + giá tại thời điểm mua (giá sau này có thể đổi). */
    @Column(name = "product_name")
    private String productName;
    @Column(name = "volume_ml")
    private int volumeMl;
    @Column(name = "unit_price")
    private int unitPrice;
    private int quantity;
}
