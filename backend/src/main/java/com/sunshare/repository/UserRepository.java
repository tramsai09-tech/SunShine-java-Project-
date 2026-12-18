package com.sunshare.repository;

import com.sunshare.models.User;
import com.sunshare.enums.MemberType;
import com.sunshare.enums.Role;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

/** Spring Data JPA repository for {@link User} authentication, community scoping, and member counts. */
public interface UserRepository extends JpaRepository<User, Long> {
    @EntityGraph(attributePaths = {"community", "residence"})
    Optional<User> findByFirebaseUid(String firebaseUid);

    @EntityGraph(attributePaths = {"community", "residence"})
    Optional<User> findByLoginEmailIgnoreCase(String loginEmail);

    @EntityGraph(attributePaths = {"community", "residence"})
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByCommunityIdAndUsernameIgnoreCase(Long communityId, String username);
    Optional<User> findByCommunityIsNullAndUsernameIgnoreCase(String username);
    List<User> findByUsernameIgnoreCase(String username);
    Page<User> findByCommunityId(Long communityId, Pageable pageable);
    Page<User> findByCommunityIdAndRole(Long communityId, Role role, Pageable pageable);
    List<User> findByCommunityIdAndRole(Long communityId, Role role);
    boolean existsByCommunityIdAndUsernameIgnoreCase(Long communityId, String username);
    boolean existsByCommunityIsNullAndUsernameIgnoreCase(String username);
    long countByCommunityIdAndRole(Long communityId, Role role);
    long countByCommunityIdAndRoleAndMemberType(Long communityId, Role role, MemberType memberType);
}
