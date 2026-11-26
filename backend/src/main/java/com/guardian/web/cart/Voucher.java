package com.guardian.web.cart;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "vouchers")
@Getter @Setter @NoArgsConstructor
public class Voucher {
    @Id
    private String code;
    private String title;
    private String description;
    @Column(name = "discount_amount")
    private int discountAmount;
    @Column(name = "min_subtotal")
    private int minSubtotal;
    @Column(name = "member_only")
    private boolean memberOnly;
    private boolean active;
}
