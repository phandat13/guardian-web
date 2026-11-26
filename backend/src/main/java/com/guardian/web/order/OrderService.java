package com.guardian.web.order;

import com.guardian.web.auth.Customer;
import com.guardian.web.auth.CustomerRepository;
import com.guardian.web.cart.*;
import com.guardian.web.catalog.CatalogMapper;
import com.guardian.web.catalog.Inventory;
import com.guardian.web.catalog.InventoryRepository;
import com.guardian.web.common.ApiException;
import com.guardian.web.order.OrderDtos.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional
public class OrderService {

    public static final String SAFETY_NOTICE = "Guardian không yêu cầu chuyển khoản qua điện thoại.";

    private final OrderRepository orderRepo;
    private final CartService cartService;
    private final CartRepository cartRepo;
    private final InventoryRepository inventoryRepo;
    private final CustomerRepository customerRepo;
    private final SecureRandom random = new SecureRandom();

    @Value("${app.pickup-hold-hour:20}")
    private int holdHour;

    /** Luồng trạng thái: nhận tại quầy và giao tận nơi đi theo 2 nhánh khác nhau. */
    private static final List<OrderStatus> PICKUP_FLOW =
            List.of(OrderStatus.RECEIVED, OrderStatus.PREPARING, OrderStatus.READY_FOR_PICKUP, OrderStatus.COMPLETED);
    private static final List<OrderStatus> DELIVERY_FLOW =
            List.of(OrderStatus.RECEIVED, OrderStatus.PREPARING, OrderStatus.SHIPPING, OrderStatus.COMPLETED);

    public OrderDto place(PlaceOrder req, Customer customer) {
        Cart cart = cartService.load(req.cartId());
        if (cart.getItems().isEmpty()) throw ApiException.badRequest("CART_EMPTY", "Giỏ đang trống");

        boolean pickup = cart.getDeliveryMode() == DeliveryMode.PICKUP;
        if (pickup && cart.getStore() == null)
            throw ApiException.badRequest("STORE_REQUIRED", "Vui lòng chọn cửa hàng nhận");
        if (!pickup && (req.address() == null || req.address().isBlank()))
            throw ApiException.badRequest("ADDRESS_REQUIRED", "Vui lòng nhập địa chỉ giao hàng");
        if (pickup && req.paymentMethod() == PaymentMethod.COD)
            throw ApiException.badRequest("PAYMENT_INVALID", "Nhận tại cửa hàng: chọn trả tại quầy hoặc thanh toán online");
        if (!pickup && req.paymentMethod() == PaymentMethod.PAY_AT_STORE)
            throw ApiException.badRequest("PAYMENT_INVALID", "Giao tận nơi: chọn COD hoặc thanh toán online");

        // Click & Collect: kiểm tra + giữ hàng tại cửa hàng (khóa dòng tồn kho)
        if (pickup) {
            for (CartItem item : cart.getItems()) {
                Inventory inv = inventoryRepo.findForUpdate(cart.getStore().getId(), item.getProduct().getId())
                        .orElse(null);
                if (inv == null || inv.getQuantity() < item.getQuantity()) {
                    throw new ApiException(HttpStatus.CONFLICT, "OUT_OF_STOCK",
                            "Cửa hàng không còn đủ \"" + item.getProduct().getName()
                                    + "\". Hãy đổi cửa hàng, giảm số lượng hoặc chọn giao tận nơi.");
                }
                inv.setQuantity(inv.getQuantity() - item.getQuantity());
            }
        }

        CartService.Pricing pricing = cartService.price(cart);

        CustomerOrder order = new CustomerOrder();
        order.setCode(newCode());
        Customer owner = customer != null ? customer : cart.getCustomer();
        if (owner != null) order.setCustomer(customerRepo.getReferenceById(owner.getId()));
        order.setDeliveryMode(cart.getDeliveryMode());
        order.setStore(pickup ? cart.getStore() : null);
        order.setRecipientName(req.recipientName().trim());
        order.setPhone(req.phone());
        order.setAddress(pickup ? null : req.address().trim());
        order.setPaymentMethod(req.paymentMethod());
        order.setPaid(req.paymentMethod() == PaymentMethod.ONLINE_MOCK); // giả lập: online luôn thành công
        order.setSubtotal(pricing.subtotal());
        order.setDiscount(pricing.discount());
        order.setFee(pricing.fee());
        order.setTotal(pricing.total());
        order.setVoucherCode(pricing.appliedVoucher() == null ? null : pricing.appliedVoucher().getCode());
        order.setCreatedAt(LocalDateTime.now());

        for (CartItem ci : cart.getItems()) {
            OrderItem oi = new OrderItem();
            oi.setOrder(order);
            oi.setProduct(ci.getProduct());
            oi.setProductName(ci.getProduct().getBrand() + " " + ci.getProduct().getName());
            oi.setVolumeMl(ci.getProduct().getVolumeMl());
            oi.setUnitPrice(ci.getProduct().getPrice());
            oi.setQuantity(ci.getQuantity());
            order.getItems().add(oi);
        }
        changeStatus(order, OrderStatus.RECEIVED, "Guardian đã tiếp nhận đơn hàng");
        orderRepo.save(order);

        // Đặt xong -> làm trống giỏ (giữ cart id để khách tiếp tục mua)
        cart.getItems().clear();
        cart.setVoucher(null);
        cart.setUpdatedAt(LocalDateTime.now());
        cartRepo.save(cart);

        return toDto(order);
    }

