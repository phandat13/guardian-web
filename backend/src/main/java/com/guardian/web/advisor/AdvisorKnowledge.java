package com.guardian.web.advisor;

import com.guardian.web.cart.Voucher;
import com.guardian.web.cart.VoucherRepository;
import com.guardian.web.catalog.CatalogDtos.ReviewDto;
import com.guardian.web.catalog.CatalogExtras;
import com.guardian.web.common.ApiException;
import com.guardian.web.common.TextUtils;
import com.guardian.web.order.OrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Kiến thức "ngoài danh mục" cho trợ lý AI: voucher, đánh giá, chính sách mua hàng của bản mẫu và tra cứu đơn.
 * Tất cả đều chỉ đọc; tra cứu đơn bắt buộc có đủ mã đơn + số điện thoại do chính khách cung cấp.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdvisorKnowledge {
    private final VoucherRepository vouchers;
    private final CatalogExtras extras;
    private final OrderService orders;

    @Value("${app.shipping-fee:0}")
    private int shippingFee;

    @Value("${app.pickup-hold-hour:20}")
    private int pickupHoldHour;

    public List<Map<String, Object>> activeVouchers() {
        return vouchers.findByActiveTrue().stream()
                .sorted(Comparator.comparing(Voucher::isMemberOnly).reversed().thenComparingInt(Voucher::getMinSubtotal))
                .limit(8)
                .map(v -> {
                    var m = new LinkedHashMap<String, Object>();
                    m.put("code", v.getCode());
                    m.put("title", v.getTitle());
                    m.put("description", v.getDescription());
                    m.put("discount", TextUtils.money(v.getDiscountAmount()));
                    m.put("minOrder", TextUtils.money(v.getMinSubtotal()));
                    m.put("memberOnly", v.isMemberOnly());
                    return (Map<String, Object>) m;
                }).toList();
    }

    public Set<Long> giftProductIds() {
        return extras.giftProductIds();
    }

    /** Tối đa {@code limit} đánh giá gần nhất, rút gọn nội dung để tiết kiệm token. */
    public List<Map<String, Object>> reviewSnippets(Long productId, int limit) {
        List<ReviewDto> reviews = extras.reviews(productId, null);
        return reviews.stream().filter(r -> r.content() != null && !r.content().isBlank()).limit(limit).map(r -> {
            var m = new LinkedHashMap<String, Object>();
            m.put("stars", r.rating());
            String content = r.content().strip();
            m.put("comment", content.length() > 180 ? content.substring(0, 177) + "…" : content);
            return (Map<String, Object>) m;
        }).toList();
    }

    public Map<String, Object> shoppingInfo(String topic) {
        String t = topic == null ? "ALL" : topic.toUpperCase(Locale.ROOT);
        var info = new LinkedHashMap<String, Object>();
        boolean all = t.equals("ALL");
        if (all || t.equals("DELIVERY")) info.put("delivery", Map.of(
                "fee", shippingFee == 0 ? "Miễn phí giao hàng (FREESHIP đơn từ 0đ) trong bản mẫu" : "Phí giao " + TextUtils.money(shippingFee),
                "howTo", "Chọn 'Giao tận nơi' ở bước thanh toán, nhập địa chỉ nhận. Có thể trả tiền khi nhận hàng (COD) hoặc thanh toán online mô phỏng."));
        if (all || t.equals("PICKUP")) info.put("clickAndCollect", Map.of(
                "steps", List.of("Chọn cửa hàng nhận khi thêm vào giỏ hoặc ở giỏ hàng",
                        "Đặt đơn, chọn 'Nhận tại cửa hàng'",
                        "Chờ đơn chuyển sang 'Sẵn sàng nhận' và có mã nhận hàng (xem ở Tra cứu đơn hàng)",
                        "Đến cửa hàng, đưa mã nhận cho nhân viên"),
                "holdPolicy", "Hàng được giữ đến " + pickupHoldHour + ":00 ngày hôm sau khi đơn sẵn sàng nhận",
                "note", "Chỉ đến nhận khi đã có mã nhận; nếu cửa hàng thiếu hàng, hệ thống sẽ đề nghị đổi cửa hàng, đổi sản phẩm hoặc chuyển sang giao tận nơi."));
        if (all || t.equals("PAYMENT")) info.put("payment", Map.of(
                "methods", List.of("Trả tại quầy khi nhận (Click & Collect)", "Trả khi nhận hàng (COD) với giao tận nơi",
                        "Thanh toán online mô phỏng qua MoMo, ZaloPay, VNPAY hoặc thẻ"),
                "safety", OrderService.SAFETY_NOTICE));
        if (all || t.equals("MEMBERSHIP")) info.put("hoiCam", Map.of(
                "what", "Hội Cam là chương trình thành viên Guardian: đăng nhập bằng số điện thoại + OTP (mô phỏng)",
                "benefits", List.of("Giá Hội Cam ở một số sản phẩm", "Voucher dành riêng cho thành viên", "Lưu lịch sử đơn và nhắc mua lại"),
                "note", "OTP, tích điểm và giá Hội Cam là dữ liệu mô phỏng của bản mẫu"));
        if (all || t.equals("ORDER_TRACKING")) info.put("orderTracking",
                "Vào mục Tra cứu đơn hàng, nhập mã đơn và số điện thoại đã đặt; thành viên Hội Cam xem trong Tài khoản > Đơn hàng.");
        if (all || t.equals("REFILL")) info.put("refillReminder",
                "Trang 'Nhắc mua lại' ước tính khi nào sắp dùng hết sản phẩm dựa trên dung tích và liều dùng, rồi nhắc khách mua lại.");
        if (all || t.equals("RETURNS")) info.put("returns",
                "Bản mẫu chưa có dữ liệu chính sách đổi trả; hướng dẫn khách liên hệ cửa hàng hoặc hotline Guardian để được hỗ trợ.");
        if (info.isEmpty()) throw new IllegalArgumentException("Unknown topic");
        info.put("dataNotice", "Thông tin của web bản mẫu, không phải chính sách chính thức của Guardian Việt Nam");
        return info;
    }

    /** Trả về tóm tắt đơn (không gồm mã nhận hàng). Không tồn tại / sai SĐT đều trả cùng một thông báo. */
    public Map<String, Object> trackOrder(String code, String phone) {
        if (code == null || phone == null || code.isBlank() || phone.isBlank())
            return Map.of("error", "NEED_CODE_AND_PHONE", "message", "Cần cả mã đơn và số điện thoại đặt hàng.");
        String normalizedPhone = phone.replaceAll("[^0-9+]", "");
        try {
            var o = orders.track(code.strip().toUpperCase(Locale.ROOT), normalizedPhone, null);
            var m = new LinkedHashMap<String, Object>();
            m.put("code", o.code());
            m.put("status", o.statusLabel());
            m.put("deliveryMode", String.valueOf(o.deliveryMode()).equals("PICKUP") ? "Nhận tại cửa hàng" : "Giao tận nơi");
            if (o.store() != null) m.put("store", o.store().name() + " – " + o.store().address());
            m.put("total", TextUtils.money(o.total()));
            m.put("paid", o.paid());
            m.put("items", o.items().stream().map(i -> i.quantity() + " x " + i.brand() + " " + i.productName() + " " + i.volumeLabel()).toList());
            if (o.holdUntil() != null) m.put("holdUntil", o.holdUntil().toString());
            if (o.pickupCode() != null) m.put("pickupCode", "Đã có mã nhận – khách xem trong trang Tra cứu đơn hàng");
            if (o.issue() != null) m.put("issue", "Cửa hàng báo thiếu hàng, khách cần chọn cách xử lý trong trang đơn hàng");
            if (o.nextActions() != null) m.put("nextActions", o.nextActions());
            return m;
        } catch (ApiException e) {
            return Map.of("error", "ORDER_NOT_FOUND", "message", "Không tìm thấy đơn khớp mã và số điện thoại.");
        }
    }
}
