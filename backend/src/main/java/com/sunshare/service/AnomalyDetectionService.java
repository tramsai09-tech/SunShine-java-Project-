package com.sunshare.service;

import com.sunshare.dto.ReadingDtos.AnomalyResponse;
import com.sunshare.models.Anomaly;
import com.sunshare.models.EnergyReading;
import com.sunshare.enums.*;
import com.sunshare.exception.ResourceNotFoundException;
import com.sunshare.repository.AnomalyRepository;
import com.sunshare.repository.EnergyReadingRepository;
import com.sunshare.security.SecurityUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/**
 * Rule-based data quality service that inspects submitted readings for missing evidence,
 * capacity plausibility violations, historical spikes, and period gaps without auto-rejecting them.
 */
@Service
@RequiredArgsConstructor
public class AnomalyDetectionService {

    private final AnomalyRepository anomalyRepository;
    private final EnergyReadingRepository readingRepository;

    @Value("${sunshare.anomaly.capacity-factor-hours-per-day:10.0}")
    private double maxSunHoursPerDay;

    @Value("${sunshare.anomaly.spike-multiplier:2.5}")
    private double spikeMultiplier;

    @Transactional
    public List<Anomaly> evaluateAndFlag(EnergyReading reading, boolean hasEvidence, EnergyReading previousApproved) {
        List<Anomaly> detected = new ArrayList<>();
        BigDecimal effectiveKwh = reading.getEffectiveKwh();

        // 1. Missing evidence
        if (!hasEvidence) {
            detected.add(buildAnomaly(reading, AnomalyType.MISSING_EVIDENCE, AnomalySeverity.LOW,
                    "No supporting evidence document was attached to this reading."));
        }

        // 2. Capacity plausibility check for production readings
        if (reading.getReadingType() == ReadingType.PRODUCTION && reading.getInstallation() != null) {
            long days = Math.max(1, ChronoUnit.DAYS.between(reading.getPeriodStart(), reading.getPeriodEnd()) + 1);
            BigDecimal maxPlausible = reading.getInstallation().getCapacityKw()
                    .multiply(BigDecimal.valueOf(days))
                    .multiply(BigDecimal.valueOf(maxSunHoursPerDay));
            if (effectiveKwh.compareTo(maxPlausible) > 0) {
                detected.add(buildAnomaly(reading, AnomalyType.CAPACITY_EXCEEDED, AnomalySeverity.HIGH,
                        String.format("Reported generation %.2f kWh exceeds capacity-based plausibility limit %.2f kWh for %d days.",
                                effectiveKwh, maxPlausible, days)));
            }
        }

        // 3. Historical spike check
        if (reading.getInstallation() != null) {
            List<EnergyReading> history = readingRepository.findByInstallationIdAndStatus(
                    reading.getInstallation().getId(), ReadingStatus.APPROVED);
            if (!history.isEmpty()) {
                BigDecimal sum = history.stream()
                        .map(EnergyReading::getEffectiveKwh)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
                BigDecimal avg = sum.divide(BigDecimal.valueOf(history.size()), 3, RoundingMode.HALF_UP);
                if (avg.compareTo(BigDecimal.ZERO) > 0) {
                    BigDecimal threshold = avg.multiply(BigDecimal.valueOf(spikeMultiplier));
                    if (effectiveKwh.compareTo(threshold) > 0) {
                        detected.add(buildAnomaly(reading, AnomalyType.HISTORICAL_SPIKE, AnomalySeverity.MEDIUM,
                                String.format("Reported %.2f kWh is significantly higher than historical average %.2f kWh.",
                                        effectiveKwh, avg)));
                    }
                }
            }
        }

        // 4. Missing period gap check (> 35 days since previous approved reading)
        if (previousApproved != null) {
            long gapDays = ChronoUnit.DAYS.between(previousApproved.getPeriodEnd(), reading.getPeriodStart());
            if (gapDays > 35) {
                detected.add(buildAnomaly(reading, AnomalyType.MISSING_PERIOD, AnomalySeverity.LOW,
                        String.format("Gap of %d days detected since previous approved reading ending %s.",
                                gapDays, previousApproved.getPeriodEnd())));
            }
        }

        return detected.isEmpty() ? List.of() : anomalyRepository.saveAll(detected);
    }

    @Transactional(readOnly = true)
    public Page<AnomalyResponse> listCommunityAnomalies(AnomalyStatus status, Pageable pageable) {
        Long communityId = SecurityUtils.getCurrentUser().getCommunityId();
        Page<Anomaly> page = status != null
                ? anomalyRepository.findByCommunityIdAndStatus(communityId, status, pageable)
                : anomalyRepository.findByCommunityId(communityId, pageable);
        return page.map(this::toResponse);
    }

    @Transactional
    public AnomalyResponse updateAnomalyStatus(Long anomalyId, AnomalyStatus status) {
        Anomaly anomaly = anomalyRepository.findById(anomalyId)
                .orElseThrow(() -> new ResourceNotFoundException("Anomaly not found"));
        SecurityUtils.assertSameCommunity(anomaly.getCommunity().getId());
        anomaly.setStatus(status);
        if (status == AnomalyStatus.RESOLVED || status == AnomalyStatus.DISMISSED) {
            anomaly.setResolvedAt(LocalDateTime.now());
        }
        return toResponse(anomalyRepository.save(anomaly));
    }

    public AnomalyResponse toResponse(Anomaly a) {
        return AnomalyResponse.builder()
                .id(a.getId())
                .readingId(a.getReading().getId())
                .anomalyType(a.getAnomalyType())
                .severity(a.getSeverity())
                .description(a.getDescription())
                .status(a.getStatus())
                .detectedAt(a.getDetectedAt())
                .resolvedAt(a.getResolvedAt())
                .build();
    }

    private Anomaly buildAnomaly(EnergyReading reading, AnomalyType type, AnomalySeverity severity, String desc) {
        return Anomaly.builder()
                .reading(reading)
                .community(reading.getCommunity())
                .anomalyType(type)
                .severity(severity)
                .description(desc)
                .status(AnomalyStatus.OPEN)
                .build();
    }
}