    /** Khách vãng lai tra cứu đơn bằng mã đơn + SĐT; thành viên xem đơn của mình. */
    @Transactional(readOnly = true)
    public OrderDto track(String code, String phone, Customer customer) {
        CustomerOrder order = orderRepo.findByCode(code).orElseThrow(() -> ApiException.notFound("Đơn hàng"));
        boolean owner = customer != null && order.getCustomer() != null
                && order.getCustomer().getId().equals(customer.getId());
        if (!owner && (phone == null || !phone.equals(order.getPhone()))) {
            throw ApiException.notFound("Đơn hàng");
        }
        return toDto(order);
    }

    @Transactional(readOnly = true)
    public List<OrderDto> myOrders(Customer customer) {
        return orderRepo.findByCustomerIdOrderByCreatedAtDesc(customer.getId()).stream().map(this::toDto).toList();
    }

    /**
     * Dùng cho nhân viên cửa hàng (demo): chuyển đơn sang bước kế tiếp.
     * Khi tới READY_FOR_PICKUP mới sinh mã nhận + hạn giữ hàng -> chỉ lúc này mới báo khách đến.
     */
    public OrderDto advance(String code) {
        CustomerOrder order = orderRepo.findByCode(code).orElseThrow(() -> ApiException.notFound("Đơn hàng"));
        List<OrderStatus> flow = order.getDeliveryMode() == DeliveryMode.PICKUP ? PICKUP_FLOW : DELIVERY_FLOW;
        int idx = flow.indexOf(order.getStatus());
        if (idx < 0 || idx == flow.size() - 1)
            throw ApiException.badRequest("STATUS_FINAL", "Đơn đã ở trạng thái cuối");
        OrderStatus next = flow.get(idx + 1);

        if (next == OrderStatus.READY_FOR_PICKUP) {
            order.setPickupCode("CAM-" + String.format("%04d", random.nextInt(10_000)));
            order.setHoldUntil(LocalDate.now().plusDays(1).atTime(holdHour, 0));
            changeStatus(order, next, "Đơn đã sẵn sàng. Mang mã nhận đến quầy.");
        } else if (next == OrderStatus.COMPLETED) {
            order.setPaid(true);
            changeStatus(order, next, "Khách đã nhận hàng");
        } else {
            changeStatus(order, next, null);
        }
        return toDto(order);
    }

