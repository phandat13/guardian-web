package com.guardian.web.auth;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "customers")
@Getter @Setter @NoArgsConstructor
public class Customer {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String phone;
    private String email;
    @Column(name = "full_name")
    private String fullName;
    /** Đăng ký nhanh bằng OTP = thành viên Hội Cam. */
    @Column(name = "is_member")
    private boolean member = true;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
