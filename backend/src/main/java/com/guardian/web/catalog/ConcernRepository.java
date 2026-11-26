package com.guardian.web.catalog;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ConcernRepository extends JpaRepository<Concern, String> {
    List<Concern> findAllByOrderBySortOrder();
}
