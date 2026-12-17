package com.code2career.gym.model;

import java.time.LocalDate;

/**
 * One diet assignment: which diet plan was given to which member,
 * on which date and by whom. The latest assignment is the current diet.
 * The joined fields (memberName, dietPlanName, goal, calories) are
 * filled by SQL JOINs for display on pages.
 */
public class MemberDiet {
    private Long id;
    private Long memberId;
    private Long dietPlanId;
    private LocalDate assignedDate;
    private String assignedBy;
    private String memberName;
    private String dietPlanName;
    private String goal;
    private int calories;

    public MemberDiet() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getMemberId() { return memberId; }
    public void setMemberId(Long memberId) { this.memberId = memberId; }
    public Long getDietPlanId() { return dietPlanId; }
    public void setDietPlanId(Long dietPlanId) { this.dietPlanId = dietPlanId; }
    public LocalDate getAssignedDate() { return assignedDate; }
    public void setAssignedDate(LocalDate assignedDate) { this.assignedDate = assignedDate; }
    public String getAssignedBy() { return assignedBy; }
    public void setAssignedBy(String assignedBy) { this.assignedBy = assignedBy; }
    public String getMemberName() { return memberName; }
    public void setMemberName(String memberName) { this.memberName = memberName; }
    public String getDietPlanName() { return dietPlanName; }
    public void setDietPlanName(String dietPlanName) { this.dietPlanName = dietPlanName; }
    public String getGoal() { return goal; }
    public void setGoal(String goal) { this.goal = goal; }
    public int getCalories() { return calories; }
    public void setCalories(int calories) { this.calories = calories; }
}
