package com.sunshare.repository;

import com.sunshare.models.EnergyReading;
import com.sunshare.enums.ReadingStatus;
import com.sunshare.enums.ReadingType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * Spring Data JPA repository for {@link EnergyReading} overlap detection, cumulative
 * reading sequencing, and {@code APPROVED}-only dashboard aggregations.
 */
public interface EnergyReadingRepository extends JpaRepository<EnergyReading, Long> {

    Page<EnergyReading> findByCommunityIdAndStatus(Long communityId, ReadingStatus status, Pageable pageable);

    Page<EnergyReading> findByCommunityId(Long communityId, Pageable pageable);

    Page<EnergyReading> findByResidenceIdOrderByPeriodStartDesc(Long residenceId, Pageable pageable);

    List<EnergyReading> findByInstallationIdOrderByPeriodStartDesc(Long installationId);

    @Query("""
            SELECT COUNT(r) > 0 FROM EnergyReading r
            WHERE r.meter.id = :meterId
              AND r.readingType = :readingType
              AND r.status <> com.sunshare.enums.ReadingStatus.REJECTED
              AND r.periodStart <= :periodEnd
              AND r.periodEnd >= :periodStart
            """)
    boolean existsOverlappingActiveReading(@Param("meterId") Long meterId,
                                           @Param("readingType") ReadingType readingType,
                                           @Param("periodStart") LocalDate periodStart,
                                           @Param("periodEnd") LocalDate periodEnd);

    Optional<EnergyReading> findTopByMeterIdAndStatusOrderByPeriodEndDesc(Long meterId, ReadingStatus status);

    @Query("""
            SELECT COALESCE(SUM(COALESCE(r.calculatedKwh, r.quantityKwh)), 0)
            FROM EnergyReading r
            WHERE r.status = com.sunshare.enums.ReadingStatus.APPROVED
              AND r.readingType = :readingType
            """)
    BigDecimal sumApprovedByReadingType(@Param("readingType") ReadingType readingType);

    @Query("""
            SELECT COALESCE(SUM(COALESCE(r.calculatedKwh, r.quantityKwh)), 0)
            FROM EnergyReading r
            WHERE r.community.id = :communityId
              AND r.status = com.sunshare.enums.ReadingStatus.APPROVED
              AND r.readingType = :readingType
              AND (:fromDate IS NULL OR r.periodStart >= :fromDate)
              AND (:toDate IS NULL OR r.periodEnd <= :toDate)
            """)
    BigDecimal sumApprovedByCommunityAndType(@Param("communityId") Long communityId,
                                             @Param("readingType") ReadingType readingType,
                                             @Param("fromDate") LocalDate fromDate,
                                             @Param("toDate") LocalDate toDate);

    @Query("""
            SELECT COALESCE(SUM(COALESCE(r.calculatedKwh, r.quantityKwh)), 0)
            FROM EnergyReading r
            WHERE r.residence.id = :residenceId
              AND r.status = com.sunshare.enums.ReadingStatus.APPROVED
              AND r.readingType = :readingType
            """)
    BigDecimal sumApprovedByResidenceAndType(@Param("residenceId") Long residenceId,
                                             @Param("readingType") ReadingType readingType);

    @Query("""
            SELECT COALESCE(SUM(COALESCE(r.calculatedKwh, r.quantityKwh)), 0)
            FROM EnergyReading r
            WHERE r.installation.id = :installationId
              AND r.status = com.sunshare.enums.ReadingStatus.APPROVED
              AND r.readingType = com.sunshare.enums.ReadingType.PRODUCTION
            """)
    BigDecimal sumApprovedByInstallation(@Param("installationId") Long installationId);

    @Query("""
            SELECT r FROM EnergyReading r
            WHERE r.community.id = :communityId
              AND r.status = com.sunshare.enums.ReadingStatus.APPROVED
              AND (:fromDate IS NULL OR r.periodStart >= :fromDate)
              AND (:toDate IS NULL OR r.periodEnd <= :toDate)
            ORDER BY r.periodStart ASC
            """)
    List<EnergyReading> findApprovedByCommunityAndPeriod(@Param("communityId") Long communityId,
                                                         @Param("fromDate") LocalDate fromDate,
                                                         @Param("toDate") LocalDate toDate);

    @Query("""
            SELECT r FROM EnergyReading r
            WHERE r.residence.id = :residenceId
              AND r.status = com.sunshare.enums.ReadingStatus.APPROVED
            ORDER BY r.periodStart ASC
            """)
    List<EnergyReading> findApprovedByResidence(@Param("residenceId") Long residenceId);

    List<EnergyReading> findByInstallationIdAndStatus(Long installationId, ReadingStatus status);

    long countByCommunityIdAndStatus(Long communityId, ReadingStatus status);

    long countByResidenceIdAndStatus(Long residenceId, ReadingStatus status);

    List<EnergyReading> findByStatusOrderByPeriodStartAsc(ReadingStatus status);
}
