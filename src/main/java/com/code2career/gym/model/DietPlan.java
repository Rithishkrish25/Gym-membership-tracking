package com.code2career.gym.model;

/** One diet plan: goal, daily calories and the four meals of the day. */
public class DietPlan {
    private Long id;
    private String name;
    private String goal;
    private int calories;
    private String breakfast;
    private String lunch;
    private String dinner;
    private String snacks;
    private int breakfastKcal;
    private int lunchKcal;
    private int dinnerKcal;
    private int snacksKcal;

    public DietPlan() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getGoal() { return goal; }
    public void setGoal(String goal) { this.goal = goal; }
    public int getCalories() { return calories; }
    public void setCalories(int calories) { this.calories = calories; }
    public String getBreakfast() { return breakfast; }
    public void setBreakfast(String breakfast) { this.breakfast = breakfast; }
    public String getLunch() { return lunch; }
    public void setLunch(String lunch) { this.lunch = lunch; }
    public String getDinner() { return dinner; }
    public void setDinner(String dinner) { this.dinner = dinner; }
    public String getSnacks() { return snacks; }
    // Per-meal kcal; fallback split 25/35/30/10 of daily when not stored.
    public int getBreakfastKcal() { return breakfastKcal > 0 ? breakfastKcal : Math.round(calories * 0.25f); }
    public void setBreakfastKcal(int v) { this.breakfastKcal = v; }
    public int getLunchKcal() { return lunchKcal > 0 ? lunchKcal : Math.round(calories * 0.35f); }
    public void setLunchKcal(int v) { this.lunchKcal = v; }
    public int getDinnerKcal() { return dinnerKcal > 0 ? dinnerKcal : Math.round(calories * 0.30f); }
    public void setDinnerKcal(int v) { this.dinnerKcal = v; }
    public int getSnacksKcal() { return snacksKcal > 0 ? snacksKcal
            : Math.max(0, calories - getBreakfastKcal() - getLunchKcal() - getDinnerKcal()); }
    public void setSnacksKcal(int v) { this.snacksKcal = v; }
    public void setSnacks(String snacks) { this.snacks = snacks; }
}
