package com.sunshare.dto;

import com.sunshare.enums.*;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Data Transfer Objects for submitting production/consumption energy readings,
 * uploading evidence metadata, reviewing readings, and reporting detected anomalies.
 */
public class ReadingDtos {

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ProductionReadingRequest {
        @NotNull(message = "Installation ID is required")
        private Long installationId;
        @NotNull(message = "Period start date is required")
        private LocalDate periodStart;
        @NotNull(message = "Period end date is required")
        private LocalDate periodEnd;
        @NotNull(message = "Generation in kWh is required")
        @DecimalMin(value = "0.0", message = "Generation cannot be negative")
        private BigDecimal quantityKwh;
        @NotNull(message = "Reading mode is required")
        private ReadingMode readingMode;
        private SourceType sourceType;
        private boolean correction;
        private Long parentReadingId;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ConsumptionReadingRequest {
        private Long meterId;
        @NotNull(message = "Period start date is required")
        private LocalDate periodStart;
        @NotNull(message = "Period end date is required")
        private LocalDate periodEnd;
        @NotNull(message = "Consumption in kWh is required")
        @DecimalMin(value = "0.0", message = "Consumption cannot be negative")
        private BigDecimal quantityKwh;
        @NotNull(message = "Reading mode is required")
        private ReadingMode readingMode;
        private SourceType sourceType;
        private EvidenceType evidenceType;
        private boolean correction;
        private Long parentReadingId;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ReadingReviewRequest {
        @NotNull(message = "Decision is required")
        private ReadingStatus decision;
        private String remarks;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ReadingEvidenceResponse {
        private Long id;
        private String fileUrl;
        private String originalFilename;
        private String fileType;
        private EvidenceType evidenceType;
        private LocalDateTime uploadedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ReadingReviewResponse {
        private Long id;
        private Long reviewerId;
        private String reviewerName;
        private ReadingStatus decision;
        private String remarks;
        private LocalDateTime reviewedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AnomalyResponse {
        private Long id;
        private Long readingId;
        private AnomalyType anomalyType;
        private AnomalySeverity severity;
        private String description;
        private AnomalyStatus status;
        private LocalDateTime detectedAt;
        private LocalDateTime resolvedAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ReadingResponse {
        private Long id;
        private Long communityId;
        private Long residenceId;
        private String blockNumber;
        private String flatNumber;
        private Long meterId;
        private String meterIdentifier;
        private Long installationId;
        private String installationName;
        private Long submittedById;
        private String submittedByName;
        private ReadingType readingType;
        private ReadingMode readingMode;
        private LocalDate periodStart;
        private LocalDate periodEnd;
        private BigDecimal quantityKwh;
        private BigDecimal calculatedKwh;
        private BigDecimal effectiveKwh;
        private boolean correction;
        private Long parentReadingId;
        private ReadingStatus status;
        private List<ReadingEvidenceResponse> evidences;
        private List<AnomalyResponse> anomalies;
        private LocalDateTime createdAt;
    }
}
