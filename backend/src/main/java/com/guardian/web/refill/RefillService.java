package com.guardian.web.refill;

import com.guardian.web.auth.Customer;
import com.guardian.web.auth.CustomerRepository;
import com.guardian.web.catalog.Product;
import com.guardian.web.catalog.ProductCategory;
import com.guardian.web.catalog.ProductService;
import com.guardian.web.common.ApiException;
import com.guardian.web.refill.RefillDtos.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Smart Replenishment (bản đơn giản năm 1):
 *   số ngày dùng = dung tích / (ml mỗi lần × số lần mỗi ngày)
 *   ngày nhắc    = ngày bắt đầu + max(1, số ngày dùng − số ngày nhắc trước)
 * Khách tự chỉnh nhịp dùng và có thể tắt nhắc bất cứ lúc nào.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class RefillService {

    private final RefillReminderRepository reminderRepo;
    private final ProductService productService;
    private final CustomerRepository customerRepo;

    @Transactional(readOnly = true)
    public Estimate estimate(RefillInput in) {
        Product p = refillProduct(in.productId());
        LocalDate start = in.startDate() == null ? LocalDate.now() : in.startDate();
        return compute(p, in.doseMl(), in.timesPerDay(), in.leadDays(), start);
    }

    public ReminderDto create(Customer customer, RefillInput in) {
        Product p = refillProduct(in.productId());
        LocalDate start = in.startDate() == null ? LocalDate.now() : in.startDate();
        Estimate e = compute(p, in.doseMl(), in.timesPerDay(), in.leadDays(), start);

        RefillReminder r = new RefillReminder();
        r.setCustomer(customerRepo.getReferenceById(customer.getId()));
        r.setProduct(p);
        r.setVolumeMl(p.getVolumeMl());
        r.setDoseMl(in.doseMl());
        r.setTimesPerDay(in.timesPerDay());
        r.setLeadDays(in.leadDays());
        r.setStartDate(start);
        r.setRemindOn(e.remindOn());
        r.setEnabled(true);
        return toDto(reminderRepo.save(r));
    }

    @Transactional(readOnly = true)
    public List<ReminderDto> list(Customer customer) {
        return reminderRepo.findByCustomerIdOrderByRemindOnAsc(customer.getId()).stream()
                .filter(r -> r.getProduct().isActive()).map(this::toDto).toList();
    }

    public ReminderDto toggle(Customer customer, Long id, boolean enabled) {
        RefillReminder r = owned(customer, id);
        if (enabled) refillProduct(r.getProduct().getId());
        r.setEnabled(enabled);
        return toDto(r);
    }

    public void delete(Customer customer, Long id) {
        reminderRepo.delete(owned(customer, id));
    }

    /**
     * Chạy mỗi ngày 9:00 – tìm nhắc đến hạn và "gửi" thông báo.
     * Bản demo chỉ ghi log; thực tế gọi push notification / Zalo ZNS / SMS.
     */
    @Scheduled(cron = "0 0 9 * * *", zone = "Asia/Ho_Chi_Minh")
    public void sendDueReminders() {
        List<RefillReminder> due = reminderRepo.findByEnabledTrueAndNotifiedAtIsNullAndRemindOnLessThanEqual(LocalDate.now());
        for (RefillReminder r : due) {
            log.info("[THÔNG BÁO GIẢ LẬP] Gửi tới {}: {} có thể sắp hết – mua lại?",
                    r.getCustomer().getPhone(), r.getProduct().getName());
            r.setNotifiedAt(LocalDateTime.now());
        }
    }

    // ----------------------------------------------------------------

    private Product refillProduct(Long id) {
        Product p = productService.findActive(id);
        if (!p.hasLiquidVolume() || p.getCategory() == ProductCategory.SUPPLEMENT)
            throw ApiException.badRequest("VOLUME_UNAVAILABLE", "Chọn sản phẩm chăm sóc có dung tích theo ml để ước tính.");
        return p;
    }

    private Estimate compute(Product p, BigDecimal dose, int times, int lead, LocalDate start) {
        BigDecimal perDay = dose.multiply(BigDecimal.valueOf(times));
        int days = BigDecimal.valueOf(p.getVolumeMl()).divide(perDay, 0, RoundingMode.FLOOR).intValue();
        LocalDate runOut = start.plusDays(days);
        LocalDate remind = start.plusDays(Math.max(1, days - lead));
        return new Estimate(productService.toCards(List.of(p), null).get(0), p.getVolumeMl(), dose, times, lead,
                days, start, runOut, remind,
                "Chỉ là ước tính theo nhịp dùng bạn nhập, không khẳng định sản phẩm đã hết.");
    }

    private ReminderDto toDto(RefillReminder r) {
        Estimate e = compute(r.getProduct(), r.getDoseMl(), r.getTimesPerDay(), r.getLeadDays(), r.getStartDate());
        boolean due = r.isEnabled() && !r.getRemindOn().isAfter(LocalDate.now());
        return new ReminderDto(r.getId(), e, r.isEnabled(), due);
    }

    private RefillReminder owned(Customer customer, Long id) {
        RefillReminder r = reminderRepo.findById(id).orElseThrow(() -> ApiException.notFound("Lịch nhắc"));
        if (!r.getCustomer().getId().equals(customer.getId())) throw ApiException.notFound("Lịch nhắc");
        return r;
    }
}
