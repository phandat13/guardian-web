package com.guardian.web.cart;

import com.guardian.web.common.StockLevel;
import com.guardian.web.catalog.CatalogExtras;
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
    private final CatalogExtras extras;

    @Value("${app.shipping-fee:0}")
    private int shippingFee;

    // ---------------- Thao tác giỏ ----------------

    public CartDto create(Customer customer) {
        Cart cart = new Cart();
        cart.setId(UUID.randomUUID().toString());
        cart.setDeliveryMode(DeliveryMode.PICKUP);
        // Chưa chọn cửa hàng cho tới khi khách tự chọn
        cart.setStore(null);
        if (customer != null) cart.setCustomer(customerRepo.getReferenceById(customer.getId()));
        touch(cart);
        return toDto(cartRepo.save(cart));
    }

    @Transactional(readOnly = true)
    public CartDto get(String cartId) {
        return toDto(load(cartId));
    }

    public CartDto addItem(String cartId, AddItem req) {
        Cart cart = loadForUpdate(cartId);
        if (req.deliveryMode() != null) cart.setDeliveryMode(req.deliveryMode());
        addItem(cart, req);
        touch(cart);
        return toDto(cart);
    }

    private void addItem(Cart cart, AddItem req) {
        Product product = productRepo.findById(req.productId())
                .filter(Product::isActive)
                .orElseThrow(() -> ApiException.notFound("Sản phẩm"));
        int qty = req.quantity() == null ? 1 : req.quantity();
        int inCart = cart.getItems().stream()
                .filter(i -> i.getProduct().getId().equals(product.getId()))
                .mapToInt(CartItem::getQuantity).findFirst().orElse(0);
        requireStock(cart, product, Math.min(20, inCart + qty));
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
    }

    /** "Thường mua cùng nhau": thêm nhiều sản phẩm trong một lần, lỗi thì không thêm món nào. */
    public CartDto addItems(String cartId, List<Long> productIds) {
        Cart cart = loadForUpdate(cartId);
        for (Long id : productIds) {
            if (cart.getItems().stream().anyMatch(item -> item.getProduct().getId().equals(id) && item.getQuantity() >= 20)) {
                throw ApiException.badRequest("CART_QUANTITY_LIMIT", "Mỗi sản phẩm chỉ được thêm tối đa 20 món vào giỏ.");
            }
            addItem(cart, new AddItem(id, 1, null));
        }
        touch(cart);
        return toDto(cart);
    }

    /** quantity = 0 nghĩa là xóa khỏi giỏ. */
    public CartDto updateQuantity(String cartId, Long productId, int quantity) {
        Cart cart = loadForUpdate(cartId);
        CartItem item = cart.getItems().stream()
                .filter(i -> i.getProduct().getId().equals(productId))
                .findFirst().orElseThrow(() -> ApiException.notFound("Sản phẩm trong giỏ"));
        if (quantity <= 0) cart.getItems().remove(item);
        else {
            if (!item.getProduct().isActive()) throw ApiException.badRequest("PRODUCT_RETIRED", "Sản phẩm đã được gỡ khỏi danh mục. Vui lòng xóa khỏi giỏ.");
            if (quantity > item.getQuantity()) requireStock(cart, item.getProduct(), quantity);
            item.setQuantity(quantity);
        }
        touch(cart);
        return toDto(cart);
    }

    public CartDto updateDelivery(String cartId, UpdateDelivery req) {
        Cart cart = loadForUpdate(cartId);
        cart.setDeliveryMode(req.mode());
        if (req.storeId() != null) {
            cart.setStore(storeRepo.findById(req.storeId()).orElseThrow(() -> ApiException.notFound("Cửa hàng")));
        }
        touch(cart);
        return toDto(cart);
    }

    /** Bỏ chọn cửa hàng nhận (khách muốn chọn lại hoặc chưa quyết định). */
    public CartDto clearStore(String cartId) {
        Cart cart = loadForUpdate(cartId);
        cart.setStore(null);
        touch(cart);
        return toDto(cart);
    }

    public CartDto applyVoucher(String cartId, String code) {
        Cart cart = loadForUpdate(cartId);
        Voucher v = voucherRepo.findById(code.trim().toUpperCase(Locale.ROOT))
                .filter(Voucher::isActive)
                .orElseThrow(() -> ApiException.badRequest("VOUCHER_INVALID", "Mã ưu đãi không tồn tại hoặc đã hết hạn"));
        cart.setVoucher(v);
        touch(cart);
        return toDto(cart);
    }

    public CartDto removeVoucher(String cartId) {
        Cart cart = loadForUpdate(cartId);
        cart.setVoucher(null);
        touch(cart);
        return toDto(cart);
    }

    /** Gọi khi đăng nhập OTP thành công: giỏ vãng lai trở thành giỏ của thành viên. */
    public void attachToCustomer(String cartId, Customer customer) {
        cartRepo.findForUpdate(cartId).ifPresent(cart -> {
            cart.setCustomer(customerRepo.getReferenceById(customer.getId()));
            touch(cart);
        });
    }

    /** Danh sách cửa hàng + cửa hàng nào đủ hàng cho TOÀN BỘ giỏ. */
    @Transactional(readOnly = true)
    public List<StoreFulfillment> storeFulfillment(String cartId, Double lat, Double lng) {
        Cart cart = load(cartId);
        Map<Long, Map<Long, Integer>> stock = stockByStore(cart);
        List<StoreFulfillment> list = storeRepo.findAll(Sort.by("id")).stream().map(store -> {
            Map<Long, Integer> qty = stock.getOrDefault(store.getId(), Map.of());
            List<String> missing = cart.getItems().stream()
                    .filter(i -> qty.getOrDefault(i.getProduct().getId(), 0) < i.getQuantity())
                    .map(i -> i.getProduct().getName())
                    .toList();
            // Mức tồn của cả giỏ = mức của món còn ít nhất
            int minLeft = cart.getItems().stream()
                    .mapToInt(i -> qty.getOrDefault(i.getProduct().getId(), 0)).min().orElse(0);
            StockLevel level = !missing.isEmpty() ? StockLevel.OUT_OF_STOCK : StockLevel.of(minLeft);
            return new StoreFulfillment(CatalogMapper.toStore(store, lat, lng), missing.isEmpty(), missing,
                    level.name(), level.getLabel());
        }).collect(Collectors.toList());
        if (lat != null && lng != null) {
            list.sort(Comparator.comparing(f -> f.store().distanceKm(), Comparator.nullsLast(Comparator.naturalOrder())));
        }
        return list;
    }

    // ---------------- Tính tiền ----------------

    /** Kết quả tính tiền dùng chung cho giỏ hàng và lúc tạo đơn. */
    public record Pricing(int subtotal, int discount, int fee, int total, Voucher appliedVoucher) {}

    public Pricing price(Cart cart) {
        boolean member = isMember(cart);
        int subtotal = cart.getItems().stream().mapToInt(i -> i.getQuantity() * i.getProduct().priceFor(member)).sum();
        Voucher v = cart.getVoucher();
        int discount = 0;
        if (v != null && v.isActive() && subtotal >= v.getMinSubtotal() && (!v.isMemberOnly() || member)) {
            discount = Math.min(v.getDiscountAmount(), subtotal);
        }
        int fee = cart.getDeliveryMode() == DeliveryMode.DELIVERY && !cart.getItems().isEmpty() ? shippingFee : 0;
        return new Pricing(subtotal, discount, fee, subtotal - discount + fee, discount > 0 ? v : null);
    }

    private void requireStock(Cart cart, Product product, int quantity) {
        if (cart.getDeliveryMode() != DeliveryMode.PICKUP || cart.getStore() == null) return;
        int available = inventoryRepo.find(cart.getStore().getId(), product.getId()).map(Inventory::getQuantity).orElse(0);
        if (quantity > available) {
            throw ApiException.badRequest("OUT_OF_STOCK", "Cửa hàng còn " + available + " sản phẩm «"
                    + product.getName() + "». Hãy giảm số lượng, đổi cửa hàng hoặc chọn giao tận nơi.");
        }
    }

    public Cart loadForUpdate(String cartId) {
        return cartRepo.findForUpdate(cartId).orElseThrow(() -> ApiException.notFound("Giỏ hàng"));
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
            int unit = p.priceFor(member);
            return new CartLine(p.getId(), p.getSku(), p.getBrand(), p.getName(), p.getCategory().name(), p.getVolumeLabel(), p.getImageUrl(),
                    p.getTint(), unit, p.getPrice(), p.getOriginalPrice(), p.getMemberPrice(),
                    i.getQuantity(), unit * i.getQuantity(), available, p.isActive() && available >= i.getQuantity(), p.isActive(),
                    extras.promotions(p.getId()).stream().map(g -> g.giftName()).toList());
        }).toList();

        boolean storeCanFulfill = store != null && lines.stream().allMatch(CartLine::enoughAtStore);

        String blocking = null;
        if (lines.isEmpty()) blocking = "Giỏ đang trống";
        else if (lines.stream().anyMatch(l -> !l.active())) blocking = "Vui lòng xóa sản phẩm đã gỡ khỏi giỏ trước khi thanh toán.";
        else if (cart.getDeliveryMode() == DeliveryMode.PICKUP && store == null) blocking = "Vui lòng chọn cửa hàng nhận";
        else if (cart.getDeliveryMode() == DeliveryMode.PICKUP && !storeCanFulfill)
            blocking = "Điểm đã chọn thiếu hàng. Đổi điểm, giảm số lượng hoặc chọn giao tận nơi.";

        List<VoucherInfo> vouchers = voucherRepo.findByActiveTrue().stream()
                .map(v -> voucherInfo(v, cart, pricing.subtotal(), member))
                .toList();

        int memberSaving = member ? 0 : cart.getItems().stream()
                .mapToInt(i -> i.getQuantity() * (i.getProduct().getPrice() - i.getProduct().priceFor(true))).sum();

        return new CartDto(cart.getId(), lines, lines.stream().mapToInt(CartLine::quantity).sum(),
                cart.getDeliveryMode(), store == null ? null : CatalogMapper.toStore(store), storeCanFulfill,
                member, memberSaving, vouchers, pricing.subtotal(), pricing.discount(), pricing.fee(), pricing.total(),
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
