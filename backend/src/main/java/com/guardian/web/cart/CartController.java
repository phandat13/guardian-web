package com.guardian.web.cart;

import com.guardian.web.auth.CurrentCustomer;
import com.guardian.web.auth.Customer;
import com.guardian.web.cart.CartDtos.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/carts")
@RequiredArgsConstructor
public class CartController {

    private final CartService cartService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CartDto create(@CurrentCustomer(required = false) Customer customer) {
        return cartService.create(customer);
    }

    @GetMapping("/{cartId}")
    public CartDto get(@PathVariable String cartId) {
        return cartService.get(cartId);
    }

    @PostMapping("/{cartId}/items")
    public CartDto addItem(@PathVariable String cartId, @Valid @RequestBody AddItem req) {
        return cartService.addItem(cartId, req);
    }

    @PostMapping("/{cartId}/items/bulk")
    public CartDto addItems(@PathVariable String cartId, @Valid @RequestBody AddBulk req) {
        return cartService.addItems(cartId, req.productIds());
    }

    @PatchMapping("/{cartId}/items/{productId}")
    public CartDto updateQty(@PathVariable String cartId, @PathVariable Long productId,
                             @Valid @RequestBody UpdateQty req) {
        return cartService.updateQuantity(cartId, productId, req.quantity());
    }

    @DeleteMapping("/{cartId}/items/{productId}")
    public CartDto remove(@PathVariable String cartId, @PathVariable Long productId) {
        return cartService.updateQuantity(cartId, productId, 0);
    }

    @PutMapping("/{cartId}/delivery")
    public CartDto delivery(@PathVariable String cartId, @Valid @RequestBody UpdateDelivery req) {
        return cartService.updateDelivery(cartId, req);
    }

    @DeleteMapping("/{cartId}/store")
    public CartDto clearStore(@PathVariable String cartId) {
        return cartService.clearStore(cartId);
    }

    @PutMapping("/{cartId}/voucher")
    public CartDto applyVoucher(@PathVariable String cartId, @Valid @RequestBody ApplyVoucher req) {
        return cartService.applyVoucher(cartId, req.code());
    }

    @DeleteMapping("/{cartId}/voucher")
    public CartDto removeVoucher(@PathVariable String cartId) {
        return cartService.removeVoucher(cartId);
    }

    @GetMapping("/{cartId}/stores")
    public List<StoreFulfillment> stores(@PathVariable String cartId,
                                         @RequestParam(required = false) Double lat,
                                         @RequestParam(required = false) Double lng) {
        return cartService.storeFulfillment(cartId, lat, lng);
    }
}
