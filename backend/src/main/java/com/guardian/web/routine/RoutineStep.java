package com.guardian.web.routine;

import com.guardian.web.auth.Customer;
import com.guardian.web.catalog.Product;
import com.guardian.web.catalog.ProductCategory;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "routine_steps")
@Getter @Setter @NoArgsConstructor
public class RoutineStep {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id")
    private Customer customer;

    @Enumerated(EnumType.STRING)
    private RoutinePeriod period;

    @Column(name = "step_order")
    private int stepOrder;

    @Enumerated(EnumType.STRING)
    @Column(name = "step_category")
    private ProductCategory stepCategory;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_id")
    private Product product;
}
