package com.guardian.web.refill;

import com.guardian.web.auth.CurrentCustomer;
import com.guardian.web.auth.Customer;
import com.guardian.web.refill.RefillDtos.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/refill")
@RequiredArgsConstructor
public class RefillController {

    private final RefillService refillService;

    /** Ước tính ngày mua lại – ai cũng dùng được, không lưu gì. */
    @PostMapping("/estimate")
    public Estimate estimate(@Valid @RequestBody RefillInput in) {
        return refillService.estimate(in);
    }

    @GetMapping("/reminders")
    public List<ReminderDto> list(@CurrentCustomer Customer customer) {
        return refillService.list(customer);
    }

    @PostMapping("/reminders")
    @ResponseStatus(HttpStatus.CREATED)
    public ReminderDto create(@CurrentCustomer Customer customer, @Valid @RequestBody RefillInput in) {
        return refillService.create(customer, in);
    }

    @PatchMapping("/reminders/{id}")
    public ReminderDto toggle(@CurrentCustomer Customer customer, @PathVariable Long id, @Valid @RequestBody Toggle t) {
        return refillService.toggle(customer, id, t.enabled());
    }

    @DeleteMapping("/reminders/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@CurrentCustomer Customer customer, @PathVariable Long id) {
        refillService.delete(customer, id);
    }
}
