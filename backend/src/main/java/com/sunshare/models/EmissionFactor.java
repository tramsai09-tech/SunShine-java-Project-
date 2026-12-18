package com.sunshare.models;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * JPA entity storing configurable grid CO2 emission factors (kg CO2 per kWh)
 * with documented source and effective date range for avoided-emissions estimates.
 */
@Entity
@Table(name = "emission_factors")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class EmissionFactor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String region;

    @Column(name = "factor_kg_per_kwh")
    private BigDecimal factorKgPerKwh;

    private String source;

    @Column(name = "effective_from")
    private LocalDate effectiveFrom;

    @Column(name = "effective_to")
    private LocalDate effectiveTo;

    @Column(name = "is_active")
    @Builder.Default
    private boolean active = true;
}
