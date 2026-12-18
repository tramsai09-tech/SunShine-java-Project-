package com.sunshare.models;

import com.sunshare.enums.EvidenceType;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * JPA entity storing metadata for supporting proof files (bills, meter photos, CSVs)
 * attached to an {@link EnergyReading}.
 */
@Entity
@Table(name = "reading_evidence")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ReadingEvidence {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reading_id")
    private EnergyReading reading;

    @Column(name = "file_url")
    private String fileUrl;

    @Column(name = "original_filename")
    private String originalFilename;

    @Column(name = "file_type")
    private String fileType;

    @Enumerated(EnumType.STRING)
    @Column(name = "evidence_type")
    private EvidenceType evidenceType;

    @Column(name = "uploaded_at", updatable = false)
    private LocalDateTime uploadedAt;

    @PrePersist
    protected void onCreate() {
        uploadedAt = LocalDateTime.now();
    }
}
