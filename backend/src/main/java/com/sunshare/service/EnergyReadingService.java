package com.sunshare.service;

import com.sunshare.dto.ReadingDtos.*;
import com.sunshare.models.*;
import com.sunshare.enums.*;
import com.sunshare.exception.*;
import com.sunshare.repository.*;
import com.sunshare.security.SecurityUtils;
import com.sunshare.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Service handling production and consumption reading submissions, cumulative meter
 * difference calculations, duplicate/mode-mixing prevention, evidence storage, and manager reviews.
 */
@Service
@RequiredArgsConstructor
public class EnergyReadingService {

    private final EnergyReadingRepository readingRepository;
    private final InstallationRepository installationRepository;
    private final MeterRepository meterRepository;
    private final UserRepository userRepository;
    private final ReadingEvidenceRepository evidenceRepository;
    private final ReadingReviewRepository reviewRepository;
    private final AnomalyRepository anomalyRepository;
    private final AnomalyDetectionService anomalyDetectionService;
    private final FileStorageService fileStorageService;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;

    @Transactional
    public ReadingResponse submitProductionReading(ProductionReadingRequest req, MultipartFile evidenceFile) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        User user = findUser(current.getId());
        if (user.getMemberType() != MemberType.PROSUMER) {
            throw new BusinessRuleException("Only approved PROSUMER accounts can submit production meter readings");
        }

        Installation installation = installationRepository.findById(req.getInstallationId())
                .orElseThrow(() -> new ResourceNotFoundException("Installation not found"));
        if (!installation.getResidence().getId().equals(user.getResidence().getId())) {
            throw new ForbiddenOperationException("Cannot submit readings for another residence's installation");
        }
        if (installation.getStatus() != InstallationStatus.APPROVED) {
            throw new BusinessRuleException("Production readings can only be submitted for APPROVED installations");
        }

        Meter meter = meterRepository.findByInstallationId(installation.getId())
                .orElseThrow(() -> new BusinessRuleException("No production meter configured for this installation"));

