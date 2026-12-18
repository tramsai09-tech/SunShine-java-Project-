package com.sunshare.repository;

import com.sunshare.models.ReadingReview;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/** Spring Data JPA repository for {@link ReadingReview} decision history records. */
public interface ReadingReviewRepository extends JpaRepository<ReadingReview, Long> {
    List<ReadingReview> findByReadingIdOrderByReviewedAtDesc(Long readingId);
}
