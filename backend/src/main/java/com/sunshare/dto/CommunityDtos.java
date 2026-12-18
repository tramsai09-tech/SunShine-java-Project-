package com.sunshare.dto;

import com.sunshare.enums.AccountStatus;
import com.sunshare.enums.CommunityStatus;
import com.sunshare.enums.MemberType;
import com.sunshare.enums.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Data Transfer Objects for public landing-page statistics, community registration/updates,
 * residence management, member onboarding, and CSV bulk import previews/results.
 */
public class CommunityDtos {

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CommunityRegistrationRequest {
        @NotBlank(message = "Community name is required")
        private String name;
        @NotBlank(message = "Address is required")
        private String address;
        @NotBlank(message = "City is required")
        private String city;
        @NotBlank(message = "State is required")
        private String state;
        @NotBlank(message = "Contact number is required")
        private String contactNumber;
        @Email(message = "Invalid contact email")
        private String contactEmail;
        private String description;
        @Min(value = 1, message = "Approximate residences must be at least 1")
        private Integer approxResidences;
        @Min(value = 1, message = "Number of blocks must be at least 1")
        private Integer numBlocks;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CommunityUpdateRequest {
        @NotBlank(message = "Community name is required")
        private String name;
        @NotBlank(message = "Address is required")
        private String address;
        @NotBlank(message = "City is required")
        private String city;
        @NotBlank(message = "State is required")
        private String state;
        @NotBlank(message = "Contact number is required")
        private String contactNumber;
        @Email(message = "Invalid contact email")
        private String contactEmail;
        private String description;
        private Integer approxResidences;
        private Integer numBlocks;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CommunityResponse {
        private Long id;
        private String name;
        private String address;
        private String city;
        private String state;
        private String contactNumber;
        private String contactEmail;
        private String description;
        private Integer approxResidences;
        private Integer numBlocks;
        private CommunityStatus status;
        private LocalDateTime createdAt;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CreateManagerRequest {
        @NotBlank(message = "Manager name is required")
        private String name;
        @NotBlank(message = "Username is required")
        private String username;
        @Email(message = "Valid email is required")
        private String email;
        private String phone;
        private String temporaryPassword;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ResidenceRequest {
        @NotBlank(message = "Block number is required")
        private String blockNumber;
        @NotBlank(message = "Flat number is required")
        private String flatNumber;
        private String street;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ResidenceResponse {
        private Long id;
        private Long communityId;
        private String blockNumber;
        private String flatNumber;
        private String street;
        private String status;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CreateMemberRequest {
        @NotNull(message = "Residence ID is required")
        private Long residenceId;
        @NotBlank(message = "Member name is required")
        private String name;
        private String username;
        @NotNull(message = "Member type is required")
        private MemberType memberType;
        private String email;
        private String phone;
        private String temporaryPassword;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MemberResponse {
        private Long id;
        private String firebaseUid;
        private String name;
        private String username;
        private String loginEmail;
        private String personalEmail;
        private String phone;
        private Role role;
        private MemberType memberType;
        private AccountStatus accountStatus;
        private Long residenceId;
        private String blockNumber;
        private String flatNumber;
        private boolean mustChangePassword;
        private String temporaryPassword; // populated only on creation or password reset
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CsvImportRowResult {
        private int rowNumber;
        private String blockNumber;
        private String flatNumber;
        private String memberType;
        private String generatedUsername;
        private String loginEmail;
        private String temporaryPassword;
        private boolean valid;
        private String errorMessage;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CsvImportPreviewResponse {
        private int totalRows;
        private int validRows;
        private int invalidRows;
        private boolean committed;
        private List<CsvImportRowResult> rows;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BulkGenerateMembersRequest {
        private List<String> blocksOrStreets;
        @Min(value = 1, message = "Number of blocks/streets must be at least 1")
        private Integer numberOfBlocks;
        @NotNull(message = "Flats per block is required")
        @Min(value = 1, message = "Flats per block must be at least 1")
        private Integer flatsPerBlock;
        private Integer startingFlatNumber = 101;
        @NotNull(message = "Default member type is required")
        private MemberType defaultMemberType;
        private String defaultPassword;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PublicStatsResponse {
        private long registeredCommunities;
        private long participatingResidences;
        private long registeredInstallations;
        private BigDecimal approvedGenerationKwh;
        private BigDecimal totalRecordedConsumptionKwh;
    }
}
