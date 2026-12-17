package com.code2career.gym.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Date;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Analytics for the /analytics page and the dashboard activity feed.
 *
 * Every number here is computed live from the tables with plain SQL. Definitions, kept honest for the viva:
 *   retention %        = active members / total members x 100
 *   renewal value      = SUM of renewal plan fees in that month
 *                        (the value of renewals recorded; this app does
 *                        not collect payments, so it is never labelled
 *                        as revenue or payment)
 *   new memberships    = members grouped by the month of their FIRST
 *                        renewal start date (members table has no join
 *                        date, so the earliest renewal is the honest
 *                        "membership started" signal available)
 *   peak weekday       = weekday with the most attendance rows
 *   plan mix           = renewals grouped by plan_name
 */
@Service
public class AnalyticsService {

    private final JdbcTemplate jdbc;

    public AnalyticsService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private long count(String sql, Object... args) {
        Long n = jdbc.queryForObject(sql, Long.class, args);
        return n == null ? 0 : n;
    }

    // ============================ RETENTION ============================

    /** Total / active / expired members and retention percentage. */
    public Map<String, Object> getRetention(LocalDate today) {
        long total = count("SELECT COUNT(*) FROM members");
        // Active = membership valid today or later (same rule as check-in).
        long active = count("SELECT COUNT(*) FROM members WHERE valid_until >= ?",
                Date.valueOf(today));
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("totalMembers", total);
        result.put("activeMembers", active);
        result.put("expiredMembers", total - active);
        result.put("retentionPercent",
                total == 0 ? 0 : Math.round(100.0 * active / total));
        return result;
    }

    // ====================== RENEWAL VALUE BY MONTH =====================

