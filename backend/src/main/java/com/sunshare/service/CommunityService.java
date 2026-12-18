package com.sunshare.service;

import com.opencsv.CSVReader;
import com.sunshare.dto.CommunityDtos.*;
import com.sunshare.models.Community;
import com.sunshare.models.Meter;
import com.sunshare.models.Residence;
import com.sunshare.models.User;
import com.sunshare.enums.*;
import com.sunshare.exception.BadRequestException;
import com.sunshare.exception.ConflictException;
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
import org.springframework.web.multipart.MultipartFile;

import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.*;

/**
 * Service managing public statistics, community registration/approval,
 * manager onboarding, residence creation, member management, and CSV bulk import.
 */
@Service
@RequiredArgsConstructor
public class CommunityService {

    private static final String TEMP_PASS_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final CommunityRepository communityRepository;
    private final ResidenceRepository residenceRepository;
    private final UserRepository userRepository;
    private final MeterRepository meterRepository;
    private final InstallationRepository installationRepository;
    private final EnergyReadingRepository readingRepository;
    private final FirebaseUserProvisioningService firebaseProvisioning;
    private final AuditLogService auditLogService;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public PublicStatsResponse getPublicStats() {
        long activeCommunities = communityRepository.countByStatus(CommunityStatus.ACTIVE);
        long residences = residenceRepository.count();
        long approvedInstallations = installationRepository.countByStatus(InstallationStatus.APPROVED);
        BigDecimal generation = readingRepository.sumApprovedByReadingType(ReadingType.PRODUCTION);
        BigDecimal consumption = readingRepository.sumApprovedByReadingType(ReadingType.CONSUMPTION);

        return PublicStatsResponse.builder()
                .registeredCommunities(activeCommunities)
                .participatingResidences(residences)
                .registeredInstallations(approvedInstallations)
                .approvedGenerationKwh(generation)
                .totalRecordedConsumptionKwh(consumption)
                .build();
    }

    @Transactional(readOnly = true)
    public List<CommunityResponse> getActiveCommunitiesForLogin() {
        return communityRepository.findByStatusOrderByNameAsc(CommunityStatus.ACTIVE)
                .stream()
                .map(this::toCommunityResponse)
                .toList();
    }

    @Transactional
    public CommunityResponse registerCommunityRequest(CommunityRegistrationRequest req) {
        Community community = Community.builder()
                .name(req.getName().trim())
                .address(req.getAddress().trim())
                .city(req.getCity().trim())
                .state(req.getState().trim())
                .contactNumber(req.getContactNumber().trim())
                .contactEmail(req.getContactEmail())
                .description(req.getDescription())
                .approxResidences(req.getApproxResidences())
                .numBlocks(req.getNumBlocks())
                .status(CommunityStatus.PENDING)
                .build();
        Community saved = communityRepository.save(community);
        auditLogService.log(null, "COMMUNITY_REQUESTED", "Community", saved.getId(), "Public registration request: " + saved.getName());
        return toCommunityResponse(saved);
    }

    @Transactional(readOnly = true)
    public Page<CommunityResponse> listCommunities(CommunityStatus status, Pageable pageable) {
        Page<Community> page = status != null
                ? communityRepository.findByStatus(status, pageable)
                : communityRepository.findAll(pageable);
        return page.map(this::toCommunityResponse);
    }

    @Transactional
    public CommunityResponse updateCommunityStatus(Long communityId, CommunityStatus newStatus) {
        UserPrincipal admin = SecurityUtils.getCurrentUser();
        Community community = findCommunity(communityId);
        community.setStatus(newStatus);
        Community saved = communityRepository.save(community);
        auditLogService.log(admin.getId(), "COMMUNITY_STATUS_" + newStatus.name(), "Community", saved.getId(),
                "Status updated to " + newStatus);
        return toCommunityResponse(saved);
    }

