package com.guardian.web.routine;

import com.guardian.web.auth.CurrentCustomer;
import com.guardian.web.auth.Customer;
import com.guardian.web.routine.RoutineDtos.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/routine")
@RequiredArgsConstructor
public class RoutineController {

    private final RoutineService routineService;

    /** Khách vãng lai nhận khung routine trống; thành viên nhận routine đã lưu. */
    @GetMapping
    public RoutineDto get(@CurrentCustomer(required = false) Customer customer) {
        return routineService.get(customer);
    }

    @PutMapping
    public RoutineDto save(@CurrentCustomer Customer customer, @Valid @RequestBody SaveRoutine req) {
        return routineService.save(customer, req);
    }

    @DeleteMapping
    public void clear(@CurrentCustomer Customer customer) {
        routineService.clear(customer);
    }
}
