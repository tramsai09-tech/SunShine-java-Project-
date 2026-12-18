package com.sunshare.models;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * JPA entity representing an individual flat or residential unit within a {@link Community}.
 * Uniquely identified by {@code (community_id, block_number, flat_number)}.
 */
@Entity
@Table(name = "residences")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Residence {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "community_id")
    private Community community;

    @Column(name = "block_number")
    private String blockNumber;

    @Column(name = "flat_number")
    private String flatNumber;

    private String street;

    @Builder.Default
    private String status = "ACTIVE";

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
