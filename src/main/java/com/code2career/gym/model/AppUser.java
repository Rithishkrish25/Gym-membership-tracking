package com.code2career.gym.model;

/**
 * One login user (users table).
 * Role is ADMIN, TRAINER or MEMBER. For a MEMBER login, memberId links
 * to the member record; it is null for admin and trainer logins.
 * The password field always holds a BCrypt hash, never plain text.
 */
public class AppUser {
    private Long id;
    private String username;
    private String password;
    private String role;
    private Long memberId;
    private String displayName;

    public AppUser() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public Long getMemberId() { return memberId; }
    public void setMemberId(Long memberId) { this.memberId = memberId; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }

    /** First letters of the display name, shown inside the avatar circle. */
    public String getInitials() {
        if (displayName == null || displayName.isBlank()) return "?";
        String[] parts = displayName.trim().split("\\s+");
        String initials = parts[0].substring(0, 1);
        if (parts.length > 1) initials += parts[parts.length - 1].substring(0, 1);
        return initials.toUpperCase();
    }
}
