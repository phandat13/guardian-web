package com.guardian.web.auth;

import com.guardian.web.auth.AuthDtos.*;
import com.guardian.web.cart.CartService;
import com.guardian.web.common.ApiException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final OtpCodeRepository otpRepo;
    private final CustomerRepository customerRepo;
    private final AuthTokenRepository tokenRepo;
    private final CartService cartService;

    private final SecureRandom random = new SecureRandom();

    @Value("${app.otp.dev-mode:true}") private boolean devMode;
    @Value("${app.otp.ttl-seconds:300}") private int ttlSeconds;
    @Value("${app.otp.resend-seconds:60}") private int resendSeconds;
    @Value("${app.otp.max-attempts:5}") private int maxAttempts;
    @Value("${app.auth.token-days:30}") private int tokenDays;

    @Transactional
    public OtpSent requestOtp(String phone) {
        LocalDateTime now = LocalDateTime.now();
        otpRepo.findFirstByPhoneOrderByCreatedAtDesc(phone).ifPresent(last -> {
            long waited = Duration.between(last.getCreatedAt(), now).getSeconds();
            if (waited < resendSeconds) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "OTP_TOO_SOON",
                        "Vui lòng chờ " + (resendSeconds - waited) + " giây để gửi lại mã");
            }
        });

        String code = String.format("%06d", random.nextInt(1_000_000));
        OtpCode otp = new OtpCode();
        otp.setPhone(phone);
        otp.setCodeHash(sha256(phone + ":" + code));
        otp.setCreatedAt(now);
        otp.setExpiresAt(now.plusSeconds(ttlSeconds));
        otpRepo.save(otp);

        // Giả lập gửi SMS: in ra log. Khi tích hợp thật thay bằng SMS/Zalo ZNS gateway.
        log.info("[SMS GIẢ LẬP] Gửi OTP {} tới {}", code, phone);
        return new OtpSent(phone, ttlSeconds, resendSeconds, devMode ? code : null);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public LoginResult verifyOtp(OtpVerify req) {
        OtpCode otp = otpRepo.findFirstByPhoneOrderByCreatedAtDesc(req.phone())
                .orElseThrow(() -> ApiException.badRequest("OTP_NOT_FOUND", "Bạn chưa yêu cầu mã OTP"));

        if (otp.isConsumed()) throw ApiException.badRequest("OTP_USED", "Mã đã được dùng, vui lòng gửi lại mã mới");
        if (otp.getExpiresAt().isBefore(LocalDateTime.now()))
            throw ApiException.badRequest("OTP_EXPIRED", "Mã đã hết hạn, vui lòng gửi lại");
        if (otp.getAttempts() >= maxAttempts)
            throw ApiException.badRequest("OTP_LOCKED", "Nhập sai quá nhiều lần, vui lòng gửi lại mã mới");

        if (!otp.getCodeHash().equals(sha256(req.phone() + ":" + req.code()))) {
            otp.setAttempts(otp.getAttempts() + 1);
            otpRepo.save(otp); // vẫn lưu số lần sai dù ném lỗi (noRollbackFor)
            int left = maxAttempts - otp.getAttempts();
            throw ApiException.badRequest("OTP_WRONG", "Mã chưa đúng. Còn " + left + " lần thử");
        }

        otp.setConsumed(true);
        Customer customer = customerRepo.findByPhone(req.phone()).orElseGet(() -> {
            Customer c = new Customer();
            c.setPhone(req.phone());
            c.setMember(true);
            c.setCreatedAt(LocalDateTime.now());
            return customerRepo.save(c);
        });

        AuthToken token = new AuthToken();
        token.setToken(UUID.randomUUID().toString().replace("-", "") + Long.toHexString(random.nextLong()));
        token.setCustomer(customer);
        token.setExpiresAt(LocalDateTime.now().plusDays(tokenDays));
        tokenRepo.save(token);

        // Giữ giỏ: gắn giỏ vãng lai vào tài khoản vừa đăng nhập
        if (req.cartId() != null && !req.cartId().isBlank()) {
            cartService.attachToCustomer(req.cartId(), customer);
        }
        return new LoginResult(token.getToken(), AuthDtos.toDto(customer));
    }

    @Transactional(readOnly = true)
    public Optional<Customer> findByToken(String token) {
        return tokenRepo.findById(token)
                .filter(t -> t.getExpiresAt().isAfter(LocalDateTime.now()))
                .map(AuthToken::getCustomer);
    }

    @Transactional
    public void logout(String token) {
        tokenRepo.deleteById(token);
    }

    @Transactional
    public CustomerDto updateName(Customer customer, String fullName) {
        Customer c = customerRepo.findById(customer.getId()).orElseThrow();
        c.setFullName(fullName);
        return AuthDtos.toDto(c);
    }

    private static String sha256(String s) {
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(d);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
