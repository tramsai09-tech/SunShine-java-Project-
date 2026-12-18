package com.sunshare.repository;

import com.sunshare.models.Anomaly;
import com.sunshare.enums.AnomalyStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/** Spring Data JPA repository for {@link Anomaly} alerts scoped by community, status, or reading. */
public interface AnomalyRepository extends JpaRepository<Anomaly, Long> {
    Page<Anomaly> findByCommunityId(Long communityId, Pageable pageable);
    Page<Anomaly> findByCommunityIdAndStatus(Long communityId, AnomalyStatus status, Pageable pageable);
    List<Anomaly> findByReadingId(Long readingId);
    long countByCommunityIdAndStatus(Long communityId, AnomalyStatus status);
}
