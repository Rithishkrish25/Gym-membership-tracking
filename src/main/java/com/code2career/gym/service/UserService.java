package com.code2career.gym.service;

import com.code2career.gym.model.AppUser;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Login users and roles (Phase 2).
 *
 * This class is the Spring Security UserDetailsService: when someone
 * logs in, Spring calls loadUserByUsername(), we read the row from the
 * users table, and Spring compares the typed password with the stored
 * BCrypt hash. The role becomes an authority like ROLE_ADMIN, which the
 * URL rules in SecurityConfig check.
 */
@Service
public class UserService implements UserDetailsService {

    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;

    public UserService(JdbcTemplate jdbc, PasswordEncoder passwordEncoder) {
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
    }

    private final RowMapper<AppUser> userMapper = (rs, rowNum) -> {
        AppUser u = new AppUser();
        u.setId(rs.getLong("id"));
        u.setUsername(rs.getString("username"));
        u.setPassword(rs.getString("password"));
        u.setRole(rs.getString("role"));
        long memberId = rs.getLong("member_id");
        u.setMemberId(rs.wasNull() ? null : memberId);
        u.setDisplayName(rs.getString("display_name"));
        return u;
    };

    /** Called by Spring Security during login. */
    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        AppUser user = findByUsername(username);
        if (user == null) {
            throw new UsernameNotFoundException("No user with username " + username);
        }
        return new User(user.getUsername(), user.getPassword(),
                List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole())));
    }

    /** Find a user row by username, or null when there is none. */
    public AppUser findByUsername(String username) {
        if (username == null) return null;
        List<AppUser> list = jdbc.query(
                "SELECT * FROM users WHERE LOWER(username) = ?",
                userMapper, username.trim().toLowerCase());
        return list.isEmpty() ? null : list.get(0);
    }

    /** True when some login already uses this username (case-insensitive). */
    public boolean usernameExists(String username) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM users WHERE LOWER(username) = ?",
                Integer.class, username.trim().toLowerCase());
        return count != null && count > 0;
    }

    /**
     * Create the MEMBER login for a newly registered member.
     * Username is the member's email; the password is BCrypt-hashed
     * before saving. Throws when the username is already taken, so the
     * caller (a transaction) can roll back the half-created member.
     */
    public void createMemberLogin(Long memberId, String memberName, String email,
                                  String rawPassword) {
        String username = email.trim().toLowerCase();
        if (usernameExists(username)) {
            throw new IllegalArgumentException(
                    "A login with username " + username + " already exists. "
                    + "Please register with a different email.");
        }
        String password = (rawPassword == null || rawPassword.isBlank())
                ? "member123" : rawPassword;
        if (password.length() < 6) {
            throw new IllegalArgumentException(
                    "Login password must be at least 6 characters.");
        }
        jdbc.update("INSERT INTO users (username, password, role, member_id, display_name) "
                        + "VALUES (?, ?, 'MEMBER', ?, ?)",
                username, passwordEncoder.encode(password), memberId, memberName.trim());
    }

    /**
     * Keep the member's login in sync after the admin edits the member:
     * username follows the new email and display name follows the name.
     * Rejected when another login already uses the new email.
     */
    public void syncMemberLogin(Long memberId, String memberName, String newEmail) {
        String username = newEmail.trim().toLowerCase();
        Integer clash = jdbc.queryForObject(
                "SELECT COUNT(*) FROM users WHERE LOWER(username) = ? "
                        + "AND (member_id IS NULL OR member_id <> ?)",
                Integer.class, username, memberId);
        if (clash != null && clash > 0) {
            throw new IllegalArgumentException(
                    "A login with username " + username + " already exists. "
                    + "Please use a different email.");
        }
        jdbc.update("UPDATE users SET username = ?, display_name = ? WHERE member_id = ?",
                username, memberName.trim(), memberId);
    }

    /** Display name of the (first) trainer, used on the rating form. */
    public String getTrainerDisplayName() {
        List<String> names = jdbc.queryForList(
                "SELECT display_name FROM users WHERE role = 'TRAINER' ORDER BY id",
                String.class);
        return names.isEmpty() ? "Head Trainer" : names.get(0);
    }
}
