package com.guardian.web.auth;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "otp_codes")
@Getter @Setter @NoArgsConstructor
public class OtpCode {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String phone;
    @Column(name = "code_hash")
    private String codeHash;
    @Column(name = "expires_at")
    private LocalDateTime expiresAt;
    private int attempts;
    private boolean consumed;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
