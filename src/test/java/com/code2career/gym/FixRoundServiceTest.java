package com.code2career.gym;

import com.code2career.gym.model.Member;
import com.code2career.gym.service.AnalyticsService;
import com.code2career.gym.service.ClassBookingService;
import com.code2career.gym.service.EquipmentService;
import com.code2career.gym.service.GymService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.Date;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Tests for the fix-round features: class booking, member-code
 * check-in, equipment tracker and the new analytics numbers.
 *
 * Like the other test classes, the database is shared and seed dates
 * are relative to today, so aggregate tests measure a value, insert
 * known rows, and assert the exact change (delta).
 */
@SpringBootTest
class FixRoundServiceTest {

    @Autowired private GymService gymService;
    @Autowired private ClassBookingService classService;
    @Autowired private EquipmentService equipmentService;
    @Autowired private AnalyticsService analyticsService;
    @Autowired private JdbcTemplate jdbc;

    private final LocalDate today = LocalDate.now();

    private Long addMember(String name, LocalDate validUntil) {
        Member member = new Member();
        member.setName(name);
        member.setEmail("fixround." + UUID.randomUUID().toString()
                .substring(0, 8) + "@example.com");
        member.setValidUntil(validUntil);
        return gymService.addMember(member);
    }

    private void insertAttendance(Long memberId, LocalDate date) {
        jdbc.update("INSERT INTO attendance (member_id, visit_date) "
                + "VALUES (?, ?)", memberId, Date.valueOf(date));
    }

    // ============================ BOOKING ==============================

    /** Capacity, duplicate and cancel rules for class booking. */
    @Test
    void bookingCapacityDuplicateAndCancel() {
        Long classId = classService.addClass(
                "Test Spin " + UUID.randomUUID().toString().substring(0, 6),
                "Head Trainer", today.getDayOfWeek().name(), "06:30", 1);
        Long first = addMember("Booking First", today.plusDays(60));
        Long second = addMember("Booking Second", today.plusDays(60));

        Long bookingId = classService.bookClass(classId, first, today, today);
        assertNotNull(bookingId);

        // Same member, same class, same date: duplicate is rejected.
        IllegalArgumentException duplicate = assertThrows(
                IllegalArgumentException.class,
                () -> classService.bookClass(classId, first, today, today));
        assertTrue(duplicate.getMessage().contains("already booked"));

        // Capacity is 1 and the seat is taken: class is full.
        IllegalArgumentException full = assertThrows(
                IllegalArgumentException.class,
                () -> classService.bookClass(classId, second, today, today));
        assertTrue(full.getMessage().contains("full"));

        // A member cannot cancel somebody else's booking.
        assertThrows(IllegalArgumentException.class,
                () -> classService.cancelBooking(bookingId, second));

        // Owner cancels, then the seat frees up for the second member.
        classService.cancelBooking(bookingId, first);
        assertNotNull(classService.bookClass(classId, second, today, today));
    }

    /** Expired members and wrong-weekday dates cannot book. */
    @Test
    void bookingRejectsInactiveAndWrongWeekday() {
        Long classId = classService.addClass(
                "Test Yoga " + UUID.randomUUID().toString().substring(0, 6),
                "Head Trainer", today.getDayOfWeek().name(), "06:00", 10);
        Long expired = addMember("Booking Expired", today.minusDays(3));
        IllegalArgumentException inactive = assertThrows(
                IllegalArgumentException.class,
                () -> classService.bookClass(classId, expired, today, today));
        assertTrue(inactive.getMessage().contains("expired"));

        Long active = addMember("Booking Active", today.plusDays(60));
        // Tomorrow is a different weekday than today's class.
        IllegalArgumentException wrongDay = assertThrows(
                IllegalArgumentException.class,
                () -> classService.bookClass(
                        classId, active, today.plusDays(1), today));
        assertTrue(wrongDay.getMessage().contains("runs on"));
    }

    // ========================== MEMBER CODE ============================

