package com.guardian.web.order;

import com.guardian.web.auth.Customer;
import com.guardian.web.cart.DeliveryMode;
import com.guardian.web.catalog.Store;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Đặt tên CustomerOrder vì "Order" trùng từ khóa SQL; bảng vẫn là "orders". */
@Entity
@Table(name = "orders")
@Getter @Setter @NoArgsConstructor
public class CustomerOrder {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String code;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "customer_id")
    private Customer customer;

    @Enumerated(EnumType.STRING)
    @Column(name = "delivery_mode")
    private DeliveryMode deliveryMode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "store_id")
    private Store store;

    @Column(name = "recipient_name")
    private String recipientName;
    private String phone;
    private String address;
    private String email;

    /** Người nhận thay (đọc mã nhận hàng tại quầy). */
    @Column(name = "pickup_person_name")
    private String pickupPersonName;
    @Column(name = "pickup_person_phone")
    private String pickupPersonPhone;

    /** Khác null = sản phẩm bị hết trong lúc soạn, đang chờ khách chọn phương án. */
    @Column(name = "issue_product_id")
    private Long issueProductId;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method")
    private PaymentMethod paymentMethod;
    @Enumerated(EnumType.STRING)
    @Column(name = "payment_channel")
    private PaymentChannel paymentChannel;
    private boolean paid;

    private int subtotal;
    private int discount;
    private int fee;
    private int total;

    @Column(name = "voucher_code")
    private String voucherCode;

    @Enumerated(EnumType.STRING)
    private OrderStatus status;

    @Column(name = "pickup_code")
    private String pickupCode;

    @Column(name = "hold_until")
    private LocalDateTime holdUntil;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    private List<OrderItem> items = new ArrayList<>();

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    private List<OrderStatusHistory> history = new ArrayList<>();
}
