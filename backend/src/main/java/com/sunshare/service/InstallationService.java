package com.sunshare.service;

import com.sunshare.dto.InstallationDtos.*;
import com.sunshare.models.*;
import com.sunshare.enums.*;
import com.sunshare.exception.BadRequestException;
import com.sunshare.exception.BusinessRuleException;
import com.sunshare.exception.ForbiddenOperationException;
import com.sunshare.exception.ResourceNotFoundException;
import com.sunshare.repository.*;
import com.sunshare.security.SecurityUtils;
import com.sunshare.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Service managing renewable installation registration, Community Explorer visibility,
 * and manager approval (which upgrades {@code CONSUMER} members to {@code PROSUMER}
 * and provisions a {@code PRODUCTION} meter).
 */
@Service
@RequiredArgsConstructor
public class InstallationService {

    private final InstallationRepository installationRepository;
    private final UserRepository userRepository;
    private final ResidenceRepository residenceRepository;
    private final CommunityRepository communityRepository;
    private final MeterRepository meterRepository;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;

    @Transactional
    public InstallationResponse registerInstallation(InstallationRequest req) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        User owner = userRepository.findById(current.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (owner.getResidence() == null || owner.getCommunity() == null) {
            throw new BusinessRuleException("Member must belong to an active community and residence to register an installation");
        }
        if (owner.getCommunity().getStatus() != CommunityStatus.ACTIVE) {
            throw new BusinessRuleException("Community is not active");
        }

        Installation installation = Installation.builder()
                .community(owner.getCommunity())
                .residence(owner.getResidence())
                .owner(owner)
                .installationName(req.getInstallationName().trim())
                .installationType(req.getInstallationType())
                .capacityKw(req.getCapacityKw())
                .location(req.getLocation())
                .commissionedOn(req.getCommissionedOn())
                .inverterBrand(req.getInverterBrand())
                .inverterModel(req.getInverterModel())
                .status(InstallationStatus.SUBMITTED)
                .build();

        Installation saved = installationRepository.save(installation);

        // Notify community managers
        List<User> managers = userRepository.findByCommunityIdAndRole(
                owner.getCommunity().getId(), Role.COMMUNITY_MANAGER);
        for (User manager : managers) {
            notificationService.notifyUser(
                    manager,
                    "New installation '" + saved.getInstallationName() + "' submitted by " + owner.getUsername(),
                    NotificationType.INSTALLATION_SUBMITTED
            );
        }
        auditLogService.log(owner.getId(), "INSTALLATION_SUBMITTED", "Installation", saved.getId(),
                "Submitted " + saved.getInstallationName() + " (" + saved.getCapacityKw() + " kW)");
        return toResponse(saved, true);
    }

    @Transactional(readOnly = true)
    public List<FlatOption> getCommunityFlats() {
        Long communityId = SecurityUtils.getCurrentUser().getCommunityId();
        return residenceRepository.findByCommunityIdOrderByBlockNumberAscFlatNumberAsc(communityId)
                .stream()
                .map(r -> FlatOption.builder()
                        .id(r.getId())
                        .blockNumber(r.getBlockNumber())
                        .flatNumber(r.getFlatNumber())
                        .build())
                .toList();
    }

    @Transactional
    public List<InstallationResponse> registerGroupInstallation(GroupInstallationRequest req) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        Long communityId = current.getCommunityId();
        Community community = communityRepository.findById(communityId)
                .orElseThrow(() -> new ResourceNotFoundException("Community not found"));
        if (community.getStatus() != CommunityStatus.ACTIVE) {
            throw new BusinessRuleException("Community is not active");
        }

