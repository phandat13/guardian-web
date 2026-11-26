package com.guardian.web.routine;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface RoutineStepRepository extends JpaRepository<RoutineStep, Long> {
    List<RoutineStep> findByCustomerId(Long customerId);
    void deleteByCustomerId(Long customerId);
}
