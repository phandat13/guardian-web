package com.guardian.web.refill;

import com.guardian.web.auth.Customer;
import com.guardian.web.catalog.Product;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "refill_reminders")
@Getter @Setter @NoArgsConstructor
public class RefillReminder {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id")
    private Customer customer;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id")
    private Product product;

    @Column(name = "volume_ml")
    private int volumeMl;
    @Column(name = "dose_ml", precision = 4, scale = 1)
    private BigDecimal doseMl;
    @Column(name = "times_per_day")
    private int timesPerDay;
    @Column(name = "lead_days")
    private int leadDays;
    @Column(name = "start_date")
    private LocalDate startDate;
    @Column(name = "remind_on")
    private LocalDate remindOn;
    private boolean enabled = true;
    @Column(name = "notified_at")
    private LocalDateTime notifiedAt;
}