    /** Code format, pattern stability and code check-in rules. */
    @Test
    void memberCodeCheckInValidInvalidAndExpired() {
        assertEquals("GYM-0001", GymService.memberCode(1L));
        assertEquals("GYM-0123", GymService.memberCode(123L));

        Long activeId = addMember("Code Active", today.plusDays(60));
        Member active = gymService.getMemberById(activeId);
        // Pattern is 15x15 and identical for the same member.
        assertEquals(225, GymService.memberCodePattern(active).size());
        assertEquals(GymService.memberCodePattern(active),
                GymService.memberCodePattern(active));

        // Valid code (lowercase is accepted) checks the member in.
        Member checkedIn = gymService.checkInByCode(
                GymService.memberCode(activeId).toLowerCase(), today);
        assertEquals(activeId, checkedIn.getId());
        assertTrue(gymService.isCheckedInOn(activeId, today));

        // Second check-in the same day is rejected, same as normal.
        assertThrows(IllegalArgumentException.class,
                () -> gymService.checkInByCode(
                        GymService.memberCode(activeId), today));

        // Bad format and unknown code give clear errors.
        assertThrows(IllegalArgumentException.class,
                () -> gymService.checkInByCode("HELLO", today));
        IllegalArgumentException unknown = assertThrows(
                IllegalArgumentException.class,
                () -> gymService.checkInByCode("GYM-999999", today));
        assertTrue(unknown.getMessage().contains("No member found"));

        // Expired member's code is rejected with the renewal message.
        Long expiredId = addMember("Code Expired", today.minusDays(2));
        IllegalArgumentException expired = assertThrows(
                IllegalArgumentException.class,
                () -> gymService.checkInByCode(
                        GymService.memberCode(expiredId), today));
        assertTrue(expired.getMessage().contains("expired"));
    }

    // =========================== EQUIPMENT =============================

    /** Toggle flips status; back to WORKING resets the service date. */
    @Test
    void equipmentToggleAndDueCount() {
        long dueBefore = equipmentService.countMaintenanceDue(today);
        jdbc.update("INSERT INTO equipment (name, zone, quantity, status, "
                        + "last_service_date) VALUES (?, ?, ?, ?, ?)",
                "Test Machine " + UUID.randomUUID().toString().substring(0, 6),
                "Strength Zone", 1, "MAINTENANCE",
                Date.valueOf(today.minusDays(120)));
        Long id = jdbc.queryForObject(
                "SELECT MAX(id) FROM equipment", Long.class);
        assertEquals(dueBefore + 1,
                equipmentService.countMaintenanceDue(today));
        assertTrue(equipmentService.getEquipmentById(id).isMaintenanceDue());

        // Marking working again also services it today: no longer due.
        assertEquals("WORKING", equipmentService.toggleStatus(id, today));
        assertEquals(dueBefore, equipmentService.countMaintenanceDue(today));
        assertEquals(today,
                equipmentService.getEquipmentById(id).getLastServiceDate());

        // Toggling again sends it back to maintenance.
        assertEquals("MAINTENANCE", equipmentService.toggleStatus(id, today));
        assertFalse(equipmentService.getEquipmentById(id).isWorking());
    }

    // =========================== ANALYTICS =============================

    /** Churn risk lists expiring + rarely-visiting members only. */
    @Test
    void churnRiskAndRenewalForecast() {
        Long risky = addMember("Churn Risky", today.plusDays(5));
        Long loyal = addMember("Churn Loyal", today.plusDays(10));
        for (int i = 1; i <= 5; i++) {
            insertAttendance(loyal, today.minusDays(i));
        }
        List<Map<String, Object>> churn =
                analyticsService.getChurnRisk(today);
        Map<String, Object> riskyRow = churn.stream()
                .filter(r -> risky.equals(r.get("memberId")))
                .findFirst().orElse(null);
        assertNotNull(riskyRow, "expiring member with no visits is at risk");
        assertEquals("HIGH", riskyRow.get("risk"));
        assertEquals(0L, riskyRow.get("visits30"));
        assertTrue(churn.stream()
                        .noneMatch(r -> loyal.equals(r.get("memberId"))),
                "member with 5 visits in 30 days is not churn risk");

        // Forecast: one more expiring member at their last fee of 1234.
        Map<String, Object> before =
                analyticsService.getRenewalForecast(today);
        Long expiring = addMember("Forecast Member", today.plusDays(20));
        jdbc.update("INSERT INTO renewals (member_id, plan_name, fee, "
                        + "start_date, end_date) VALUES (?, ?, ?, ?, ?)",
                expiring, "Monthly", 1234,
                Date.valueOf(today.minusDays(10)),
                Date.valueOf(today.plusDays(20)));
        Map<String, Object> after =
                analyticsService.getRenewalForecast(today);
        assertEquals((Long) before.get("memberCount") + 1,
                after.get("memberCount"));
        assertEquals((Long) before.get("forecastValue") + 1234,
                after.get("forecastValue"));
    }

