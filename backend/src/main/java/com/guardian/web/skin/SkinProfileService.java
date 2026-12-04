package com.guardian.web.skin;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.guardian.web.catalog.ConcernRepository;
import com.guardian.web.skin.SkinScanReport.*;
import com.guardian.web.catalog.SkinTypeRepository;
import com.guardian.web.catalog.StoreRepository;
import com.guardian.web.common.ApiException;
import jakarta.validation.Valid;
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
import java.util.stream.IntStream;

@Service
@Transactional
public class SkinProfileService {

    public record Profile(long storeId, String skinType, List<String> concerns, int hydration, int oiliness,
                          Instant measuredAt, boolean demo, boolean personalizationEnabled, SkinScanReport report) {}

    public record Pairing(String code, Instant expiresAt) {}

    public record Scan(@NotNull UUID pairingCode, @Positive long storeId, @NotBlank @Size(max = 30) String skinType,
                       @NotNull @Size(max = 8) List<@NotBlank @Size(max = 30) String> concerns,
                       @NotNull @Min(0) @Max(100) Integer hydration,
                       @NotNull @Min(0) @Max(100) Integer oiliness, @Valid Input report) {}

    public record Demo(@Positive long storeId, @Size(max = 30) String skinType,
                       @Size(max = 8) List<@NotBlank @Size(max = 30) String> concerns,
                       @Min(0) @Max(100) Integer hydration, @Min(0) @Max(100) Integer oiliness,
                       @Valid Scores scores,
                       @Size(max = 12) List<@NotNull @Valid Observation> observations,
                       @Size(max = 1_400_000) String photoBase64) {}

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final StoreRepository stores;
    private final SkinTypeRepository skinTypes;
    private final ConcernRepository concerns;
    private final boolean demoMode;
    private final String scannerKey;

