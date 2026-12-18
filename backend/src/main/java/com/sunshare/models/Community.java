package com.sunshare.models;

import com.sunshare.enums.CommunityStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * JPA entity representing a residential community or housing society registered on SunShare.
 * Serves as the top-level tenant boundary for residences, members, installations, and readings.
 */
@Entity
@Table(name = "communities")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Community {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;
    private String address;
    private String city;
    private String state;

    @Column(name = "contact_number")
    private String contactNumber;

    @Column(name = "contact_email")
    private String contactEmail;

    private String description;

    @Column(name = "approx_residences")
    private Integer approxResidences;

    @Column(name = "num_blocks")
    private Integer numBlocks;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private CommunityStatus status = CommunityStatus.PENDING;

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
