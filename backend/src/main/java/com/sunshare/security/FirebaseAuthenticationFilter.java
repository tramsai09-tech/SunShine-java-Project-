package com.sunshare.security;

import com.google.firebase.auth.FirebaseAuthException;
import com.sunshare.enums.AccountStatus;
import com.sunshare.enums.CommunityStatus;
import com.sunshare.enums.Role;
import com.sunshare.models.User;
import com.sunshare.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Optional;

/**
 * Servlet filter that verifies Firebase ID tokens from the {@code Authorization: Bearer <token>}
 * header and loads the corresponding {@link UserPrincipal} from the database.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class FirebaseAuthenticationFilter extends OncePerRequestFilter {

    private final FirebaseTokenVerifier tokenVerifier;
    private final UserRepository userRepository;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String token = extractBearerToken(request);
        if (StringUtils.hasText(token) && SecurityContextHolder.getContext().getAuthentication() == null) {
            try {
                FirebaseTokenVerifier.VerifiedToken decoded = tokenVerifier.verify(token);
                Optional<User> userOpt = resolveAndLinkUser(decoded.uid(), decoded.email());

                if (userOpt.isPresent()) {
                    User user = userOpt.get();
                    boolean communityActive = user.getRole() == Role.PLATFORM_ADMIN
                            || (user.getCommunity() != null && user.getCommunity().getStatus() == CommunityStatus.ACTIVE);

                    if (user.getAccountStatus() == AccountStatus.ACTIVE && communityActive) {
                        UserPrincipal principal = new UserPrincipal(user);
                        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                                principal, null, principal.getAuthorities());
                        auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                        SecurityContextHolder.getContext().setAuthentication(auth);
                    }
                }
            } catch (FirebaseAuthException | IllegalStateException ex) {
                log.debug("Firebase ID token rejected or unavailable: {}", ex.getMessage());
            }
        }
        filterChain.doFilter(request, response);
    }

    private Optional<User> resolveAndLinkUser(String uid, String email) {
        Optional<User> byUid = userRepository.findByFirebaseUid(uid);
        if (byUid.isPresent()) {
            return byUid;
        }
        if (StringUtils.hasText(email)) {
            Optional<User> byEmail = userRepository.findByLoginEmailIgnoreCase(email)
                    .or(() -> userRepository.findByEmailIgnoreCase(email));
            if (byEmail.isPresent()) {
                User user = byEmail.get();
                user.setFirebaseUid(uid);
                return Optional.of(userRepository.save(user));
            }
        }
        return Optional.empty();
    }

    private String extractBearerToken(HttpServletRequest request) {
        String bearer = request.getHeader("Authorization");
        if (StringUtils.hasText(bearer) && bearer.startsWith("Bearer ")) {
            return bearer.substring(7);
        }
        return null;
    }
}
