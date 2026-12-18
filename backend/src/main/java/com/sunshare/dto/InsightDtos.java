package com.sunshare.dto;

import com.sunshare.enums.NotificationType;
import com.sunshare.enums.PostCategory;
import com.sunshare.enums.PostStatus;
import jakarta.validation.constraints.NotBlank;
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
 * Data Transfer Objects for personal/community energy dashboards, monthly trends,
 * installation comparisons, Opportunity Board posts, notifications, and emission reports.
 */
public class InsightDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PersonalInsightResponse {
        private BigDecimal totalApprovedConsumptionKwh;
        private BigDecimal totalApprovedGenerationKwh;
        private BigDecimal estimatedNetEnergyBalanceKwh;
        private String balanceDisclaimer;
        private long pendingReadingsCount;
        private long approvedReadingsCount;
        private long rejectedReadingsCount;
        private long myInstallationsCount;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CommunityInsightResponse {
        private Long communityId;
        private String communityName;
        private BigDecimal totalApprovedGenerationKwh;
        private BigDecimal totalApprovedConsumptionKwh;
        private BigDecimal estimatedSelfConsumptionKwh;
        private long registeredInstallationsCount;
        private long activeProsumersCount;
        private long consumersCount;
        private long totalResidencesCount;
        private long pendingReadingApprovalsCount;
        private long openAnomaliesCount;
        private double readingCompletenessPercent;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MonthlyTrendPoint {
        private String month; // YYYY-MM
        private BigDecimal generationKwh;
        private BigDecimal consumptionKwh;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class InstallationSummaryPoint {
        private Long installationId;
        private String installationName;
        private String blockNumber;
        private String flatNumber;
        private BigDecimal capacityKw;
        private BigDecimal approvedGenerationKwh;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CommunityPostRequest {
        @NotBlank(message = "Title is required")
        private String title;
        @NotBlank(message = "Description is required")
        private String description;
        @NotNull(message = "Category is required")
        private PostCategory category;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PostModerationRequest {
        @NotNull(message = "Status is required")
        private PostStatus status;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CommunityPostResponse {
        private Long id;
        private Long communityId;
        private Long authorId;
        private String authorName;
        private String title;
        private String description;
        private PostCategory category;
        private PostStatus status;
        private LocalDateTime createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class NotificationResponse {
        private Long id;
        private String message;
        private NotificationType notificationType;
        private boolean read;
        private LocalDateTime createdAt;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class EmissionReportResponse {
        private Long communityId;
        private String communityName;
        private LocalDate fromDate;
        private LocalDate toDate;
        private BigDecimal approvedGenerationKwh;
        private BigDecimal approvedConsumptionKwh;
        private BigDecimal emissionFactorKgPerKwh;
        private String emissionFactorSource;
        private LocalDate emissionFactorEffectiveFrom;
        private BigDecimal estimatedAvoidedEmissionsKgCo2;
        private String methodologyDisclosure;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ForecastPoint {
        private String month;
        private BigDecimal predictedGenerationKwh;
        private BigDecimal predictedConsumptionKwh;
        private BigDecimal estimatedNetBalanceKwh;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ForecastResponse {
        private String scope;
        private String method;
        private String disclaimer;
        private List<ForecastPoint> forecasts;
    }
}
