package com.sunshare.security;

import com.google.firebase.ErrorCode;
import com.google.firebase.FirebaseApp;
import com.google.firebase.auth.AuthErrorCode;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Abstraction for verifying Firebase ID tokens.
 * Uses {@link FirebaseAuth} when a Service Account JSON is configured, and falls back
 * to Google's public JWK set ({@link NimbusJwtDecoder}) when org policies block key creation.
 */
public interface FirebaseTokenVerifier {

    VerifiedToken verify(String idToken) throws FirebaseAuthException;

    record VerifiedToken(String uid, String email) {
    }

    @Component
    class DefaultFirebaseTokenVerifier implements FirebaseTokenVerifier {

        private static final String FIREBASE_JWK_SET_URI =
                "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

        private final String projectId;
        private volatile JwtDecoder jwkDecoder;

        public DefaultFirebaseTokenVerifier(
                @Value("${sunshare.firebase.project-id:sunshare-1b003}") String projectId) {
            this.projectId = projectId;
        }

        @Override
        public VerifiedToken verify(String idToken) throws FirebaseAuthException {
            if (!FirebaseApp.getApps().isEmpty()) {
                FirebaseToken decoded = FirebaseAuth.getInstance().verifyIdToken(idToken);
                return new VerifiedToken(decoded.getUid(), decoded.getEmail());
            }

            try {
                Jwt jwt = getOrCreateJwkDecoder().decode(idToken);
                List<String> audiences = jwt.getAudience();
                if (audiences == null || !audiences.contains(projectId)) {
                    throw new JwtException("Invalid audience for Firebase project " + projectId);
                }
                return new VerifiedToken(jwt.getSubject(), jwt.getClaimAsString("email"));
            } catch (JwtException ex) {
                throw new FirebaseAuthException(
                        ErrorCode.UNAUTHENTICATED,
                        "Invalid Firebase ID token: " + ex.getMessage(),
                        null, null, AuthErrorCode.INVALID_ID_TOKEN);
            }
        }

        private JwtDecoder getOrCreateJwkDecoder() {
            if (jwkDecoder == null) {
                synchronized (this) {
                    if (jwkDecoder == null) {
                        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(FIREBASE_JWK_SET_URI).build();
                        OAuth2TokenValidator<Jwt> validator = new DelegatingOAuth2TokenValidator<>(
                                JwtValidators.createDefaultWithIssuer("https://securetoken.google.com/" + projectId)
                        );
                        decoder.setJwtValidator(validator);
                        jwkDecoder = decoder;
                    }
                }
            }
            return jwkDecoder;
        }
    }
}