        User actor = userRepository.findById(current.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        List<Long> uniqueIds = req.getResidenceIds().stream().distinct().toList();
        List<Residence> residences = residenceRepository.findAllById(uniqueIds);
        if (residences.size() != uniqueIds.size()) {
            throw new ResourceNotFoundException("One or more selected residences were not found");
        }
        for (Residence r : residences) {
            if (!r.getCommunity().getId().equals(communityId)) {
                throw new ForbiddenOperationException("All participating residences must belong to your community");
            }
        }

        BigDecimal perFlatKw = req.getTotalCapacityKw()
                .divide(BigDecimal.valueOf(residences.size()), 2, RoundingMode.HALF_UP)
                .max(new BigDecimal("0.10"));

        Map<Long, User> ownerByResidenceId = userRepository.findByCommunityIdAndRole(communityId, Role.MEMBER)
                .stream()
                .filter(u -> u.getResidence() != null)
                .collect(Collectors.toMap(u -> u.getResidence().getId(), u -> u, (a, b) -> a));

        boolean autoApprove = current.getRole() == Role.COMMUNITY_MANAGER;
        List<InstallationResponse> created = new ArrayList<>();

        for (Residence r : residences) {
            User owner = ownerByResidenceId.getOrDefault(r.getId(), actor);
            String label = req.getInstallationName().trim() + " (" + r.getBlockNumber() + "-" + r.getFlatNumber() + ")";
            Installation inst = Installation.builder()
                    .community(community)
                    .residence(r)
                    .owner(owner)
                    .installationName(label)
                    .installationType(InstallationType.SHARED_SOLAR)
                    .capacityKw(perFlatKw)
                    .location(req.getLocation())
                    .commissionedOn(req.getCommissionedOn())
                    .inverterBrand(req.getInverterBrand())
                    .inverterModel(req.getInverterModel())
                    .status(autoApprove ? InstallationStatus.APPROVED : InstallationStatus.SUBMITTED)
                    .reviewRemarks(autoApprove
                            ? "Group shared solar installation approved for " + residences.size() + " participating flats"
                            : "Group shared solar installation request (" + residences.size() + " participating flats)")
                    .build();
            Installation saved = installationRepository.save(inst);

            if (autoApprove) {
                if (owner.getRole() == Role.MEMBER && owner.getMemberType() != MemberType.PROSUMER) {
                    owner.setMemberType(MemberType.PROSUMER);
                    userRepository.save(owner);
                }
                if (meterRepository.findByInstallationId(saved.getId()).isEmpty()) {
                    meterRepository.save(Meter.builder()
                            .residence(r)
                            .installation(saved)
                            .meterIdentifier("SOLAR-" + saved.getId() + "-" + r.getBlockNumber() + "-" + r.getFlatNumber())
                            .meterType(MeterType.PRODUCTION)
                            .sourceType(SourceType.SOLAR_INVERTER)
                            .unit("kWh")
                            .status("ACTIVE")
                            .build());
                }
                if (owner.getRole() == Role.MEMBER) {
                    notificationService.notifyUser(owner,
                            "Group installation '" + saved.getInstallationName() + "' (" + perFlatKw + " kW share) has been APPROVED.",
                            NotificationType.INSTALLATION_APPROVED);
                }
            }
            created.add(toResponse(saved, true));
        }

        if (!autoApprove) {
            List<User> managers = userRepository.findByCommunityIdAndRole(communityId, Role.COMMUNITY_MANAGER);
            for (User manager : managers) {
                notificationService.notifyUser(manager,
                        "New group installation '" + req.getInstallationName().trim() + "' (" + residences.size() + " flats) submitted by " + actor.getUsername(),
                        NotificationType.INSTALLATION_SUBMITTED);
            }
        }

        auditLogService.log(actor.getId(), "GROUP_INSTALLATION_CREATED", "Community", communityId,
                "Registered group installation '" + req.getInstallationName().trim() + "' across " + residences.size() + " flats");
        return created;
    }

    @Transactional(readOnly = true)
    public List<InstallationResponse> getMyInstallations() {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        return installationRepository.findByOwnerIdOrderByCreatedAtDesc(current.getId())
                .stream()
                .map(inst -> toResponse(inst, true))
                .toList();
    }

    @Transactional(readOnly = true)
    public Page<InstallationResponse> listCommunityInstallations(InstallationStatus status, Pageable pageable) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        Long communityId = current.getCommunityId();
        boolean isManager = current.getRole() == Role.COMMUNITY_MANAGER;

