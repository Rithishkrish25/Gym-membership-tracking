package com.code2career.gym.service;

import com.code2career.gym.model.Attendance;
import com.code2career.gym.model.Member;
import com.code2career.gym.model.Plan;
import com.code2career.gym.model.Renewal;
import com.code2career.gym.model.Workout;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Date;
import java.time.LocalDate;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Service layer: ALL business rules live here, and all database access
 * is done with JdbcTemplate SQL queries.
 *
 * Rules enforced:
 *  - email must be valid and unique
 *  - check-in only when the membership is ACTIVE
 *  - one check-in per member per day
 *  - workout date cannot be in the future, minutes must be > 0
 *  - weight must be > 0 and at most 500 kg
 *  - renewal starts today, or the day after the current end date
 *    when the membership is still active (no paid days are lost)
 */
@Service
public class GymService {

    private final JdbcTemplate jdbc;
    private final UserService userService;

    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");

    public GymService(JdbcTemplate jdbc, UserService userService) {
        this.jdbc = jdbc;
        this.userService = userService;
    }

    // ---------- Row mappers: convert one database row into a model object ----------
    private final RowMapper<Plan> planMapper = (rs, rowNum) -> {
        Plan p = new Plan();
        p.setId(rs.getLong("id"));
        p.setName(rs.getString("name"));
        p.setDays(rs.getInt("days"));
        p.setFee(rs.getDouble("fee"));
        return p;
    };

    private final RowMapper<Member> memberMapper = (rs, rowNum) -> {
        Member m = new Member();
        m.setId(rs.getLong("id"));
        m.setName(rs.getString("name"));
        m.setEmail(rs.getString("email"));
        Date d = rs.getDate("valid_until");
        m.setValidUntil(d == null ? null : d.toLocalDate());
        return m;
    };

    private final RowMapper<Renewal> renewalMapper = (rs, rowNum) -> {
        Renewal r = new Renewal();
        r.setId(rs.getLong("id"));
        r.setMemberId(rs.getLong("member_id"));
        r.setMemberName(rs.getString("member_name"));
        r.setPlanName(rs.getString("plan_name"));
        r.setFee(rs.getDouble("fee"));
        r.setStartDate(rs.getDate("start_date").toLocalDate());
        r.setEndDate(rs.getDate("end_date").toLocalDate());
        return r;
    };

    private final RowMapper<Attendance> attendanceMapper = (rs, rowNum) -> {
        Attendance a = new Attendance();
        a.setId(rs.getLong("id"));
        a.setMemberId(rs.getLong("member_id"));
        a.setMemberName(rs.getString("member_name"));
        a.setVisitDate(rs.getDate("visit_date").toLocalDate());
        return a;
    };

    private final RowMapper<Workout> workoutMapper = (rs, rowNum) -> {
        Workout w = new Workout();
        w.setId(rs.getLong("id"));
        w.setMemberId(rs.getLong("member_id"));
        w.setMemberName(rs.getString("member_name"));
        w.setWorkoutDate(rs.getDate("workout_date").toLocalDate());
        w.setActivity(rs.getString("activity"));
        w.setMinutes(rs.getInt("minutes"));
        w.setWeight(rs.getDouble("weight"));
        return w;
    };

    // ============================== PLANS ==============================
    public List<Plan> getAllPlans() {
        return jdbc.query("SELECT * FROM plans ORDER BY days", planMapper);
    }

    public List<Plan> searchPlans(String keyword) {
        if (keyword == null || keyword.isBlank()) return getAllPlans();
        return jdbc.query("SELECT * FROM plans WHERE LOWER(name) LIKE ? ORDER BY days",
                planMapper, "%" + keyword.toLowerCase() + "%");
    }

    public Plan getPlanById(Long id) {
        List<Plan> list = jdbc.query("SELECT * FROM plans WHERE id = ?", planMapper, id);
        if (list.isEmpty()) throw new IllegalArgumentException("Plan not found.");
        return list.get(0);
    }

    public void addPlan(Plan plan) {
        validatePlan(plan);
        jdbc.update("INSERT INTO plans (name, days, fee) VALUES (?, ?, ?)",
                plan.getName().trim(), plan.getDays(), plan.getFee());
    }

    public void updatePlan(Plan plan) {
        validatePlan(plan);
        jdbc.update("UPDATE plans SET name = ?, days = ?, fee = ? WHERE id = ?",
                plan.getName().trim(), plan.getDays(), plan.getFee(), plan.getId());
    }

