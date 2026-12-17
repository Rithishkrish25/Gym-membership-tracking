package com.code2career.gym;

import com.code2career.gym.model.Member;
import com.code2career.gym.model.Plan;
import com.code2career.gym.model.Renewal;
import com.code2career.gym.model.Workout;
import com.code2career.gym.service.GymService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.Date;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

/**
 * JUnit tests for the business rules in GymService.
 * Each test creates its own member with a unique email.
 */
@SpringBootTest
class GymServiceTest {

    @Autowired
    private GymService service;

    @Autowired
    private JdbcTemplate jdbc;

    private Long createMember(String email, LocalDate validUntil) {
        Member member = new Member();
        member.setName("Test Member");
        member.setEmail(email);
        member.setValidUntil(validUntil);
        return service.addMember(member);
    }

    private Long createPlan(String name, int days, double fee) {
        Plan plan = new Plan();
        plan.setName(name);
        plan.setDays(days);
        plan.setFee(fee);
        service.addPlan(plan);
        return jdbc.queryForObject("SELECT MAX(id) FROM plans", Long.class);
    }

    /** Required test 1: valid until 30 Jan, renew 30-day plan on 10 Jan
     *  -> new period starts 31 Jan and ends 1 Mar (2026 is not a leap year). */
    @Test
    void renewActiveMemberStartsDayAfterCurrentEnd() {
        Long memberId = createMember("renew.active@test.com", LocalDate.of(2026, 1, 30));
        Long planId = createPlan("Test Monthly", 30, 999);

        Renewal renewal = service.renewMembership(memberId, planId, LocalDate.of(2026, 1, 10));

        assertEquals(LocalDate.of(2026, 1, 31), renewal.getStartDate());
        assertEquals(LocalDate.of(2026, 3, 1), renewal.getEndDate());
        assertEquals(LocalDate.of(2026, 3, 1), service.getMemberById(memberId).getValidUntil());
    }

    /** Renewal of an expired member starts today. */
    @Test
    void renewExpiredMemberStartsToday() {
        Long memberId = createMember("renew.expired@test.com", LocalDate.of(2026, 1, 1));
        Long planId = createPlan("Test Monthly 2", 30, 999);

        Renewal renewal = service.renewMembership(memberId, planId, LocalDate.of(2026, 2, 10));

        assertEquals(LocalDate.of(2026, 2, 10), renewal.getStartDate());
        assertEquals(LocalDate.of(2026, 3, 11), renewal.getEndDate());
    }

