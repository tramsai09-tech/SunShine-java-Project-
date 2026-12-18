package com.sunshare.security;

import com.sunshare.enums.AccountStatus;
import com.sunshare.enums.MemberType;
import com.sunshare.enums.Role;
import com.sunshare.models.User;
import lombok.Getter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;

/**
 * Spring Security {@link UserDetails} wrapper around {@link User}.
 * Carries user ID, Firebase UID, community ID, residence ID, role, and member type in the security context.
 */
@Getter
public class UserPrincipal implements UserDetails {

    private final Long id;
    private final String firebaseUid;
    private final Long communityId;
    private final Long residenceId;
    private final String name;
    private final String username;
    private final String loginEmail;
    private final Role role;
    private final MemberType memberType;
    private final AccountStatus accountStatus;
    private final boolean mustChangePassword;

    public UserPrincipal(User user) {
        this.id = user.getId();
        this.firebaseUid = user.getFirebaseUid();
        this.communityId = user.getCommunity() != null ? user.getCommunity().getId() : null;
        this.residenceId = user.getResidence() != null ? user.getResidence().getId() : null;
        this.name = user.getName();
        this.username = user.getUsername();
        this.loginEmail = user.getLoginEmail();
        this.role = user.getRole();
        this.memberType = user.getMemberType();
        this.accountStatus = user.getAccountStatus();
        this.mustChangePassword = user.isMustChangePassword();
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
    }

    @Override
    public String getPassword() {
        return null;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return accountStatus != AccountStatus.LOCKED;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return accountStatus == AccountStatus.ACTIVE;
    }
}