        Page<Installation> page;
        if (isManager && status != null) {
            page = installationRepository.findByCommunityIdAndStatus(communityId, status, pageable);
        } else if (isManager) {
            page = installationRepository.findByCommunityId(communityId, pageable);
        } else {
            // Members (Community Explorer) only see APPROVED installations without private owner contact details
            page = installationRepository.findByCommunityIdAndStatus(communityId, InstallationStatus.APPROVED, pageable);
        }
        return page.map(inst -> toResponse(inst, isManager));
    }

    @Transactional(readOnly = true)
    public InstallationResponse getInstallationById(Long id) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        Installation inst = installationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Installation not found"));
        SecurityUtils.assertSameCommunity(inst.getCommunity().getId());

        boolean isOwnerOrManager = current.getRole() == Role.COMMUNITY_MANAGER
                || inst.getOwner().getId().equals(current.getId());
        if (!isOwnerOrManager && inst.getStatus() != InstallationStatus.APPROVED) {
            throw new ForbiddenOperationException("Cannot view unapproved installation of another residence");
        }
        return toResponse(inst, isOwnerOrManager);
    }

    @Transactional
    public InstallationResponse reviewInstallation(Long id, InstallationReviewRequest req) {
        UserPrincipal manager = SecurityUtils.getCurrentUser();
        Installation inst = installationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Installation not found"));
        SecurityUtils.assertSameCommunity(inst.getCommunity().getId());

        if (req.getStatus() != InstallationStatus.APPROVED
                && req.getStatus() != InstallationStatus.REJECTED
                && req.getStatus() != InstallationStatus.CORRECTION_REQUESTED
                && req.getStatus() != InstallationStatus.UNDER_REVIEW) {
            throw new BadRequestException("Invalid review status: " + req.getStatus());
        }

        inst.setStatus(req.getStatus());
        inst.setReviewRemarks(req.getRemarks());
        Installation saved = installationRepository.save(inst);

        if (req.getStatus() == InstallationStatus.APPROVED) {
            // Upgrade Consumer -> Prosumer upon approval
            User owner = inst.getOwner();
            if (owner.getMemberType() != MemberType.PROSUMER) {
                owner.setMemberType(MemberType.PROSUMER);
                userRepository.save(owner);
            }
            // Create production meter if not present
            if (meterRepository.findByInstallationId(inst.getId()).isEmpty()) {
                meterRepository.save(Meter.builder()
                        .residence(inst.getResidence())
                        .installation(inst)
                        .meterIdentifier("SOLAR-" + inst.getId() + "-" + inst.getResidence().getBlockNumber() + "-" + inst.getResidence().getFlatNumber())
                        .meterType(MeterType.PRODUCTION)
                        .sourceType(SourceType.SOLAR_INVERTER)
                        .unit("kWh")
                        .status("ACTIVE")
                        .build());
            }
            notificationService.notifyUser(owner,
                    "Your installation '" + inst.getInstallationName() + "' has been APPROVED.",
                    NotificationType.INSTALLATION_APPROVED);
        } else if (req.getStatus() == InstallationStatus.REJECTED) {
            notificationService.notifyUser(inst.getOwner(),
                    "Your installation '" + inst.getInstallationName() + "' was REJECTED. Remarks: " + req.getRemarks(),
                    NotificationType.INSTALLATION_REJECTED);
        } else if (req.getStatus() == InstallationStatus.CORRECTION_REQUESTED) {
            notificationService.notifyUser(inst.getOwner(),
                    "Correction requested for installation '" + inst.getInstallationName() + "': " + req.getRemarks(),
                    NotificationType.INSTALLATION_CORRECTION_REQUESTED);
        }

        auditLogService.log(manager.getId(), "INSTALLATION_" + req.getStatus().name(), "Installation", saved.getId(),
                "Remarks: " + req.getRemarks());
        return toResponse(saved, true);
    }

    private InstallationResponse toResponse(Installation inst, boolean includeOwnerDetails) {
        return InstallationResponse.builder()
                .id(inst.getId())
                .communityId(inst.getCommunity().getId())
                .residenceId(inst.getResidence().getId())
                .blockNumber(inst.getResidence().getBlockNumber())
                .flatNumber(inst.getResidence().getFlatNumber())
                .ownerId(includeOwnerDetails ? inst.getOwner().getId() : null)
                .ownerName(includeOwnerDetails ? inst.getOwner().getName() : "Resident")
                .installationName(inst.getInstallationName())
                .installationType(inst.getInstallationType())
                .capacityKw(inst.getCapacityKw())
                .location(inst.getLocation())
                .commissionedOn(inst.getCommissionedOn())
                .inverterBrand(inst.getInverterBrand())
                .inverterModel(inst.getInverterModel())
                .status(inst.getStatus())
                .reviewRemarks(includeOwnerDetails ? inst.getReviewRemarks() : null)
                .createdAt(inst.getCreatedAt())
                .build();
    }
}
