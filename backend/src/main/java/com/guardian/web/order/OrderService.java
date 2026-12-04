package com.guardian.web.order;

import org.springframework.data.domain.Sort;
import com.guardian.web.catalog.CatalogDtos.StoreDto;
import com.guardian.web.catalog.StoreRepository;
import com.guardian.web.catalog.Store;
import com.guardian.web.catalog.ProductService;
import com.guardian.web.catalog.ProductRepository;
import com.guardian.web.catalog.Product;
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
    private final ProductRepository productRepo;
    private final StoreRepository storeRepo;
    private final VoucherRepository voucherRepo;
    private final ProductService productService;
    private final SecureRandom random = new SecureRandom();

    @Value("${app.pickup-hold-hour:20}")
    private int holdHour;

    @Value("${app.shipping-fee:0}")
    private int shippingFee;

    /** Luồng trạng thái: nhận tại quầy và giao tận nơi đi theo 2 nhánh khác nhau. */
    private static final List<OrderStatus> PICKUP_FLOW =
            List.of(OrderStatus.RECEIVED, OrderStatus.PREPARING, OrderStatus.READY_FOR_PICKUP, OrderStatus.COMPLETED);
    private static final List<OrderStatus> DELIVERY_FLOW =
            List.of(OrderStatus.RECEIVED, OrderStatus.PREPARING, OrderStatus.SHIPPING, OrderStatus.COMPLETED);

    public OrderDto place(PlaceOrder req, Customer customer) {
        Cart cart = cartService.loadForUpdate(req.cartId());
        if (cart.getItems().isEmpty()) throw ApiException.badRequest("CART_EMPTY", "Giỏ đang trống");
        if (cart.getItems().stream().anyMatch(item -> !item.getProduct().isActive()))
            throw ApiException.badRequest("PRODUCT_RETIRED", "Vui lòng xóa sản phẩm đã gỡ khỏi giỏ trước khi thanh toán.");

        boolean pickup = cart.getDeliveryMode() == DeliveryMode.PICKUP;
        if (pickup && cart.getStore() == null)
            throw ApiException.badRequest("STORE_REQUIRED", "Vui lòng chọn cửa hàng nhận");
        if (!pickup && (req.address() == null || req.address().isBlank()))
            throw ApiException.badRequest("ADDRESS_REQUIRED", "Vui lòng nhập địa chỉ giao hàng");
        if (pickup && req.paymentMethod() == PaymentMethod.COD)
            throw ApiException.badRequest("PAYMENT_INVALID", "Nhận tại cửa hàng: chọn trả tại quầy hoặc thanh toán online");
        if (!pickup && req.paymentMethod() == PaymentMethod.PAY_AT_STORE)
            throw ApiException.badRequest("PAYMENT_INVALID", "Giao tận nơi: chọn COD hoặc thanh toán online");

        CartService.Pricing pricing = cartService.price(cart);
        boolean online = req.paymentMethod() == PaymentMethod.ONLINE_MOCK;
        if (online) {
            if (req.paymentChannel() == null || !"123456".equals(req.demoConfirmation()))
                throw ApiException.badRequest("PAYMENT_CONFIRMATION", "Vui lòng xác nhận tại cổng thanh toán mô phỏng.");
            if (!Objects.equals(req.expectedTotal(), pricing.total()))
                throw ApiException.badRequest("PAYMENT_TOTAL_CHANGED", "Tổng tiền đã thay đổi. Vui lòng kiểm tra và xác nhận lại.");
        }

        // Click & Collect: kiểm tra + giữ hàng tại cửa hàng (khóa dòng tồn kho)
        if (pickup) {
            for (CartItem item : cart.getItems().stream().sorted(Comparator.comparing(i -> i.getProduct().getId())).toList()) {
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
        order.setEmail(blankToNull(req.email()));
        order.setPickupPersonName(pickup ? blankToNull(req.pickupPersonName()) : null);
        order.setPickupPersonPhone(pickup ? blankToNull(req.pickupPersonPhone()) : null);
        order.setPaymentChannel(online ? req.paymentChannel() : null);
        order.setPaid(online);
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
            boolean member = cart.getCustomer() != null && cart.getCustomer().isMember();
            oi.setUnitPrice(ci.getProduct().priceFor(member));
            oi.setQuantity(ci.getQuantity());
            order.getItems().add(oi);
        }
        changeStatus(order, OrderStatus.RECEIVED, online ? "Đã xác nhận thanh toán mô phỏng" : "Guardian đã tiếp nhận đơn hàng");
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
        CustomerOrder order = orderRepo.findForUpdate(code).orElseThrow(() -> ApiException.notFound("Đơn hàng"));
        if (order.getIssueProductId() != null)
            throw ApiException.badRequest("ISSUE_PENDING", "Đơn đang chờ khách chọn phương án cho sản phẩm hết hàng");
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
        CustomerOrder order = orderRepo.findForUpdate(code).orElseThrow(() -> ApiException.notFound("Đơn hàng"));
        boolean owner = customer != null && order.getCustomer() != null
                && order.getCustomer().getId().equals(customer.getId());
        if (!owner && (phone == null || !phone.equals(order.getPhone()))) throw ApiException.notFound("Đơn hàng");
        if (order.getStatus() == OrderStatus.COMPLETED || order.getStatus() == OrderStatus.CANCELLED)
            throw ApiException.badRequest("CANNOT_CANCEL", "Đơn không thể hủy ở trạng thái hiện tại");

        // Trả hàng đã giữ về kho cửa hàng
        releaseStock(order);
        order.setIssueProductId(null);
        changeStatus(order, OrderStatus.CANCELLED, "Đơn đã được hủy");
        return toDto(order);
    }

    // ---------------- Hết hàng trong lúc soạn ----------------

    /** DEMO cho nhân viên: báo một món bị thiếu khi soạn đơn nhận tại cửa hàng. */
    public OrderDto reportShortage(String code, Long productId) {
        CustomerOrder order = orderRepo.findForUpdate(code).orElseThrow(() -> ApiException.notFound("Đơn hàng"));
        if (order.getDeliveryMode() != DeliveryMode.PICKUP
                || (order.getStatus() != OrderStatus.RECEIVED && order.getStatus() != OrderStatus.PREPARING))
            throw ApiException.badRequest("ISSUE_NOT_ALLOWED", "Chỉ báo thiếu hàng khi đơn nhận tại cửa hàng đang được soạn");
        if (order.getIssueProductId() != null)
            throw ApiException.badRequest("ISSUE_PENDING", "Đơn đang có một sản phẩm chờ xử lý");
        OrderItem item = order.getItems().stream()
                .filter(i -> productId == null || i.getProduct().getId().equals(productId))
                .findFirst().orElseThrow(() -> ApiException.notFound("Sản phẩm trong đơn"));
        order.setIssueProductId(item.getProduct().getId());
        // Kệ thực tế đã hết -> cập nhật tồn về 0, không bán tiếp
        inventoryRepo.findForUpdate(order.getStore().getId(), item.getProduct().getId()).ifPresent(inv -> inv.setQuantity(0));
        changeStatus(order, OrderStatus.PREPARING, "Hết hàng khi soạn: " + item.getProductName() + ". Chờ khách chọn phương án.");
        return toDto(order);
    }

    /** Khách chọn phương án; chỉ xác nhận sau khi giữ được hàng. */
    public OrderDto resolveIssue(String code, String phone, Customer customer, ResolveIssue req) {
        CustomerOrder order = orderRepo.findForUpdate(code).orElseThrow(() -> ApiException.notFound("Đơn hàng"));
        requireAccess(order, phone, customer);
        Long missingId = order.getIssueProductId();
        if (missingId == null) throw ApiException.badRequest("NO_ISSUE", "Đơn không có sản phẩm cần xử lý");

        String note;
        switch (req.action()) {
            case CHANGE_STORE -> {
                if (req.storeId() == null || req.storeId().equals(order.getStore().getId()))
                    throw ApiException.badRequest("STORE_REQUIRED", "Vui lòng chọn cửa hàng khác");
                Store next = storeRepo.findById(req.storeId()).orElseThrow(() -> ApiException.notFound("Cửa hàng"));
                for (OrderItem i : order.getItems()) reserve(next.getId(), i.getProduct(), i.getQuantity());
                releaseStock(order);
                order.setStore(next);
                note = "Đổi điểm nhận sang " + next.getName();
            }
            case REPLACE_ITEM -> {
                if (req.newProductId() == null || req.newProductId().equals(missingId))
                    throw ApiException.badRequest("PRODUCT_REQUIRED", "Vui lòng chọn sản phẩm thay thế");
                Product next = productRepo.findById(req.newProductId()).filter(Product::isActive)
                        .orElseThrow(() -> ApiException.notFound("Sản phẩm"));
                OrderItem item = order.getItems().stream()
                        .filter(i -> i.getProduct().getId().equals(missingId)).findFirst().orElseThrow();
                reserve(order.getStore().getId(), next, item.getQuantity());
                boolean member = order.getCustomer() != null && order.getCustomer().isMember();
                item.setProduct(next);
                item.setProductName(next.getBrand() + " " + next.getName());
                item.setVolumeMl(next.getVolumeMl());
                item.setUnitPrice(next.priceFor(member));
                reprice(order);
                note = "Đổi sang " + item.getProductName();
            }
            case DELIVERY -> {
                if (req.address() == null || req.address().isBlank())
                    throw ApiException.badRequest("ADDRESS_REQUIRED", "Vui lòng nhập địa chỉ giao hàng");
                releaseStock(order);
                order.setDeliveryMode(DeliveryMode.DELIVERY);
                order.setStore(null);
                order.setAddress(req.address().trim());
                if (order.getPaymentMethod() == PaymentMethod.PAY_AT_STORE) order.setPaymentMethod(PaymentMethod.COD);
                order.setFee(shippingFee);
                order.setTotal(order.getSubtotal() - order.getDiscount() + order.getFee());
                note = "Chuyển sang giao tận nơi";
            }
            default -> throw ApiException.badRequest("BAD_ACTION", "Phương án không hợp lệ");
        }
        order.setIssueProductId(null);
        changeStatus(order, OrderStatus.PREPARING, note);
        return toDto(order);
    }

    private void reserve(Long storeId, Product product, int quantity) {
        Inventory inv = inventoryRepo.findForUpdate(storeId, product.getId()).orElse(null);
        if (inv == null || inv.getQuantity() < quantity)
            throw new ApiException(HttpStatus.CONFLICT, "OUT_OF_STOCK",
                    "Cửa hàng không còn đủ \"" + product.getName() + "\"");
        inv.setQuantity(inv.getQuantity() - quantity);
    }

    /** Trả hàng đã giữ về kho; món đã báo thiếu thì không cộng lại. */
    private void releaseStock(CustomerOrder order) {
        if (order.getDeliveryMode() != DeliveryMode.PICKUP || order.getStore() == null) return;
        for (OrderItem oi : order.getItems().stream().sorted(Comparator.comparing(i -> i.getProduct().getId())).toList()) {
            if (oi.getProduct().getId().equals(order.getIssueProductId())) continue;
            inventoryRepo.findForUpdate(order.getStore().getId(), oi.getProduct().getId())
                    .ifPresent(inv -> inv.setQuantity(inv.getQuantity() + oi.getQuantity()));
        }
    }

    private void reprice(CustomerOrder order) {
        int subtotal = order.getItems().stream().mapToInt(i -> i.getUnitPrice() * i.getQuantity()).sum();
        int discount = order.getVoucherCode() == null ? 0 : voucherRepo.findById(order.getVoucherCode())
                .filter(v -> subtotal >= v.getMinSubtotal())
                .map(v -> Math.min(v.getDiscountAmount(), subtotal)).orElse(0);
        order.setSubtotal(subtotal);
        order.setDiscount(discount);
        order.setTotal(subtotal - discount + order.getFee());
    }

    private void requireAccess(CustomerOrder order, String phone, Customer customer) {
        boolean owner = customer != null && order.getCustomer() != null
                && order.getCustomer().getId().equals(customer.getId());
        if (!owner && (phone == null || !phone.equals(order.getPhone()))) throw ApiException.notFound("Đơn hàng");
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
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
            for (OrderStatus step : flow) {
                if (reachedAt.containsKey(step))
                    timeline.add(new StatusStep(step.name(), step.getLabel(), true, false, reachedAt.get(step)));
            }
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
            if (pickup && o.getIssueProductId() == null
                    && (o.getStatus() == OrderStatus.RECEIVED || o.getStatus() == OrderStatus.PREPARING)) {
                actions.add("SHORTAGE_DEMO");
            }
        }

        String phone = o.getPhone();
        String masked = phone.length() >= 7 ? phone.substring(0, 3) + "****" + phone.substring(phone.length() - 3) : phone;

        // Chỉ nhắn khách đến cửa hàng khi đơn đã Sẵn sàng nhận
        String notification = o.getIssueProductId() != null
                ? "Một sản phẩm vừa hết hàng. Vui lòng chọn phương án trước khi chúng tôi tiếp tục."
                : o.getStatus() == OrderStatus.READY_FOR_PICKUP
                ? "Đơn đã sẵn sàng. Bạn có thể đến cửa hàng nhận."
                : null;

        return new OrderDto(o.getCode(), o.getStatus().name(), o.getStatus().getLabel(), o.getDeliveryMode(),
                o.getStore() == null ? null : CatalogMapper.toStore(o.getStore()),
                o.getRecipientName(), masked, o.getAddress(), o.getPickupPersonName(), o.getPaymentMethod(), o.getPaymentChannel(), o.isPaid(),
                o.getSubtotal(), o.getDiscount(), o.getFee(), o.getTotal(), o.getVoucherCode(),
                // Mã nhận CHỈ hiện khi đơn đã sẵn sàng
                o.getStatus() == OrderStatus.READY_FOR_PICKUP ? o.getPickupCode() : null,
                o.getStatus() == OrderStatus.READY_FOR_PICKUP ? o.getHoldUntil() : null,
                o.getCreatedAt(),
                o.getItems().stream().map(i -> new OrderLine(i.getProduct().getId(), i.getProductName(),
                        i.getProduct().getSku(), i.getVolumeMl(), i.getProduct().getVolumeLabel(), i.getProduct().getBrand(),
                        i.getProduct().getCategory().name(), i.getProduct().getImageUrl(), i.getProduct().getTint(),
                        i.getUnitPrice(), i.getQuantity(), i.getUnitPrice() * i.getQuantity())).toList(),
                timeline, o.getHistory().stream().map(h -> new OrderEvent(h.getStatus().name(), h.getStatus().getLabel(),
                        h.getNote(), h.getCreatedAt())).toList(),
                actions, issueOf(o), notification, SAFETY_NOTICE);
    }

    private StockIssue issueOf(CustomerOrder o) {
        if (o.getIssueProductId() == null || o.getStore() == null) return null;
        OrderItem item = o.getItems().stream()
                .filter(i -> i.getProduct().getId().equals(o.getIssueProductId())).findFirst().orElse(null);
        if (item == null) return null;
        // Cửa hàng khác đủ hàng cho cả đơn
        List<StoreDto> others = storeRepo.findAll(Sort.by("id")).stream()
                .filter(s -> !s.getId().equals(o.getStore().getId()))
                .filter(s -> o.getItems().stream().allMatch(i -> quantity(s.getId(), i.getProduct().getId()) >= i.getQuantity()))
                .map(CatalogMapper::toStore)
                .toList();
        // Sản phẩm cùng nhóm còn đủ tại cửa hàng hiện tại, giá gần nhất
        List<Product> alternatives = productRepo
                .findByCategoryAndActiveTrueAndIdNot(item.getProduct().getCategory(), item.getProduct().getId()).stream()
                .filter(p -> quantity(o.getStore().getId(), p.getId()) >= item.getQuantity())
                .sorted(Comparator.comparingInt(p -> Math.abs(p.getPrice() - item.getUnitPrice())))
                .limit(3)
                .toList();
        return new StockIssue(item.getProduct().getId(), item.getProductName(), others,
                productService.toCards(alternatives, o.getStore().getId()));
    }

    private int quantity(Long storeId, Long productId) {
        return inventoryRepo.find(storeId, productId).map(Inventory::getQuantity).orElse(0);
    }
}
