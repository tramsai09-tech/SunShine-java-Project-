package com.sunshare.controller;

import com.sunshare.dto.InstallationDtos.*;
import com.sunshare.enums.InstallationStatus;
import com.sunshare.service.InstallationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * REST controller ({@code /api/installations/**}) for registering renewable installations,
 * browsing the Community Explorer, and manager approval/rejection reviews.
 */
@RestController
@RequestMapping("/api/installations")
@RequiredArgsConstructor
public class InstallationController {

    private final InstallationService installationService;

    @PostMapping
    @PreAuthorize("hasRole('MEMBER')")
    public ResponseEntity<InstallationResponse> registerInstallation(@Valid @RequestBody InstallationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(installationService.registerInstallation(request));
    }

    @GetMapping("/community-flats")
    @PreAuthorize("hasAnyRole('COMMUNITY_MANAGER', 'MEMBER')")
    public ResponseEntity<List<FlatOption>> getCommunityFlats() {
        return ResponseEntity.ok(installationService.getCommunityFlats());
    }

    @PostMapping("/group")
    @PreAuthorize("hasAnyRole('COMMUNITY_MANAGER', 'MEMBER')")
    public ResponseEntity<List<InstallationResponse>> registerGroupInstallation(
            @Valid @RequestBody GroupInstallationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(installationService.registerGroupInstallation(request));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('COMMUNITY_MANAGER', 'MEMBER')")
    public ResponseEntity<Page<InstallationResponse>> listInstallations(
            @RequestParam(required = false) InstallationStatus status,
            Pageable pageable) {
        return ResponseEntity.ok(installationService.listCommunityInstallations(status, pageable));
    }

    @GetMapping("/my-installations")
    @PreAuthorize("hasRole('MEMBER')")
    public ResponseEntity<List<InstallationResponse>> getMyInstallations() {
        return ResponseEntity.ok(installationService.getMyInstallations());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('COMMUNITY_MANAGER', 'MEMBER')")
    public ResponseEntity<InstallationResponse> getInstallation(@PathVariable Long id) {
        return ResponseEntity.ok(installationService.getInstallationById(id));
    }

    @PatchMapping("/{id}/review")
    @PreAuthorize("hasRole('COMMUNITY_MANAGER')")
    public ResponseEntity<InstallationResponse> reviewInstallation(
            @PathVariable Long id,
            @Valid @RequestBody InstallationReviewRequest request) {
        return ResponseEntity.ok(installationService.reviewInstallation(id, request));
    }
}
