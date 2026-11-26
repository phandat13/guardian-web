package com.guardian.web.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public final class AuthDtos {
    private AuthDtos() {}

    public static final String PHONE_REGEX = "^0\\d{9}$";

    public record OtpRequest(
            @NotBlank(message = "Vui lòng nhập số điện thoại")
            @Pattern(regexp = PHONE_REGEX, message = "Số điện thoại gồm 10 số, bắt đầu bằng 0")
            String phone) {}

    /** devCode chỉ có khi app.otp.dev-mode=true (giả lập SMS). */
    public record OtpSent(String phone, int expiresInSeconds, int resendInSeconds, String devCode) {}

    public record OtpVerify(
            @NotBlank @Pattern(regexp = PHONE_REGEX, message = "Số điện thoại không hợp lệ") String phone,
            @NotBlank(message = "Vui lòng nhập mã OTP") @Pattern(regexp = "^\\d{6}$", message = "Mã OTP gồm 6 số") String code,
            String cartId) {}

    public record CustomerDto(Long id, String phone, String fullName, boolean member) {}

    public record LoginResult(String token, CustomerDto customer) {}

    public static CustomerDto toDto(Customer c) {
        return new CustomerDto(c.getId(), c.getPhone(), c.getFullName(), c.isMember());
    }
}
