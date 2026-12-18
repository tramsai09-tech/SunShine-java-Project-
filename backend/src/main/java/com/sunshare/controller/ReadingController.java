package com.sunshare.controller;

import com.sunshare.dto.ReadingDtos.*;
import com.sunshare.enums.AnomalyStatus;
import com.sunshare.enums.ReadingStatus;
import com.sunshare.service.AnomalyDetectionService;
import com.sunshare.service.EnergyReadingService;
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

import java.util.List;

/**
 * REST controller ({@code /api/readings/**}) for submitting production/consumption readings
 * with multipart evidence, managing the review queue, and resolving flagged anomalies.
 */
@RestController
@RequestMapping("/api/readings")
@RequiredArgsConstructor
public class ReadingController {

    private final EnergyReadingService readingService;
    private final AnomalyDetectionService anomalyDetectionService;

    @PostMapping(value = "/production", consumes = {MediaType.MULTIPART_FORM_DATA_VALUE})
    @PreAuthorize("hasRole('MEMBER')")
    public ResponseEntity<ReadingResponse> submitProduction(
            @Valid @RequestPart("reading") ProductionReadingRequest request,
            @RequestPart(value = "file", required = false) MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED).body(readingService.submitProductionReading(request, file));
    }

    @PostMapping(value = "/consumption", consumes = {MediaType.MULTIPART_FORM_DATA_VALUE})
    @PreAuthorize("hasRole('MEMBER')")
    public ResponseEntity<ReadingResponse> submitConsumption(
            @Valid @RequestPart("reading") ConsumptionReadingRequest request,
            @RequestPart(value = "file", required = false) MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED).body(readingService.submitConsumptionReading(request, file));
    }

    @GetMapping("/my-readings")
    @PreAuthorize("hasRole('MEMBER')")
    public ResponseEntity<Page<ReadingResponse>> getMyReadings(Pageable pageable) {
        return ResponseEntity.ok(readingService.getMyReadings(pageable));
    }

    @GetMapping("/pending")
    @PreAuthorize("hasRole('COMMUNITY_MANAGER')")
    public ResponseEntity<Page<ReadingResponse>> getPendingReadings(Pageable pageable) {
        return ResponseEntity.ok(readingService.getCommunityReadings(ReadingStatus.PENDING_REVIEW, pageable));
    }

    @GetMapping
    @PreAuthorize("hasRole('COMMUNITY_MANAGER')")
    public ResponseEntity<Page<ReadingResponse>> listCommunityReadings(
            @RequestParam(required = false) ReadingStatus status,
            Pageable pageable) {
        return ResponseEntity.ok(readingService.getCommunityReadings(status, pageable));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('COMMUNITY_MANAGER', 'MEMBER')")
    public ResponseEntity<ReadingResponse> getReading(@PathVariable Long id) {
        return ResponseEntity.ok(readingService.getReadingById(id));
    }

    @PatchMapping("/{id}/review")
    @PreAuthorize("hasRole('COMMUNITY_MANAGER')")
    public ResponseEntity<ReadingResponse> reviewReading(
            @PathVariable Long id,
            @Valid @RequestBody ReadingReviewRequest request) {
        return ResponseEntity.ok(readingService.reviewReading(id, request));
    }

    @GetMapping("/{id}/history")
    @PreAuthorize("hasAnyRole('COMMUNITY_MANAGER', 'MEMBER')")
    public ResponseEntity<List<ReadingReviewResponse>> getReviewHistory(@PathVariable Long id) {
        return ResponseEntity.ok(readingService.getReadingReviewHistory(id));
    }

    @GetMapping("/anomalies")
    @PreAuthorize("hasRole('COMMUNITY_MANAGER')")
    public ResponseEntity<Page<AnomalyResponse>> listAnomalies(
            @RequestParam(required = false) AnomalyStatus status,
            Pageable pageable) {
        return ResponseEntity.ok(anomalyDetectionService.listCommunityAnomalies(status, pageable));
    }

    @PatchMapping("/anomalies/{id}/status")
    @PreAuthorize("hasRole('COMMUNITY_MANAGER')")
    public ResponseEntity<AnomalyResponse> updateAnomalyStatus(
            @PathVariable Long id,
            @RequestParam AnomalyStatus status) {
        return ResponseEntity.ok(anomalyDetectionService.updateAnomalyStatus(id, status));
    }
}
