package com.sunshare.controller;

import com.sunshare.dto.CommunityDtos.*;
import com.sunshare.enums.AccountStatus;
import com.sunshare.service.CommunityService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/**
 * REST controller ({@code /api/community/**}) for Community Manager operations:
 * community profile, residences, member onboarding, CSV bulk import, and password resets.
 */
@RestController
@RequestMapping("/api/community")
@PreAuthorize("hasRole('COMMUNITY_MANAGER')")
@RequiredArgsConstructor
public class CommunityController {

    private final CommunityService communityService;

    @GetMapping("/profile")
    @PreAuthorize("hasAnyRole('COMMUNITY_MANAGER', 'MEMBER')")
    public ResponseEntity<CommunityResponse> getProfile() {
        return ResponseEntity.ok(communityService.getMyCommunityProfile());
    }

    @PutMapping("/profile")
    public ResponseEntity<CommunityResponse> updateProfile(@Valid @RequestBody CommunityUpdateRequest request) {
        return ResponseEntity.ok(communityService.updateMyCommunityProfile(request));
    }

    @PostMapping("/residences")
    public ResponseEntity<ResidenceResponse> createResidence(@Valid @RequestBody ResidenceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(communityService.createResidence(request));
    }

    @GetMapping("/residences")
    public ResponseEntity<Page<ResidenceResponse>> listResidences(Pageable pageable) {
        return ResponseEntity.ok(communityService.listResidences(pageable));
    }

    @PostMapping("/members")
    public ResponseEntity<MemberResponse> createMember(@Valid @RequestBody CreateMemberRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(communityService.createMember(request));
    }

    @PostMapping(value = "/members/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<CsvImportPreviewResponse> importMembers(
            @RequestPart("file") MultipartFile file,
            @RequestParam(defaultValue = "false") boolean commit) {
        return ResponseEntity.ok(communityService.importMembersCsv(file, commit));
    }

    @PostMapping("/members/bulk-generate")
    public ResponseEntity<CsvImportPreviewResponse> bulkGenerateMembers(
            @Valid @RequestBody BulkGenerateMembersRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(communityService.bulkGenerateMembers(request));
    }

    @GetMapping("/members")
    public ResponseEntity<Page<MemberResponse>> listMembers(Pageable pageable) {
        return ResponseEntity.ok(communityService.listMembers(pageable));
    }

    @PatchMapping("/members/{id}/reset-password")
    public ResponseEntity<MemberResponse> resetMemberPassword(@PathVariable Long id) {
        return ResponseEntity.ok(communityService.resetMemberPassword(id));
    }

    @PatchMapping("/members/{id}/status")
    public ResponseEntity<MemberResponse> updateMemberStatus(
            @PathVariable Long id,
            @RequestParam AccountStatus status) {
        return ResponseEntity.ok(communityService.updateMemberStatus(id, status));
    }
}
