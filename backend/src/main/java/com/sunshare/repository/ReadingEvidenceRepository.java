package com.sunshare.repository;

import com.sunshare.models.ReadingEvidence;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/** Spring Data JPA repository for {@link ReadingEvidence} file metadata linked to readings. */
public interface ReadingEvidenceRepository extends JpaRepository<ReadingEvidence, Long> {
    List<ReadingEvidence> findByReadingId(Long readingId);
}