    public OrderDto cancel(String code, String phone, Customer customer) {
        CustomerOrder order = orderRepo.findByCode(code).orElseThrow(() -> ApiException.notFound("Đơn hàng"));
        boolean owner = customer != null && order.getCustomer() != null
                && order.getCustomer().getId().equals(customer.getId());
        if (!owner && (phone == null || !phone.equals(order.getPhone()))) throw ApiException.notFound("Đơn hàng");
        if (order.getStatus() == OrderStatus.COMPLETED || order.getStatus() == OrderStatus.CANCELLED)
            throw ApiException.badRequest("CANNOT_CANCEL", "Đơn không thể hủy ở trạng thái hiện tại");

        // Trả hàng đã giữ về kho cửa hàng
        if (order.getDeliveryMode() == DeliveryMode.PICKUP && order.getStore() != null) {
            for (OrderItem oi : order.getItems()) {
                inventoryRepo.findForUpdate(order.getStore().getId(), oi.getProduct().getId())
                        .ifPresent(inv -> inv.setQuantity(inv.getQuantity() + oi.getQuantity()));
            }
        }
        changeStatus(order, OrderStatus.CANCELLED, "Đơn đã được hủy");
        return toDto(order);
    }

    // ----------------------------------------------------------------

    private void changeStatus(CustomerOrder order, OrderStatus status, String note) {
        order.setStatus(status);
        OrderStatusHistory h = new OrderStatusHistory();
        h.setOrder(order);
        h.setStatus(status);
        h.setNote(note);
        h.setCreatedAt(LocalDateTime.now());
        order.getHistory().add(h);
    }

    private String newCode() {
        String date = LocalDate.now().format(DateTimeFormatter.ofPattern("yyMMdd"));
        String code;
        do {
            code = "GDN-" + date + "-" + String.format("%04d", random.nextInt(10_000));
        } while (orderRepo.existsByCode(code));
        return code;
    }

    private OrderDto toDto(CustomerOrder o) {
        boolean pickup = o.getDeliveryMode() == DeliveryMode.PICKUP;
        List<OrderStatus> flow = pickup ? PICKUP_FLOW : DELIVERY_FLOW;

        Map<OrderStatus, LocalDateTime> reachedAt = new EnumMap<>(OrderStatus.class);
        o.getHistory().forEach(h -> reachedAt.putIfAbsent(h.getStatus(), h.getCreatedAt()));

        List<StatusStep> timeline = new ArrayList<>();
        if (o.getStatus() == OrderStatus.CANCELLED) {
            timeline.add(new StatusStep(OrderStatus.RECEIVED.name(), OrderStatus.RECEIVED.getLabel(), true, false,
                    reachedAt.get(OrderStatus.RECEIVED)));
            timeline.add(new StatusStep(OrderStatus.CANCELLED.name(), OrderStatus.CANCELLED.getLabel(), true, true,
                    reachedAt.get(OrderStatus.CANCELLED)));
        } else {
            int currentIdx = flow.indexOf(o.getStatus());
            for (int i = 0; i < flow.size(); i++) {
                OrderStatus s = flow.get(i);
                timeline.add(new StatusStep(s.name(), s.getLabel(), i <= currentIdx, i == currentIdx, reachedAt.get(s)));
            }
        }

        List<String> actions = new ArrayList<>();
        if (o.getStatus() != OrderStatus.COMPLETED && o.getStatus() != OrderStatus.CANCELLED) {
            actions.add("ADVANCE_DEMO");
            actions.add("CANCEL");
        }

        String phone = o.getPhone();
        String masked = phone.length() >= 7 ? phone.substring(0, 3) + "****" + phone.substring(phone.length() - 3) : phone;

        return new OrderDto(o.getCode(), o.getStatus().name(), o.getStatus().getLabel(), o.getDeliveryMode(),
                o.getStore() == null ? null : CatalogMapper.toStore(o.getStore()),
                o.getRecipientName(), masked, o.getAddress(), o.getPaymentMethod(), o.isPaid(),
                o.getSubtotal(), o.getDiscount(), o.getFee(), o.getTotal(), o.getVoucherCode(),
                // Mã nhận CHỈ hiện khi đơn đã sẵn sàng
                o.getStatus() == OrderStatus.READY_FOR_PICKUP ? o.getPickupCode() : null,
                o.getStatus() == OrderStatus.READY_FOR_PICKUP ? o.getHoldUntil() : null,
                o.getCreatedAt(),
                o.getItems().stream().map(i -> new OrderLine(i.getProduct().getId(), i.getProductName(),
                        i.getVolumeMl(), i.getUnitPrice(), i.getQuantity(), i.getUnitPrice() * i.getQuantity())).toList(),
                timeline, actions, SAFETY_NOTICE);
    }
}
