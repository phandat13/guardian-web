package com.guardian.web.catalog;

import com.guardian.web.catalog.CatalogDtos.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.sql.Date;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/** Các bảng phụ đọc/ghi đơn giản (đánh giá, quà tặng, mua cùng, vai trò thành phần) dùng JDBC cho gọn. */
@Component
@RequiredArgsConstructor
public class CatalogExtras {

    private final JdbcTemplate jdbc;

    @Value("${app.demo-mode:false}")
    private boolean demoMode;

    private String reviewRatings() {
        return demoMode ? "(SELECT product_id, rating FROM reviews UNION ALL SELECT product_id, rating FROM demo_product_reviews) ratings"
                : "reviews";
    }

    public record Rating(double average, long count) {
        public static final Rating NONE = new Rating(0, 0);
    }

    /** Điểm đánh giá của mọi sản phẩm đã có đánh giá. */
    public Map<Long, Rating> ratings() {
        Map<Long, Rating> out = new HashMap<>();
        jdbc.query("select product_id, avg(rating), count(*) from " + reviewRatings() + " group by product_id", rs -> {
            out.put(rs.getLong(1), new Rating(Math.round(rs.getDouble(2) * 10) / 10.0, rs.getLong(3)));
        });
        return out;
    }

    /** Sản phẩm đang có quà tặng hôm nay. */
    public Set<Long> giftProductIds() {
        Date today = Date.valueOf(LocalDate.now());
        return new HashSet<>(jdbc.queryForList(
                "select distinct product_id from promotions where starts_on <= ? and ends_on >= ?", Long.class, today, today));
    }

    public List<PromotionDto> promotions(Long productId) {
        Date today = Date.valueOf(LocalDate.now());
        return jdbc.query("select * from promotions where product_id = ? and starts_on <= ? and ends_on >= ? order by id",
                (rs, i) -> new PromotionDto(rs.getLong("id"), rs.getString("title"), rs.getString("gift_name"),
                        rs.getInt("gift_value"), rs.getDate("starts_on").toLocalDate(), rs.getDate("ends_on").toLocalDate()),
                productId, today, today);
    }

    public List<Long> pairIds(Long productId) {
        return jdbc.queryForList("select pair_id from product_pairs where product_id = ? order by pair_id", Long.class, productId);
    }

    public List<Long> frequentlyPairedIds(Long productId) {
        return jdbc.queryForList("""
                SELECT paired.product_id
                FROM order_items anchor
                JOIN orders o ON o.id = anchor.order_id AND o.status = 'COMPLETED'
                JOIN order_items paired ON paired.order_id = o.id AND paired.product_id <> anchor.product_id
                WHERE anchor.product_id = ?
                GROUP BY paired.product_id
                HAVING COUNT(DISTINCT o.id) >= 3
                ORDER BY COUNT(DISTINCT o.id) DESC, paired.product_id
                """, Long.class, productId);
    }

    /** Tách "A (ghi chú), B" thành từng thành phần, gắn vai trò theo bảng ingredient_notes. Không có dữ liệu -> role = null. */
    public List<IngredientInfo> ingredients(String keyIngredients) {
        if (keyIngredients == null || keyIngredients.isBlank()) return List.of();
        Map<String, String> notes = new LinkedHashMap<>();
        jdbc.query("select keyword, role from ingredient_notes", rs -> {
            notes.put(rs.getString(1).toLowerCase(Locale.ROOT), rs.getString(2));
        });
        return Arrays.stream(keyIngredients.split(",\\s*(?![^()]*\\))"))
                .map(String::trim).filter(s -> !s.isEmpty())
                .map(name -> new IngredientInfo(name, notes.entrySet().stream()
                        .filter(e -> name.toLowerCase(Locale.ROOT).contains(e.getKey()))
                        .map(Map.Entry::getValue).findFirst().orElse(null)))
                .toList();
    }

    // ---------------- Đánh giá ----------------

    public List<ReviewDto> reviews(Long productId, Integer rating) {
        String customerReviews = """
                SELECT r.id, r.product_id, r.rating, r.content, r.created_at, c.full_name, c.phone, FALSE AS demo
                FROM reviews r JOIN customers c ON c.id = r.customer_id
                """;
        String demoReviews = """
                UNION ALL SELECT -id, product_id, rating, content, created_at, author, NULL, TRUE FROM demo_product_reviews
                """;
        String sql = "SELECT * FROM (" + customerReviews + (demoMode ? demoReviews : "") + ") visible WHERE product_id = ?"
                + (rating == null ? "" : " AND rating = ?") + " ORDER BY demo, created_at DESC, id DESC LIMIT 50";
        Object[] args = rating == null ? new Object[]{productId} : new Object[]{productId, rating};
        return jdbc.query(sql, (rs, i) -> new ReviewDto(rs.getLong("id"), rs.getInt("rating"), rs.getString("content"),
                author(rs.getString("full_name"), rs.getString("phone")), rs.getTimestamp("created_at").toLocalDateTime(),
                rs.getBoolean("demo")), args);
    }

    /** Mỗi thành viên một đánh giá cho mỗi sản phẩm (gửi lại = sửa). */
    public void saveReview(Long productId, Long customerId, int rating, String content) {
        int updated = jdbc.update("update reviews set rating = ?, content = ?, created_at = ? where product_id = ? and customer_id = ?",
                rating, content, Timestamp.valueOf(LocalDateTime.now()), productId, customerId);
        if (updated == 0) {
            jdbc.update("insert into reviews (product_id, customer_id, rating, content, created_at) values (?,?,?,?,?)",
                    productId, customerId, rating, content, Timestamp.valueOf(LocalDateTime.now()));
        }
    }

    public List<Long> ratingCounts(Long productId) {
        long[] counts = new long[5];
        jdbc.query("select rating, count(*) from " + reviewRatings() + " where product_id = ? group by rating", rs -> {
            int r = rs.getInt(1);
            if (r >= 1 && r <= 5) counts[r - 1] = rs.getLong(2);
        }, productId);
        return Arrays.stream(counts).boxed().toList();
    }

    /** Sản phẩm thành viên đã mua (không tính đơn hủy). */
    public List<Long> purchasedProductIds(Long customerId) {
        return jdbc.queryForList("select distinct oi.product_id from order_items oi join orders o on o.id = oi.order_id "
                + "where o.customer_id = ? and o.status <> 'CANCELLED'", Long.class, customerId);
    }

    private static String author(String fullName, String phone) {
        if (fullName != null && !fullName.isBlank()) return fullName;
        if (phone != null && phone.length() >= 7) return phone.substring(0, 3) + "****" + phone.substring(phone.length() - 3);
        return "Thành viên Hội Cam";
    }
}
