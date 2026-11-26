package com.guardian.web.refill;

import com.guardian.web.catalog.CatalogDtos.ProductCard;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

public final class RefillDtos {
    private RefillDtos() {}

    /** Dùng chung cho "ước tính" (không cần đăng nhập) và "bật nhắc" (cần đăng nhập). */
    public record RefillInput(@NotNull Long productId,
                              @NotNull @DecimalMin("0.1") @DecimalMax("20.0") BigDecimal doseMl,
                              @NotNull @Min(1) @Max(5) Integer timesPerDay,
                              @NotNull @Min(0) @Max(30) Integer leadDays,
                              LocalDate startDate) {}

    public record Estimate(ProductCard product, int volumeMl, BigDecimal doseMl, int timesPerDay, int leadDays,
                           int daysOfUse, LocalDate startDate, LocalDate runOutOn, LocalDate remindOn, String note) {}

    public record ReminderDto(Long id, Estimate estimate, boolean enabled, boolean due) {}

    public record Toggle(@NotNull Boolean enabled) {}
}