    /**
     * Renewal value for each of the last 6 months: SUM(fee) of renewals
     * whose start_date falls in that month. One small query per month,
     * same pattern as the dashboard attendance chart.
     */
    public List<Map<String, Object>> getRenewalValueByMonth(LocalDate today) {
        List<Map<String, Object>> bars = new ArrayList<>();
        long max = 0;
        List<Long> values = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            LocalDate firstDay = today.withDayOfMonth(1).minusMonths(i);
            Long value = jdbc.queryForObject(
                    "SELECT COALESCE(SUM(fee), 0) FROM renewals " +
                    "WHERE start_date >= ? AND start_date < ?",
                    Long.class, Date.valueOf(firstDay),
                    Date.valueOf(firstDay.plusMonths(1)));
            values.add(value == null ? 0 : value);
            max = Math.max(max, values.get(values.size() - 1));
        }
        for (int i = 5; i >= 0; i--) {
            LocalDate firstDay = today.withDayOfMonth(1).minusMonths(i);
            long value = values.get(5 - i);
            Map<String, Object> bar = new LinkedHashMap<>();
            bar.put("label", firstDay.getMonth()
                    .getDisplayName(TextStyle.SHORT, Locale.ENGLISH));
            bar.put("value", value);
            bar.put("percent", max == 0 ? 0 : Math.round(100.0 * value / max));
            bars.add(bar);
        }
        return bars;
    }

    // ==================== NEW MEMBERSHIPS BY MONTH =====================

    /**
     * New memberships by first renewal month (last 6 months). The inner
     * query finds each member's earliest renewal start date; the outer
     * query counts how many of those first dates fall in the month.
     */
    public List<Map<String, Object>> getMemberGrowthByMonth(LocalDate today) {
        List<Map<String, Object>> bars = new ArrayList<>();
        long max = 0;
        List<Long> values = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            LocalDate firstDay = today.withDayOfMonth(1).minusMonths(i);
            long value = count(
                    "SELECT COUNT(*) FROM (" +
                    "  SELECT member_id, MIN(start_date) AS first_start" +
                    "  FROM renewals GROUP BY member_id" +
                    ") firsts WHERE first_start >= ? AND first_start < ?",
                    Date.valueOf(firstDay), Date.valueOf(firstDay.plusMonths(1)));
            values.add(value);
            max = Math.max(max, value);
        }
        for (int i = 5; i >= 0; i--) {
            LocalDate firstDay = today.withDayOfMonth(1).minusMonths(i);
            long value = values.get(5 - i);
            Map<String, Object> bar = new LinkedHashMap<>();
            bar.put("label", firstDay.getMonth()
                    .getDisplayName(TextStyle.SHORT, Locale.ENGLISH));
            bar.put("value", value);
            bar.put("percent", max == 0 ? 0 : Math.round(100.0 * value / max));
            bars.add(bar);
        }
        return bars;
    }

    // ========================= PEAK WEEKDAY ============================

    /**
     * Check-ins grouped by weekday (Monday first). The visit dates are
     * read once and counted in Java with DayOfWeek, which is easier to
     * explain than database-specific weekday functions.
     */
    public List<Map<String, Object>> getAttendanceByWeekday() {
        Map<DayOfWeek, Long> byDay = new LinkedHashMap<>();
        for (DayOfWeek day : DayOfWeek.values()) byDay.put(day, 0L);
        List<LocalDate> dates = jdbc.query(
                "SELECT visit_date FROM attendance",
                (rs, rowNum) -> rs.getDate("visit_date").toLocalDate());
        for (LocalDate date : dates) {
            byDay.merge(date.getDayOfWeek(), 1L, Long::sum);
        }
        long max = byDay.values().stream().mapToLong(Long::longValue).max().orElse(0);
        List<Map<String, Object>> bars = new ArrayList<>();
        for (Map.Entry<DayOfWeek, Long> entry : byDay.entrySet()) {
            Map<String, Object> bar = new LinkedHashMap<>();
            bar.put("label", entry.getKey()
                    .getDisplayName(TextStyle.SHORT, Locale.ENGLISH));
            bar.put("fullLabel", entry.getKey()
                    .getDisplayName(TextStyle.FULL, Locale.ENGLISH));
            bar.put("value", entry.getValue());
            bar.put("percent",
                    max == 0 ? 0 : Math.round(100.0 * entry.getValue() / max));
            bar.put("peak", entry.getValue() == max && max > 0);
            bars.add(bar);
        }
        return bars;
    }

    // ============================ PLAN MIX =============================

    // Donut segment colours: teal family + lime + warm amber (shared tokens).
    private static final String[] MIX_COLOURS =
            {"#0E7C6B", "#B7E26B", "#0B3D36", "#E4B95B", "#7FB8AC", "#D8CBA8"};

    /**
     * Plan mix: renewals grouped by plan_name, with each plan's share of
     * all renewals and the SVG donut segment (dash length + offset) for a
     * circle of radius 40, whose circumference is about 251.2 units.
     */
    public List<Map<String, Object>> getPlanMix() {
        List<Map<String, Object>> rows = jdbc.query(
                "SELECT plan_name, COUNT(*) AS renewals FROM renewals " +
                "GROUP BY plan_name ORDER BY renewals DESC, plan_name",
                (rs, rowNum) -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("label", rs.getString("plan_name"));
                    row.put("value", rs.getLong("renewals"));
                    return row;
                });
        long total = rows.stream().mapToLong(r -> (Long) r.get("value")).sum();
        double circumference = 251.2;
        double used = 0;
        for (int i = 0; i < rows.size(); i++) {
            Map<String, Object> row = rows.get(i);
            long value = (Long) row.get("value");
            double share = total == 0 ? 0 : (double) value / total;
            double segment = share * circumference;
            row.put("percent", Math.round(100.0 * share));
            row.put("colour", MIX_COLOURS[i % MIX_COLOURS.length]);
            // stroke-dasharray draws this segment; dashoffset rotates the
            // start point past the segments already drawn (plus 62.8 to
            // start at the top of the circle instead of 3 o'clock).
            row.put("dash", String.format(Locale.US, "%.1f %.1f",
                    Math.max(segment - 2, 0), circumference));
            row.put("offset", String.format(Locale.US, "%.1f", 62.8 - used));
            used += segment;
        }
        return rows;
    }

    // ======================= DIET ASSIGNMENTS ==========================

    /** How many members currently follow each diet plan (latest row wins). */
    public List<Map<String, Object>> getDietAssignmentCounts() {
        // Latest assignment per member = the member_diets row with the
        // biggest id for that member; count those rows per diet plan.
        List<Map<String, Object>> rows = jdbc.query(
                "SELECT d.name AS plan_name, COUNT(current.member_id) AS members " +
                "FROM diet_plans d LEFT JOIN (" +
                "  SELECT md.member_id, md.diet_plan_id FROM member_diets md " +
                "  WHERE md.id = (SELECT MAX(id) FROM member_diets " +
                "                 WHERE member_id = md.member_id)" +
                ") current ON current.diet_plan_id = d.id " +
                "GROUP BY d.name ORDER BY members DESC, d.name",
                (rs, rowNum) -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("label", rs.getString("plan_name"));
                    row.put("value", rs.getLong("members"));
                    return row;
                });
        long max = rows.stream().mapToLong(r -> (Long) r.get("value")).max().orElse(0);
        for (Map<String, Object> row : rows) {
            long value = (Long) row.get("value");
            row.put("percent", max == 0 ? 0 : Math.round(100.0 * value / max));
        }
        return rows;
    }

    // ======================== RATING DISTRIBUTION ======================

    /** Count of 5..1 star ratings, with bar percents and the average. */
    public Map<String, Object> getRatingDistribution() {
        List<Map<String, Object>> bars = new ArrayList<>();
        long total = count("SELECT COUNT(*) FROM ratings");
        long max = 0;
        List<Long> values = new ArrayList<>();
        for (int stars = 5; stars >= 1; stars--) {
            long value = count("SELECT COUNT(*) FROM ratings WHERE stars = ?", stars);
            values.add(value);
            max = Math.max(max, value);
        }
        for (int stars = 5; stars >= 1; stars--) {
            long value = values.get(5 - stars);
            Map<String, Object> bar = new LinkedHashMap<>();
            bar.put("label", stars + " ★");
            bar.put("value", value);
            bar.put("percent", max == 0 ? 0 : Math.round(100.0 * value / max));
            bars.add(bar);
        }
        Double average = jdbc.queryForObject(
                "SELECT COALESCE(AVG(stars), 0) FROM ratings", Double.class);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("bars", bars);
        result.put("total", total);
        result.put("average",
                Math.round((average == null ? 0 : average) * 10) / 10.0);
        return result;
    }

    // ============================ INSIGHTS =============================

    /** Headline insight cards, all computed live from the tables. */
    public Map<String, Object> getInsights(LocalDate today) {
        Map<String, Object> retention = getRetention(today);
        Map<String, Object> insights = new LinkedHashMap<>();
        insights.putAll(retention);
        // Members ending within the next 7 days (still active today).
        insights.put("expiringIn7Days", count(
                "SELECT COUNT(*) FROM members " +
                "WHERE valid_until >= ? AND valid_until <= ?",
                Date.valueOf(today), Date.valueOf(today.plusDays(7))));
        insights.put("checkInsToday", count(
                "SELECT COUNT(*) FROM attendance WHERE visit_date = ?",
                Date.valueOf(today)));
        // Busiest weekday = first bar flagged peak in the weekday chart.
        List<Map<String, Object>> weekdays = getAttendanceByWeekday();
        Map<String, Object> peak = weekdays.stream()
                .filter(b -> Boolean.TRUE.equals(b.get("peak")))
                .findFirst().orElse(null);
        insights.put("busiestDay", peak == null ? "—" : peak.get("fullLabel"));
        insights.put("busiestDayCount", peak == null ? 0 : peak.get("value"));
        // Most popular plan = first row of the plan mix (sorted desc).
        List<Map<String, Object>> mix = getPlanMix();
        insights.put("mostPopularPlan", mix.isEmpty() ? "—" : mix.get(0).get("label"));
        insights.put("mostPopularPlanCount",
                mix.isEmpty() ? 0 : mix.get(0).get("value"));
        insights.put("mostPopularPlanPercent",
                mix.isEmpty() ? 0 : mix.get(0).get("percent"));
        // Renewal value recorded in the current calendar month.
        LocalDate firstDay = today.withDayOfMonth(1);
        Long monthValue = jdbc.queryForObject(
                "SELECT COALESCE(SUM(fee), 0) FROM renewals " +
                "WHERE start_date >= ? AND start_date < ?",
                Long.class, Date.valueOf(firstDay),
                Date.valueOf(firstDay.plusMonths(1)));
        insights.put("renewalValueThisMonth", monthValue == null ? 0 : monthValue);
        insights.put("totalRenewals", count("SELECT COUNT(*) FROM renewals"));
        insights.put("membersWithDiet", count(
                "SELECT COUNT(DISTINCT member_id) FROM member_diets"));
        return insights;
    }

    // ========================== ACTIVITY FEED ==========================

    /**
     * Recent gym activity merged from four tables (renewals, check-ins,
     * workouts, ratings), newest first, with a friendly relative time.
     * Each query takes its newest rows; Java merges and sorts them.
     */
    public List<Map<String, Object>> getActivityFeed(int limit, LocalDate today) {
        List<Map<String, Object>> feed = new ArrayList<>();

        feed.addAll(jdbc.query(
                "SELECT r.member_id, m.name AS member_name, r.plan_name, r.fee, " +
                "r.start_date, r.end_date FROM renewals r " +
                "JOIN members m ON m.id = r.member_id " +
                "ORDER BY r.start_date DESC, r.id DESC LIMIT 20",
                (rs, rowNum) -> event("renewal", rs.getLong("member_id"),
                        rs.getString("member_name") + " renewed "
                                + rs.getString("plan_name"),
                        "Valid until " + rs.getDate("end_date").toLocalDate()
                                + " · ₹" + Math.round(rs.getDouble("fee"))
                                + " renewal value",
                        rs.getDate("start_date").toLocalDate(), today)));

        feed.addAll(jdbc.query(
                "SELECT a.member_id, m.name AS member_name, a.visit_date " +
                "FROM attendance a JOIN members m ON m.id = a.member_id " +
                "ORDER BY a.visit_date DESC, a.id DESC LIMIT 20",
                (rs, rowNum) -> event("checkin", rs.getLong("member_id"),
                        rs.getString("member_name") + " checked in",
                        "Daily attendance recorded",
                        rs.getDate("visit_date").toLocalDate(), today)));

        feed.addAll(jdbc.query(
                "SELECT w.member_id, m.name AS member_name, w.activity, " +
                "w.minutes, w.workout_date FROM workouts w " +
                "JOIN members m ON m.id = w.member_id " +
                "ORDER BY w.workout_date DESC, w.id DESC LIMIT 20",
                (rs, rowNum) -> event("workout", rs.getLong("member_id"),
                        rs.getString("member_name") + " logged "
                                + rs.getString("activity"),
                        rs.getInt("minutes") + " minutes with body-weight entry",
                        rs.getDate("workout_date").toLocalDate(), today)));

        feed.addAll(jdbc.query(
                "SELECT r.member_id, m.name AS member_name, r.stars, r.rating_date " +
                "FROM ratings r JOIN members m ON m.id = r.member_id " +
                "ORDER BY r.rating_date DESC, r.id DESC LIMIT 20",
                (rs, rowNum) -> event("rating", rs.getLong("member_id"),
                        rs.getString("member_name") + " rated the trainer "
                                + "★".repeat(rs.getInt("stars")),
                        "Trainer feedback recorded",
                        rs.getDate("rating_date").toLocalDate(), today)));

        // Newest first; same-day events keep a stable type order.
        Map<String, Integer> typeOrder =
                Map.of("renewal", 0, "checkin", 1, "workout", 2, "rating", 3);
        feed.sort(Comparator
                .comparing((Map<String, Object> e) -> (LocalDate) e.get("date"))
                .reversed()
                .thenComparingInt(e -> typeOrder.getOrDefault(
                        (String) e.get("type"), 9)));
        return feed.subList(0, Math.min(limit, feed.size()));
    }

    private Map<String, Object> event(String type, Long memberId, String title,
                                      String detail, LocalDate date,
                                      LocalDate today) {
        Map<String, Object> event = new LinkedHashMap<>();
        event.put("type", type);
        event.put("memberId", memberId);
        event.put("title", title);
        event.put("detail", detail);
        event.put("date", date);
        event.put("relativeTime", relativeTime(date, today));
        return event;
    }

    /** "Today" / "Yesterday" / "3 days ago" / a short date for older rows. */
    static String relativeTime(LocalDate date, LocalDate today) {
        long days = today.toEpochDay() - date.toEpochDay();
        if (days <= 0) return "Today";
        if (days == 1) return "Yesterday";
        if (days < 30) return days + " days ago";
        return date.getDayOfMonth() + " " + date.getMonth()
                .getDisplayName(TextStyle.SHORT, Locale.ENGLISH) + " "
                + date.getYear();
    }

    // ===================== CHURN RISK (fix round) ======================

    /**
     * Churn-risk members: membership ends within 14 days AND fewer
     * than 4 visits in the last 30 days. Soonest expiry first.
     * Risk is HIGH when expiry is within 7 days or there were no
     * visits at all, otherwise MEDIUM.
     */
    public List<Map<String, Object>> getChurnRisk(LocalDate today) {
        return jdbc.query(
                "SELECT m.id, m.name, m.valid_until, "
                        + "(SELECT COUNT(*) FROM attendance a "
                        + " WHERE a.member_id = m.id AND a.visit_date > ? "
                        + " AND a.visit_date <= ?) AS visits30 "
                        + "FROM members m "
                        + "WHERE m.valid_until >= ? AND m.valid_until <= ? "
                        + "ORDER BY m.valid_until, m.name",
                (rs, rowNum) -> {
                    LocalDate validUntil = rs.getDate("valid_until").toLocalDate();
                    long visits30 = rs.getLong("visits30");
                    long daysLeft = validUntil.toEpochDay() - today.toEpochDay();
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("memberId", rs.getLong("id"));
                    row.put("memberName", rs.getString("name"));
                    row.put("validUntil", validUntil);
                    row.put("daysLeft", daysLeft);
                    row.put("visits30", visits30);
                    row.put("risk", daysLeft <= 7 || visits30 == 0
                            ? "HIGH" : "MEDIUM");
                    return row;
                },
                Date.valueOf(today.minusDays(30)), Date.valueOf(today),
                Date.valueOf(today), Date.valueOf(today.plusDays(14)))
                .stream()
                .filter(row -> (Long) row.get("visits30") < 4)
                .toList();
    }

    // ================== RENEWAL FORECAST (fix round) ===================

    /**
     * Renewal forecast for the next 30 days: members whose membership
     * ends in that window, valued at the fee of each member's most
     * recent renewal (their last plan fee). This is a forecast of
     * renewal value if they all renew the same plan - the app does
     * not collect payments, so it is never labelled revenue.
     */
    public Map<String, Object> getRenewalForecast(LocalDate today) {
        List<Map<String, Object>> members = jdbc.query(
                "SELECT m.id, m.name, m.valid_until, "
                        + "COALESCE((SELECT r.fee FROM renewals r "
                        + " WHERE r.member_id = m.id "
                        + " ORDER BY r.id DESC LIMIT 1), 0) AS last_fee "
                        + "FROM members m "
                        + "WHERE m.valid_until >= ? AND m.valid_until <= ? "
                        + "ORDER BY m.valid_until, m.name",
                (rs, rowNum) -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("memberId", rs.getLong("id"));
                    row.put("memberName", rs.getString("name"));
                    row.put("validUntil",
                            rs.getDate("valid_until").toLocalDate());
                    row.put("lastFee", Math.round(rs.getDouble("last_fee")));
                    return row;
                },
                Date.valueOf(today), Date.valueOf(today.plusDays(30)));
        long forecastValue = members.stream()
                .mapToLong(row -> (Long) row.get("lastFee")).sum();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("memberCount", (long) members.size());
        result.put("forecastValue", forecastValue);
        result.put("members", members);
        return result;
    }

    // ================= ATTENDANCE HEATMAP (fix round) ==================

    /**
     * Attendance heatmap: weekday (Monday first) x last 4 weeks.
     * Columns are the Monday-starting weeks ending with the current
     * week; each cell counts check-ins on that weekday in that week,
     * with an intensity level 0-4 relative to the busiest cell.
     */
    public Map<String, Object> getAttendanceHeatmap(LocalDate today) {
        LocalDate currentMonday = today.minusDays(
                today.getDayOfWeek().getValue() - 1L);
        LocalDate firstMonday = currentMonday.minusWeeks(3);
        // Count check-ins per date once, then place them in the grid.
        Map<LocalDate, Long> byDate = new LinkedHashMap<>();
        jdbc.query(
                "SELECT visit_date, COUNT(*) AS visits FROM attendance "
                        + "WHERE visit_date >= ? AND visit_date <= ? "
                        + "GROUP BY visit_date",
                (rs, rowNum) -> {
                    byDate.put(rs.getDate("visit_date").toLocalDate(),
                            rs.getLong("visits"));
                    return null;
                },
                Date.valueOf(firstMonday), Date.valueOf(today));
        long max = byDate.values().stream()
                .mapToLong(Long::longValue).max().orElse(0);

        List<String> weekLabels = new ArrayList<>();
        for (int week = 0; week < 4; week++) {
            LocalDate monday = firstMonday.plusWeeks(week);
            weekLabels.add("W/c " + monday.getDayOfMonth() + " "
                    + monday.getMonth().getDisplayName(
                            TextStyle.SHORT, Locale.ENGLISH));
        }
        List<Map<String, Object>> rows = new ArrayList<>();
        for (DayOfWeek day : DayOfWeek.values()) {
            List<Map<String, Object>> cells = new ArrayList<>();
            for (int week = 0; week < 4; week++) {
                LocalDate date = firstMonday.plusWeeks(week)
                        .plusDays(day.getValue() - 1L);
                long visits = date.isAfter(today)
                        ? 0 : byDate.getOrDefault(date, 0L);
                Map<String, Object> cell = new LinkedHashMap<>();
                cell.put("date", date);
                cell.put("value", visits);
                cell.put("future", date.isAfter(today));
                // Intensity 0 (none) to 4 (busiest cell in the grid).
                cell.put("level", visits == 0 || max == 0 ? 0
                        : Math.max(1, (int) Math.round(4.0 * visits / max)));
                cells.add(cell);
            }
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("label", day.getDisplayName(TextStyle.SHORT, Locale.ENGLISH));
            row.put("fullLabel",
                    day.getDisplayName(TextStyle.FULL, Locale.ENGLISH));
            row.put("cells", cells);
            rows.add(row);
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("weekLabels", weekLabels);
        result.put("rows", rows);
        result.put("maxValue", max);
        return result;
    }

    // ============== CONSISTENCY LEADERBOARD (fix round) ================

    /**
     * Top 5 most consistent members: visits in the last 30 days,
     * with workout minutes in the same window. Ties break on minutes.
     */
    public List<Map<String, Object>> getConsistencyLeaderboard(LocalDate today) {
        return jdbc.query(
                "SELECT m.id, m.name, "
                        + "(SELECT COUNT(*) FROM attendance a "
                        + " WHERE a.member_id = m.id AND a.visit_date > ? "
                        + " AND a.visit_date <= ?) AS visits30, "
                        + "COALESCE((SELECT SUM(w.minutes) FROM workouts w "
                        + " WHERE w.member_id = m.id AND w.workout_date > ? "
                        + " AND w.workout_date <= ?), 0) AS minutes30 "
                        + "FROM members m "
                        + "ORDER BY visits30 DESC, minutes30 DESC, m.name "
                        + "LIMIT 5",
                (rs, rowNum) -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("rank", rowNum + 1);
                    row.put("memberId", rs.getLong("id"));
                    row.put("memberName", rs.getString("name"));
                    row.put("visits30", rs.getLong("visits30"));
                    row.put("minutes30", rs.getLong("minutes30"));
                    return row;
                },
                Date.valueOf(today.minusDays(30)), Date.valueOf(today),
                Date.valueOf(today.minusDays(30)), Date.valueOf(today));
    }

    // ================ CLASS POPULARITY (fix round) =====================

    /** Total bookings per class (all dates), most booked first. */
    public List<Map<String, Object>> getClassPopularity() {
        List<Map<String, Object>> rows = jdbc.query(
                "SELECT c.name, c.day_of_week, c.start_time, "
                        + "COUNT(b.id) AS bookings "
                        + "FROM classes c "
                        + "LEFT JOIN class_bookings b ON b.class_id = c.id "
                        + "GROUP BY c.id, c.name, c.day_of_week, c.start_time "
                        + "ORDER BY bookings DESC, c.name",
                (rs, rowNum) -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    String day = rs.getString("day_of_week");
                    row.put("label", rs.getString("name"));
                    row.put("detail", day.charAt(0)
                            + day.substring(1).toLowerCase()
                            + " " + rs.getString("start_time"));
                    row.put("value", rs.getLong("bookings"));
                    return row;
                });
        long max = rows.stream()
                .mapToLong(r -> (Long) r.get("value")).max().orElse(0);
        for (Map<String, Object> row : rows) {
            long value = (Long) row.get("value");
            row.put("percent", max == 0 ? 0 : Math.round(100.0 * value / max));
        }
        return rows;
    }

    // ================= EQUIPMENT HEALTH (fix round) ====================

    /**
     * Equipment health: percent of items WORKING, plus how many are
     * in maintenance and how many are past the 90-day service mark.
     */
    public Map<String, Object> getEquipmentHealth(LocalDate today) {
        long total = count("SELECT COUNT(*) FROM equipment");
        long working = count(
                "SELECT COUNT(*) FROM equipment WHERE status = 'WORKING'");
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("totalItems", total);
        result.put("workingItems", working);
        result.put("maintenanceItems", total - working);
        result.put("maintenanceDue", count(
                "SELECT COUNT(*) FROM equipment WHERE last_service_date < ?",
                Date.valueOf(today.minusDays(90))));
        result.put("percentWorking",
                total == 0 ? 0 : Math.round(100.0 * working / total));
        return result;
    }

    /** Top calorie burners this week (MET estimate) + average per member. */
    public Map<String, Object> getCalorieAnalytics(LocalDate today) {
        var rows = jdbc.query(
            "SELECT m.id, m.name, w.activity, w.minutes, w.weight, w.workout_date " +
            "FROM members m LEFT JOIN workouts w ON w.member_id = m.id ORDER BY m.name",
            (rs, n) -> {
                Map<String,Object> r = new LinkedHashMap<>();
                r.put("id", rs.getLong("id")); r.put("name", rs.getString("name"));
                r.put("activity", rs.getString("activity")); r.put("minutes", rs.getInt("minutes"));
                r.put("weight", rs.getDouble("weight"));
                Date d = rs.getDate("workout_date"); r.put("date", d == null ? null : d.toLocalDate());
                return r;
            });
        Map<Long, Map<String,Object>> by = new LinkedHashMap<>();
        for (var r : rows) {
            var m = by.computeIfAbsent((Long) r.get("id"), id -> {
                Map<String,Object> x = new LinkedHashMap<>();
                x.put("name", r.get("name")); x.put("weekKcal", 0L); x.put("totalKcal", 0L); return x; });
            if (r.get("date") != null) {
                long k = CalorieService.estimateKcal((String) r.get("activity"),
                        (Integer) r.get("minutes"), (Double) r.get("weight"));
                m.put("totalKcal", (Long) m.get("totalKcal") + k);
                LocalDate d = (LocalDate) r.get("date");
                if (d.isAfter(today.minusDays(7)) && !d.isAfter(today))
                    m.put("weekKcal", (Long) m.get("weekKcal") + k);
            }
        }
        var list = new ArrayList<>(by.values());
        list.forEach(m -> m.put("projectedKg",
                CalorieService.projectedKgPerMonth((Long) m.get("weekKcal"))));
        list.sort((a,b) -> Long.compare((Long) b.get("weekKcal"), (Long) a.get("weekKcal")));
        long avg = list.isEmpty() ? 0 : Math.round(list.stream()
                .mapToLong(m -> (Long) m.get("weekKcal")).average().orElse(0));
        Map<String,Object> out = new LinkedHashMap<>();
        out.put("topBurners", list.subList(0, Math.min(5, list.size())));
        out.put("averageWeeklyKcal", avg);
        return out;
    }

    // ==================== COMMAND PALETTE SEARCH =======================

    /**
     * Member search for the Ctrl+K command palette: id, name, email and
     * live status, at most 8 matches. Staff-only (see SecurityConfig).
     */
    public List<Map<String, Object>> searchMembersForPalette(String query,
                                                             LocalDate today) {
        String like = "%" + (query == null ? "" : query.trim().toLowerCase()) + "%";
        return jdbc.query(
                "SELECT id, name, email, valid_until FROM members " +
                "WHERE LOWER(name) LIKE ? OR LOWER(email) LIKE ? " +
                "ORDER BY name LIMIT 8",
                (rs, rowNum) -> {
                    Date validUntil = rs.getDate("valid_until");
                    boolean active = validUntil != null
                            && !validUntil.toLocalDate().isBefore(today);
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("id", rs.getLong("id"));
                    row.put("name", rs.getString("name"));
                    row.put("email", rs.getString("email"));
                    row.put("status", active ? "ACTIVE" : "EXPIRED");
                    row.put("validUntil",
                            validUntil == null ? null : validUntil.toString());
                    return row;
                }, like, like);
    }
}
