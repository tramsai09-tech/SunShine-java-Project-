package com.sunshare.controller;

import com.sunshare.dto.AuthDtos.*;
import com.sunshare.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * REST controller ({@code /api/auth/**}) for fetching the authenticated user's profile,
 * completing profile/personal email, and manager-assisted password resets.
 */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/mark-password-changed")
    public ResponseEntity<Map<String, String>> markPasswordChanged() {
        authService.markPasswordChanged();
        return ResponseEntity.ok(Map.of("message", "Password change recorded"));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<Map<String, String>> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        authService.requestPasswordReset(request);
        return ResponseEntity.ok(Map.of("message", "Password reset request sent to your Community Manager"));
    }

    @PostMapping("/reset-password")
    @PreAuthorize("hasAnyRole('PLATFORM_ADMIN', 'COMMUNITY_MANAGER')")
    public ResponseEntity<Map<String, String>> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPasswordByManager(request);
        return ResponseEntity.ok(Map.of("message", "Password reset successfully"));
    }

    @PostMapping("/complete-profile")
    public ResponseEntity<UserProfileResponse> completeProfile(@Valid @RequestBody CompleteProfileRequest request) {
        return ResponseEntity.ok(authService.completeProfile(request));
    }

    @GetMapping("/me")
    public ResponseEntity<UserProfileResponse> me() {
        return ResponseEntity.ok(authService.getCurrentProfile());
    }
}
