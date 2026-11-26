package com.guardian.web.cart;

import com.guardian.web.auth.Customer;
import com.guardian.web.auth.CustomerRepository;
import com.guardian.web.cart.CartDtos.*;
import com.guardian.web.catalog.*;
import com.guardian.web.common.ApiException;
import com.guardian.web.common.TextUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class CartService {

    private final CartRepository cartRepo;
    private final ProductRepository productRepo;
    private final StoreRepository storeRepo;
    private final InventoryRepository inventoryRepo;
    private final VoucherRepository voucherRepo;
    private final CustomerRepository customerRepo;

    @Value("${app.shipping-fee:19000}")
    private int shippingFee;

    // ---------------- Thao tác giỏ ----------------

    public CartDto create(Customer customer) {
        Cart cart = new Cart();
        cart.setId(UUID.randomUUID().toString());
        cart.setDeliveryMode(DeliveryMode.PICKUP);
        cart.setStore(storeRepo.findAll(Sort.by("id")).stream().findFirst().orElse(null));
        if (customer != null) cart.setCustomer(customerRepo.getReferenceById(customer.getId()));
        touch(cart);
        return toDto(cartRepo.save(cart));
    }

    @Transactional(readOnly = true)
    public CartDto get(String cartId) {
        return toDto(load(cartId));
    }

    public CartDto addItem(String cartId, AddItem req) {
        Cart cart = load(cartId);
        Product product = productRepo.findById(req.productId())
                .filter(Product::isActive)
                .orElseThrow(() -> ApiException.notFound("Sản phẩm"));
        int qty = req.quantity() == null ? 1 : req.quantity();
        cart.getItems().stream()
                .filter(i -> i.getProduct().getId().equals(product.getId()))
                .findFirst()
                .ifPresentOrElse(
                        i -> i.setQuantity(Math.min(20, i.getQuantity() + qty)),
                        () -> {
                            CartItem item = new CartItem();
                            item.setCart(cart);
                            item.setProduct(product);
                            item.setQuantity(qty);
                            cart.getItems().add(item);
                        });
        touch(cart);
        return toDto(cart);
    }

    /** quantity = 0 nghĩa là xóa khỏi giỏ. */
    public CartDto updateQuantity(String cartId, Long productId, int quantity) {
        Cart cart = load(cartId);
        CartItem item = cart.getItems().stream()
                .filter(i -> i.getProduct().getId().equals(productId))
                .findFirst().orElseThrow(() -> ApiException.notFound("Sản phẩm trong giỏ"));
        if (quantity <= 0) cart.getItems().remove(item);
        else item.setQuantity(quantity);
        touch(cart);
        return toDto(cart);
    }

    public CartDto updateDelivery(String cartId, UpdateDelivery req) {
        Cart cart = load(cartId);
        cart.setDeliveryMode(req.mode());
        if (req.storeId() != null) {
            cart.setStore(storeRepo.findById(req.storeId()).orElseThrow(() -> ApiException.notFound("Cửa hàng")));
        }
        touch(cart);
        return toDto(cart);
    }

    public CartDto applyVoucher(String cartId, String code) {
        Cart cart = load(cartId);
        Voucher v = voucherRepo.findById(code.trim().toUpperCase(Locale.ROOT))
                .filter(Voucher::isActive)
                .orElseThrow(() -> ApiException.badRequest("VOUCHER_INVALID", "Mã ưu đãi không tồn tại hoặc đã hết hạn"));
        cart.setVoucher(v);
        touch(cart);
        return toDto(cart);
    }

    public CartDto removeVoucher(String cartId) {
        Cart cart = load(cartId);
        cart.setVoucher(null);
        touch(cart);
        return toDto(cart);
    }

    /** Gọi khi đăng nhập OTP thành công: giỏ vãng lai trở thành giỏ của thành viên. */
    public void attachToCustomer(String cartId, Customer customer) {
        cartRepo.findById(cartId).ifPresent(cart -> {
            cart.setCustomer(customerRepo.getReferenceById(customer.getId()));
            touch(cart);
        });
    }

    /** Danh sách cửa hàng + cửa hàng nào đủ hàng cho TOÀN BỘ giỏ. */
    @Transactional(readOnly = true)
    public List<StoreFulfillment> storeFulfillment(String cartId) {
        Cart cart = load(cartId);
        Map<Long, Map<Long, Integer>> stock = stockByStore(cart);
        return storeRepo.findAll(Sort.by("id")).stream().map(store -> {
            Map<Long, Integer> qty = stock.getOrDefault(store.getId(), Map.of());
            List<String> missing = cart.getItems().stream()
                    .filter(i -> qty.getOrDefault(i.getProduct().getId(), 0) < i.getQuantity())
                    .map(i -> i.getProduct().getName())
                    .toList();
            return new StoreFulfillment(CatalogMapper.toStore(store), missing.isEmpty(), missing);
        }).toList();
    }

    // ---------------- Tính tiền ----------------

    /** Kết quả tính tiền dùng chung cho giỏ hàng và lúc tạo đơn. */
    public record Pricing(int subtotal, int discount, int fee, int total, Voucher appliedVoucher) {}

    public Pricing price(Cart cart) {
        int subtotal = cart.getItems().stream().mapToInt(i -> i.getQuantity() * i.getProduct().getPrice()).sum();
        boolean member = isMember(cart);
        Voucher v = cart.getVoucher();
        int discount = 0;
        if (v != null && v.isActive() && subtotal >= v.getMinSubtotal() && (!v.isMemberOnly() || member)) {
            discount = Math.min(v.getDiscountAmount(), subtotal);
        }
        int fee = cart.getDeliveryMode() == DeliveryMode.DELIVERY && !cart.getItems().isEmpty() ? shippingFee : 0;
        return new Pricing(subtotal, discount, fee, subtotal - discount + fee, discount > 0 ? v : null);
    }

    public Cart load(String cartId) {
        return cartRepo.findById(cartId).orElseThrow(() -> ApiException.notFound("Giỏ hàng"));
    }

    public CartDto toDto(Cart cart) {
        Pricing pricing = price(cart);
        boolean member = isMember(cart);
        Store store = cart.getStore();

        Map<Long, Integer> qtyAtStore = store == null ? Map.of()
                : stockByStore(cart).getOrDefault(store.getId(), Map.of());

        List<CartLine> lines = cart.getItems().stream().map(i -> {
            Product p = i.getProduct();
            int available = qtyAtStore.getOrDefault(p.getId(), 0);
            return new CartLine(p.getId(), p.getBrand(), p.getName(), p.getVolumeLabel(), p.getImageUrl(),
                    p.getTint(), p.getPrice(), i.getQuantity(), p.getPrice() * i.getQuantity(),
                    available, available >= i.getQuantity());
        }).toList();

        boolean storeCanFulfill = store != null && lines.stream().allMatch(CartLine::enoughAtStore);

        String blocking = null;
        if (lines.isEmpty()) blocking = "Giỏ đang trống";
        else if (cart.getDeliveryMode() == DeliveryMode.PICKUP && store == null) blocking = "Vui lòng chọn cửa hàng nhận";
        else if (cart.getDeliveryMode() == DeliveryMode.PICKUP && !storeCanFulfill)
            blocking = "Điểm đã chọn thiếu hàng. Đổi điểm, giảm số lượng hoặc chọn giao tận nơi.";

        List<VoucherInfo> vouchers = voucherRepo.findByActiveTrue().stream()
                .map(v -> voucherInfo(v, cart, pricing.subtotal(), member))
                .toList();

        return new CartDto(cart.getId(), lines, lines.stream().mapToInt(CartLine::quantity).sum(),
                cart.getDeliveryMode(), store == null ? null : CatalogMapper.toStore(store), storeCanFulfill,
                member, vouchers, pricing.subtotal(), pricing.discount(), pricing.fee(), pricing.total(),
                blocking == null, blocking);
    }

    private VoucherInfo voucherInfo(Voucher v, Cart cart, int subtotal, boolean member) {
        boolean applied = cart.getVoucher() != null && cart.getVoucher().getCode().equals(v.getCode());
        int missing = Math.max(0, v.getMinSubtotal() - subtotal);
        boolean eligible = missing == 0 && (!v.isMemberOnly() || member);
        String msg;
        if (missing > 0) msg = "Còn thiếu " + TextUtils.money(missing) + " để dùng mã.";
        else if (v.isMemberOnly() && !member) msg = "Đăng nhập Hội Cam (OTP) để dùng mã.";
        else if (applied) msg = "Đã áp dụng " + TextUtils.money(v.getDiscountAmount()) + ".";
        else msg = "Giỏ đủ điều kiện.";
        return new VoucherInfo(v.getCode(), v.getTitle(), v.getDescription(), v.getDiscountAmount(),
                v.getMinSubtotal(), v.isMemberOnly(), applied, eligible, missing, msg);
    }

    private boolean isMember(Cart cart) {
        return cart.getCustomer() != null && cart.getCustomer().isMember();
    }

    /** storeId -> (productId -> quantity) cho các sản phẩm trong giỏ. */
    private Map<Long, Map<Long, Integer>> stockByStore(Cart cart) {
        Set<Long> ids = cart.getItems().stream().map(i -> i.getProduct().getId()).collect(Collectors.toSet());
        if (ids.isEmpty()) return Map.of();
        Map<Long, Map<Long, Integer>> result = new HashMap<>();
        for (Inventory inv : inventoryRepo.findByProducts(ids)) {
            result.computeIfAbsent(inv.getStore().getId(), k -> new HashMap<>())
                    .put(inv.getProduct().getId(), inv.getQuantity());
        }
        return result;
    }

    private void touch(Cart cart) {
        cart.setUpdatedAt(LocalDateTime.now());
    }
}
