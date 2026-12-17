package com.code2career.gym.service;

import com.code2career.gym.model.DietPlan;
import com.code2career.gym.model.MemberDiet;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;

import java.sql.Date;
import java.time.LocalDate;
import java.util.List;

/**
 * Diet plans (Phase 2): list/add diet plans, assign a plan to a member,
 * and find a member's current diet (the latest assignment).
 * Diet plans are general guidance only, not medical advice - the pages
 * show that disclaimer.
 */
@Service
public class DietService {

    private final JdbcTemplate jdbc;
    private final GymService gymService;

    public DietService(JdbcTemplate jdbc, GymService gymService) {
        this.jdbc = jdbc;
        this.gymService = gymService;
    }

    private final RowMapper<DietPlan> dietPlanMapper = (rs, rowNum) -> {
        DietPlan d = new DietPlan();
        d.setId(rs.getLong("id"));
        d.setName(rs.getString("name"));
        d.setGoal(rs.getString("goal"));
        d.setCalories(rs.getInt("calories"));
        d.setBreakfast(rs.getString("breakfast"));
        d.setLunch(rs.getString("lunch"));
        d.setDinner(rs.getString("dinner"));
        d.setSnacks(rs.getString("snacks"));
        try { d.setBreakfastKcal(rs.getInt("breakfast_kcal")); d.setLunchKcal(rs.getInt("lunch_kcal"));
              d.setDinnerKcal(rs.getInt("dinner_kcal")); d.setSnacksKcal(rs.getInt("snacks_kcal"));
        } catch (java.sql.SQLException ignored) { /* pre-migration row: fallback split */ }
        return d;
    };

    private final RowMapper<MemberDiet> memberDietMapper = (rs, rowNum) -> {
        MemberDiet md = new MemberDiet();
        md.setId(rs.getLong("id"));
        md.setMemberId(rs.getLong("member_id"));
        md.setDietPlanId(rs.getLong("diet_plan_id"));
        md.setAssignedDate(rs.getDate("assigned_date").toLocalDate());
        md.setAssignedBy(rs.getString("assigned_by"));
        md.setMemberName(rs.getString("member_name"));
        md.setDietPlanName(rs.getString("diet_plan_name"));
        md.setGoal(rs.getString("goal"));
        md.setCalories(rs.getInt("calories"));
        return md;
    };

    private static final String ASSIGNMENT_SELECT =
            "SELECT md.*, m.name AS member_name, d.name AS diet_plan_name, "
            + "d.goal AS goal, d.calories AS calories "
            + "FROM member_diets md "
            + "JOIN members m ON m.id = md.member_id "
            + "JOIN diet_plans d ON d.id = md.diet_plan_id ";

    public List<DietPlan> getAllDietPlans() {
        return jdbc.query("SELECT * FROM diet_plans ORDER BY calories", dietPlanMapper);
    }

    public DietPlan getDietPlanById(Long id) {
        List<DietPlan> list = jdbc.query(
                "SELECT * FROM diet_plans WHERE id = ?", dietPlanMapper, id);
        if (list.isEmpty()) throw new IllegalArgumentException("Diet plan not found.");
        return list.get(0);
    }

    public void addDietPlan(DietPlan plan) {
        if (plan.getName() == null || plan.getName().isBlank())
            throw new IllegalArgumentException("Diet plan name is required.");
        if (plan.getGoal() == null || plan.getGoal().isBlank())
            throw new IllegalArgumentException("Diet goal is required.");
        if (plan.getCalories() <= 0 || plan.getCalories() > 10000)
            throw new IllegalArgumentException("Calories must be between 1 and 10000 per day.");
        if (isBlank(plan.getBreakfast()) || isBlank(plan.getLunch()) || isBlank(plan.getDinner()))
            throw new IllegalArgumentException("Breakfast, lunch and dinner are required.");
        jdbc.update("INSERT INTO diet_plans (name, goal, calories, breakfast, lunch, dinner, snacks, breakfast_kcal, lunch_kcal, dinner_kcal, snacks_kcal) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                plan.getName().trim(), plan.getGoal().trim(), plan.getCalories(),
                plan.getBreakfast().trim(), plan.getLunch().trim(), plan.getDinner().trim(),
                isBlank(plan.getSnacks()) ? null : plan.getSnacks().trim(),
                plan.getBreakfastKcal(), plan.getLunchKcal(), plan.getDinnerKcal(), plan.getSnacksKcal());
    }

    /** Assign a diet plan to a member (admin or trainer action). */
    public void assignDiet(Long memberId, Long dietPlanId, String assignedBy, LocalDate today) {
        gymService.getMemberById(memberId);   // member must exist
        getDietPlanById(dietPlanId);          // diet plan must exist
        jdbc.update("INSERT INTO member_diets (member_id, diet_plan_id, assigned_date, assigned_by) "
                        + "VALUES (?, ?, ?, ?)",
                memberId, dietPlanId, Date.valueOf(today), assignedBy);
    }

    /** The member's current diet plan, or null when none is assigned. */
    public DietPlan getCurrentDietPlan(Long memberId) {
        List<DietPlan> list = jdbc.query(
                "SELECT d.* FROM member_diets md "
                        + "JOIN diet_plans d ON d.id = md.diet_plan_id "
                        + "WHERE md.member_id = ? ORDER BY md.assigned_date DESC, md.id DESC",
                dietPlanMapper, memberId);
        return list.isEmpty() ? null : list.get(0);
    }

    /** The member's latest assignment row (with date and assigned-by). */
    public MemberDiet getCurrentAssignment(Long memberId) {
        List<MemberDiet> list = jdbc.query(
                ASSIGNMENT_SELECT + "WHERE md.member_id = ? "
                        + "ORDER BY md.assigned_date DESC, md.id DESC",
                memberDietMapper, memberId);
        return list.isEmpty() ? null : list.get(0);
    }

    /** Recent assignments across all members (diet plans page). */
    public List<MemberDiet> getRecentAssignments(int limit) {
        List<MemberDiet> all = jdbc.query(
                ASSIGNMENT_SELECT + "ORDER BY md.assigned_date DESC, md.id DESC",
                memberDietMapper);
        return all.subList(0, Math.min(limit, all.size()));
    }

    public long countDietPlans() {
        Long n = jdbc.queryForObject("SELECT COUNT(*) FROM diet_plans", Long.class);
        return n == null ? 0 : n;
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
