package com.code2career.gym.service;

import com.code2career.gym.model.Rating;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;

import java.sql.Date;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Trainer ratings (Phase 2): a member rates the trainer 1 to 5 stars,
 * once per day. Admin and trainer see the list, the average and the
 * star distribution on the Ratings page.
 */
@Service
public class RatingService {

    private final JdbcTemplate jdbc;
    private final GymService gymService;

    public RatingService(JdbcTemplate jdbc, GymService gymService) {
        this.jdbc = jdbc;
        this.gymService = gymService;
    }

    private final RowMapper<Rating> ratingMapper = (rs, rowNum) -> {
        Rating r = new Rating();
        r.setId(rs.getLong("id"));
        r.setMemberId(rs.getLong("member_id"));
        r.setMemberName(rs.getString("member_name"));
        long trainerId = rs.getLong("trainer_id");
        r.setTrainerId(rs.wasNull() ? null : trainerId);
        r.setTrainerName(rs.getString("trainer_name"));
        r.setStars(rs.getInt("stars"));
        r.setComment(rs.getString("comment"));
        r.setRatingDate(rs.getDate("rating_date").toLocalDate());
        return r;
    };

    /**
     * Save one rating. Stars must be 1 to 5, and a member can rate only
     * once per day (also protected by a UNIQUE constraint in the table).
     */
    /**
     * Save one rating for a chosen ACTIVE trainer. The trainer name is
     * copied onto the rating row so history stays readable even if the
     * trainer is later renamed or deactivated.
     */
    public void addRating(Long memberId, Long trainerId, int stars,
                          String comment, LocalDate today) {
        gymService.getMemberById(memberId); // member must exist
        if (trainerId == null) {
            throw new IllegalArgumentException("Please choose a trainer to rate.");
        }
        List<Map<String, Object>> trainers = jdbc.query(
                "SELECT name, active FROM trainers WHERE id = ?",
                (rs, rowNum) -> Map.of("name", rs.getString("name"),
                        "active", rs.getBoolean("active")), trainerId);
        if (trainers.isEmpty()) {
            throw new IllegalArgumentException("Trainer not found.");
        }
        if (!Boolean.TRUE.equals(trainers.get(0).get("active"))) {
            throw new IllegalArgumentException(
                    "That trainer is not active. Please choose another trainer.");
        }
        if (stars < 1 || stars > 5) {
            throw new IllegalArgumentException("Please choose a rating from 1 to 5 stars.");
        }
        if (hasRatedOn(memberId, today)) {
            throw new IllegalArgumentException(
                    "You have already rated a trainer today. Please try again tomorrow.");
        }
        jdbc.update("INSERT INTO ratings (member_id, trainer_id, trainer_name, "
                        + "stars, comment, rating_date) VALUES (?, ?, ?, ?, ?, ?)",
                memberId, trainerId, trainers.get(0).get("name"), stars,
                comment == null || comment.isBlank() ? null : comment.trim(),
                Date.valueOf(today));
    }

    /** Older name-based entry point: resolves the trainer by name. */
    public void addRating(Long memberId, String trainerName, int stars,
                          String comment, LocalDate today) {
        List<Long> ids = jdbc.query(
                "SELECT id FROM trainers WHERE name = ? ORDER BY id",
                (rs, rowNum) -> rs.getLong("id"), trainerName);
        addRating(memberId, ids.isEmpty() ? 1L : ids.get(0), stars, comment, today);
    }

    /** Average stars for one trainer (0 when they have no ratings). */
    public double getAverageRatingForTrainer(Long trainerId) {
        Double avg = jdbc.queryForObject(
                "SELECT AVG(stars) FROM ratings WHERE trainer_id = ?",
                Double.class, trainerId);
        return avg == null ? 0 : Math.round(avg * 10) / 10.0;
    }

    public boolean hasRatedOn(Long memberId, LocalDate date) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM ratings WHERE member_id = ? AND rating_date = ?",
                Integer.class, memberId, Date.valueOf(date));
        return count != null && count > 0;
    }

    public List<Rating> getAllRatings() {
        return jdbc.query(
                "SELECT r.*, m.name AS member_name FROM ratings r "
                        + "JOIN members m ON m.id = r.member_id "
                        + "ORDER BY r.rating_date DESC, r.id DESC",
                ratingMapper);
    }

    public List<Rating> getRatingsOfMember(Long memberId) {
        return jdbc.query(
                "SELECT r.*, m.name AS member_name FROM ratings r "
                        + "JOIN members m ON m.id = r.member_id WHERE r.member_id = ? "
                        + "ORDER BY r.rating_date DESC, r.id DESC",
                ratingMapper, memberId);
    }

    public long countRatings() {
        Long n = jdbc.queryForObject("SELECT COUNT(*) FROM ratings", Long.class);
        return n == null ? 0 : n;
    }

    /** Average stars across all ratings (0 when there are none). */
    public double getAverageRating() {
        Double avg = jdbc.queryForObject("SELECT AVG(stars) FROM ratings", Double.class);
        return avg == null ? 0 : Math.round(avg * 10) / 10.0;
    }

    /**
     * Star distribution for the Ratings page bars: one row per star
     * value from 5 down to 1, with count and percent of all ratings.
     */
    public List<Map<String, Object>> getStarDistribution() {
        long total = countRatings();
        List<Map<String, Object>> rows = new ArrayList<>();
        for (int stars = 5; stars >= 1; stars--) {
            Long count = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM ratings WHERE stars = ?", Long.class, stars);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("stars", stars);
            row.put("count", count == null ? 0 : count);
            row.put("percent", total == 0 ? 0
                    : Math.round(100.0 * (count == null ? 0 : count) / total));
            rows.add(row);
        }
        return rows;
    }
}
