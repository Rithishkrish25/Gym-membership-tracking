package com.code2career.gym.model;

/** One workout log entry with body weight recorded that day. */
public class Workout {
    private Long id;
    private Long memberId;
    private String memberName;
    private java.time.LocalDate workoutDate;
    private String activity;
    private int minutes;
    private double weight;

    public Workout() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getMemberId() { return memberId; }
    public void setMemberId(Long memberId) { this.memberId = memberId; }
    public String getMemberName() { return memberName; }
    public void setMemberName(String memberName) { this.memberName = memberName; }
    public java.time.LocalDate getWorkoutDate() { return workoutDate; }
    public void setWorkoutDate(java.time.LocalDate workoutDate) { this.workoutDate = workoutDate; }
    public String getActivity() { return activity; }
    public void setActivity(String activity) { this.activity = activity; }
    public int getMinutes() { return minutes; }
    public void setMinutes(int minutes) { this.minutes = minutes; }
    public double getWeight() { return weight; }
    /** Estimated kcal burned (MET formula), computed, not stored. */
    public long getCaloriesBurned() {
        return com.code2career.gym.service.CalorieService.estimateKcal(activity, minutes, weight);
    }
    public void setWeight(double weight) { this.weight = weight; }
}
