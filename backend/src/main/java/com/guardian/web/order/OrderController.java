package com.guardian.web.order;

import com.guardian.web.auth.CurrentCustomer;
import com.guardian.web.auth.Customer;
import com.guardian.web.order.OrderDtos.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrderDto place(@Valid @RequestBody PlaceOrder req, @CurrentCustomer(required = false) Customer customer) {
        return orderService.place(req, customer);
    }

    @GetMapping("/me")
    public List<OrderDto> mine(@CurrentCustomer Customer customer) {
        return orderService.myOrders(customer);
    }

    /** GET /api/orders/GDN-261126-0420?phone=0901234567 */
    @GetMapping("/{code}")
    public OrderDto track(@PathVariable String code, @RequestParam(required = false) String phone,
                          @CurrentCustomer(required = false) Customer customer) {
        return orderService.track(code, phone, customer);
    }

    /** DEMO cho nhân viên cửa hàng: đẩy đơn sang bước kế tiếp (thực tế cần trang quản trị + phân quyền). */
    @PostMapping("/{code}/advance")
    public OrderDto advance(@PathVariable String code) {
        return orderService.advance(code);
    }

    @PostMapping("/{code}/cancel")
    public OrderDto cancel(@PathVariable String code, @RequestParam(required = false) String phone,
                           @CurrentCustomer(required = false) Customer customer) {
        return orderService.cancel(code, phone, customer);
    }
}
