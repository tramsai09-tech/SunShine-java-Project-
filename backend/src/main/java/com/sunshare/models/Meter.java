package com.sunshare.models;

import com.sunshare.enums.MeterType;
import com.sunshare.enums.SourceType;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * JPA entity representing a physical or logical energy meter for a {@link Residence}.
 * Distinguishes grid {@code CONSUMPTION} meters from solar {@code PRODUCTION} meters.
 */
@Entity
@Table(name = "meters")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Meter {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "residence_id")
    private Residence residence;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "installation_id")
    private Installation installation;

    @Column(name = "meter_identifier")
    private String meterIdentifier;

    @Enumerated(EnumType.STRING)
    @Column(name = "meter_type")
    private MeterType meterType;

    @Enumerated(EnumType.STRING)
    @Column(name = "source_type")
    private SourceType sourceType;

    @Builder.Default
    private String unit = "kWh";

    @Builder.Default
    private String status = "ACTIVE";

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