    /** Required test 2: check in twice on the same day -> rejected. */
    @Test
    void secondCheckInSameDayIsRejected() {
        LocalDate today = LocalDate.of(2026, 2, 10);
        Long memberId = createMember("checkin.twice@test.com", today.plusDays(30));

        service.checkIn(memberId, today); // first check-in succeeds
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class,
                () -> service.checkIn(memberId, today));
        assertTrue(e.getMessage().contains("already checked in"));
    }

    /** Required test 3: expired member checks in -> rejected. */
    @Test
    void expiredMemberCheckInIsRejected() {
        LocalDate today = LocalDate.of(2026, 2, 10);
        Long memberId = createMember("checkin.expired@test.com", today.minusDays(1));

        IllegalArgumentException e = assertThrows(IllegalArgumentException.class,
                () -> service.checkIn(memberId, today));
        assertTrue(e.getMessage().contains("expired"));
    }

    /** Boundary: valid_until == today means the member is still ACTIVE. */
    @Test
    void memberValidUntilTodayIsActive() {
        LocalDate today = LocalDate.of(2026, 2, 10);
        Long memberId = createMember("boundary.today@test.com", today);
        assertTrue(service.isActive(service.getMemberById(memberId), today));
        service.checkIn(memberId, today); // must not throw
    }

    @Test
    void duplicateEmailIsRejected() {
        createMember("duplicate@test.com", LocalDate.now().plusDays(30));
        Member second = new Member();
        second.setName("Another Person");
        second.setEmail("duplicate@test.com");
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class,
                () -> service.addMember(second));
        assertTrue(e.getMessage().contains("already registered"));
    }

    @Test
    void invalidEmailIsRejected() {
        Member member = new Member();
        member.setName("Bad Email");
        member.setEmail("not-an-email");
        assertThrows(IllegalArgumentException.class, () -> service.addMember(member));
    }

    @Test
    void emptyMemberNameIsRejected() {
        Member member = new Member();
        member.setName("  ");
        member.setEmail("empty.name@test.com");
        assertThrows(IllegalArgumentException.class, () -> service.addMember(member));
    }

    @Test
    void futureWorkoutDateIsRejected() {
        LocalDate today = LocalDate.of(2026, 2, 10);
        Long memberId = createMember("workout.future@test.com", today.plusDays(30));
        Workout workout = workout(memberId, today.plusDays(1), 45, 70);
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class,
                () -> service.addWorkout(workout, today));
        assertTrue(e.getMessage().contains("future"));
    }

    @Test
    void zeroMinutesWorkoutIsRejected() {
        LocalDate today = LocalDate.of(2026, 2, 10);
        Long memberId = createMember("workout.minutes@test.com", today.plusDays(30));
        Workout workout = workout(memberId, today, 0, 70);
        assertThrows(IllegalArgumentException.class, () -> service.addWorkout(workout, today));
    }

    @Test
    void weightOutOfRangeIsRejected() {
        LocalDate today = LocalDate.of(2026, 2, 10);
        Long memberId = createMember("workout.weight@test.com", today.plusDays(30));
        assertThrows(IllegalArgumentException.class,
                () -> service.addWorkout(workout(memberId, today, 45, 0), today));
        assertThrows(IllegalArgumentException.class,
                () -> service.addWorkout(workout(memberId, today, 45, 501), today));
        // Boundary values 0.5 kg and 500 kg are accepted
        service.addWorkout(workout(memberId, today, 45, 500), today);
    }

    @Test
    void invalidPlanIsRejected() {
        Plan zeroDays = new Plan();
        zeroDays.setName("Bad Plan");
        zeroDays.setDays(0);
        zeroDays.setFee(100);
        assertThrows(IllegalArgumentException.class, () -> service.addPlan(zeroDays));

        Plan negativeFee = new Plan();
        negativeFee.setName("Bad Plan 2");
        negativeFee.setDays(30);
        negativeFee.setFee(-50);
        assertThrows(IllegalArgumentException.class, () -> service.addPlan(negativeFee));
    }

    @Test
    void expiringThisWeekAndMonthlyAttendance() {
        LocalDate today = LocalDate.now();
        Long memberId = createMember("expiring.week@test.com", today.plusDays(3));
        assertTrue(service.getMembersExpiringThisWeek(today).stream()
                .anyMatch(m -> m.getId().equals(memberId)));

        long before = service.countAttendanceThisMonth(today);
        service.checkIn(memberId, today);
        assertEquals(before + 1, service.countAttendanceThisMonth(today));
    }


    /** Editing a member to another member's email is rejected;
     *  keeping the same email while editing is allowed. */
    @Test
    void editMemberDuplicateEmailIsRejected() {
        Long firstId = createMember("edit.first@test.com", LocalDate.now().plusDays(30));
        createMember("edit.second@test.com", LocalDate.now().plusDays(30));

        Member edit = service.getMemberById(firstId);
        edit.setEmail("edit.second@test.com");
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class,
                () -> service.updateMember(edit));
        assertTrue(e.getMessage().contains("already registered"));

        edit.setEmail("edit.first@test.com"); // unchanged email is fine
        edit.setName("Edited Name");
        service.updateMember(edit);
        assertEquals("Edited Name", service.getMemberById(firstId).getName());
    }

    /** Status filter tabs return only matching members. */
    @Test
    void filterMembersByStatus() {
        LocalDate today = LocalDate.now();
        Long activeId = createMember("filter.active@test.com", today.plusDays(60));
        Long expiredId = createMember("filter.expired@test.com", today.minusDays(5));
        Long expiringId = createMember("filter.expiring@test.com", today.plusDays(3));

        assertTrue(service.filterMembers(null, "active", today).stream()
                .anyMatch(m -> m.getId().equals(activeId)));
        assertTrue(service.filterMembers(null, "active", today).stream()
                .noneMatch(m -> m.getId().equals(expiredId)));
        assertTrue(service.filterMembers(null, "expired", today).stream()
                .anyMatch(m -> m.getId().equals(expiredId)));
        assertTrue(service.filterMembers(null, "expiring", today).stream()
                .anyMatch(m -> m.getId().equals(expiringId)));
        assertTrue(service.filterMembers(null, "expiring", today).stream()
                .noneMatch(m -> m.getId().equals(activeId)));
        // Search text and filter work together
        assertEquals(1, service.filterMembers("filter.expiring", "expiring", today).size());
        assertEquals(0, service.filterMembers("filter.expiring", "expired", today).size());
    }

    /** Dashboard aggregates: six-month chart, plan popularity, member stats. */
    @Test
    void dashboardAggregates() {
        LocalDate today = LocalDate.now();
        Long memberId = createMember("stats.member@test.com", today.plusDays(30));
        Long planId = createPlan("Stats Plan", 30, 500);
        service.renewMembership(memberId, planId, today);
        service.checkIn(memberId, today);
        service.addWorkout(workout(memberId, today.minusDays(7), 40, 72.0), today);
        service.addWorkout(workout(memberId, today, 50, 71.5), today);

        assertEquals(6, service.getAttendanceLastSixMonths(today).size());
        assertEquals(7, service.getWeeklyWorkoutMinutes(today).size());
        assertTrue(service.getPlanPopularity().stream()
                .anyMatch(bar -> "Stats Plan".equals(bar.get("label"))
                        && Long.valueOf(1).equals(bar.get("value"))));
        assertTrue(service.getActivityBreakdown().stream()
                .anyMatch(row -> "Cardio".equals(row.get("label"))));
        assertTrue(service.getTodayCheckIns(today).stream()
                .anyMatch(a -> a.getMemberId().equals(memberId)));
        assertTrue(service.getAttendancePerMemberThisMonth(today).stream()
                .anyMatch(row -> memberId.equals(row.get("memberId"))));

        var stats = service.getMemberStats(memberId, today);
        assertEquals(90, stats.get("totalWorkoutMinutes"));
        assertEquals(-0.5, (Double) stats.get("weightChange"), 0.001);
        assertEquals(today, stats.get("lastVisit"));
        assertEquals(1, stats.get("streak"));
    }

    /** CSV export has a header row and one line per record. */
    @Test
    void csvExportContent() {
        LocalDate today = LocalDate.now();
        Long memberId = createMember("csv.member@test.com", today.plusDays(10));
        service.checkIn(memberId, today);

        String membersCsv = service.buildMembersCsv(today);
        assertTrue(membersCsv.startsWith("Member ID,Name,Email,Valid Until,Status,Days Left"));
        assertTrue(membersCsv.contains("csv.member@test.com"));
        assertTrue(membersCsv.contains("ACTIVE"));

        String attendanceCsv = service.buildAttendanceCsv();
        assertTrue(attendanceCsv.startsWith("Attendance ID,Member ID,Member Name,Visit Date"));
        assertTrue(attendanceCsv.contains(today.toString()));
    }

    /** Renewal preview computes dates without saving anything. */
    @Test
    void previewRenewalDoesNotSave() {
        Long memberId = createMember("preview.member@test.com", LocalDate.of(2026, 1, 30));
        Long planId = createPlan("Preview Plan", 30, 999);
        long renewalsBefore = service.countRenewals();

        Renewal preview = service.previewRenewal(memberId, planId, LocalDate.of(2026, 1, 10));

        assertEquals(LocalDate.of(2026, 1, 31), preview.getStartDate());
        assertEquals(LocalDate.of(2026, 3, 1), preview.getEndDate());
        assertEquals(renewalsBefore, service.countRenewals());
        assertEquals(LocalDate.of(2026, 1, 30), service.getMemberById(memberId).getValidUntil());
    }

    private Workout workout(Long memberId, LocalDate date, int minutes, double weight) {
        Workout workout = new Workout();
        workout.setMemberId(memberId);
        workout.setWorkoutDate(date);
        workout.setActivity("Cardio");
        workout.setMinutes(minutes);
        workout.setWeight(weight);
        return workout;
    }
}
