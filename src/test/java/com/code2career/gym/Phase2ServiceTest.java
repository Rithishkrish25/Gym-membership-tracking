package com.code2career.gym;

import com.code2career.gym.model.DietPlan;
import com.code2career.gym.model.Member;
import com.code2career.gym.service.DietService;
import com.code2career.gym.service.GymService;
import com.code2career.gym.service.RatingService;
import com.code2career.gym.service.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * JUnit tests for the Phase 2 features: member logins with roles,
 * diet plans, trainer ratings, bulk attendance and the calendar.
 * Tests run on an in-memory H2 (see src/test/resources), so the real
 * ./data database file is never touched.
 */
@SpringBootTest
class Phase2ServiceTest {

    @Autowired private GymService gymService;
    @Autowired private UserService userService;
    @Autowired private DietService dietService;
    @Autowired private RatingService ratingService;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JdbcTemplate jdbc;

    private Member newMember(String name, String email, LocalDate validUntil) {
        Member member = new Member();
        member.setName(name);
        member.setEmail(email);
        member.setValidUntil(validUntil);
        return member;
    }

    /** Registering a member also creates their MEMBER login (username = email). */
    @Test
    void registerMemberCreatesLoginUser() {
        Long memberId = gymService.registerMember(
                newMember("Login Test", "login.test@example.com",
                        LocalDate.now().plusDays(30)), "secret123");

        var user = userService.findByUsername("login.test@example.com");
        assertNotNull(user);
        assertEquals("MEMBER", user.getRole());
        assertEquals(memberId, user.getMemberId());
        assertEquals("Login Test", user.getDisplayName());
        // Password is stored as a BCrypt hash, not plain text
        assertNotEquals("secret123", user.getPassword());
        assertTrue(passwordEncoder.matches("secret123", user.getPassword()));
    }

    /** Blank login password falls back to the default member123. */
    @Test
    void registerMemberDefaultPassword() {
        gymService.registerMember(
                newMember("Default Pass", "default.pass@example.com",
                        LocalDate.now().plusDays(30)), "");
        var user = userService.findByUsername("default.pass@example.com");
        assertNotNull(user);
        assertTrue(passwordEncoder.matches("member123", user.getPassword()));
    }

    /**
     * If the login username is already taken, registration is rejected
     * AND the member row is rolled back (transaction) - no half-created
     * member remains.
     */
    @Test
    void duplicateUsernameRollsBackMember() {
        // A login already exists for this email, but no member row
        jdbc.update("INSERT INTO users (username, password, role, member_id, display_name) "
                        + "VALUES (?, ?, 'MEMBER', NULL, 'Clash User')",
                "clash.test@example.com", passwordEncoder.encode("member123"));

        Member member = newMember("Clash Test", "clash.test@example.com",
                LocalDate.now().plusDays(30));
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class,
                () -> gymService.registerMember(member, "member123"));
        assertTrue(e.getMessage().contains("already exists"));

