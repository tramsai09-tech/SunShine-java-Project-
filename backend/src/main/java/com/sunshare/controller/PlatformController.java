package com.sunshare.controller;

import com.sunshare.dto.CommunityDtos.*;
import com.sunshare.enums.CommunityStatus;
import com.sunshare.service.CommunityService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * REST controller ({@code /api/platform/**}) for public community registration requests
 * and Platform Administrator community approval, status updates, and manager creation.
 */
@RestController
@RequestMapping("/api/platform")
@RequiredArgsConstructor
public class PlatformController {

    private final CommunityService communityService;

    @PostMapping("/communities")
    public ResponseEntity<CommunityResponse> registerCommunity(@Valid @RequestBody CommunityRegistrationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(communityService.registerCommunityRequest(request));
    }

    @GetMapping("/communities")
    @PreAuthorize("hasRole('PLATFORM_ADMIN')")
    public ResponseEntity<Page<CommunityResponse>> listCommunities(
            @RequestParam(required = false) CommunityStatus status,
            Pageable pageable) {
        return ResponseEntity.ok(communityService.listCommunities(status, pageable));
    }

    @PatchMapping("/communities/{id}/approve")
    @PreAuthorize("hasRole('PLATFORM_ADMIN')")
    public ResponseEntity<CommunityResponse> approveCommunity(@PathVariable Long id) {
        return ResponseEntity.ok(communityService.updateCommunityStatus(id, CommunityStatus.ACTIVE));
    }

    @PatchMapping("/communities/{id}/status")
    @PreAuthorize("hasRole('PLATFORM_ADMIN')")
    public ResponseEntity<CommunityResponse> updateStatus(
            @PathVariable Long id,
            @RequestParam CommunityStatus status) {
        return ResponseEntity.ok(communityService.updateCommunityStatus(id, status));
    }

    @PostMapping("/communities/{id}/manager")
    @PreAuthorize("hasRole('PLATFORM_ADMIN')")
    public ResponseEntity<MemberResponse> createManager(
            @PathVariable Long id,
            @Valid @RequestBody CreateManagerRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(communityService.createCommunityManager(id, request));
    }
}
