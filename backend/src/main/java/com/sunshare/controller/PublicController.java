package com.sunshare.controller;

import com.sunshare.dto.CommunityDtos.CommunityResponse;
import com.sunshare.dto.CommunityDtos.PublicStatsResponse;
import com.sunshare.service.CommunityService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Public REST endpoints ({@code /api/public/**}) exposing real-time platform statistics
 * and active communities for the landing page and login selector.
 */
@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicController {

    private final CommunityService communityService;

    @GetMapping("/stats")
    public ResponseEntity<PublicStatsResponse> getPublicStats() {
        return ResponseEntity.ok(communityService.getPublicStats());
    }

    @GetMapping("/communities")
    public ResponseEntity<List<CommunityResponse>> getActiveCommunities() {
        return ResponseEntity.ok(communityService.getActiveCommunitiesForLogin());
    }
}