        Integer memberCount = jdbc.queryForObject(
                "SELECT COUNT(*) FROM members WHERE email = ?",
                Integer.class, "clash.test@example.com");
        assertEquals(0, memberCount); // rolled back
    }

    /** Editing a member's email also changes their login username. */
    @Test
    void editMemberEmailSyncsLoginUsername() {
        Long memberId = gymService.registerMember(
                newMember("Sync Test", "sync.old@example.com",
                        LocalDate.now().plusDays(30)), "member123");

        Member edit = gymService.getMemberById(memberId);
        edit.setEmail("sync.new@example.com");
        gymService.updateMember(edit);

        assertNull(userService.findByUsername("sync.old@example.com"));
        var user = userService.findByUsername("sync.new@example.com");
        assertNotNull(user);
        assertEquals(memberId, user.getMemberId());
    }

    /** Seeded admin / trainer / member logins load with the right roles. */
    @Test
    void seededUsersHaveRolesAndBcryptPasswords() {
        UserDetails admin = userService.loadUserByUsername("admin");
        assertTrue(admin.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN")));
        assertTrue(passwordEncoder.matches("admin123", admin.getPassword()));

        UserDetails trainer = userService.loadUserByUsername("trainer");
        assertTrue(trainer.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_TRAINER")));
        assertTrue(passwordEncoder.matches("trainer123", trainer.getPassword()));

        UserDetails member = userService.loadUserByUsername("arun.kumar@example.com");
        assertTrue(member.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_MEMBER")));
        assertTrue(passwordEncoder.matches("member123", member.getPassword()));
        assertEquals(1L, userService.findByUsername("arun.kumar@example.com").getMemberId());
    }

    /** Assigning a diet plan makes it the member's current diet. */
    @Test
    void dietAssignAndCurrentDietLookup() {
        Long memberId = gymService.registerMember(
                newMember("Diet Test", "diet.test@example.com",
                        LocalDate.now().plusDays(30)), "member123");
        assertNull(dietService.getCurrentDietPlan(memberId));

        DietPlan weightLoss = dietService.getAllDietPlans().stream()
                .filter(d -> d.getGoal().equals("Weight Loss")).findFirst().orElseThrow();
        dietService.assignDiet(memberId, weightLoss.getId(), "Head Trainer", LocalDate.now());

        DietPlan current = dietService.getCurrentDietPlan(memberId);
        assertNotNull(current);
        assertEquals(weightLoss.getId(), current.getId());
        assertEquals("Head Trainer",
                dietService.getCurrentAssignment(memberId).getAssignedBy());

        // A newer assignment replaces the current diet
        DietPlan muscleGain = dietService.getAllDietPlans().stream()
                .filter(d -> d.getGoal().equals("Muscle Gain")).findFirst().orElseThrow();
        dietService.assignDiet(memberId, muscleGain.getId(), "Gym Admin", LocalDate.now());
        assertEquals(muscleGain.getId(), dietService.getCurrentDietPlan(memberId).getId());
    }

    /** Invalid diet plans are rejected. */
    @Test
    void invalidDietPlanIsRejected() {
        DietPlan bad = new DietPlan();
        bad.setName("Bad Diet");
        bad.setGoal("Weight Loss");
        bad.setCalories(0);
        bad.setBreakfast("Idli");
        bad.setLunch("Rice");
        bad.setDinner("Roti");
        assertThrows(IllegalArgumentException.class, () -> dietService.addDietPlan(bad));
    }

    /** Rating stars must be 1-5 and only one rating per member per day. */
    @Test
    void ratingValidationAndDuplicateSameDay() {
        LocalDate today = LocalDate.now();
        Long memberId = gymService.registerMember(
                newMember("Rating Test", "rating.test@example.com",
                        today.plusDays(30)), "member123");

        assertThrows(IllegalArgumentException.class,
                () -> ratingService.addRating(memberId, "Head Trainer", 0, "bad", today));
        assertThrows(IllegalArgumentException.class,
                () -> ratingService.addRating(memberId, "Head Trainer", 6, "bad", today));

        ratingService.addRating(memberId, "Head Trainer", 5, "Great trainer", today);
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class,
                () -> ratingService.addRating(memberId, "Head Trainer", 4, "again", today));
        assertTrue(e.getMessage().contains("already rated"));

        // Rating on a different day is allowed
        ratingService.addRating(memberId, "Head Trainer", 4, "next day", today.plusDays(1));
        assertEquals(2, ratingService.getRatingsOfMember(memberId).size());
    }

    /** Average and star distribution add up with the total count. */
    @Test
    void ratingAverageAndDistribution() {
        double average = ratingService.getAverageRating();
        assertTrue(average >= 1 && average <= 5);

        long total = ratingService.countRatings();
        long distributionSum = ratingService.getStarDistribution().stream()
                .mapToLong(row -> (Long) row.get("count")).sum();
        assertEquals(total, distributionSum);
        assertEquals(5, ratingService.getStarDistribution().size());
    }

    /** Bulk check-in marks active members, skips expired and already-in. */
    @Test
    void bulkCheckInMarksActiveSkipsOthers() {
        LocalDate today = LocalDate.now();
        Long activeId = gymService.registerMember(
                newMember("Bulk Active", "bulk.active@example.com",
                        today.plusDays(30)), "member123");
        Long expiredId = gymService.registerMember(
                newMember("Bulk Expired", "bulk.expired@example.com",
                        today.minusDays(2)), "member123");
        Long alreadyInId = gymService.registerMember(
                newMember("Bulk Already", "bulk.already@example.com",
                        today.plusDays(30)), "member123");
        gymService.checkIn(alreadyInId, today);

        Map<String, Object> result = gymService.bulkCheckIn(
                List.of(activeId, expiredId, alreadyInId), today);

        assertEquals(1, result.get("marked"));
        assertEquals(2, result.get("skipped"));
        assertTrue(gymService.isCheckedInOn(activeId, today));
        assertFalse(gymService.isCheckedInOn(expiredId, today));

        // Bulk rows explain why expired / already-in members are disabled
        var rows = gymService.getBulkAttendanceRows(today);
        assertTrue(rows.stream().anyMatch(r ->
                ((Member) r.get("member")).getId().equals(expiredId)
                        && !(Boolean) r.get("eligible")
                        && r.get("reason").toString().contains("expired")));
        assertTrue(rows.stream().anyMatch(r ->
                ((Member) r.get("member")).getId().equals(alreadyInId)
                        && !(Boolean) r.get("eligible")
                        && r.get("reason").toString().contains("Already checked in")));
    }

    /** The attendance calendar highlights present days in the month. */
    @Test
    void attendanceCalendarHighlightsPresentDay() {
        LocalDate today = LocalDate.now();
        Long memberId = gymService.registerMember(
                newMember("Calendar Test", "calendar.test@example.com",
                        today.plusDays(30)), "member123");
        gymService.checkIn(memberId, today);

        var weeks = gymService.getAttendanceCalendar(
                memberId, YearMonth.from(today), today);
        boolean todayPresent = weeks.stream().flatMap(List::stream)
                .anyMatch(cell -> Integer.valueOf(today.getDayOfMonth()).equals(cell.get("day"))
                        && Boolean.TRUE.equals(cell.get("present"))
                        && Boolean.TRUE.equals(cell.get("today")));
        assertTrue(todayPresent);
        // Every week row has exactly 7 cells (Monday to Sunday)
        assertTrue(weeks.stream().allMatch(week -> week.size() == 7));
    }
}
