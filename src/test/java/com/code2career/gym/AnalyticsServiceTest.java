package com.code2career.gym;

import com.code2career.gym.model.Member;
import com.code2career.gym.service.AnalyticsService;
import com.code2career.gym.service.GymService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.Date;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Tests for the analytics page numbers (AnalyticsService).
 *
 * The test database is shared with the other test classes and the seed
 * dates are relative to today, so these tests never assert fixed seed
 * totals. Instead they measure a value, insert known rows, and assert
 * the exact change (delta). That stays correct whatever ran before.
 */
@SpringBootTest
class AnalyticsServiceTest {

    @Autowired private AnalyticsService analyticsService;
    @Autowired private GymService gymService;
    @Autowired private JdbcTemplate jdbc;

    private final LocalDate today = LocalDate.now();

    /** Unique email so repeated runs never clash on the UNIQUE column. */
    private String uniqueEmail(String tag) {
        return tag + "." + UUID.randomUUID().toString().substring(0, 8)
                + "@example.com";
    }

    private Long addMember(String name, LocalDate validUntil) {
        Member member = new Member();
        member.setName(name);
        member.setEmail(uniqueEmail("analytics"));
        member.setValidUntil(validUntil);
        return gymService.addMember(member);
    }

    private void insertRenewal(Long memberId, String planName, double fee,
                               LocalDate startDate) {
        jdbc.update("INSERT INTO renewals (member_id, plan_name, fee, "
                        + "start_date, end_date) VALUES (?, ?, ?, ?, ?)",
                memberId, planName, fee, Date.valueOf(startDate),
                Date.valueOf(startDate.plusDays(29)));
    }

    /** Retention % = active / total, and moves correctly with new members. */
    @Test
    void retentionPercentMatchesActiveAndTotal() {
        Map<String, Object> before = analyticsService.getRetention(today);
        long totalBefore = (Long) before.get("totalMembers");
        long activeBefore = (Long) before.get("activeMembers");
        assertEquals(Math.round(100.0 * activeBefore / totalBefore),
                (Long) before.get("retentionPercent"));
        assertEquals(totalBefore - activeBefore,
                (Long) before.get("expiredMembers"));

        addMember("Retention Active", today.plusDays(30));
        addMember("Retention Expired", today.minusDays(5));

        Map<String, Object> after = analyticsService.getRetention(today);
        assertEquals(totalBefore + 2, (Long) after.get("totalMembers"));
        assertEquals(activeBefore + 1, (Long) after.get("activeMembers"));
        assertEquals(Math.round(100.0 * (activeBefore + 1) / (totalBefore + 2)),
                (Long) after.get("retentionPercent"));
    }

    /** Renewal value by month sums plan fees in the renewal start month. */
    @Test
    void renewalValueByMonthSumsFees() {
        List<Map<String, Object>> before =
                analyticsService.getRenewalValueByMonth(today);
        assertEquals(6, before.size());
        long currentMonthBefore = (Long) before.get(5).get("value");

        Long memberId = addMember("Renewal Value", today.plusDays(30));
        insertRenewal(memberId, "Monthly", 1234, today);
        insertRenewal(memberId, "Monthly", 766, today.withDayOfMonth(1));

        List<Map<String, Object>> after =
                analyticsService.getRenewalValueByMonth(today);
        assertEquals(currentMonthBefore + 2000,
                (Long) after.get(5).get("value"));
        // The biggest month is always scaled to 100 percent.
        assertTrue(after.stream()
                .anyMatch(bar -> (Long) bar.get("percent") == 100));
    }

    /** New memberships count a member in their FIRST renewal month only. */
    @Test
    void memberGrowthCountsFirstRenewalMonth() {
        long currentBefore = (Long) analyticsService
                .getMemberGrowthByMonth(today).get(5).get("value");

        Long memberId = addMember("Growth Member", today.plusDays(60));
        insertRenewal(memberId, "Monthly", 999, today);
        // A second renewal in the same month must not double-count.
        insertRenewal(memberId, "Monthly", 999, today.plusDays(1));

        long currentAfter = (Long) analyticsService
                .getMemberGrowthByMonth(today).get(5).get("value");
        assertEquals(currentBefore + 1, currentAfter);
    }

    /** Peak weekday is the weekday with the most attendance rows. */
    @Test
    void peakWeekdayFindsBusiestDay() {
        // Flood one weekday with far more check-ins than the seed has:
        // 12 fresh members x 6 past Mondays = 72 extra Monday visits.
        LocalDate monday = today;
        while (monday.getDayOfWeek() != DayOfWeek.MONDAY) {
            monday = monday.minusDays(1);
        }
        for (int m = 0; m < 12; m++) {
            Long memberId = addMember("Peak Member " + m, today.plusDays(30));
            for (int w = 1; w <= 6; w++) {
                jdbc.update("INSERT INTO attendance (member_id, visit_date) "
                                + "VALUES (?, ?)",
                        memberId, Date.valueOf(monday.minusWeeks(w)));
            }
        }

        List<Map<String, Object>> weekdays =
                analyticsService.getAttendanceByWeekday();
        assertEquals(7, weekdays.size());
        assertEquals("Mon", weekdays.get(0).get("label"));
        assertTrue((Boolean) weekdays.get(0).get("peak"));
        assertTrue((Long) weekdays.get(0).get("value") >= 72);
        assertEquals("Monday",
                analyticsService.getInsights(today).get("busiestDay"));
    }

