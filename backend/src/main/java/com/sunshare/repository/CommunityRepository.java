package com.sunshare.repository;

import com.sunshare.models.Community;
import com.sunshare.enums.CommunityStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/** Spring Data JPA repository for {@link Community} persistence and status-based queries. */
public interface CommunityRepository extends JpaRepository<Community, Long> {
    Page<Community> findByStatus(CommunityStatus status, Pageable pageable);
    List<Community> findByStatusOrderByNameAsc(CommunityStatus status);
    long countByStatus(CommunityStatus status);
}