    /** Heatmap cell for today and the consistency leaderboard move. */
    @Test
    void heatmapAndConsistencyLeaderboard() {
        int weekdayIndex = today.getDayOfWeek().getValue() - 1; // Monday = 0
        long cellBefore = heatmapCell(weekdayIndex);

        Long regular = addMember("Leaderboard Regular", today.plusDays(90));
        for (int i = 0; i < 10; i++) {
            insertAttendance(regular, today.minusDays(i));
        }
        jdbc.update("INSERT INTO workouts (member_id, workout_date, "
                        + "activity, minutes, weight) VALUES (?, ?, ?, ?, ?)",
                regular, Date.valueOf(today), "Cardio", 45, 70.0);

        assertEquals(cellBefore + 1, heatmapCell(weekdayIndex));

        List<Map<String, Object>> board =
                analyticsService.getConsistencyLeaderboard(today);
        assertFalse(board.isEmpty());
        assertEquals(regular, board.get(0).get("memberId"));
        assertEquals(10L, board.get(0).get("visits30"));
        assertEquals(45L, board.get(0).get("minutes30"));
    }

    @SuppressWarnings("unchecked")
    private long heatmapCell(int weekdayIndex) {
        Map<String, Object> heatmap =
                analyticsService.getAttendanceHeatmap(today);
        List<Map<String, Object>> rows =
                (List<Map<String, Object>>) heatmap.get("rows");
        assertEquals(7, rows.size());
        List<Map<String, Object>> cells =
                (List<Map<String, Object>>) rows.get(weekdayIndex).get("cells");
        assertEquals(4, cells.size());
        // Last column is the current week.
        return (Long) cells.get(3).get("value");
    }

    /** Class popularity counts bookings; equipment health aggregates. */
    @Test
    void classPopularityAndEquipmentHealth() {
        String className =
                "Test Popular " + UUID.randomUUID().toString().substring(0, 6);
        Long classId = classService.addClass(className, "Head Trainer",
                today.getDayOfWeek().name(), "07:00", 10);
        Long member = addMember("Popularity Member", today.plusDays(60));
        classService.bookClass(classId, member, today, today);

        Map<String, Object> row = analyticsService.getClassPopularity()
                .stream()
                .filter(r -> className.equals(r.get("label")))
                .findFirst().orElse(null);
        assertNotNull(row);
        assertEquals(1L, row.get("value"));

        Map<String, Object> before =
                analyticsService.getEquipmentHealth(today);
        jdbc.update("INSERT INTO equipment (name, zone, quantity, status, "
                        + "last_service_date) VALUES (?, ?, ?, ?, ?)",
                "Health Working", "Cardio Zone", 1, "WORKING",
                Date.valueOf(today.minusDays(10)));
        jdbc.update("INSERT INTO equipment (name, zone, quantity, status, "
                        + "last_service_date) VALUES (?, ?, ?, ?, ?)",
                "Health Due", "Cardio Zone", 1, "MAINTENANCE",
                Date.valueOf(today.minusDays(100)));
        Map<String, Object> after =
                analyticsService.getEquipmentHealth(today);
        assertEquals((Long) before.get("totalItems") + 2,
                after.get("totalItems"));
        assertEquals((Long) before.get("workingItems") + 1,
                after.get("workingItems"));
        assertEquals((Long) before.get("maintenanceDue") + 1,
                after.get("maintenanceDue"));
        long expectedPercent = Math.round(100.0
                * (Long) after.get("workingItems")
                / (Long) after.get("totalItems"));
        assertEquals(expectedPercent, after.get("percentWorking"));
    }
}
