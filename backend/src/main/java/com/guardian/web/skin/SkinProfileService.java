package com.guardian.web.skin;

import com.guardian.web.catalog.ConcernRepository;
import com.guardian.web.catalog.SkinTypeRepository;
import com.guardian.web.catalog.StoreRepository;
import com.guardian.web.common.ApiException;
import jakarta.validation.constraints.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@Transactional
public class SkinProfileService {

    public record Profile(long storeId, String skinType, List<String> concerns, int hydration, int oiliness,
                          Instant measuredAt, boolean demo, boolean personalizationEnabled) {}

    public record Pairing(String code, Instant expiresAt) {}

    public record Scan(@NotNull UUID pairingCode, @Positive long storeId, @NotBlank @Size(max = 30) String skinType,
                       @NotNull @Size(max = 8) List<@NotBlank @Size(max = 30) String> concerns,
                       @NotNull @Min(0) @Max(100) Integer hydration,
                       @NotNull @Min(0) @Max(100) Integer oiliness) {}

    private final JdbcTemplate jdbc;
    private final StoreRepository stores;
    private final SkinTypeRepository skinTypes;
    private final ConcernRepository concerns;
    private final boolean demoMode;
    private final String scannerKey;

    public SkinProfileService(JdbcTemplate jdbc, StoreRepository stores, SkinTypeRepository skinTypes,
                              ConcernRepository concerns, @Value("${app.demo-mode}") boolean demoMode,
                              @Value("${app.skin-scanner-key:}") String scannerKey) {
        this.jdbc = jdbc;
        this.stores = stores;
        this.skinTypes = skinTypes;
        this.concerns = concerns;
        this.demoMode = demoMode;
        this.scannerKey = scannerKey;
    }

    public boolean demoEnabled() { return demoMode; }

    public boolean scannerEnabled() { return !scannerKey.isBlank(); }

    @Transactional(readOnly = true)
    public Optional<Profile> find(Long customerId) {
        if (customerId == null) return Optional.empty();
        return jdbc.query("""
                SELECT store_id, skin_type_code, concerns, hydration, oiliness, measured_at, is_demo,
                       personalization_enabled FROM skin_profiles WHERE customer_id = ?
                """, (rs, row) -> new Profile(rs.getLong("store_id"), rs.getString("skin_type_code"),
                rs.getString("concerns").isEmpty() ? List.of() : List.of(rs.getString("concerns").split(",")),
                rs.getInt("hydration"), rs.getInt("oiliness"), rs.getTimestamp("measured_at").toInstant(),
                rs.getBoolean("is_demo"), rs.getBoolean("personalization_enabled")), customerId).stream().findFirst();
    }

    public Pairing pair(long customerId) {
        if (!scannerEnabled()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "SCANNER_UNAVAILABLE", "Chưa kết nối máy soi da.");
        }
        lockCustomer(customerId);
        String code = UUID.randomUUID().toString();
        Instant expires = Instant.now().plus(10, ChronoUnit.MINUTES);
        jdbc.update("DELETE FROM skin_scan_sessions WHERE customer_id = ?", customerId);
        jdbc.update("INSERT INTO skin_scan_sessions (customer_id, pairing_code, expires_at) VALUES (?, ?, ?)",
                customerId, code, Timestamp.from(expires));
        return new Pairing(code, expires);
    }

    public void receive(String key, Scan scan) {
        if (!scannerEnabled() || key == null || !MessageDigest.isEqual(
                scannerKey.getBytes(StandardCharsets.UTF_8), key.getBytes(StandardCharsets.UTF_8))) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "SCANNER_UNAUTHORIZED", "Máy soi da chưa được cấp quyền.");
        }
        String code = scan.pairingCode().toString();
        long customerId = jdbc.queryForList("SELECT customer_id FROM skin_scan_sessions WHERE pairing_code = ?",
                Long.class, code).stream().findFirst().orElseThrow(SkinProfileService::expired);
        lockCustomer(customerId);
        if (jdbc.update("DELETE FROM skin_scan_sessions WHERE customer_id = ? AND pairing_code = ? AND expires_at > CURRENT_TIMESTAMP(6)",
                customerId, code) != 1) throw expired();
        save(customerId, scan, false);
    }

    public Profile demo(long customerId, long storeId) {
        if (!demoMode) throw ApiException.notFound("Tính năng soi da mẫu");
        lockCustomer(customerId);
        if (find(customerId).filter(profile -> !profile.demo()).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "REAL_PROFILE_EXISTS", "Tài khoản đã có kết quả soi da tại cửa hàng.");
        }
        return save(customerId, new Scan(null, storeId, "DRY", List.of("TIGHT_DRY", "UNEVEN_TONE"), 36, 28), true);
    }

    public void setPersonalization(long customerId, Instant measuredAt, boolean enabled) {
        lockCustomer(customerId);
        var profile = find(customerId).orElseThrow(() -> ApiException.notFound("Hồ sơ da"));
        if (!profile.measuredAt().equals(measuredAt)) {
            throw new ApiException(HttpStatus.CONFLICT, "SKIN_PROFILE_CHANGED", "Đã có kết quả soi da mới. Vui lòng xem lại hồ sơ.");
        }
        jdbc.update("UPDATE skin_profiles SET personalization_enabled = ? WHERE customer_id = ?", enabled, customerId);
    }

    public void delete(long customerId) {
        lockCustomer(customerId);
        jdbc.update("DELETE FROM skin_scan_sessions WHERE customer_id = ?", customerId);
        jdbc.update("DELETE FROM skin_profiles WHERE customer_id = ?", customerId);
    }

    private Profile save(long customerId, Scan scan, boolean demo) {
        if (!stores.existsById(scan.storeId())) throw ApiException.notFound("Cửa hàng");
        String skinType = scan.skinType().toUpperCase(Locale.ROOT);
        if (!skinTypes.existsById(skinType)) throw ApiException.badRequest("INVALID_SKIN", "Loại da không hợp lệ.");
        List<String> codes = scan.concerns().stream().map(code -> code.toUpperCase(Locale.ROOT)).distinct().toList();
        if (concerns.findAllById(codes).size() != codes.size()) {
            throw ApiException.badRequest("INVALID_CONCERN", "Mối quan tâm về da không hợp lệ.");
        }
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        jdbc.update("DELETE FROM skin_profiles WHERE customer_id = ?", customerId);
        jdbc.update("""
                INSERT INTO skin_profiles (customer_id, store_id, skin_type_code, concerns, hydration, oiliness, measured_at, is_demo)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, customerId, scan.storeId(), skinType, String.join(",", codes), scan.hydration(), scan.oiliness(),
                Timestamp.from(now), demo);
        return new Profile(scan.storeId(), skinType, codes, scan.hydration(), scan.oiliness(), now, demo, false);
    }

    private void lockCustomer(long customerId) {
        jdbc.queryForObject("SELECT id FROM customers WHERE id = ? FOR UPDATE", Long.class, customerId);
    }

    private static ApiException expired() {
        return new ApiException(HttpStatus.GONE, "SCAN_CODE_EXPIRED", "Mã liên kết đã dùng, đã hết hạn hoặc đã được thay thế.");
    }
}