    /** Plan mix groups renewals by plan name with share percents. */
    @Test
    void planMixGroupsRenewalsByPlan() {
        String planName = "Analytics Plan " + UUID.randomUUID()
                .toString().substring(0, 6);
        Long memberId = addMember("Plan Mix", today.plusDays(90));
        insertRenewal(memberId, planName, 500, today);
        insertRenewal(memberId, planName, 500, today.plusDays(2));

        List<Map<String, Object>> mix = analyticsService.getPlanMix();
        Map<String, Object> row = mix.stream()
                .filter(r -> planName.equals(r.get("label")))
                .findFirst().orElseThrow();
        assertEquals(2L, (Long) row.get("value"));

        long total = mix.stream().mapToLong(r -> (Long) r.get("value")).sum();
        assertEquals(Math.round(100.0 * 2 / total),
                (Long) row.get("percent"));
        // Sorted biggest first, so the first row is the most popular plan.
        assertEquals(mix.get(0).get("label"),
                analyticsService.getInsights(today).get("mostPopularPlan"));
    }

    /** Insight counts react to a member expiring within 7 days. */
    @Test
    void insightsCountExpiringMembers() {
        Map<String, Object> before = analyticsService.getInsights(today);
        long expiringBefore = (Long) before.get("expiringIn7Days");
        long checkInsBefore = (Long) before.get("checkInsToday");

        Long memberId = addMember("Expiring Soon", today.plusDays(3));
        gymService.checkIn(memberId, today);

        Map<String, Object> after = analyticsService.getInsights(today);
        assertEquals(expiringBefore + 1, (Long) after.get("expiringIn7Days"));
        assertEquals(checkInsBefore + 1, (Long) after.get("checkInsToday"));
        assertEquals(analyticsService.getRetention(today)
                        .get("retentionPercent"),
                after.get("retentionPercent"));
    }

    /** Diet counts use each member's latest assignment only. */
    @Test
    void dietAssignmentCountsUseLatestAssignment() {
        long totalBefore = analyticsService.getDietAssignmentCounts()
                .stream().mapToLong(r -> (Long) r.get("value")).sum();

        Long memberId = addMember("Diet Count", today.plusDays(30));
        Long dietId = jdbc.queryForObject(
                "SELECT MIN(id) FROM diet_plans", Long.class);
        jdbc.update("INSERT INTO member_diets (member_id, diet_plan_id, "
                        + "assigned_date, assigned_by) VALUES (?, ?, ?, ?)",
                memberId, dietId, Date.valueOf(today), "Test");
        // Re-assigning the same member must not increase the total.
        jdbc.update("INSERT INTO member_diets (member_id, diet_plan_id, "
                        + "assigned_date, assigned_by) VALUES (?, ?, ?, ?)",
                memberId, dietId, Date.valueOf(today), "Test");

        long totalAfter = analyticsService.getDietAssignmentCounts()
                .stream().mapToLong(r -> (Long) r.get("value")).sum();
        assertEquals(totalBefore + 1, totalAfter);
    }

    /** Rating distribution bars add up to the total and average is sane. */
    @Test
    void ratingDistributionAddsUp() {
        Long memberId = addMember("Rating Dist", today.plusDays(30));
        jdbc.update("INSERT INTO ratings (member_id, trainer_name, stars, "
                        + "comment, rating_date) VALUES (?, ?, ?, ?, ?)",
                memberId, "Head Trainer", 5, "Great", Date.valueOf(today));

        Map<String, Object> distribution =
                analyticsService.getRatingDistribution();
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> bars =
                (List<Map<String, Object>>) distribution.get("bars");
        assertEquals(5, bars.size());
        assertEquals("5 ★", bars.get(0).get("label"));
        long sum = bars.stream().mapToLong(b -> (Long) b.get("value")).sum();
        assertEquals((Long) distribution.get("total"), sum);
        double average = (Double) distribution.get("average");
        assertTrue(average >= 1.0 && average <= 5.0);
    }

    /** Activity feed merges event types, newest first, with relative time. */
    @Test
    void activityFeedIsNewestFirst() {
        Long memberId = addMember("Feed Member", today.plusDays(30));
        jdbc.update("INSERT INTO workouts (member_id, workout_date, activity, "
                        + "minutes, weight) VALUES (?, ?, ?, ?, ?)",
                memberId, Date.valueOf(today), "Analytics Yoga", 40, 70.0);
        insertRenewal(memberId, "Monthly", 999, today);

        List<Map<String, Object>> feed =
                analyticsService.getActivityFeed(30, today);
        assertFalse(feed.isEmpty());
        // Dates never go backwards down the feed.
        for (int i = 1; i < feed.size(); i++) {
            LocalDate previous = (LocalDate) feed.get(i - 1).get("date");
            LocalDate current = (LocalDate) feed.get(i).get("date");
            assertFalse(current.isAfter(previous),
                    "feed out of order at index " + i);
        }
        // Today's new events are present with "Today" relative time.
        assertTrue(feed.stream().anyMatch(e ->
                e.get("title").toString().contains("Feed Member")
                        && "Today".equals(e.get("relativeTime"))));
        // Limit is respected.
        assertEquals(3, analyticsService.getActivityFeed(3, today).size());
    }

    /** Palette search returns id/name/email/status and matches by email. */
    @Test
    void paletteSearchFindsMemberWithStatus() {
        Member member = new Member();
        member.setName("Palette Person");
        member.setEmail(uniqueEmail("palette"));
        member.setValidUntil(today.minusDays(2));
        Long memberId = gymService.addMember(member);

        List<Map<String, Object>> results = analyticsService
                .searchMembersForPalette("palette person", today);
        Map<String, Object> row = results.stream()
                .filter(r -> memberId.equals(r.get("id")))
                .findFirst().orElseThrow();
        assertEquals("Palette Person", row.get("name"));
        assertEquals(member.getEmail(), row.get("email"));
        assertEquals("EXPIRED", row.get("status"));
    }
}
