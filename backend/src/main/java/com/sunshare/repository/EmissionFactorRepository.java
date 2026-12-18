package com.sunshare.repository;

import com.sunshare.models.EmissionFactor;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;

/** Spring Data JPA repository for resolving active {@link EmissionFactor} records by effective date. */
public interface EmissionFactorRepository extends JpaRepository<EmissionFactor, Long> {
    Optional<EmissionFactor> findFirstByActiveTrueAndEffectiveFromLessThanEqualOrderByEffectiveFromDesc(LocalDate date);
}
