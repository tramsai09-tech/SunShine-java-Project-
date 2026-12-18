package com.sunshare.models;

import com.sunshare.enums.InstallationStatus;
import com.sunshare.enums.InstallationType;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * JPA entity representing a renewable energy installation (e.g., rooftop solar) owned by a residence.
 * Must reach {@code APPROVED} status before production readings can be submitted against it.
 */
@Entity
@Table(name = "installations")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Installation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "community_id")
    private Community community;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "residence_id")
    private Residence residence;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id")
    private User owner;

    @Column(name = "installation_name")
    private String installationName;

    @Enumerated(EnumType.STRING)
    @Column(name = "installation_type")
    private InstallationType installationType;

    @Column(name = "capacity_kw")
    private BigDecimal capacityKw;

    private String location;

    @Column(name = "commissioned_on")
    private LocalDate commissionedOn;

    @Column(name = "inverter_brand")
    private String inverterBrand;

    @Column(name = "inverter_model")
    private String inverterModel;

    @Column(name = "supporting_doc_url")
    private String supportingDocUrl;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private InstallationStatus status = InstallationStatus.SUBMITTED;

    @Column(name = "review_remarks")
    private String reviewRemarks;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
