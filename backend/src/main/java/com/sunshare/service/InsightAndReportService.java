package com.sunshare.service;

import com.lowagie.text.Document;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.Paragraph;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import com.opencsv.CSVWriter;
import com.sunshare.dto.InsightDtos.*;
import com.sunshare.models.*;
import com.sunshare.enums.*;
import com.sunshare.exception.ResourceNotFoundException;
import com.sunshare.repository.*;
import com.sunshare.security.SecurityUtils;
import com.sunshare.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.OutputStreamWriter;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Service computing {@code APPROVED}-only personal and community energy dashboards,
 * monthly trends, installation comparisons, Opportunity Board posts, emission reports, and CSV/PDF exports.
 */
@Service
@RequiredArgsConstructor
public class InsightAndReportService {

    private final EnergyReadingRepository readingRepository;
    private final InstallationRepository installationRepository;
    private final UserRepository userRepository;
    private final ResidenceRepository residenceRepository;
    private final CommunityRepository communityRepository;
    private final AnomalyRepository anomalyRepository;
    private final CommunityPostRepository postRepository;
    private final EmissionFactorRepository emissionFactorRepository;
    private final AuditLogService auditLogService;
    private final PredictionClientService predictionClientService;

    @Transactional(readOnly = true)
    public PersonalInsightResponse getPersonalInsights() {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        Long residenceId = current.getResidenceId();

        BigDecimal consumption = residenceId != null
                ? readingRepository.sumApprovedByResidenceAndType(residenceId, ReadingType.CONSUMPTION)
                : BigDecimal.ZERO;
        BigDecimal generation = residenceId != null
                ? readingRepository.sumApprovedByResidenceAndType(residenceId, ReadingType.PRODUCTION)
                : BigDecimal.ZERO;
        BigDecimal netBalance = generation.subtract(consumption);

        long pending = residenceId != null ? readingRepository.countByResidenceIdAndStatus(residenceId, ReadingStatus.PENDING_REVIEW) : 0;
        long approved = residenceId != null ? readingRepository.countByResidenceIdAndStatus(residenceId, ReadingStatus.APPROVED) : 0;
        long rejected = residenceId != null ? readingRepository.countByResidenceIdAndStatus(residenceId, ReadingStatus.REJECTED) : 0;
        long installations = installationRepository.findByOwnerIdOrderByCreatedAtDesc(current.getId()).size();

        return PersonalInsightResponse.builder()
                .totalApprovedConsumptionKwh(consumption)
                .totalApprovedGenerationKwh(generation)
                .estimatedNetEnergyBalanceKwh(netBalance)
                .balanceDisclaimer("Estimated accounting balance (Generation - Consumption) from approved readings; not actual grid export.")
                .pendingReadingsCount(pending)
                .approvedReadingsCount(approved)
                .rejectedReadingsCount(rejected)
                .myInstallationsCount(installations)
                .build();
    }

    @Transactional(readOnly = true)
    public CommunityInsightResponse getCommunityInsights(LocalDate fromDate, LocalDate toDate) {
        Long communityId = SecurityUtils.getCurrentUser().getCommunityId();
        Community community = communityRepository.findById(communityId)
                .orElseThrow(() -> new ResourceNotFoundException("Community not found"));

        BigDecimal totalGen = readingRepository.sumApprovedByCommunityAndType(communityId, ReadingType.PRODUCTION, fromDate, toDate);
        BigDecimal totalCons = readingRepository.sumApprovedByCommunityAndType(communityId, ReadingType.CONSUMPTION, fromDate, toDate);
        BigDecimal estimatedSelfConsumption = totalGen.min(totalCons);

        long approvedInstallations = installationRepository.countByCommunityIdAndStatus(communityId, InstallationStatus.APPROVED);
        long prosumers = userRepository.countByCommunityIdAndRoleAndMemberType(communityId, Role.MEMBER, MemberType.PROSUMER);
        long consumers = userRepository.countByCommunityIdAndRoleAndMemberType(communityId, Role.MEMBER, MemberType.CONSUMER);
        long residences = residenceRepository.countByCommunityId(communityId);
        long pendingReadings = readingRepository.countByCommunityIdAndStatus(communityId, ReadingStatus.PENDING_REVIEW);
        long openAnomalies = anomalyRepository.countByCommunityIdAndStatus(communityId, AnomalyStatus.OPEN);

        long approvedReadings = readingRepository.countByCommunityIdAndStatus(communityId, ReadingStatus.APPROVED);
        double completeness = residences > 0 ? Math.min(100.0, (approvedReadings * 100.0) / residences) : 0.0;

        return CommunityInsightResponse.builder()
                .communityId(communityId)
                .communityName(community.getName())
                .totalApprovedGenerationKwh(totalGen)
                .totalApprovedConsumptionKwh(totalCons)
                .estimatedSelfConsumptionKwh(estimatedSelfConsumption)
                .registeredInstallationsCount(approvedInstallations)
                .activeProsumersCount(prosumers)
                .consumersCount(consumers)
                .totalResidencesCount(residences)
                .pendingReadingApprovalsCount(pendingReadings)
                .openAnomaliesCount(openAnomalies)
                .readingCompletenessPercent(Math.round(completeness * 100.0) / 100.0)
                .build();
    }

