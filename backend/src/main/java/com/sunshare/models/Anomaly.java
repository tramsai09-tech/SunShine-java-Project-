package com.sunshare.models;

import com.sunshare.enums.AnomalySeverity;
import com.sunshare.enums.AnomalyStatus;
import com.sunshare.enums.AnomalyType;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * JPA entity representing a rule-based data quality alert flagged on an {@link EnergyReading}
 * for Community Manager inspection.
 */
@Entity
@Table(name = "anomalies")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Anomaly {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reading_id")
    private EnergyReading reading;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "community_id")
    private Community community;

    @Enumerated(EnumType.STRING)
    @Column(name = "anomaly_type")
    private AnomalyType anomalyType;

    @Enumerated(EnumType.STRING)
    private AnomalySeverity severity;

    private String description;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private AnomalyStatus status = AnomalyStatus.OPEN;

    @Column(name = "detected_at", updatable = false)
    private LocalDateTime detectedAt;

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    @PrePersist
    protected void onCreate() {
        detectedAt = LocalDateTime.now();
    }
}
