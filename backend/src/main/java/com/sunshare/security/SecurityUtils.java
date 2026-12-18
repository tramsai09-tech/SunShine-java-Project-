package com.sunshare.security;

import com.sunshare.exception.ForbiddenOperationException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/**
 * Utility helpers for accessing the currently authenticated {@link UserPrincipal}
 * and enforcing community-level data isolation across service methods.
 */
public final class SecurityUtils {

    private SecurityUtils() {
    }

    public static UserPrincipal getCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof UserPrincipal principal)) {
            throw new ForbiddenOperationException("Authentication required");
        }
        return principal;
    }

    public static void assertSameCommunity(Long targetCommunityId) {
        UserPrincipal current = getCurrentUser();
        if (current.getCommunityId() == null || !current.getCommunityId().equals(targetCommunityId)) {
            throw new ForbiddenOperationException("Access denied: cross-community access is not allowed");
        }
    }
}
