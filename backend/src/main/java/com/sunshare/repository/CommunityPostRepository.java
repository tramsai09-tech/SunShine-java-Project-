package com.sunshare.repository;

import com.sunshare.models.CommunityPost;
import com.sunshare.enums.PostStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/** Spring Data JPA repository for {@link CommunityPost} Opportunity Board queries. */
public interface CommunityPostRepository extends JpaRepository<CommunityPost, Long> {
    Page<CommunityPost> findByCommunityIdAndStatus(Long communityId, PostStatus status, Pageable pageable);
    Page<CommunityPost> findByCommunityId(Long communityId, Pageable pageable);
}
