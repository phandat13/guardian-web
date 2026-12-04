package com.guardian.web.auth;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;

public interface OtpCodeRepository extends JpaRepository<OtpCode, Long> {
    Optional<OtpCode> findFirstByPhoneOrderByCreatedAtDesc(String phone);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<OtpCode> findTopByPhoneOrderByCreatedAtDesc(String phone);
}
