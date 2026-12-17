package com.code2career.gym.service;

import com.code2career.gym.model.Trainer;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.regex.Pattern;

/**
 * Trainer management (trainers table). The ADMIN adds, edits and
 * deactivates trainers from the Ratings page; trainer and member
 * logins can only view them. There is no hard delete: ratings and
 * classes reference trainers, so a trainer who leaves is deactivated
 * and their history stays readable.
 *
 * Rules enforced here, each with a clear message for the page:
 *  - name and specialization are required
 *  - email must look valid and be unique (also a UNIQUE constraint)
 *  - phone is required, experience must be 0 or more years
 */
@Service
public class TrainerService {

    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final JdbcTemplate jdbc;

    public TrainerService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private final RowMapper<Trainer> trainerMapper = (rs, rowNum) -> {
        Trainer t = new Trainer();
        t.setId(rs.getLong("id"));
        t.setName(rs.getString("name"));
        t.setSpecialization(rs.getString("specialization"));
        t.setEmail(rs.getString("email"));
        t.setPhone(rs.getString("phone"));
        t.setExperienceYears(rs.getInt("experience_years"));
        t.setActive(rs.getBoolean("active"));
        double avg = rs.getDouble("avg_rating");
        t.setAverageRating(rs.wasNull() ? 0 : Math.round(avg * 10) / 10.0);
        t.setRatingCount(rs.getLong("rating_count"));
        t.setClassCount(rs.getLong("class_count"));
        return t;
    };

    private static final String SELECT_WITH_STATS =
            "SELECT t.*, "
            + "(SELECT AVG(r.stars) FROM ratings r WHERE r.trainer_id = t.id) AS avg_rating, "
            + "(SELECT COUNT(*) FROM ratings r WHERE r.trainer_id = t.id) AS rating_count, "
            + "(SELECT COUNT(*) FROM classes c WHERE c.trainer_id = t.id) AS class_count "
            + "FROM trainers t ";

    /** All trainers (active first), each with rating + class counts. */
    public List<Trainer> getAllTrainers() {
        return jdbc.query(SELECT_WITH_STATS
                + "ORDER BY t.active DESC, t.id", trainerMapper);
    }

    /** Active trainers only: the pick-list for classes and ratings. */
    public List<Trainer> getActiveTrainers() {
        return jdbc.query(SELECT_WITH_STATS
                + "WHERE t.active = TRUE ORDER BY t.id", trainerMapper);
    }

    public Trainer getTrainerById(Long id) {
        List<Trainer> list = jdbc.query(SELECT_WITH_STATS + "WHERE t.id = ?",
                trainerMapper, id);
        if (list.isEmpty())
            throw new IllegalArgumentException("Trainer not found.");
        return list.get(0);
    }

    /** Add a trainer (admin only, enforced in SecurityConfig). */
    public Long addTrainer(String name, String specialization, String email,
                           String phone, int experienceYears) {
        validate(name, specialization, email, phone, experienceYears, null);
        jdbc.update("INSERT INTO trainers (name, specialization, email, phone, "
                        + "experience_years, active) VALUES (?, ?, ?, ?, ?, TRUE)",
                name.trim(), specialization.trim(), email.trim().toLowerCase(),
                phone.trim(), experienceYears);
        return jdbc.queryForObject("SELECT MAX(id) FROM trainers", Long.class);
    }

    /** Edit a trainer's details (admin only). Active flag is separate. */
    public void updateTrainer(Long id, String name, String specialization,
                              String email, String phone, int experienceYears) {
        getTrainerById(id); // must exist
        validate(name, specialization, email, phone, experienceYears, id);
        jdbc.update("UPDATE trainers SET name = ?, specialization = ?, "
                        + "email = ?, phone = ?, experience_years = ? WHERE id = ?",
                name.trim(), specialization.trim(), email.trim().toLowerCase(),
                phone.trim(), experienceYears, id);
        // Keep the denormalised display name on classes/ratings in sync.
        jdbc.update("UPDATE classes SET trainer = ? WHERE trainer_id = ?",
                name.trim(), id);
        jdbc.update("UPDATE ratings SET trainer_name = ? WHERE trainer_id = ?",
                name.trim(), id);
    }

    /**
     * Flip active/inactive. Deactivating keeps ratings and classes;
     * the trainer simply stops appearing in pick-lists.
     *
     * @return the new active value
     */
    public boolean toggleActive(Long id) {
        Trainer trainer = getTrainerById(id);
        boolean next = !trainer.isActive();
        jdbc.update("UPDATE trainers SET active = ? WHERE id = ?", next, id);
        return next;
    }

    private void validate(String name, String specialization, String email,
                          String phone, int experienceYears, Long excludeId) {
        if (name == null || name.isBlank())
            throw new IllegalArgumentException("Trainer name is required.");
        if (specialization == null || specialization.isBlank())
            throw new IllegalArgumentException("Specialization is required.");
        if (email == null || !EMAIL_PATTERN.matcher(email.trim()).matches())
            throw new IllegalArgumentException("Please enter a valid trainer email.");
        if (phone == null || phone.isBlank())
            throw new IllegalArgumentException("Trainer phone number is required.");
        if (experienceYears < 0)
            throw new IllegalArgumentException(
                    "Experience cannot be negative. Enter 0 or more years.");
        Integer duplicates = jdbc.queryForObject(
                "SELECT COUNT(*) FROM trainers WHERE LOWER(email) = ? "
                        + "AND (? IS NULL OR id <> ?)",
                Integer.class, email.trim().toLowerCase(), excludeId, excludeId);
        if (duplicates != null && duplicates > 0)
            throw new IllegalArgumentException(
                    "A trainer with this email already exists.");
    }
}
