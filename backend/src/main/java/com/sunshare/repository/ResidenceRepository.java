package com.sunshare.repository;

import com.sunshare.models.Residence;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

/** Spring Data JPA repository for {@link Residence} lookups and block/flat uniqueness checks. */
public interface ResidenceRepository extends JpaRepository<Residence, Long> {
    Page<Residence> findByCommunityId(Long communityId, Pageable pageable);
    List<Residence> findByCommunityIdOrderByBlockNumberAscFlatNumberAsc(Long communityId);
    Optional<Residence> findByCommunityIdAndBlockNumberIgnoreCaseAndFlatNumberIgnoreCase(
            Long communityId, String blockNumber, String flatNumber);
    boolean existsByCommunityIdAndBlockNumberIgnoreCaseAndFlatNumberIgnoreCase(
            Long communityId, String blockNumber, String flatNumber);
    long countByCommunityId(Long communityId);
}
