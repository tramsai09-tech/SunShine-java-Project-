package com.sunshare.repository;

import com.sunshare.models.Installation;
import com.sunshare.enums.InstallationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/** Spring Data JPA repository for {@link Installation} owner, residence, and community-status queries. */
public interface InstallationRepository extends JpaRepository<Installation, Long> {
    Page<Installation> findByCommunityId(Long communityId, Pageable pageable);
    Page<Installation> findByCommunityIdAndStatus(Long communityId, InstallationStatus status, Pageable pageable);
    List<Installation> findByOwnerIdOrderByCreatedAtDesc(Long ownerId);
    List<Installation> findByResidenceIdOrderByCreatedAtDesc(Long residenceId);
    List<Installation> findByCommunityIdAndStatus(Long communityId, InstallationStatus status);
    long countByStatus(InstallationStatus status);
    long countByCommunityIdAndStatus(Long communityId, InstallationStatus status);
}
