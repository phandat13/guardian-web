package com.guardian.web.refill;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface RefillReminderRepository extends JpaRepository<RefillReminder, Long> {
    List<RefillReminder> findByCustomerIdOrderByRemindOnAsc(Long customerId);
    List<RefillReminder> findByEnabledTrueAndNotifiedAtIsNullAndRemindOnLessThanEqual(LocalDate date);
}
