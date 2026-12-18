package com.sunshare.models;

import com.sunshare.enums.ReadingStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * JPA entity preserving the audit trail of Community Manager review decisions
 * and remarks on an {@link EnergyReading}.
 */
@Entity
@Table(name = "reading_reviews")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ReadingReview {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reading_id")
    private EnergyReading reading;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reviewer_id")
    private User reviewer;

    @Enumerated(EnumType.STRING)
    private ReadingStatus decision;

    private String remarks;

    @Column(name = "reviewed_at", updatable = false)
    private LocalDateTime reviewedAt;

    @PrePersist
    protected void onCreate() {
        reviewedAt = LocalDateTime.now();
    }
}