        return processReadingSubmission(
                user,
                installation.getResidence(),
                meter,
                installation,
                ReadingType.PRODUCTION,
                req.getReadingMode(),
                req.getPeriodStart(),
                req.getPeriodEnd(),
                req.getQuantityKwh(),
                req.isCorrection(),
                req.getParentReadingId(),
                EvidenceType.INVERTER_SCREENSHOT,
                evidenceFile
        );
    }

    @Transactional
    public ReadingResponse submitConsumptionReading(ConsumptionReadingRequest req, MultipartFile evidenceFile) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        User user = findUser(current.getId());
        if (user.getMemberType() != MemberType.PROSUMER) {
            throw new BusinessRuleException("Only approved PROSUMER accounts can submit production meter readings");
        }
        if (user.getResidence() == null) {
            throw new BusinessRuleException("Member must be assigned to a residence");
        }

        Meter meter;
        if (req.getMeterId() != null) {
            meter = meterRepository.findById(req.getMeterId())
                    .orElseThrow(() -> new ResourceNotFoundException("Meter not found"));
            if (!meter.getResidence().getId().equals(user.getResidence().getId())) {
                throw new ForbiddenOperationException("Meter does not belong to your residence");
            }
            if (meter.getMeterType() != MeterType.CONSUMPTION) {
                throw new BusinessRuleException("Selected meter is not a consumption meter");
            }
        } else {
            List<Meter> meters = meterRepository.findByResidenceIdAndMeterType(user.getResidence().getId(), MeterType.CONSUMPTION);
            if (meters.isEmpty()) {
                meter = meterRepository.save(Meter.builder()
                        .residence(user.getResidence())
                        .meterIdentifier("GRID-" + user.getResidence().getBlockNumber() + "-" + user.getResidence().getFlatNumber())
                        .meterType(MeterType.CONSUMPTION)
                        .sourceType(req.getSourceType() != null ? req.getSourceType() : SourceType.GRID_METER)
                        .unit("kWh")
                        .status("ACTIVE")
                        .build());
            } else {
                meter = meters.get(0);
            }
        }

        return processReadingSubmission(
                user,
                user.getResidence(),
                meter,
                null,
                ReadingType.CONSUMPTION,
                req.getReadingMode(),
                req.getPeriodStart(),
                req.getPeriodEnd(),
                req.getQuantityKwh(),
                req.isCorrection(),
                req.getParentReadingId(),
                req.getEvidenceType() != null ? req.getEvidenceType() : EvidenceType.ELECTRICITY_BILL,
                evidenceFile
        );
    }

    private ReadingResponse processReadingSubmission(
            User user,
            Residence residence,
            Meter meter,
            Installation installation,
            ReadingType readingType,
            ReadingMode readingMode,
            LocalDate periodStart,
            LocalDate periodEnd,
            BigDecimal quantityKwh,
            boolean correction,
            Long parentReadingId,
            EvidenceType evidenceType,
            MultipartFile evidenceFile) {

        if (quantityKwh == null || quantityKwh.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Energy quantity cannot be negative");
        }
        if (periodStart.isAfter(periodEnd)) {
            throw new BadRequestException("Period start date must not be after period end date");
        }
        if (periodEnd.isAfter(LocalDate.now().plusDays(1))) {
            throw new BusinessRuleException("Reading period end date cannot be in the future");
        }

        // Prevent duplicate overlapping readings unless submitted as a correction
        if (!correction && readingRepository.existsOverlappingActiveReading(meter.getId(), readingType, periodStart, periodEnd)) {
            throw new ConflictException("A reading already exists for this meter and overlapping period. Submit as a correction if updating.");
        }

        EnergyReading parentReading = null;
        if (correction && parentReadingId != null) {
            parentReading = readingRepository.findById(parentReadingId)
                    .orElseThrow(() -> new ResourceNotFoundException("Parent reading not found"));
        }

        // Check previous approved reading for cumulative mode and mode consistency
        EnergyReading previousApproved = readingRepository
                .findTopByMeterIdAndStatusOrderByPeriodEndDesc(meter.getId(), ReadingStatus.APPROVED)
                .orElse(null);

        BigDecimal calculatedKwh = null;
        if (previousApproved != null && previousApproved.getReadingMode() != readingMode) {
            throw new BusinessRuleException("Cannot mix PERIOD_VALUE and CUMULATIVE_VALUE modes on the same meter");
        }
        if (readingMode == ReadingMode.CUMULATIVE_VALUE) {
            if (previousApproved != null) {
                if (quantityKwh.compareTo(previousApproved.getQuantityKwh()) < 0) {
                    throw new BusinessRuleException("Cumulative meter reading (" + quantityKwh
                            + ") cannot be less than previous approved reading (" + previousApproved.getQuantityKwh() + ")");
                }
                calculatedKwh = quantityKwh.subtract(previousApproved.getQuantityKwh());
            } else {
                calculatedKwh = quantityKwh;
            }
        }

        EnergyReading reading = EnergyReading.builder()
                .community(residence.getCommunity())
                .residence(residence)
                .meter(meter)
                .installation(installation)
                .submittedBy(user)
                .readingType(readingType)
                .readingMode(readingMode)
                .periodStart(periodStart)
                .periodEnd(periodEnd)
                .quantityKwh(quantityKwh)
                .calculatedKwh(calculatedKwh)
                .correction(correction)
                .parentReading(parentReading)
                .status(ReadingStatus.PENDING_REVIEW)
                .build();

        EnergyReading saved = readingRepository.save(reading);

        boolean hasEvidence = evidenceFile != null && !evidenceFile.isEmpty();
        if (hasEvidence) {
            FileStorageService.StoredFile stored = fileStorageService.store(evidenceFile);
            evidenceRepository.save(ReadingEvidence.builder()
                    .reading(saved)
                    .fileUrl(stored.fileUrl())
                    .originalFilename(stored.originalFilename())
                    .fileType(stored.fileType())
                    .evidenceType(evidenceType)
                    .build());
        }

        List<Anomaly> anomalies = anomalyDetectionService.evaluateAndFlag(saved, hasEvidence, previousApproved);
        if (!anomalies.isEmpty()) {
            List<User> managers = userRepository.findByCommunityIdAndRole(
                    residence.getCommunity().getId(), Role.COMMUNITY_MANAGER);
            for (User manager : managers) {
                notificationService.notifyUser(
                        manager,
                        "Anomaly detected on " + readingType.name().toLowerCase() + " reading #" + saved.getId()
                                + " from " + residence.getBlockNumber() + "-" + residence.getFlatNumber(),
                        NotificationType.ANOMALY_DETECTED
                );
            }
        }

        auditLogService.log(user.getId(), "READING_SUBMITTED", "EnergyReading", saved.getId(),
                readingType + " " + saved.getEffectiveKwh() + " kWh (" + periodStart + " to " + periodEnd + ")");
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public Page<ReadingResponse> getMyReadings(Pageable pageable) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        return readingRepository.findByResidenceIdOrderByPeriodStartDesc(current.getResidenceId(), pageable)
                .map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<ReadingResponse> getCommunityReadings(ReadingStatus status, Pageable pageable) {
        Long communityId = SecurityUtils.getCurrentUser().getCommunityId();
        Page<EnergyReading> page = status != null
                ? readingRepository.findByCommunityIdAndStatus(communityId, status, pageable)
                : readingRepository.findByCommunityId(communityId, pageable);
        return page.map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public ReadingResponse getReadingById(Long id) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        EnergyReading reading = readingRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Reading not found"));
        SecurityUtils.assertSameCommunity(reading.getCommunity().getId());

        if (current.getRole() == Role.MEMBER && !reading.getResidence().getId().equals(current.getResidenceId())) {
            throw new ForbiddenOperationException("Cannot view another residence's reading");
        }
        return toResponse(reading);
    }

    @Transactional
    public ReadingResponse reviewReading(Long readingId, ReadingReviewRequest req) {
        UserPrincipal manager = SecurityUtils.getCurrentUser();
        User reviewer = findUser(manager.getId());

        EnergyReading reading = readingRepository.findById(readingId)
                .orElseThrow(() -> new ResourceNotFoundException("Reading not found"));
        SecurityUtils.assertSameCommunity(reading.getCommunity().getId());

        if (req.getDecision() != ReadingStatus.APPROVED
                && req.getDecision() != ReadingStatus.REJECTED
                && req.getDecision() != ReadingStatus.CORRECTION_REQUESTED) {
            throw new BadRequestException("Decision must be APPROVED, REJECTED, or CORRECTION_REQUESTED");
        }
        if (reading.getStatus() == ReadingStatus.APPROVED && req.getDecision() == ReadingStatus.APPROVED) {
            throw new ConflictException("Reading is already approved");
        }

        reading.setStatus(req.getDecision());
        EnergyReading saved = readingRepository.save(reading);

        reviewRepository.save(ReadingReview.builder()
                .reading(saved)
                .reviewer(reviewer)
                .decision(req.getDecision())
                .remarks(req.getRemarks())
                .build());

        NotificationType notifType = switch (req.getDecision()) {
            case APPROVED -> NotificationType.READING_APPROVED;
            case REJECTED -> NotificationType.READING_REJECTED;
            default -> NotificationType.READING_CORRECTION_REQUESTED;
        };
        notificationService.notifyUser(saved.getSubmittedBy(),
                "Your " + saved.getReadingType().name().toLowerCase() + " reading (#" + saved.getId()
                        + ") was " + req.getDecision().name() + (req.getRemarks() != null ? ": " + req.getRemarks() : ""),
                notifType);

        auditLogService.log(reviewer.getId(), "READING_" + req.getDecision().name(), "EnergyReading", saved.getId(),
                "Remarks: " + req.getRemarks());
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<ReadingReviewResponse> getReadingReviewHistory(Long readingId) {
        EnergyReading reading = readingRepository.findById(readingId)
                .orElseThrow(() -> new ResourceNotFoundException("Reading not found"));
        SecurityUtils.assertSameCommunity(reading.getCommunity().getId());

        return reviewRepository.findByReadingIdOrderByReviewedAtDesc(readingId).stream()
                .map(r -> ReadingReviewResponse.builder()
                        .id(r.getId())
                        .reviewerId(r.getReviewer().getId())
                        .reviewerName(r.getReviewer().getName())
                        .decision(r.getDecision())
                        .remarks(r.getRemarks())
                        .reviewedAt(r.getReviewedAt())
                        .build())
                .toList();
    }

    private User findUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private ReadingResponse toResponse(EnergyReading r) {
        List<ReadingEvidenceResponse> evidences = evidenceRepository.findByReadingId(r.getId()).stream()
                .map(e -> ReadingEvidenceResponse.builder()
                        .id(e.getId())
                        .fileUrl(e.getFileUrl())
                        .originalFilename(e.getOriginalFilename())
                        .fileType(e.getFileType())
                        .evidenceType(e.getEvidenceType())
                        .uploadedAt(e.getUploadedAt())
                        .build())
                .toList();

        List<AnomalyResponse> anomalies = anomalyRepository.findByReadingId(r.getId()).stream()
                .map(anomalyDetectionService::toResponse)
                .toList();

        return ReadingResponse.builder()
                .id(r.getId())
                .communityId(r.getCommunity().getId())
                .residenceId(r.getResidence().getId())
                .blockNumber(r.getResidence().getBlockNumber())
                .flatNumber(r.getResidence().getFlatNumber())
                .meterId(r.getMeter().getId())
                .meterIdentifier(r.getMeter().getMeterIdentifier())
                .installationId(r.getInstallation() != null ? r.getInstallation().getId() : null)
                .installationName(r.getInstallation() != null ? r.getInstallation().getInstallationName() : null)
                .submittedById(r.getSubmittedBy().getId())
                .submittedByName(r.getSubmittedBy().getName())
                .readingType(r.getReadingType())
                .readingMode(r.getReadingMode())
                .periodStart(r.getPeriodStart())
                .periodEnd(r.getPeriodEnd())
                .quantityKwh(r.getQuantityKwh())
                .calculatedKwh(r.getCalculatedKwh())
                .effectiveKwh(r.getEffectiveKwh())
                .correction(r.isCorrection())
                .parentReadingId(r.getParentReading() != null ? r.getParentReading().getId() : null)
                .status(r.getStatus())
                .evidences(evidences)
                .anomalies(anomalies)
                .createdAt(r.getCreatedAt())
                .build();
    }
}
