package com.code2career.gym.model;

/** A gym member. validUntil decides ACTIVE / EXPIRED status. */
public class Member {
    private Long id;
    private String name;
    private String email;
    private java.time.LocalDate validUntil;

    public Member() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public java.time.LocalDate getValidUntil() { return validUntil; }
    public void setValidUntil(java.time.LocalDate validUntil) { this.validUntil = validUntil; }

    /** ACTIVE when valid_until is today or later, otherwise EXPIRED. */
    public String getStatus() {
        if (validUntil == null) return "EXPIRED";
        return validUntil.isBefore(java.time.LocalDate.now()) ? "EXPIRED" : "ACTIVE";
    }
    public boolean isActive() { return "ACTIVE".equals(getStatus()); }

    /** Days left until expiry (negative when already expired). */
    public long getDaysLeft() {
        if (validUntil == null) return 0;
        return java.time.temporal.ChronoUnit.DAYS.between(java.time.LocalDate.now(), validUntil);
    }

    /** Short label such as "4 days left", "Expires today" or "Expired 6 days ago". */
    public String getDaysLeftLabel() {
        if (validUntil == null) return "Not activated";
        long days = getDaysLeft();
        if (days > 1) return days + " days left";
        if (days == 1) return "1 day left";
        if (days == 0) return "Expires today";
        if (days == -1) return "Expired yesterday";
        return "Expired " + (-days) + " days ago";
    }

    /** First letters of the name, shown inside the avatar circle. */
    public String getInitials() {
        if (name == null || name.isBlank()) return "?";
        String[] parts = name.trim().split("\\s+");
        String initials = parts[0].substring(0, 1);
        if (parts.length > 1) initials += parts[parts.length - 1].substring(0, 1);
        return initials.toUpperCase();
    }

    /**
     * Badge shown on pages: ACTIVE (teal), EXPIRING (amber, ends within
     * 7 days) or EXPIRED (muted red). Status itself stays ACTIVE/EXPIRED.
     */
    public String getBadgeLabel() {
        if (!isActive()) return "EXPIRED";
        return getDaysLeft() <= 7 ? "EXPIRING" : "ACTIVE";
    }
    public String getBadgeClass() {
        if (!isActive()) return "badge-expired";
        return getDaysLeft() <= 7 ? "badge-expiring" : "badge-active";
    }

    /**
     * Avatar colour class (avatar-1 to avatar-5). The colour is picked
     * from the member id, so the same member always gets the same hue
     * from the teal / lime / amber palette.
     */
    public String getAvatarClass() {
        long seed = id == null ? (name == null ? 0 : name.hashCode()) : id;
        return "avatar-" + (Math.abs(seed) % 5 + 1);
    }
}
