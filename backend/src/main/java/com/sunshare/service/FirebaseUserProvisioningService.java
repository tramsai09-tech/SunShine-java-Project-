package com.sunshare.service;

import com.google.firebase.FirebaseApp;
import com.google.firebase.auth.AuthErrorCode;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.UserRecord;
import com.sunshare.exception.BadRequestException;
import com.sunshare.exception.BusinessRuleException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import java.util.Map;
import java.util.Optional;

/**
 * Service for creating, updating, and disabling user accounts in Firebase Authentication
 * alongside the SunShare relational database, and generating community-scoped login emails.
 * Uses Firebase Admin SDK when a service account is configured, or falls back to
 * Firebase Identity Toolkit REST API using the Web API key when org policies restrict key files.
 */
@Service
@Slf4j
public class FirebaseUserProvisioningService {

    private final RestClient restClient = RestClient.create();

    @Value("${sunshare.firebase.web-api-key:}")
    private String webApiKey;

    /**
     * Builds the standardized community member login email:
     * {@code h<block><flat>@<communitySlug>.com} (e.g. {@code ha101@greenheights.com}).
     */
    public String buildHouseLoginEmail(String block, String flat, String communityName) {
        String b = sanitizeSegment(block);
        String f = sanitizeSegment(flat);
        String domain = sanitizeSegment(communityName);
        return "h" + b + f + "@" + domain + ".com";
    }

    public String buildStaffLoginEmail(String username, String communityName) {
        String u = sanitizeSegment(username);
        String domain = communityName != null ? sanitizeSegment(communityName) : "sunshare";
        return u + "@" + domain + ".com";
    }

    public Optional<String> createOrGetFirebaseUser(String email, String password, String displayName) {
        if (password == null || password.length() < 6) {
            throw new BadRequestException("Firebase password must be at least 6 characters");
        }

        if (!FirebaseApp.getApps().isEmpty()) {
            try {
                FirebaseAuth auth = FirebaseAuth.getInstance();
                try {
                    UserRecord existing = auth.getUserByEmail(email);
                    return Optional.of(existing.getUid());
                } catch (FirebaseAuthException ex) {
                    if (ex.getAuthErrorCode() != AuthErrorCode.USER_NOT_FOUND) {
                        throw ex;
                    }
                    UserRecord.CreateRequest request = new UserRecord.CreateRequest()
                            .setEmail(email)
                            .setPassword(password)
                            .setDisplayName(displayName)
                            .setEmailVerified(true);
                    UserRecord created = auth.createUser(request);
                    return Optional.of(created.getUid());
                }
            } catch (Exception ex) {
                log.error("Could not provision Firebase user via Admin SDK for {}: {}", email, ex.getMessage());
                throw new BusinessRuleException("Failed to create user in Firebase Authentication: " + ex.getMessage());
            }
        }

        if (!StringUtils.hasText(webApiKey)) {
            log.warn("Neither Firebase Admin SDK nor Web API key configured; skipping Firebase user creation for {}", email);
            return Optional.empty();
        }

        return createOrGetViaIdentityToolkit(email, password, displayName);
    }

    @SuppressWarnings("unchecked")
    private Optional<String> createOrGetViaIdentityToolkit(String email, String password, String displayName) {
        try {
            Map<String, Object> body = Map.of(
                    "email", email,
                    "password", password,
                    "displayName", displayName != null ? displayName : email,
                    "returnSecureToken", false
            );
            Map<String, Object> res = restClient.post()
                    .uri("https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" + webApiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);
            if (res != null && res.get("localId") != null) {
                return Optional.of(String.valueOf(res.get("localId")));
            }
        } catch (HttpClientErrorException ex) {
            if (ex.getResponseBodyAsString().contains("EMAIL_EXISTS")) {
                try {
                    Map<String, Object> signInRes = restClient.post()
                            .uri("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + webApiKey)
                            .contentType(MediaType.APPLICATION_JSON)
                            .body(Map.of("email", email, "password", password, "returnSecureToken", false))
                            .retrieve()
                            .body(Map.class);
                    if (signInRes != null && signInRes.get("localId") != null) {
                        return Optional.of(String.valueOf(signInRes.get("localId")));
                    }
                } catch (Exception ignored) {
                    return Optional.empty();
                }
            } else {
                throw new BusinessRuleException("Failed to create user in Firebase Authentication: " + ex.getResponseBodyAsString());
            }
        }
        return Optional.empty();
    }

    public void updateFirebasePassword(String firebaseUid, String newPassword) {
        if (firebaseUid == null || FirebaseApp.getApps().isEmpty()) {
            return;
        }
        try {
            FirebaseAuth.getInstance().updateUser(
                    new UserRecord.UpdateRequest(firebaseUid).setPassword(newPassword)
            );
        } catch (Exception ex) {
            log.warn("Could not update Firebase password for uid {}: {}", firebaseUid, ex.getMessage());
        }
    }

    public void setFirebaseDisabled(String firebaseUid, boolean disabled) {
        if (firebaseUid == null || FirebaseApp.getApps().isEmpty()) {
            return;
        }
        try {
            FirebaseAuth.getInstance().updateUser(
                    new UserRecord.UpdateRequest(firebaseUid).setDisabled(disabled)
            );
        } catch (Exception ex) {
            log.warn("Could not update Firebase disabled state for uid {}: {}", firebaseUid, ex.getMessage());
        }
    }

    private String sanitizeSegment(String value) {
        if (value == null) return "sunshare";
        String cleaned = value.trim().toLowerCase().replaceAll("[^a-z0-9]", "");
        return cleaned.isEmpty() ? "unit" : cleaned;
    }
}
