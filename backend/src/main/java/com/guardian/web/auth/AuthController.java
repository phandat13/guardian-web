package com.guardian.web.auth;

import com.guardian.web.auth.AuthDtos.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/otp/request")
    public OtpSent requestOtp(@Valid @RequestBody OtpRequest req) {
        return authService.requestOtp(req.phone());
    }

    @PostMapping("/otp/verify")
    public LoginResult verify(@Valid @RequestBody OtpVerify req) {
        return authService.verifyOtp(req);
    }

    @GetMapping("/me")
    public CustomerDto me(@CurrentCustomer Customer customer) {
        return AuthDtos.toDto(customer);
    }

    @PatchMapping("/me")
    public CustomerDto updateMe(@CurrentCustomer Customer customer, @RequestBody Map<String, String> body) {
        return authService.updateName(customer, body.get("fullName"));
    }

    @PostMapping("/logout")
    public void logout(@RequestHeader(value = "Authorization", required = false) String header) {
        if (header != null && header.startsWith("Bearer ")) authService.logout(header.substring(7).trim());
    }
}
