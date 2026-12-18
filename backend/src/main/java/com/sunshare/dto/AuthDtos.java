package com.sunshare.dto;

import com.sunshare.enums.AccountStatus;
import com.sunshare.enums.MemberType;
import com.sunshare.enums.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Request and response Data Transfer Objects for Firebase-backed user profiles,
 * manager-assisted password resets, and member profile completion endpoints.
 */
public class AuthDtos {

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ForgotPasswordRequest {
        private Long communityId;
        @NotBlank(message = "Username is required")
        private String username;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ResetPasswordRequest {
        private Long userId;
        @NotBlank(message = "New password is required")
        @Size(min = 8, message = "New password must be at least 8 characters")
        private String newPassword;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CompleteProfileRequest {
        @NotBlank(message = "Name is required")
        private String name;
        @NotBlank(message = "Personal email is required")
        @Email(message = "Valid personal email is required")
        private String personalEmail;
        @NotBlank(message = "Phone number is required")
        private String phone;
        private MemberType memberType;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UserProfileResponse {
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
        private Long communityId;
        private String communityName;
        private Long residenceId;
        private String blockNumber;
        private String flatNumber;
        private boolean mustChangePassword;
        private boolean profileCompleted;
    }
}
