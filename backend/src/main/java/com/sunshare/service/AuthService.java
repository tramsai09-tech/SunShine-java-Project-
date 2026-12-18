package com.sunshare.service;

import com.sunshare.dto.AuthDtos.*;
import com.sunshare.enums.MemberType;
import com.sunshare.enums.NotificationType;
import com.sunshare.enums.Role;
import com.sunshare.exception.BadRequestException;
import com.sunshare.exception.ForbiddenOperationException;
import com.sunshare.exception.ResourceNotFoundException;
import com.sunshare.models.User;
import com.sunshare.repository.UserRepository;
import com.sunshare.security.SecurityUtils;
import com.sunshare.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Service managing Firebase-authenticated user profiles, manager-assisted password resets,
 * and first-login profile completion (including personal email for communication).
 */
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final FirebaseUserProvisioningService firebaseProvisioning;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;

    @Transactional
    public void markPasswordChanged() {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        User user = userRepository.findById(current.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        user.setMustChangePassword(false);
        userRepository.save(user);
        auditLogService.log(user.getId(), "PASSWORD_CHANGED", "User", user.getId(), "User changed password in Firebase Auth");
    }

    @Transactional
    public void requestPasswordReset(ForgotPasswordRequest request) {
        if (request.getCommunityId() == null) {
            throw new BadRequestException("Community ID is required for member password reset requests");
        }
        User member = userRepository.findByCommunityIdAndUsernameIgnoreCase(
                        request.getCommunityId(), request.getUsername().trim())
                .orElseThrow(() -> new ResourceNotFoundException("Member not found in specified community"));

        List<User> managers = userRepository.findByCommunityIdAndRole(
                request.getCommunityId(), Role.COMMUNITY_MANAGER);
        for (User manager : managers) {
            notificationService.notifyUser(
                    manager,
                    "Password reset requested by member " + member.getUsername() + " (" + member.getName() + ")"
                            + (member.getPersonalEmail() != null ? " — personal email: " + member.getPersonalEmail() : ""),
                    NotificationType.PASSWORD_RESET
            );
        }
    }

    @Transactional
    public void resetPasswordByManager(ResetPasswordRequest request) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        User target = userRepository.findById(request.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Target user not found"));

        if (current.getRole() == Role.COMMUNITY_MANAGER) {
            if (target.getCommunity() == null || !target.getCommunity().getId().equals(current.getCommunityId())) {
                throw new ForbiddenOperationException("Cannot reset password for user outside your community");
            }
        } else if (current.getRole() != Role.PLATFORM_ADMIN) {
            throw new ForbiddenOperationException("Only Community Managers or Platform Admins can reset passwords");
        }

        firebaseProvisioning.updateFirebasePassword(target.getFirebaseUid(), request.getNewPassword());
        target.setMustChangePassword(true);
        userRepository.save(target);
        notificationService.notifyUser(target, "Your password was reset by an administrator. Please change it on login.", NotificationType.PASSWORD_RESET);
        auditLogService.log(current.getId(), "PASSWORD_RESET", "User", target.getId(), "Admin/Manager reset Firebase password");
    }

    @Transactional
    public UserProfileResponse completeProfile(CompleteProfileRequest request) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        User user = userRepository.findById(current.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        user.setName(request.getName().trim());
        user.setPersonalEmail(request.getPersonalEmail().trim());
        user.setPhone(request.getPhone().trim());
        if (request.getMemberType() != null && user.getRole() == Role.MEMBER) {
            // A CONSUMER remains CONSUMER until they register an installation and the Community Admin approves it.
            if (request.getMemberType() != MemberType.PROSUMER || user.getMemberType() == MemberType.PROSUMER) {
                user.setMemberType(request.getMemberType());
            }
        }
        user.setProfileCompleted(true);
        userRepository.save(user);
        return toProfileResponse(user);
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getCurrentProfile() {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        User user = userRepository.findById(current.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return toProfileResponse(user);
    }

    private UserProfileResponse toProfileResponse(User user) {
        return UserProfileResponse.builder()
                .id(user.getId())
                .firebaseUid(user.getFirebaseUid())
                .name(user.getName())
                .username(user.getUsername())
                .loginEmail(user.getLoginEmail())
                .personalEmail(user.getPersonalEmail())
                .phone(user.getPhone())
                .role(user.getRole())
                .memberType(user.getMemberType())
                .accountStatus(user.getAccountStatus())
                .communityId(user.getCommunity() != null ? user.getCommunity().getId() : null)
                .communityName(user.getCommunity() != null ? user.getCommunity().getName() : null)
                .residenceId(user.getResidence() != null ? user.getResidence().getId() : null)
                .blockNumber(user.getResidence() != null ? user.getResidence().getBlockNumber() : null)
                .flatNumber(user.getResidence() != null ? user.getResidence().getFlatNumber() : null)
                .mustChangePassword(user.isMustChangePassword())
                .profileCompleted(user.isProfileCompleted())
                .build();
    }
}
