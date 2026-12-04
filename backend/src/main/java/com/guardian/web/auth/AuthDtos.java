package com.guardian.web.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AuthDtos {
    private AuthDtos() {}

    public static final String PHONE_OR_EMPTY = "^$|^0\\d{9}$";

    /** Gửi mã qua SĐT (SMS hoặc Zalo) hoặc qua email. Điền đúng một trong hai: phone / email. Tất cả đều GIẢ LẬP. */
    public record OtpRequest(
            @Pattern(regexp = PHONE_OR_EMPTY, message = "Số điện thoại gồm 10 số, bắt đầu bằng 0") String phone,
            @Email(message = "Email chưa đúng định dạng") @Size(max = 254) String email,
            String channel) {}

    /** devCode chỉ có khi app.otp.dev-mode=true (giả lập). */
    public record OtpSent(String target, String channel, int expiresInSeconds, int resendInSeconds, String devCode) {}

    public record OtpVerify(
            @Pattern(regexp = PHONE_OR_EMPTY, message = "Số điện thoại không hợp lệ") String phone,
            @Email(message = "Email chưa đúng định dạng") @Size(max = 254) String email,
            @NotBlank(message = "Vui lòng nhập mã OTP") @Pattern(regexp = "^\\d{6}$", message = "Mã OTP gồm 6 số") String code,
            String cartId, @Size(max = 100) String fullName) {}

    public record CustomerDto(Long id, String phone, String email, String fullName, boolean member) {}

    public record LoginResult(String token, CustomerDto customer) {}

    public static CustomerDto toDto(Customer c) {
        return new CustomerDto(c.getId(), c.getPhone(), c.getEmail(), c.getFullName(), c.isMember());
    }
}
