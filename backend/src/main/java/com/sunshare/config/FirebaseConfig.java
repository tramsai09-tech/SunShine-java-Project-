package com.sunshare.config;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import jakarta.annotation.PostConstruct;
import lombok.Getter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.util.StringUtils;

import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Initializes the Firebase Admin SDK ({@link FirebaseApp}) for verifying Firebase ID tokens
 * and provisioning/updating community member accounts in Firebase Authentication.
 */
@Configuration
@Profile("!test")
@Slf4j
public class FirebaseConfig {

    @Value("${sunshare.firebase.project-id:sunshare-1b003}")
    private String projectId;

    @Value("${sunshare.firebase.service-account-path:}")
    private String serviceAccountPath;

    @Getter
    private boolean adminCredentialsConfigured = false;

    @PostConstruct
    public void init() {
        if (!FirebaseApp.getApps().isEmpty()) {
            adminCredentialsConfigured = true;
            return;
        }

        try {
            FirebaseOptions.Builder builder = FirebaseOptions.builder().setProjectId(projectId);

            if (StringUtils.hasText(serviceAccountPath) && Files.exists(Path.of(serviceAccountPath))) {
                try (InputStream serviceAccount = new FileInputStream(serviceAccountPath)) {
                    builder.setCredentials(GoogleCredentials.fromStream(serviceAccount));
                    FirebaseApp.initializeApp(builder.build());
                    adminCredentialsConfigured = true;
                    log.info("Initialized Firebase Admin SDK using service account file for project {}", projectId);
                }
            } else if (StringUtils.hasText(System.getenv("GOOGLE_APPLICATION_CREDENTIALS"))) {
                builder.setCredentials(GoogleCredentials.getApplicationDefault());
                FirebaseApp.initializeApp(builder.build());
                adminCredentialsConfigured = true;
                log.info("Initialized Firebase Admin SDK using GOOGLE_APPLICATION_CREDENTIALS for project {}", projectId);
            } else {
                log.warn("Firebase service account JSON not configured (set FIREBASE_SERVICE_ACCOUNT_PATH or GOOGLE_APPLICATION_CREDENTIALS). "
                        + "Firebase Auth user creation and ID token verification will remain inactive until service account credentials are provided.");
            }
        } catch (IOException ex) {
            log.error("Failed to initialize Firebase Admin SDK: {}", ex.getMessage());
        }
    }
}