    public SkinProfileService(JdbcTemplate jdbc, ObjectMapper json, StoreRepository stores, SkinTypeRepository skinTypes,
                              ConcernRepository concerns, @Value("${app.demo-mode}") boolean demoMode,
                              @Value("${app.skin-scanner-key:}") String scannerKey) {
        this.jdbc = jdbc;
        this.json = json;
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
                       personalization_enabled, scan_report FROM skin_profiles WHERE customer_id = ?
                """, (rs, row) -> new Profile(rs.getLong("store_id"), rs.getString("skin_type_code"),
                rs.getString("concerns").isEmpty() ? List.of() : List.of(rs.getString("concerns").split(",")),
                rs.getInt("hydration"), rs.getInt("oiliness"), rs.getTimestamp("measured_at").toInstant(),
                rs.getBoolean("is_demo"), rs.getBoolean("personalization_enabled"), readReport(rs.getString("scan_report"))), customerId).stream().findFirst();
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
        save(customerId, scan, false, null);
    }

    public Profile demo(long customerId, Demo demo) {
        if (!demoMode) throw ApiException.notFound("Tính năng soi da mẫu");
        lockCustomer(customerId);
        Profile previous = find(customerId).orElse(null);
        if (previous != null && !previous.demo()) {
            throw new ApiException(HttpStatus.CONFLICT, "REAL_PROFILE_EXISTS", "Tài khoản đã có kết quả soi da tại cửa hàng.");
        }
        byte[] existingFacePhoto = null;
        if (demo.photoBase64() == null && previous != null && previous.report() != null
                && !previous.report().captures().isEmpty() && previous.report().captures().get(0).hasPhoto()) {
            existingFacePhoto = photo(customerId, 0, previous.measuredAt());
        }
        var capture = new CaptureInput(Region.FACE, Lighting.STANDARD, Contact.NON_CONTACT, demo.photoBase64());
        var input = new Input(demo.scores(), List.of(capture,
                new CaptureInput(Region.FOREHEAD, Lighting.POLARIZED, Contact.NON_CONTACT, null),
                new CaptureInput(Region.LEFT_CHEEK, Lighting.POLARIZED, Contact.NON_CONTACT, null),
                new CaptureInput(Region.NOSE, Lighting.STANDARD, Contact.CONTACT, null)), demo.observations());
        return save(customerId, new Scan(null, demo.storeId(), Objects.requireNonNullElse(demo.skinType(), "DRY"),
                Objects.requireNonNullElse(demo.concerns(), List.of("TIGHT_DRY", "UNEVEN_TONE")),
                Objects.requireNonNullElse(demo.hydration(), 36), Objects.requireNonNullElse(demo.oiliness(), 28), input), true, existingFacePhoto);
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

    private Profile save(long customerId, Scan scan, boolean demo, byte[] existingFacePhoto) {
        if (!stores.existsById(scan.storeId())) throw ApiException.notFound("Cửa hàng");
        String skinType = scan.skinType().toUpperCase(Locale.ROOT);
        if (!skinTypes.existsById(skinType)) throw ApiException.badRequest("INVALID_SKIN", "Loại da không hợp lệ.");
        List<String> codes = scan.concerns().stream().map(code -> code.toUpperCase(Locale.ROOT)).distinct().toList();
        if (concerns.findAllById(codes).size() != codes.size()) {
            throw ApiException.badRequest("INVALID_CONCERN", "Mối quan tâm về da không hợp lệ.");
        }
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        Input input = scan.report();
        List<CaptureInput> captureInputs = input == null ? null : input.captures();
        SkinScanReport report = input == null ? null : new SkinScanReport(input.scores(),
                captureInputs == null ? List.of() : IntStream.range(0, captureInputs.size()).mapToObj(i -> {
                    CaptureInput capture = captureInputs.get(i);
                    return new Capture(capture.region(), capture.lighting(), capture.contact(),
                            capture.photoBase64() != null || (i == 0 && existingFacePhoto != null));
                }).toList(),
                Objects.requireNonNullElse(input.observations(), List.of()));
        String reportJson = writeReport(report);
        jdbc.update("DELETE FROM skin_profiles WHERE customer_id = ?", customerId);
        jdbc.update("""
                INSERT INTO skin_profiles (customer_id, store_id, skin_type_code, concerns, hydration, oiliness, measured_at, is_demo, scan_report)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, customerId, scan.storeId(), skinType, String.join(",", codes), scan.hydration(), scan.oiliness(),
                Timestamp.from(now), demo, reportJson);
        if (captureInputs != null) {
            for (int i = 0; i < captureInputs.size(); i++) {
                String encoded = captureInputs.get(i).photoBase64();
                byte[] image = encoded != null ? SkinScanReport.normalizePhoto(encoded) : i == 0 ? existingFacePhoto : null;
                if (image != null) jdbc.update("INSERT INTO skin_scan_photos (customer_id, capture_index, image_bytes) VALUES (?, ?, ?)",
                        customerId, i, image);
            }
        }
        return new Profile(scan.storeId(), skinType, codes, scan.hydration(), scan.oiliness(), now, demo, false, report);
    }

    @Transactional(readOnly = true)
    public byte[] photo(long customerId, int index, Instant measuredAt) {
        return jdbc.query("""
                SELECT image_bytes FROM skin_scan_photos p JOIN skin_profiles s ON s.customer_id = p.customer_id
                WHERE p.customer_id = ? AND p.capture_index = ? AND s.measured_at = ?
                """, (rs, row) -> rs.getBytes(1), customerId, index, Timestamp.from(measuredAt))
                .stream().findFirst().orElseThrow(() -> ApiException.notFound("Ảnh soi da"));
    }

    private String writeReport(SkinScanReport report) {
        try { return report == null ? null : json.writeValueAsString(report); }
        catch (JsonProcessingException e) { throw new IllegalStateException("Cannot store scan report", e); }
    }

    private SkinScanReport readReport(String report) {
        try { return report == null ? null : json.readValue(report, SkinScanReport.class); }
        catch (JsonProcessingException e) { throw new IllegalStateException("Cannot read scan report", e); }
    }

    private void lockCustomer(long customerId) {
        jdbc.queryForObject("SELECT id FROM customers WHERE id = ? FOR UPDATE", Long.class, customerId);
    }

    private static ApiException expired() {
        return new ApiException(HttpStatus.GONE, "SCAN_CODE_EXPIRED", "Mã liên kết đã dùng, đã hết hạn hoặc đã được thay thế.");
    }
}
