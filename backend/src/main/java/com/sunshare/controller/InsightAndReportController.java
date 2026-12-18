package com.sunshare.controller;

import com.sunshare.dto.InsightDtos.*;
import com.sunshare.enums.PostStatus;
import com.sunshare.service.InsightAndReportService;
import com.sunshare.service.NotificationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * REST controller ({@code /api/**}) for personal/community energy insights, Opportunity Board
 * posts, avoided-emission reports, CSV/PDF exports, and user notifications.
 */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class InsightAndReportController {

    private final InsightAndReportService insightService;
    private final NotificationService notificationService;

    @GetMapping("/insights/personal")
    @PreAuthorize("hasRole('MEMBER')")
    public ResponseEntity<PersonalInsightResponse> getPersonalInsights() {
        return ResponseEntity.ok(insightService.getPersonalInsights());
    }

    @GetMapping("/insights/community")
    @PreAuthorize("hasAnyRole('COMMUNITY_MANAGER', 'MEMBER')")
    public ResponseEntity<CommunityInsightResponse> getCommunityInsights(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(insightService.getCommunityInsights(from, to));
    }

    @GetMapping("/insights/monthly")
    @PreAuthorize("hasAnyRole('COMMUNITY_MANAGER', 'MEMBER')")
    public ResponseEntity<List<MonthlyTrendPoint>> getMonthlyTrends(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(insightService.getMonthlyTrends(from, to));
    }

    @GetMapping("/insights/forecast/personal")
    @PreAuthorize("hasRole('MEMBER')")
    public ResponseEntity<ForecastResponse> getPersonalForecast(@RequestParam(defaultValue = "3") int months) {
        return ResponseEntity.ok(insightService.getPersonalForecast(months));
    }

    @GetMapping("/insights/forecast/community")
    @PreAuthorize("hasAnyRole('COMMUNITY_MANAGER', 'MEMBER')")
    public ResponseEntity<ForecastResponse> getCommunityForecast(@RequestParam(defaultValue = "3") int months) {
        return ResponseEntity.ok(insightService.getCommunityForecast(months));
    }

    @GetMapping("/insights/forecast/platform")
    @PreAuthorize("hasRole('PLATFORM_ADMIN')")
    public ResponseEntity<ForecastResponse> getPlatformForecast(@RequestParam(defaultValue = "6") int months) {
        return ResponseEntity.ok(insightService.getPlatformForecast(months));
    }

    @GetMapping("/insights/installations")
    @PreAuthorize("hasAnyRole('COMMUNITY_MANAGER', 'MEMBER')")
    public ResponseEntity<List<InstallationSummaryPoint>> getInstallationComparisons() {
        return ResponseEntity.ok(insightService.getInstallationComparisons());
    }

    @PostMapping("/community-posts")
    @PreAuthorize("hasAnyRole('COMMUNITY_MANAGER', 'MEMBER')")
    public ResponseEntity<CommunityPostResponse> createPost(@Valid @RequestBody CommunityPostRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(insightService.createPost(request));
    }

    @GetMapping("/community-posts")
    @PreAuthorize("hasAnyRole('COMMUNITY_MANAGER', 'MEMBER')")
    public ResponseEntity<Page<CommunityPostResponse>> listPosts(
            @RequestParam(required = false) PostStatus status,
            Pageable pageable) {
        return ResponseEntity.ok(insightService.listPosts(status, pageable));
    }

    @PatchMapping("/community-posts/{id}/moderate")
    @PreAuthorize("hasRole('COMMUNITY_MANAGER')")
    public ResponseEntity<CommunityPostResponse> moderatePost(
            @PathVariable Long id,
            @Valid @RequestBody PostModerationRequest request) {
        return ResponseEntity.ok(insightService.moderatePost(id, request));
    }

    @GetMapping("/reports/energy")
    @PreAuthorize("hasRole('COMMUNITY_MANAGER')")
    public ResponseEntity<EmissionReportResponse> getEnergyReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(insightService.getEmissionReport(from, to));
    }

    @GetMapping("/reports/energy/export")
    @PreAuthorize("hasRole('COMMUNITY_MANAGER')")
    public ResponseEntity<byte[]> exportEnergyReport(
            @RequestParam(defaultValue = "csv") String format,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        if ("pdf".equalsIgnoreCase(format)) {
            byte[] pdf = insightService.exportEnergyReportPdf(from, to);
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=sunshare-energy-report.pdf")
                    .contentType(MediaType.APPLICATION_PDF)
                    .body(pdf);
        }
        byte[] csv = insightService.exportEnergyReportCsv(from, to);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=sunshare-energy-report.csv")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv);
    }

    @GetMapping("/notifications")
    public ResponseEntity<Page<NotificationResponse>> getMyNotifications(Pageable pageable) {
        return ResponseEntity.ok(notificationService.getMyNotifications(pageable));
    }

    @GetMapping("/notifications/unread-count")
    public ResponseEntity<Map<String, Long>> getUnreadCount() {
        return ResponseEntity.ok(Map.of("unreadCount", notificationService.getUnreadCount()));
    }

    @PatchMapping("/notifications/{id}/read")
    public ResponseEntity<Map<String, String>> markAsRead(@PathVariable Long id) {
        notificationService.markAsRead(id);
        return ResponseEntity.ok(Map.of("message", "Notification marked as read"));
    }
}
