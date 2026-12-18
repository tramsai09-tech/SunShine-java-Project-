package com.sunshare.repository;

import com.sunshare.models.Meter;
import com.sunshare.enums.MeterType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

/** Spring Data JPA repository for {@link Meter} lookups by residence, meter type, and installation. */
public interface MeterRepository extends JpaRepository<Meter, Long> {
    List<Meter> findByResidenceId(Long residenceId);
    List<Meter> findByResidenceIdAndMeterType(Long residenceId, MeterType meterType);
    Optional<Meter> findByInstallationId(Long installationId);
    boolean existsByResidenceIdAndMeterIdentifierIgnoreCase(Long residenceId, String meterIdentifier);
}
