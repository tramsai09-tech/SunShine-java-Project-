package com.sunshare.config;

import com.sunshare.enums.AccountStatus;
import com.sunshare.enums.Role;
import com.sunshare.models.EmissionFactor;
import com.sunshare.models.User;
import com.sunshare.repository.EmissionFactorRepository;
import com.sunshare.repository.UserRepository;
import com.sunshare.service.FirebaseUserProvisioningService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Seeds baseline platform configuration on startup (when not running under the {@code test} profile):
 * the default grid {@link EmissionFactor} and the {@code PLATFORM_ADMIN} account if absent.
 */
@Component
@Profile("!test")
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final EmissionFactorRepository emissionFactorRepository;
    private final FirebaseUserProvisioningService firebaseProvisioning;

    @Override
    @Transactional
    public void run(String... args) {
        if (emissionFactorRepository.count() == 0) {
            emissionFactorRepository.save(EmissionFactor.builder()
                    .region("India National Grid")
                    .factorKgPerKwh(new BigDecimal("0.7160"))
                    .source("Central Electricity Authority (CEA) CO2 Baseline Database v19")
                    .effectiveFrom(LocalDate.of(2024, 1, 1))
                    .active(true)
                    .build());
        }

        if (!userRepository.existsByCommunityIsNullAndUsernameIgnoreCase("admin")) {
            String adminEmail = "sunshare@admin.com";
            String adminUid = firebaseProvisioning.createOrGetFirebaseUser(adminEmail, "098123", "Platform Administrator")
                    .orElse(null);
            userRepository.save(User.builder()
                    .firebaseUid(adminUid)
                    .name("Platform Administrator")
                    .username("admin")
                    .loginEmail(adminEmail)
                    .email(adminEmail)
                    .role(Role.PLATFORM_ADMIN)
                    .accountStatus(AccountStatus.ACTIVE)
                    .mustChangePassword(false)
                    .profileCompleted(true)
                    .build());
            log.info("Seeded default Platform Admin (loginEmail: {})", adminEmail);
        }
    }
}