    @Transactional(readOnly = true)
    public List<MonthlyTrendPoint> getMonthlyTrends(LocalDate fromDate, LocalDate toDate) {
        Long communityId = SecurityUtils.getCurrentUser().getCommunityId();
        return aggregateMonthly(readingRepository.findApprovedByCommunityAndPeriod(communityId, fromDate, toDate));
    }

    @Transactional(readOnly = true)
    public ForecastResponse getCommunityForecast(int months) {
        Long communityId = SecurityUtils.getCurrentUser().getCommunityId();
        List<MonthlyTrendPoint> history = getMonthlyTrends(null, null);
        Community community = communityId != null ? communityRepository.findById(communityId).orElse(null) : null;
        String location = community != null ? community.getCity() + ", " + community.getState() : null;
        double capKw = communityId != null
                ? installationRepository.findByCommunityIdAndStatus(communityId, InstallationStatus.APPROVED, Pageable.unpaged())
                        .stream().mapToDouble(i -> i.getCapacityKw().doubleValue()).sum()
                : 0.0;
        int resCount = communityId != null
                ? (int) Math.max(1, residenceRepository.countByCommunityId(communityId))
                : 1;
        return predictionClientService.predict("COMMUNITY", history, months, location, capKw, resCount);
    }

    @Transactional(readOnly = true)
    public ForecastResponse getPersonalForecast(int months) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        Long residenceId = current.getResidenceId();
        Long communityId = current.getCommunityId();
        List<MonthlyTrendPoint> history = residenceId != null
                ? aggregateMonthly(readingRepository.findApprovedByResidence(residenceId))
                : List.of();
        Community community = communityId != null ? communityRepository.findById(communityId).orElse(null) : null;
        String location = community != null ? community.getCity() + ", " + community.getState() : null;
        double capKw = installationRepository.findByOwnerIdOrderByCreatedAtDesc(current.getId())
                .stream()
                .filter(i -> i.getStatus() == InstallationStatus.APPROVED)
                .mapToDouble(i -> i.getCapacityKw().doubleValue())
                .sum();
        return predictionClientService.predict("PERSONAL", history, months, location, capKw, 1);
    }

    @Transactional(readOnly = true)
    public ForecastResponse getPlatformForecast(int months) {
        List<MonthlyTrendPoint> history = aggregateMonthly(
                readingRepository.findByStatusOrderByPeriodStartAsc(ReadingStatus.APPROVED)
        );
        double capKw = installationRepository.findAll()
                .stream()
                .filter(i -> i.getStatus() == InstallationStatus.APPROVED)
                .mapToDouble(i -> i.getCapacityKw().doubleValue())
                .sum();
        int resCount = (int) Math.max(1, residenceRepository.count());
        return predictionClientService.predict("PLATFORM", history, months, "India (Multi-Community)", capKw, resCount);
    }

    private List<MonthlyTrendPoint> aggregateMonthly(List<EnergyReading> readings) {
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyy-MM");
        Map<String, BigDecimal[]> byMonth = new TreeMap<>();
        for (EnergyReading r : readings) {
            String month = r.getPeriodStart().format(fmt);
            byMonth.putIfAbsent(month, new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO});
            if (r.getReadingType() == ReadingType.PRODUCTION) {
                byMonth.get(month)[0] = byMonth.get(month)[0].add(r.getEffectiveKwh());
            } else {
                byMonth.get(month)[1] = byMonth.get(month)[1].add(r.getEffectiveKwh());
            }
        }

        return byMonth.entrySet().stream()
                .map(e -> MonthlyTrendPoint.builder()
                        .month(e.getKey())
                        .generationKwh(e.getValue()[0])
                        .consumptionKwh(e.getValue()[1])
                        .build())
                .toList();
    }

    @Transactional(readOnly = true)
    public List<InstallationSummaryPoint> getInstallationComparisons() {
        Long communityId = SecurityUtils.getCurrentUser().getCommunityId();
        return installationRepository.findByCommunityIdAndStatus(communityId, InstallationStatus.APPROVED)
                .stream()
                .map(inst -> InstallationSummaryPoint.builder()
                        .installationId(inst.getId())
                        .installationName(inst.getInstallationName())
                        .blockNumber(inst.getResidence().getBlockNumber())
                        .flatNumber(inst.getResidence().getFlatNumber())
                        .capacityKw(inst.getCapacityKw())
                        .approvedGenerationKwh(readingRepository.sumApprovedByInstallation(inst.getId()))
                        .build())
                .toList();
    }

    @Transactional
    public CommunityPostResponse createPost(CommunityPostRequest req) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        User author = userRepository.findById(current.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        CommunityPost post = CommunityPost.builder()
                .community(author.getCommunity())
                .author(author)
                .title(req.getTitle().trim())
                .description(req.getDescription().trim())
                .category(req.getCategory())
                .status(current.getRole() == Role.COMMUNITY_MANAGER ? PostStatus.APPROVED : PostStatus.PENDING)
                .build();

        return toPostResponse(postRepository.save(post));
    }

    @Transactional(readOnly = true)
    public Page<CommunityPostResponse> listPosts(PostStatus status, Pageable pageable) {
        UserPrincipal current = SecurityUtils.getCurrentUser();
        Long communityId = current.getCommunityId();
        Page<CommunityPost> page;
        if (current.getRole() == Role.COMMUNITY_MANAGER) {
            page = status != null
                    ? postRepository.findByCommunityIdAndStatus(communityId, status, pageable)
                    : postRepository.findByCommunityId(communityId, pageable);
        } else {
            page = postRepository.findByCommunityIdAndStatus(communityId, PostStatus.APPROVED, pageable);
        }
        return page.map(this::toPostResponse);
    }

    @Transactional
    public CommunityPostResponse moderatePost(Long postId, PostModerationRequest req) {
        UserPrincipal manager = SecurityUtils.getCurrentUser();
        CommunityPost post = postRepository.findById(postId)
                .orElseThrow(() -> new ResourceNotFoundException("Community post not found"));
        SecurityUtils.assertSameCommunity(post.getCommunity().getId());

        post.setStatus(req.getStatus());
        CommunityPost saved = postRepository.save(post);
        auditLogService.log(manager.getId(), "POST_" + req.getStatus().name(), "CommunityPost", saved.getId(), "Moderated post");
        return toPostResponse(saved);
    }

    @Transactional(readOnly = true)
    public EmissionReportResponse getEmissionReport(LocalDate fromDate, LocalDate toDate) {
        Long communityId = SecurityUtils.getCurrentUser().getCommunityId();
        Community community = communityRepository.findById(communityId)
                .orElseThrow(() -> new ResourceNotFoundException("Community not found"));

        BigDecimal gen = readingRepository.sumApprovedByCommunityAndType(communityId, ReadingType.PRODUCTION, fromDate, toDate);
        BigDecimal cons = readingRepository.sumApprovedByCommunityAndType(communityId, ReadingType.CONSUMPTION, fromDate, toDate);

        Optional<EmissionFactor> factorOpt = emissionFactorRepository
                .findFirstByActiveTrueAndEffectiveFromLessThanEqualOrderByEffectiveFromDesc(LocalDate.now());

        BigDecimal factor = factorOpt.map(EmissionFactor::getFactorKgPerKwh).orElse(null);
        BigDecimal avoided = factor != null ? gen.multiply(factor).setScale(2, RoundingMode.HALF_UP) : null;

        return EmissionReportResponse.builder()
                .communityId(communityId)
                .communityName(community.getName())
                .fromDate(fromDate)
                .toDate(toDate)
                .approvedGenerationKwh(gen)
                .approvedConsumptionKwh(cons)
                .emissionFactorKgPerKwh(factor)
                .emissionFactorSource(factorOpt.map(EmissionFactor::getSource).orElse("No active emission factor configured"))
                .emissionFactorEffectiveFrom(factorOpt.map(EmissionFactor::getEffectiveFrom).orElse(null))
                .estimatedAvoidedEmissionsKgCo2(avoided)
                .methodologyDisclosure("Avoided emissions are estimated by multiplying approved renewable generation (kWh) by the configured grid emission factor. Figures represent informational estimates, not verified carbon credits.")
                .build();
    }

    @Transactional(readOnly = true)
    public byte[] exportEnergyReportCsv(LocalDate fromDate, LocalDate toDate) {
        List<MonthlyTrendPoint> trends = getMonthlyTrends(fromDate, toDate);
        EmissionReportResponse summary = getEmissionReport(fromDate, toDate);

        try (ByteArrayOutputStream out = new ByteArrayOutputStream();
             CSVWriter writer = new CSVWriter(new OutputStreamWriter(out, StandardCharsets.UTF_8))) {
            writer.writeNext(new String[]{"SunShare Community Energy Report", summary.getCommunityName()});
            writer.writeNext(new String[]{"Month", "Approved Generation (kWh)", "Approved Consumption (kWh)"});
            for (MonthlyTrendPoint p : trends) {
                writer.writeNext(new String[]{p.getMonth(), p.getGenerationKwh().toPlainString(), p.getConsumptionKwh().toPlainString()});
            }
            writer.writeNext(new String[]{"TOTAL", summary.getApprovedGenerationKwh().toPlainString(), summary.getApprovedConsumptionKwh().toPlainString()});
            if (summary.getEstimatedAvoidedEmissionsKgCo2() != null) {
                writer.writeNext(new String[]{"Estimated Avoided CO2 (kg)", summary.getEstimatedAvoidedEmissionsKgCo2().toPlainString(),
                        "Factor: " + summary.getEmissionFactorKgPerKwh() + " (" + summary.getEmissionFactorSource() + ")"});
            }
            writer.flush();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new RuntimeException("Failed to export CSV report", ex);
        }
    }

    @Transactional(readOnly = true)
    public byte[] exportEnergyReportPdf(LocalDate fromDate, LocalDate toDate) {
        List<MonthlyTrendPoint> trends = getMonthlyTrends(fromDate, toDate);
        EmissionReportResponse summary = getEmissionReport(fromDate, toDate);

        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document();
            PdfWriter.getInstance(doc, out);
            doc.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 16);
            Font bodyFont = FontFactory.getFont(FontFactory.HELVETICA, 10);

            doc.add(new Paragraph("SunShare Community Energy Report - " + summary.getCommunityName(), titleFont));
            doc.add(new Paragraph("Total Approved Generation: " + summary.getApprovedGenerationKwh() + " kWh", bodyFont));
            doc.add(new Paragraph("Total Approved Consumption: " + summary.getApprovedConsumptionKwh() + " kWh", bodyFont));
            if (summary.getEstimatedAvoidedEmissionsKgCo2() != null) {
                doc.add(new Paragraph("Estimated Avoided Emissions: " + summary.getEstimatedAvoidedEmissionsKgCo2()
                        + " kg CO2 (Factor: " + summary.getEmissionFactorKgPerKwh() + " kg/kWh, Source: "
                        + summary.getEmissionFactorSource() + ")", bodyFont));
            }
            doc.add(new Paragraph(" "));

            PdfPTable table = new PdfPTable(3);
            table.setWidthPercentage(100);
            table.addCell("Month");
            table.addCell("Generation (kWh)");
            table.addCell("Consumption (kWh)");
            for (MonthlyTrendPoint p : trends) {
                table.addCell(p.getMonth());
                table.addCell(p.getGenerationKwh().toPlainString());
                table.addCell(p.getConsumptionKwh().toPlainString());
            }
            doc.add(table);
            doc.add(new Paragraph(" "));
            doc.add(new Paragraph("Disclosure: " + summary.getMethodologyDisclosure(), bodyFont));
            doc.close();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new RuntimeException("Failed to export PDF report", ex);
        }
    }

    private CommunityPostResponse toPostResponse(CommunityPost p) {
        return CommunityPostResponse.builder()
                .id(p.getId())
                .communityId(p.getCommunity().getId())
                .authorId(p.getAuthor().getId())
                .authorName(p.getAuthor().getName())
                .title(p.getTitle())
                .description(p.getDescription())
                .category(p.getCategory())
                .status(p.getStatus())
                .createdAt(p.getCreatedAt())
                .build();
    }
}
