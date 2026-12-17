package com.code2career.gym.model;

/**
 * One trainer in the trainers table, managed by the admin from the
 * Ratings page. averageRating, ratingCount and classCount are filled
 * in by TrainerService from the ratings/classes tables; they are not
 * stored columns. Inactive trainers keep their history (ratings and
 * classes still reference them) but cannot be picked for new classes
 * or new ratings.
 */
public class Trainer {
    private Long id;
    private String name;
    private String specialization;
    private String email;
    private String phone;
    private int experienceYears;
    private boolean active;
    private double averageRating;
    private long ratingCount;
    private long classCount;

    public Trainer() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getSpecialization() { return specialization; }
    public void setSpecialization(String specialization) {
        this.specialization = specialization;
    }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public int getExperienceYears() { return experienceYears; }
    public void setExperienceYears(int experienceYears) {
        this.experienceYears = experienceYears;
    }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public double getAverageRating() { return averageRating; }
    public void setAverageRating(double averageRating) {
        this.averageRating = averageRating;
    }
    public long getRatingCount() { return ratingCount; }
    public void setRatingCount(long ratingCount) {
        this.ratingCount = ratingCount;
    }
    public long getClassCount() { return classCount; }
    public void setClassCount(long classCount) { this.classCount = classCount; }

    /** Avatar initials, for example "HT" for Head Trainer. */
    public String getInitials() {
        if (name == null || name.isBlank()) return "?";
        String[] parts = name.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < Math.min(2, parts.length); i++) {
            sb.append(Character.toUpperCase(parts[i].charAt(0)));
        }
        return sb.toString();
    }

    /** Star symbols for the rounded average, for example "★★★★☆". */
    public String getStarSymbols() {
        int rounded = (int) Math.round(averageRating);
        rounded = Math.max(0, Math.min(5, rounded));
        return "★".repeat(rounded) + "☆".repeat(5 - rounded);
    }
}