    @Transactional
    public MemberResponse createCommunityManager(Long communityId, CreateManagerRequest req) {
        UserPrincipal admin = SecurityUtils.getCurrentUser();
        Community community = findCommunity(communityId);
        if (community.getStatus() != CommunityStatus.ACTIVE) {
            throw new BadRequestException("Community must be ACTIVE before assigning a Community Manager");
        }
        String username = req.getUsername().trim();
        if (userRepository.existsByCommunityIdAndUsernameIgnoreCase(communityId, username)) {
            throw new ConflictException("Username already exists in this community: " + username);
        }

        String rawPassword = (req.getTemporaryPassword() != null && !req.getTemporaryPassword().isBlank())
                ? req.getTemporaryPassword()
                : generateTempPassword();
        String loginEmail = firebaseProvisioning.buildStaffLoginEmail(username, community.getName());
        String firebaseUid = firebaseProvisioning.createOrGetFirebaseUser(loginEmail, rawPassword, req.getName().trim())
                .orElse(null);

        User manager = User.builder()
                .community(community)
                .firebaseUid(firebaseUid)
                .name(req.getName().trim())
                .username(username)
                .loginEmail(loginEmail)
                .personalEmail(req.getEmail())
                .email(loginEmail)
                .phone(req.getPhone())
                .role(Role.COMMUNITY_MANAGER)
                .accountStatus(AccountStatus.ACTIVE)
                .mustChangePassword(true)
                .profileCompleted(true)
                .build();

        User saved = userRepository.save(manager);
        auditLogService.log(admin.getId(), "MANAGER_CREATED", "User", saved.getId(),
                "Created manager " + saved.getUsername() + " for community " + community.getName());
        return toMemberResponse(saved, rawPassword);
    }

    @Transactional(readOnly = true)
    public CommunityResponse getMyCommunityProfile() {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        return toCommunityResponse(findCommunity(current.getCommunityId()));
    }