    private void validatePlan(Plan plan) {
        if (plan.getName() == null || plan.getName().isBlank())
            throw new IllegalArgumentException("Plan name is required.");
        if (plan.getDays() <= 0)
            throw new IllegalArgumentException("Plan days must be more than 0.");
        if (plan.getFee() < 0)
            throw new IllegalArgumentException("Plan fee cannot be negative.");
    }

    // ============================== MEMBERS ==============================
    public List<Member> getAllMembers() {
        return jdbc.query("SELECT * FROM members ORDER BY name", memberMapper);
    }

    public List<Member> searchMembers(String keyword) {
        if (keyword == null || keyword.isBlank()) return getAllMembers();
        String like = "%" + keyword.toLowerCase() + "%";
        return jdbc.query(
                "SELECT * FROM members WHERE LOWER(name) LIKE ? OR LOWER(email) LIKE ? ORDER BY name",
                memberMapper, like, like);
    }

    public Member getMemberById(Long id) {
        List<Member> list = jdbc.query("SELECT * FROM members WHERE id = ?", memberMapper, id);
        if (list.isEmpty()) throw new IllegalArgumentException("Member not found.");
        return list.get(0);
    }

    public Long addMember(Member member) {
        validateMember(member, null);
        jdbc.update("INSERT INTO members (name, email, valid_until) VALUES (?, ?, ?)",
                member.getName().trim(), member.getEmail().trim().toLowerCase(),
                member.getValidUntil() == null ? null : Date.valueOf(member.getValidUntil()));
        return jdbc.queryForObject("SELECT MAX(id) FROM members", Long.class);
    }

    /**
     * Register a new member AND create their MEMBER login
     * (username = email, password chosen by the admin or the default
     * member123). @Transactional means both rows are saved together:
     * if the login username is already taken, the member row is rolled
     * back too, so a half-created member never remains.
     */
    @Transactional
    public Long registerMember(Member member, String loginPassword) {
        Long memberId = addMember(member);
        userService.createMemberLogin(memberId, member.getName(),
                member.getEmail(), loginPassword);
        return memberId;
    }

    /**
     * Edit a member. If the email changes, the member's login username
     * changes with it (checked for clashes first, inside the same
     * transaction, so the two tables can never disagree).
     */
    @Transactional
    public void updateMember(Member member) {
        validateMember(member, member.getId());
        jdbc.update("UPDATE members SET name = ?, email = ? WHERE id = ?",
                member.getName().trim(), member.getEmail().trim().toLowerCase(), member.getId());
        userService.syncMemberLogin(member.getId(), member.getName(), member.getEmail());
    }

    private void validateMember(Member member, Long excludeId) {
        if (member.getName() == null || member.getName().isBlank())
            throw new IllegalArgumentException("Member name is required.");
        if (member.getEmail() == null || !EMAIL_PATTERN.matcher(member.getEmail().trim()).matches())
            throw new IllegalArgumentException("Please enter a valid email address.");
        // Email must be unique (the database also has a UNIQUE constraint)
        Integer count;
        if (excludeId == null) {
            count = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM members WHERE LOWER(email) = ?",
                    Integer.class, member.getEmail().trim().toLowerCase());
        } else {
            count = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM members WHERE LOWER(email) = ? AND id <> ?",
                    Integer.class, member.getEmail().trim().toLowerCase(), excludeId);
        }
        if (count != null && count > 0)
            throw new IllegalArgumentException("This email is already registered for another member.");
    }

    /** ACTIVE when valid_until is today or later; EXPIRED otherwise. */
    public boolean isActive(Member member, LocalDate today) {
        return member.getValidUntil() != null && !member.getValidUntil().isBefore(today);
    }

    // ============================== RENEWALS ==============================
    /**
     * Renew a member with a plan.
     * If the membership is still active, the new period starts the day
     * after the current valid_until (no paid days are lost).
     * If it is expired (or new), the new period starts today.
     * End date = start date + plan days - 1.
     */
    @Transactional
    public Renewal renewMembership(Long memberId, Long planId, LocalDate today) {
        Member member = getMemberById(memberId);
        Plan plan = getPlanById(planId);

        LocalDate start;
        if (isActive(member, today)) {
            start = member.getValidUntil().plusDays(1);
        } else {
            start = today;
        }
        LocalDate end = start.plusDays(plan.getDays() - 1L);

        jdbc.update("INSERT INTO renewals (member_id, plan_name, fee, start_date, end_date) VALUES (?, ?, ?, ?, ?)",
                memberId, plan.getName(), plan.getFee(), Date.valueOf(start), Date.valueOf(end));
        jdbc.update("UPDATE members SET valid_until = ? WHERE id = ?", Date.valueOf(end), memberId);

        Renewal renewal = new Renewal();
        renewal.setId(jdbc.queryForObject("SELECT MAX(id) FROM renewals", Long.class));
        renewal.setMemberId(memberId);
        renewal.setMemberName(member.getName());
        renewal.setPlanName(plan.getName());
        renewal.setFee(plan.getFee());
        renewal.setStartDate(start);
        renewal.setEndDate(end);
        return renewal;
    }

    /**
     * Work out the start/end dates a renewal WOULD get, without saving.
     * Used for the live date preview on the renewals form.
     */
    public Renewal previewRenewal(Long memberId, Long planId, LocalDate today) {
        Member member = getMemberById(memberId);
        Plan plan = getPlanById(planId);
        LocalDate start = isActive(member, today) ? member.getValidUntil().plusDays(1) : today;
        Renewal preview = new Renewal();
        preview.setMemberId(memberId);
        preview.setMemberName(member.getName());
        preview.setPlanName(plan.getName());
        preview.setFee(plan.getFee());
        preview.setStartDate(start);
        preview.setEndDate(start.plusDays(plan.getDays() - 1L));
        return preview;
    }

    public Renewal getRenewalById(Long id) {
        List<Renewal> list = jdbc.query(
                "SELECT r.*, m.name AS member_name FROM renewals r " +
                "JOIN members m ON m.id = r.member_id WHERE r.id = ?",
                renewalMapper, id);
        if (list.isEmpty()) throw new IllegalArgumentException("Renewal not found.");
        return list.get(0);
    }

    public List<Renewal> getAllRenewals() {
        return jdbc.query(
                "SELECT r.*, m.name AS member_name FROM renewals r " +
                "JOIN members m ON m.id = r.member_id ORDER BY r.start_date DESC, r.id DESC",
                renewalMapper);
    }

    public List<Renewal> searchRenewals(String keyword) {
        if (keyword == null || keyword.isBlank()) return getAllRenewals();
        String like = "%" + keyword.toLowerCase() + "%";
        return jdbc.query(
                "SELECT r.*, m.name AS member_name FROM renewals r " +
                "JOIN members m ON m.id = r.member_id " +
                "WHERE LOWER(m.name) LIKE ? OR LOWER(r.plan_name) LIKE ? " +
                "ORDER BY r.start_date DESC, r.id DESC",
                renewalMapper, like, like);
    }

    public List<Renewal> getRenewalsOfMember(Long memberId) {
        return jdbc.query(
                "SELECT r.*, m.name AS member_name FROM renewals r " +
                "JOIN members m ON m.id = r.member_id WHERE r.member_id = ? " +
                "ORDER BY r.start_date DESC, r.id DESC",
                renewalMapper, memberId);
    }

    // ============================== ATTENDANCE ==============================
    /**
     * Check in a member for today.
     * Rejected when the membership is expired, or when the member has
     * already checked in today (also protected by a UNIQUE constraint).
     */
    public void checkIn(Long memberId, LocalDate today) {
        Member member = getMemberById(memberId);
        if (!isActive(member, today)) {
            throw new IllegalArgumentException(
                    "Membership expired for " + member.getName() + ". Please renew the plan to check in.");
        }
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM attendance WHERE member_id = ? AND visit_date = ?",
                Integer.class, memberId, Date.valueOf(today));
        if (count != null && count > 0) {
            throw new IllegalArgumentException(member.getName() + " has already checked in today.");
        }
        jdbc.update("INSERT INTO attendance (member_id, visit_date) VALUES (?, ?)",
                memberId, Date.valueOf(today));
    }

    // ========================== MEMBER CODE ==========================
    /**
     * Deterministic member code shown on the member card, member
     * details and the member's own page: GYM- plus the member id
     * padded to 4 digits (member 1 = GYM-0001). Staff type this code
     * on the Attendance page to check the member in.
     */
    public static String memberCode(Long memberId) {
        return String.format("GYM-%04d", memberId);
    }

    /**
     * QR-like square pattern for the member code card, generated from
     * the member id + email hash (no library). It is a visual member
     * code pattern only - it is NOT a scannable QR code, and the page
     * labels it that way. Same member always gets the same pattern.
     * Returns 15 x 15 cells, row by row, true = filled square.
     */
    public static java.util.List<Boolean> memberCodePattern(Member member) {
        int size = 15;
        // Simple deterministic generator seeded from id + email, so the
        // pattern is stable for a member and different between members.
        long state = (member.getId() == null ? 0 : member.getId()) * 2654435761L
                + (member.getEmail() == null ? 0 : member.getEmail().hashCode());
        java.util.List<Boolean> cells = new java.util.ArrayList<>(size * size);
        for (int i = 0; i < size * size; i++) {
            // xorshift64: small, well-known pseudo-random step.
            state ^= state << 13;
            state ^= state >>> 7;
            state ^= state << 17;
            cells.add((state & 1L) == 1L);
        }
        // Finder squares in three corners, like a QR code, so the
        // pattern reads as a code at a glance.
        int[][] corners = {{0, 0}, {size - 5, 0}, {0, size - 5}};
        for (int[] corner : corners) {
            for (int y = 0; y < 5; y++) {
                for (int x = 0; x < 5; x++) {
                    boolean border = x == 0 || x == 4 || y == 0 || y == 4;
                    boolean centre = x >= 2 && x <= 2 && y >= 2 && y <= 2;
                    cells.set((corner[1] + y) * size + corner[0] + x,
                            border || centre);
                }
            }
        }
        return cells;
    }

    /**
     * Check in by typed member code (GYM-0001). The id is parsed from
     * the code, then the normal check-in rules apply unchanged:
     * active membership only, one check-in per day.
     */
    public Member checkInByCode(String code, LocalDate today) {
        String cleaned = code == null ? "" : code.trim().toUpperCase();
        java.util.regex.Matcher matcher = Pattern
                .compile("^GYM-0*(\\d+)$").matcher(cleaned);
        if (!matcher.matches()) {
            throw new IllegalArgumentException(
                    "Invalid member code. Type it like GYM-0001, "
                            + "as printed on the member card.");
        }
        long memberId;
        try {
            memberId = Long.parseLong(matcher.group(1));
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException(
                    "Invalid member code. Type it like GYM-0001, "
                            + "as printed on the member card.");
        }
        List<Member> list = jdbc.query(
                "SELECT * FROM members WHERE id = ?", memberMapper, memberId);
        if (list.isEmpty()) {
            throw new IllegalArgumentException(
                    "No member found for code " + memberCode(memberId)
                            + ". Please check the code and try again.");
        }
        checkIn(memberId, today);
        return list.get(0);
    }

    public List<Attendance> getAllAttendance() {
        return jdbc.query(
                "SELECT a.*, m.name AS member_name FROM attendance a " +
                "JOIN members m ON m.id = a.member_id ORDER BY a.visit_date DESC, a.id DESC",
                attendanceMapper);
    }

    public List<Attendance> searchAttendance(String keyword) {
        if (keyword == null || keyword.isBlank()) return getAllAttendance();
        return jdbc.query(
                "SELECT a.*, m.name AS member_name FROM attendance a " +
                "JOIN members m ON m.id = a.member_id WHERE LOWER(m.name) LIKE ? " +
                "ORDER BY a.visit_date DESC, a.id DESC",
                attendanceMapper, "%" + keyword.toLowerCase() + "%");
    }

    public List<Attendance> getAttendanceOfMember(Long memberId) {
        return jdbc.query(
                "SELECT a.*, m.name AS member_name FROM attendance a " +
                "JOIN members m ON m.id = a.member_id WHERE a.member_id = ? " +
                "ORDER BY a.visit_date DESC",
                attendanceMapper, memberId);
    }

    // ============================== WORKOUTS ==============================
    public void addWorkout(Workout workout, LocalDate today) {
        getMemberById(workout.getMemberId()); // member must exist
        if (workout.getActivity() == null || workout.getActivity().isBlank())
            throw new IllegalArgumentException("Activity is required.");
        if (workout.getWorkoutDate() == null)
            throw new IllegalArgumentException("Workout date is required.");
        if (workout.getWorkoutDate().isAfter(today))
            throw new IllegalArgumentException("Workout date cannot be in the future.");
        if (workout.getMinutes() <= 0)
            throw new IllegalArgumentException("Workout minutes must be more than 0.");
        if (workout.getWeight() <= 0 || workout.getWeight() > 500)
            throw new IllegalArgumentException("Weight must be more than 0 and at most 500 kg.");
        jdbc.update("INSERT INTO workouts (member_id, workout_date, activity, minutes, weight) VALUES (?, ?, ?, ?, ?)",
                workout.getMemberId(), Date.valueOf(workout.getWorkoutDate()),
                workout.getActivity().trim(), workout.getMinutes(), workout.getWeight());
    }

    public List<Workout> getAllWorkouts() {
        return jdbc.query(
                "SELECT w.*, m.name AS member_name FROM workouts w " +
                "JOIN members m ON m.id = w.member_id ORDER BY w.workout_date DESC, w.id DESC",
                workoutMapper);
    }

    public List<Workout> searchWorkouts(String keyword) {
        if (keyword == null || keyword.isBlank()) return getAllWorkouts();
        String like = "%" + keyword.toLowerCase() + "%";
        return jdbc.query(
                "SELECT w.*, m.name AS member_name FROM workouts w " +
                "JOIN members m ON m.id = w.member_id " +
                "WHERE LOWER(m.name) LIKE ? OR LOWER(w.activity) LIKE ? " +
                "ORDER BY w.workout_date DESC, w.id DESC",
                workoutMapper, like, like);
    }

    public List<Workout> getWorkoutsOfMember(Long memberId) {
        return jdbc.query(
                "SELECT w.*, m.name AS member_name FROM workouts w " +
                "JOIN members m ON m.id = w.member_id WHERE w.member_id = ? " +
                "ORDER BY w.workout_date DESC, w.id DESC",
                workoutMapper, memberId);
    }

    /** Workouts of a member in date order, used for the weight progress chart. */
    public List<Workout> getWorkoutsOfMemberOldestFirst(Long memberId) {
        return jdbc.query(
                "SELECT w.*, m.name AS member_name FROM workouts w " +
                "JOIN members m ON m.id = w.member_id WHERE w.member_id = ? " +
                "ORDER BY w.workout_date ASC, w.id ASC",
                workoutMapper, memberId);
    }


    // ==================== BULK ATTENDANCE + CALENDAR ====================
    /** True when the member has already checked in on the given date. */
    public boolean isCheckedInOn(Long memberId, LocalDate date) {
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM attendance WHERE member_id = ? AND visit_date = ?",
                Integer.class, memberId, Date.valueOf(date));
        return count != null && count > 0;
    }

    /**
     * Rows for the bulk check-in list: every member with whether they can
     * be checked in today, and the reason when they cannot (membership
     * expired, or already checked in). The page disables those checkboxes.
     */
    public List<Map<String, Object>> getBulkAttendanceRows(LocalDate today) {
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Member member : getAllMembers()) {
            boolean active = isActive(member, today);
            boolean checkedIn = isCheckedInOn(member.getId(), today);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("member", member);
            row.put("eligible", active && !checkedIn);
            row.put("reason", !active ? "Membership expired"
                    : checkedIn ? "Already checked in today" : "");
            rows.add(row);
        }
        return rows;
    }

    /**
     * Bulk check-in: mark every selected member who is active and not yet
     * checked in; skip the rest and report both counts with reasons.
     * Returns a map with "marked" (count), "skipped" (count) and
     * "skippedNames" (list of "Name (reason)" texts).
     */
    @Transactional
    public Map<String, Object> bulkCheckIn(List<Long> memberIds, LocalDate today) {
        int marked = 0;
        List<String> skippedNames = new ArrayList<>();
        if (memberIds != null) {
            for (Long memberId : memberIds) {
                Member member;
                try {
                    member = getMemberById(memberId);
                } catch (IllegalArgumentException e) {
                    skippedNames.add("Unknown member (not found)");
                    continue;
                }
                if (!isActive(member, today)) {
                    skippedNames.add(member.getName() + " (membership expired)");
                } else if (isCheckedInOn(memberId, today)) {
                    skippedNames.add(member.getName() + " (already checked in today)");
                } else {
                    jdbc.update("INSERT INTO attendance (member_id, visit_date) VALUES (?, ?)",
                            memberId, Date.valueOf(today));
                    marked++;
                }
            }
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("marked", marked);
        result.put("skipped", skippedNames.size());
        result.put("skippedNames", skippedNames);
        return result;
    }

    /**
     * Attendance calendar for one month: a list of weeks, each week a
     * list of 7 day cells. Each cell has "day" (day number, empty for
     * padding cells), "present" and "today" flags for highlighting.
     * Weeks start on Monday.
     */
    public List<List<Map<String, Object>>> getAttendanceCalendar(Long memberId,
                                                                   java.time.YearMonth month,
                                                                   LocalDate today) {
        java.util.Set<LocalDate> presentDays = new java.util.HashSet<>();
        for (Attendance a : getAttendanceOfMember(memberId)) {
            if (java.time.YearMonth.from(a.getVisitDate()).equals(month)) {
                presentDays.add(a.getVisitDate());
            }
        }
        List<List<Map<String, Object>>> weeks = new ArrayList<>();
        LocalDate firstDay = month.atDay(1);
        int leadingBlanks = firstDay.getDayOfWeek().getValue() - 1; // Monday = 1
        List<Map<String, Object>> week = new ArrayList<>();
        for (int i = 0; i < leadingBlanks; i++) {
            week.add(calendarCell(null, false, false));
        }
        for (int day = 1; day <= month.lengthOfMonth(); day++) {
            LocalDate date = month.atDay(day);
            week.add(calendarCell(day, presentDays.contains(date), date.equals(today)));
            if (week.size() == 7) {
                weeks.add(week);
                week = new ArrayList<>();
            }
        }
        if (!week.isEmpty()) {
            while (week.size() < 7) week.add(calendarCell(null, false, false));
            weeks.add(week);
        }
        return weeks;
    }

    private Map<String, Object> calendarCell(Integer day, boolean present, boolean today) {
        Map<String, Object> cell = new LinkedHashMap<>();
        cell.put("day", day);
        cell.put("present", present);
        cell.put("today", today);
        return cell;
    }

    // ============================== DASHBOARD ==============================
    public long countPlans()    { return count("SELECT COUNT(*) FROM plans"); }
    public long countMembers()  { return count("SELECT COUNT(*) FROM members"); }
    public long countRenewals() { return count("SELECT COUNT(*) FROM renewals"); }
    public long countAttendance() { return count("SELECT COUNT(*) FROM attendance"); }
    public long countWorkouts() { return count("SELECT COUNT(*) FROM workouts"); }

    public long countActiveMembers(LocalDate today) {
        Long n = jdbc.queryForObject(
                "SELECT COUNT(*) FROM members WHERE valid_until >= ?",
                Long.class, Date.valueOf(today));
        return n == null ? 0 : n;
    }

    public long countExpiredMembers(LocalDate today) {
        return countMembers() - countActiveMembers(today);
    }

    /** Stand-out feature 1: members whose membership ends within 7 days. */
    public List<Member> getMembersExpiringThisWeek(LocalDate today) {
        return jdbc.query(
                "SELECT * FROM members WHERE valid_until >= ? AND valid_until <= ? ORDER BY valid_until",
                memberMapper, Date.valueOf(today), Date.valueOf(today.plusDays(7)));
    }

    /** Stand-out feature 3: number of check-ins in the current month. */
    public long countAttendanceThisMonth(LocalDate today) {
        LocalDate firstDay = today.withDayOfMonth(1);
        LocalDate firstDayNextMonth = firstDay.plusMonths(1);
        Long n = jdbc.queryForObject(
                "SELECT COUNT(*) FROM attendance WHERE visit_date >= ? AND visit_date < ?",
                Long.class, Date.valueOf(firstDay), Date.valueOf(firstDayNextMonth));
        return n == null ? 0 : n;
    }

    public long countAttendanceToday(LocalDate today) {
        Long n = jdbc.queryForObject(
                "SELECT COUNT(*) FROM attendance WHERE visit_date = ?",
                Long.class, Date.valueOf(today));
        return n == null ? 0 : n;
    }


    // ==================== FILTERS, CHARTS, EXPORT ====================
    /**
     * Members list with search text AND a status filter tab:
     * all / active / expired / expiring (ends within 7 days).
     */
    public List<Member> filterMembers(String keyword, String filter, LocalDate today) {
        List<Member> result = new ArrayList<>();
        for (Member member : searchMembers(keyword)) {
            boolean active = isActive(member, today);
            boolean expiring = active && !member.getValidUntil().isAfter(today.plusDays(7));
            if ("active".equals(filter) && !active) continue;
            if ("expired".equals(filter) && active) continue;
            if ("expiring".equals(filter) && !expiring) continue;
            result.add(member);
        }
        return result;
    }

    public long countExpiringSoon(LocalDate today) {
        return getMembersExpiringThisWeek(today).size();
    }

    /** Members who checked in today, in check-in order. */
    public List<Attendance> getTodayCheckIns(LocalDate today) {
        return jdbc.query(
                "SELECT a.*, m.name AS member_name FROM attendance a " +
                "JOIN members m ON m.id = a.member_id WHERE a.visit_date = ? ORDER BY a.id",
                attendanceMapper, Date.valueOf(today));
    }

    /** Most recent workouts across all members (dashboard list). */
    public List<Workout> getRecentWorkouts(int limit) {
        List<Workout> all = getAllWorkouts();
        return all.subList(0, Math.min(limit, all.size()));
    }

    /** Plans with how many renewals used each plan (popularity). */
    public List<Plan> getPlansWithPopularity() {
        List<Plan> plans = getAllPlans();
        for (Plan plan : plans) {
            Long n = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM renewals WHERE plan_name = ?",
                    Long.class, plan.getName());
            plan.setRenewalCount(n == null ? 0 : n);
        }
        return plans;
    }

    /** Plan popularity bars for the dashboard: label, value, percent of the biggest. */
    public List<Map<String, Object>> getPlanPopularity() {
        List<Plan> plans = getPlansWithPopularity();
        long max = plans.stream().mapToLong(Plan::getRenewalCount).max().orElse(0);
        List<Map<String, Object>> bars = new ArrayList<>();
        for (Plan plan : plans) {
            Map<String, Object> bar = new LinkedHashMap<>();
            bar.put("label", plan.getName());
            bar.put("value", plan.getRenewalCount());
            bar.put("percent", max == 0 ? 0 : Math.round(100.0 * plan.getRenewalCount() / max));
            bars.add(bar);
        }
        return bars;
    }

    /**
     * Check-ins per month for the last 6 months (dashboard bar chart).
     * Each bar has a month label, the count, and a height percent.
     */
    public List<Map<String, Object>> getAttendanceLastSixMonths(LocalDate today) {
        List<Map<String, Object>> bars = new ArrayList<>();
        long max = 0;
        List<Long> counts = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            LocalDate firstDay = today.withDayOfMonth(1).minusMonths(i);
            Long n = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM attendance WHERE visit_date >= ? AND visit_date < ?",
                    Long.class, Date.valueOf(firstDay), Date.valueOf(firstDay.plusMonths(1)));
            counts.add(n == null ? 0 : n);
            max = Math.max(max, counts.get(counts.size() - 1));
        }
        for (int i = 5; i >= 0; i--) {
            LocalDate firstDay = today.withDayOfMonth(1).minusMonths(i);
            long value = counts.get(5 - i);
            Map<String, Object> bar = new LinkedHashMap<>();
            bar.put("label", firstDay.getMonth().getDisplayName(TextStyle.SHORT, Locale.ENGLISH));
            bar.put("value", value);
            bar.put("percent", max == 0 ? 0 : Math.round(100.0 * value / max));
            bars.add(bar);
        }
        return bars;
    }

    /** Workout minutes per day for the last 7 days (workouts page chart). */
    public List<Map<String, Object>> getWeeklyWorkoutMinutes(LocalDate today) {
        List<Map<String, Object>> bars = new ArrayList<>();
        List<Long> values = new ArrayList<>();
        long max = 0;
        for (int i = 6; i >= 0; i--) {
            LocalDate day = today.minusDays(i);
            Long n = jdbc.queryForObject(
                    "SELECT COALESCE(SUM(minutes), 0) FROM workouts WHERE workout_date = ?",
                    Long.class, Date.valueOf(day));
            values.add(n == null ? 0 : n);
            max = Math.max(max, values.get(values.size() - 1));
        }
        for (int i = 6; i >= 0; i--) {
            LocalDate day = today.minusDays(i);
            long value = values.get(6 - i);
            Map<String, Object> bar = new LinkedHashMap<>();
            bar.put("label", day.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.ENGLISH));
            bar.put("value", value);
            bar.put("percent", max == 0 ? 0 : Math.round(100.0 * value / max));
            bars.add(bar);
        }
        return bars;
    }

    /** How often each activity was logged, with total minutes. */
    public List<Map<String, Object>> getActivityBreakdown() {
        List<Map<String, Object>> rows = jdbc.query(
                "SELECT activity, COUNT(*) AS sessions, SUM(minutes) AS minutes " +
                "FROM workouts GROUP BY activity ORDER BY sessions DESC, activity",
                (rs, rowNum) -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("label", rs.getString("activity"));
                    row.put("value", rs.getLong("sessions"));
                    row.put("minutes", rs.getLong("minutes"));
                    return row;
                });
        long max = rows.stream().mapToLong(r -> (Long) r.get("value")).max().orElse(0);
        for (Map<String, Object> row : rows) {
            long value = (Long) row.get("value");
            row.put("percent", max == 0 ? 0 : Math.round(100.0 * value / max));
        }
        return rows;
    }

    /** Check-ins this month for every member (attendance page summary). */
    public List<Map<String, Object>> getAttendancePerMemberThisMonth(LocalDate today) {
        LocalDate firstDay = today.withDayOfMonth(1);
        return jdbc.query(
                "SELECT m.id, m.name, COUNT(a.id) AS visits FROM members m " +
                "LEFT JOIN attendance a ON a.member_id = m.id " +
                "AND a.visit_date >= ? AND a.visit_date < ? " +
                "GROUP BY m.id, m.name ORDER BY visits DESC, m.name",
                (rs, rowNum) -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("memberId", rs.getLong("id"));
                    row.put("memberName", rs.getString("name"));
                    row.put("visits", rs.getLong("visits"));
                    return row;
                },
                Date.valueOf(firstDay), Date.valueOf(firstDay.plusMonths(1)));
    }

    /**
     * Summary numbers for the member details page: attendance this month,
     * total workout minutes, weight change, last visit, visit streak
     * (consecutive days ending today or yesterday) and member since.
     */
    public Map<String, Object> getMemberStats(Long memberId, LocalDate today) {
        Map<String, Object> stats = new LinkedHashMap<>();
        List<Attendance> visits = getAttendanceOfMember(memberId); // newest first
        List<Workout> workouts = getWorkoutsOfMemberOldestFirst(memberId);
        List<Renewal> renewals = getRenewalsOfMember(memberId); // newest first

        long visitsThisMonth = visits.stream()
                .filter(a -> a.getVisitDate().getYear() == today.getYear()
                        && a.getVisitDate().getMonth() == today.getMonth())
                .count();
        stats.put("attendanceThisMonth", visitsThisMonth);
        stats.put("totalVisits", visits.size());
        stats.put("totalWorkoutMinutes", workouts.stream().mapToInt(Workout::getMinutes).sum());
        stats.put("workoutCount", workouts.size());
        stats.put("lastVisit", visits.isEmpty() ? null : visits.get(0).getVisitDate());
        stats.put("memberSince", renewals.isEmpty() ? null
                : renewals.get(renewals.size() - 1).getStartDate());
        if (workouts.isEmpty()) {
            stats.put("latestWeight", null);
            stats.put("weightChange", null);
        } else {
            double first = workouts.get(0).getWeight();
            double latest = workouts.get(workouts.size() - 1).getWeight();
            stats.put("latestWeight", latest);
            stats.put("weightChange", Math.round((latest - first) * 10) / 10.0);
        }
        // Streak: count back day by day from today (or yesterday)
        int streak = 0;
        LocalDate day = today;
        java.util.Set<LocalDate> visitDays = new java.util.HashSet<>();
        for (Attendance a : visits) visitDays.add(a.getVisitDate());
        if (!visitDays.contains(day)) day = day.minusDays(1);
        while (visitDays.contains(day)) { streak++; day = day.minusDays(1); }
        stats.put("streak", streak);
        stats.putAll(CalorieService.summary(workouts, today));
        return stats;
    }

    /** Total workout minutes logged in the last 7 days (dashboard context). */
    public long getWorkoutMinutesThisWeek(LocalDate today) {
        Long n = jdbc.queryForObject(
                "SELECT COALESCE(SUM(minutes), 0) FROM workouts WHERE workout_date > ? AND workout_date <= ?",
                Long.class, Date.valueOf(today.minusDays(7)), Date.valueOf(today));
        return n == null ? 0 : n;
    }

    // ---------- CSV export (download as a spreadsheet file) ----------
    public String buildMembersCsv(LocalDate today) {
        StringBuilder csv = new StringBuilder("Member ID,Name,Email,Valid Until,Status,Days Left\n");
        for (Member m : getAllMembers()) {
            csv.append(m.getId()).append(',')
               .append(csvCell(m.getName())).append(',')
               .append(csvCell(m.getEmail())).append(',')
               .append(m.getValidUntil() == null ? "" : m.getValidUntil()).append(',')
               .append(isActive(m, today) ? "ACTIVE" : "EXPIRED").append(',')
               .append(m.getValidUntil() == null ? "" : m.getDaysLeft()).append('\n');
        }
        return csv.toString();
    }

    public String buildAttendanceCsv() {
        StringBuilder csv = new StringBuilder("Attendance ID,Member ID,Member Name,Visit Date\n");
        for (Attendance a : getAllAttendance()) {
            csv.append(a.getId()).append(',')
               .append(a.getMemberId()).append(',')
               .append(csvCell(a.getMemberName())).append(',')
               .append(a.getVisitDate()).append('\n');
        }
        return csv.toString();
    }

    /** Wrap a CSV cell in quotes when it contains a comma or quote. */
    private String csvCell(String value) {
        if (value == null) return "";
        if (value.contains(",") || value.contains("\"") || value.contains("\n")) {
            return "\"" + value.replace("\"", "\"\"") + "\"";
        }
        return value;
    }

    private long count(String sql) {
        Long n = jdbc.queryForObject(sql, Long.class);
        return n == null ? 0 : n;
    }
}