    @Transactional
    public CommunityResponse updateMyCommunityProfile(CommunityUpdateRequest req) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        Community community = findCommunity(current.getCommunityId());
        community.setName(req.getName().trim());
        community.setAddress(req.getAddress().trim());
        community.setCity(req.getCity().trim());
        community.setState(req.getState().trim());
        community.setContactNumber(req.getContactNumber().trim());
        community.setContactEmail(req.getContactEmail());
        community.setDescription(req.getDescription());
        community.setApproxResidences(req.getApproxResidences());
        community.setNumBlocks(req.getNumBlocks());
        Community saved = communityRepository.save(community);
        auditLogService.log(current.getId(), "COMMUNITY_PROFILE_UPDATED", "Community", saved.getId(), "Updated profile");
        return toCommunityResponse(saved);
    }

    @Transactional
    public ResidenceResponse createResidence(ResidenceRequest req) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        Long communityId = current.getCommunityId();
        Community community = findCommunity(communityId);

        String block = req.getBlockNumber().trim().toUpperCase();
        String flat = req.getFlatNumber().trim().toUpperCase();
        if (residenceRepository.existsByCommunityIdAndBlockNumberIgnoreCaseAndFlatNumberIgnoreCase(communityId, block, flat)) {
            throw new ConflictException("Residence already exists: Block " + block + ", Flat " + flat);
        }

        Residence residence = Residence.builder()
                .community(community)
                .blockNumber(block)
                .flatNumber(flat)
                .street(req.getStreet())
                .status("ACTIVE")
                .build();
        Residence saved = residenceRepository.save(residence);

        // Create default consumption meter for the residence
        ensureDefaultConsumptionMeter(saved);

        auditLogService.log(current.getId(), "RESIDENCE_CREATED", "Residence", saved.getId(),
                "Created residence " + block + "-" + flat);
        return toResidenceResponse(saved);
    }

    @Transactional(readOnly = true)
    public Page<ResidenceResponse> listResidences(Pageable pageable) {
        Long communityId = SecurityUtils.getCurrentUser().getCommunityId();
        return residenceRepository.findByCommunityId(communityId, pageable).map(this::toResidenceResponse);
    }

    @Transactional
    public MemberResponse createMember(CreateMemberRequest req) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        Long communityId = current.getCommunityId();
        Community community = findCommunity(communityId);

        Residence residence = residenceRepository.findById(req.getResidenceId())
                .orElseThrow(() -> new ResourceNotFoundException("Residence not found"));
        if (!residence.getCommunity().getId().equals(communityId)) {
            throw new ForbiddenOperationException("Residence does not belong to your community");
        }

        String username = (req.getUsername() != null && !req.getUsername().isBlank())
                ? req.getUsername().trim()
                : residence.getBlockNumber() + "-" + residence.getFlatNumber();

        if (userRepository.existsByCommunityIdAndUsernameIgnoreCase(communityId, username)) {
            throw new ConflictException("Member username already exists in this community: " + username);
        }

        String tempPass = (req.getTemporaryPassword() != null && !req.getTemporaryPassword().isBlank())
                ? req.getTemporaryPassword().trim()
                : generateTempPassword();
        if (tempPass.length() < 6) {
            throw new BadRequestException("Default password must be at least 6 characters");
        }
        String loginEmail = firebaseProvisioning.buildHouseLoginEmail(
                residence.getBlockNumber(), residence.getFlatNumber(), community.getName());
        String firebaseUid = firebaseProvisioning.createOrGetFirebaseUser(loginEmail, tempPass, req.getName().trim())
                .orElse(null);

        User member = User.builder()
                .community(community)
                .residence(residence)
                .firebaseUid(firebaseUid)
                .name(req.getName().trim())
                .username(username)
                .loginEmail(loginEmail)
                .personalEmail(req.getEmail())
                .email(loginEmail)
                .phone(req.getPhone())
                .role(Role.MEMBER)
                .memberType(req.getMemberType())
                .accountStatus(AccountStatus.ACTIVE)
                .mustChangePassword(true)
                .profileCompleted(false)
                .build();

        User saved = userRepository.save(member);
        ensureDefaultConsumptionMeter(residence);
        auditLogService.log(current.getId(), "MEMBER_CREATED", "User", saved.getId(),
                "Created member " + saved.getUsername());
        return toMemberResponse(saved, tempPass);
    }

    @Transactional(readOnly = true)
    public Page<MemberResponse> listMembers(Pageable pageable) {
        Long communityId = SecurityUtils.getCurrentUser().getCommunityId();
        return userRepository.findByCommunityIdAndRole(communityId, Role.MEMBER, pageable)
                .map(u -> toMemberResponse(u, null));
    }

    @Transactional
    public MemberResponse resetMemberPassword(Long memberId) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        User member = userRepository.findById(memberId)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found"));
        if (member.getCommunity() == null || !member.getCommunity().getId().equals(current.getCommunityId())) {
            throw new ForbiddenOperationException("Cannot manage member outside your community");
        }
        String tempPass = generateTempPassword();
        firebaseProvisioning.updateFirebasePassword(member.getFirebaseUid(), tempPass);
        member.setMustChangePassword(true);
        userRepository.save(member);
        notificationService.notifyUser(member, "Your password was reset by your Community Manager.", NotificationType.PASSWORD_RESET);
        auditLogService.log(current.getId(), "MEMBER_PASSWORD_RESET", "User", member.getId(), "Reset Firebase password for " + member.getUsername());
        return toMemberResponse(member, tempPass);
    }

    @Transactional
    public MemberResponse updateMemberStatus(Long memberId, AccountStatus status) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        User member = userRepository.findById(memberId)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found"));
        if (member.getCommunity() == null || !member.getCommunity().getId().equals(current.getCommunityId())) {
            throw new ForbiddenOperationException("Cannot manage member outside your community");
        }
        member.setAccountStatus(status);
        firebaseProvisioning.setFirebaseDisabled(member.getFirebaseUid(), status != AccountStatus.ACTIVE);
        userRepository.save(member);
        auditLogService.log(current.getId(), "MEMBER_STATUS_" + status.name(), "User", member.getId(), "Updated status");
        return toMemberResponse(member, null);
    }

    @Transactional
    public CsvImportPreviewResponse importMembersCsv(MultipartFile file, boolean commit) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("CSV file is required");
        }
        UserPrincipal current = SecurityUtils.getCurrentUser();
        Long communityId = current.getCommunityId();
        Community community = findCommunity(communityId);

        List<CsvImportRowResult> results = new ArrayList<>();
        Set<String> seenFlatKeys = new HashSet<>();
        int validCount = 0;
        int invalidCount = 0;

        try (CSVReader reader = new CSVReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            List<String[]> lines = reader.readAll();
            if (lines.isEmpty()) {
                throw new BadRequestException("CSV file is empty");
            }

            int startRow = isHeaderRow(lines.get(0)) ? 1 : 0;
            for (int i = startRow; i < lines.size(); i++) {
                String[] row = lines.get(i);
                int rowNum = i + 1;
                String block = row.length > 0 ? row[0].trim().toUpperCase() : "";
                String flat = row.length > 1 ? row[1].trim().toUpperCase() : "";
                String typeStr = row.length > 2 ? row[2].trim().toUpperCase() : "";
                String col3 = row.length > 3 ? row[3].trim() : "";
                String col4 = row.length > 4 ? row[4].trim() : "";
                String customEmail = col3.contains("@") ? col3.toLowerCase() : null;
                String customPassword = !col4.isEmpty() ? col4 : (!col3.isEmpty() && !col3.contains("@") ? col3 : null);

                String generatedUsername = block + "-" + flat;
                String error = validateCsvRow(communityId, block, flat, typeStr, generatedUsername, seenFlatKeys);
                if (error == null && customPassword != null && customPassword.length() < 6) {
                    error = "Password in CSV must be at least 6 characters";
                }

                if (error != null) {
                    invalidCount++;
                    results.add(CsvImportRowResult.builder()
                            .rowNumber(rowNum)
                            .blockNumber(block)
                            .flatNumber(flat)
                            .memberType(typeStr)
                            .generatedUsername(generatedUsername)
                            .valid(false)
                            .errorMessage(error)
                            .build());
                } else {
                    seenFlatKeys.add(generatedUsername);
                    validCount++;
                    String loginEmail = customEmail != null
                            ? customEmail
                            : firebaseProvisioning.buildHouseLoginEmail(block, flat, community.getName());
                    String tempPass = customPassword != null
                            ? customPassword
                            : (commit ? generateTempPassword() : null);
                    if (commit) {
                        persistImportedResidenceAndMember(community, block, flat, MemberType.valueOf(typeStr), generatedUsername, loginEmail, tempPass);
                    }
                    results.add(CsvImportRowResult.builder()
                            .rowNumber(rowNum)
                            .blockNumber(block)
                            .flatNumber(flat)
                            .memberType(typeStr)
                            .generatedUsername(generatedUsername)
                            .loginEmail(loginEmail)
                            .temporaryPassword(tempPass)
                            .valid(true)
                            .build());
                }
            }
        } catch (BadRequestException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new BadRequestException("Failed to parse CSV file: " + ex.getMessage());
        }

        if (commit && validCount > 0) {
            auditLogService.log(current.getId(), "CSV_MEMBER_IMPORT", "Community", communityId,
                    "Imported " + validCount + " members (" + invalidCount + " skipped)");
        }

        return CsvImportPreviewResponse.builder()
                .totalRows(results.size())
                .validRows(validCount)
                .invalidRows(invalidCount)
                .committed(commit)
                .rows(results)
                .build();
    }

    @Transactional
    public CsvImportPreviewResponse bulkGenerateMembers(BulkGenerateMembersRequest req) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        Long communityId = current.getCommunityId();
        Community community = findCommunity(communityId);

        List<String> blocks = new ArrayList<>();
        if (req.getBlocksOrStreets() != null && !req.getBlocksOrStreets().isEmpty()) {
            for (String b : req.getBlocksOrStreets()) {
                if (b != null && !b.trim().isEmpty()) {
                    blocks.add(b.trim().toUpperCase());
                }
            }
        } else if (req.getNumberOfBlocks() != null && req.getNumberOfBlocks() > 0) {
            for (int i = 0; i < req.getNumberOfBlocks(); i++) {
                blocks.add(i < 26 ? String.valueOf((char) ('A' + i)) : "B" + (i + 1));
            }
        }

        if (blocks.isEmpty()) {
            throw new BadRequestException("Provide at least one block/street name or numberOfBlocks >= 1");
        }

        String customDefaultPass = (req.getDefaultPassword() != null && !req.getDefaultPassword().isBlank())
                ? req.getDefaultPassword().trim()
                : null;
        if (customDefaultPass != null && customDefaultPass.length() < 6) {
            throw new BadRequestException("Default password must be at least 6 characters");
        }

        int startFlat = req.getStartingFlatNumber() != null ? req.getStartingFlatNumber() : 101;
        int flatsPerBlock = req.getFlatsPerBlock();
        List<CsvImportRowResult> results = new ArrayList<>();
        int rowNum = 0;
        int createdCount = 0;
        int skippedCount = 0;

        for (String block : blocks) {
            for (int f = 0; f < flatsPerBlock; f++) {
                rowNum++;
                String flat = String.valueOf(startFlat + f);
                String username = block + "-" + flat;
                String loginEmail = firebaseProvisioning.buildHouseLoginEmail(block, flat, community.getName());

                if (userRepository.existsByCommunityIdAndUsernameIgnoreCase(communityId, username)) {
                    skippedCount++;
                    results.add(CsvImportRowResult.builder()
                            .rowNumber(rowNum)
                            .blockNumber(block)
                            .flatNumber(flat)
                            .memberType(req.getDefaultMemberType().name())
                            .generatedUsername(username)
                            .loginEmail(loginEmail)
                            .valid(false)
                            .errorMessage("Account already exists for " + username)
                            .build());
                } else {
                    String tempPass = customDefaultPass != null ? customDefaultPass : generateTempPassword();
                    persistImportedResidenceAndMember(community, block, flat, req.getDefaultMemberType(), username, loginEmail, tempPass);
                    createdCount++;
                    results.add(CsvImportRowResult.builder()
                            .rowNumber(rowNum)
                            .blockNumber(block)
                            .flatNumber(flat)
                            .memberType(req.getDefaultMemberType().name())
                            .generatedUsername(username)
                            .loginEmail(loginEmail)
                            .temporaryPassword(tempPass)
                            .valid(true)
                            .build());
                }
            }
        }

        if (createdCount > 0) {
            auditLogService.log(current.getId(), "BULK_GENERATE_MEMBERS", "Community", communityId,
                    "Generated " + createdCount + " members across " + blocks.size() + " blocks/streets");
        }

        return CsvImportPreviewResponse.builder()
                .totalRows(results.size())
                .validRows(createdCount)
                .invalidRows(skippedCount)
                .committed(true)
                .rows(results)
                .build();
    }

    private boolean isHeaderRow(String[] firstRow) {
        return firstRow.length >= 2 && firstRow[0].trim().equalsIgnoreCase("Block");
    }

    private String validateCsvRow(Long communityId, String block, String flat, String typeStr,
                                  String username, Set<String> seenFlatKeys) {
        if (block.isEmpty() || flat.isEmpty() || typeStr.isEmpty()) {
            return "Block, Flat Number, and Member Type are required";
        }
        if (!flat.matches("^[A-Za-z0-9-]+$")) {
            return "Invalid flat number format: " + flat;
        }
        try {
            MemberType.valueOf(typeStr);
        } catch (IllegalArgumentException ex) {
            return "Invalid member type '" + typeStr + "'. Must be CONSUMER or PROSUMER";
        }
        if (seenFlatKeys.contains(username)) {
            return "Duplicate entry in CSV for " + username;
        }
        if (userRepository.existsByCommunityIdAndUsernameIgnoreCase(communityId, username)) {
            return "Account already exists for " + username;
        }
        return null;
    }

    private void persistImportedResidenceAndMember(Community community, String block, String flat,
                                                   MemberType memberType, String username, String loginEmail, String tempPass) {
        Residence residence = residenceRepository
                .findByCommunityIdAndBlockNumberIgnoreCaseAndFlatNumberIgnoreCase(community.getId(), block, flat)
                .orElseGet(() -> residenceRepository.save(Residence.builder()
                        .community(community)
                        .blockNumber(block)
                        .flatNumber(flat)
                        .status("ACTIVE")
                        .build()));

        ensureDefaultConsumptionMeter(residence);

        String displayName = "Flat " + username;
        String firebaseUid = firebaseProvisioning.createOrGetFirebaseUser(loginEmail, tempPass, displayName)
                .orElse(null);

        User member = User.builder()
                .community(community)
                .residence(residence)
                .firebaseUid(firebaseUid)
                .name(displayName)
                .username(username)
                .loginEmail(loginEmail)
                .email(loginEmail)
                .role(Role.MEMBER)
                .memberType(memberType)
                .accountStatus(AccountStatus.ACTIVE)
                .mustChangePassword(true)
                .profileCompleted(false)
                .build();
        userRepository.save(member);
    }

    private void ensureDefaultConsumptionMeter(Residence residence) {
        String meterId = "GRID-" + residence.getBlockNumber() + "-" + residence.getFlatNumber();
        if (!meterRepository.existsByResidenceIdAndMeterIdentifierIgnoreCase(residence.getId(), meterId)) {
            meterRepository.save(Meter.builder()
                    .residence(residence)
                    .meterIdentifier(meterId)
                    .meterType(MeterType.CONSUMPTION)
                    .sourceType(SourceType.GRID_METER)
                    .unit("kWh")
                    .status("ACTIVE")
                    .build());
        }
    }

    private Community findCommunity(Long id) {
        return communityRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Community not found with id: " + id));
    }

    private String generateTempPassword() {
        StringBuilder sb = new StringBuilder(10);
        for (int i = 0; i < 10; i++) {
            sb.append(TEMP_PASS_CHARS.charAt(RANDOM.nextInt(TEMP_PASS_CHARS.length())));
        }
        return sb.toString();
    }

    private CommunityResponse toCommunityResponse(Community c) {
        return CommunityResponse.builder()
                .id(c.getId())
                .name(c.getName())
                .address(c.getAddress())
                .city(c.getCity())
                .state(c.getState())
                .contactNumber(c.getContactNumber())
                .contactEmail(c.getContactEmail())
                .description(c.getDescription())
                .approxResidences(c.getApproxResidences())
                .numBlocks(c.getNumBlocks())
                .status(c.getStatus())
                .createdAt(c.getCreatedAt())
                .build();
    }

    private ResidenceResponse toResidenceResponse(Residence r) {
        return ResidenceResponse.builder()
                .id(r.getId())
                .communityId(r.getCommunity().getId())
                .blockNumber(r.getBlockNumber())
                .flatNumber(r.getFlatNumber())
                .street(r.getStreet())
                .status(r.getStatus())
                .build();
    }

    private MemberResponse toMemberResponse(User u, String tempPass) {
        return MemberResponse.builder()
                .id(u.getId())
                .firebaseUid(u.getFirebaseUid())
                .name(u.getName())
                .username(u.getUsername())
                .loginEmail(u.getLoginEmail())
                .personalEmail(u.getPersonalEmail())
                .phone(u.getPhone())
                .role(u.getRole())
                .memberType(u.getMemberType())
                .accountStatus(u.getAccountStatus())
                .residenceId(u.getResidence() != null ? u.getResidence().getId() : null)
                .blockNumber(u.getResidence() != null ? u.getResidence().getBlockNumber() : null)
                .flatNumber(u.getResidence() != null ? u.getResidence().getFlatNumber() : null)
                .mustChangePassword(u.isMustChangePassword())
                .temporaryPassword(tempPass)
                .build();
    }
}
