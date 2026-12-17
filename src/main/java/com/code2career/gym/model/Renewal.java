package com.code2career.gym.model;

/** One renewal record: which plan, fee paid and the period covered. */
public class Renewal {
    private Long id;
    private Long memberId;
    private String memberName;
    private String planName;
    private double fee;
    private java.time.LocalDate startDate;
    private java.time.LocalDate endDate;

    public Renewal() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getMemberId() { return memberId; }
    public void setMemberId(Long memberId) { this.memberId = memberId; }
    public String getMemberName() { return memberName; }
    public void setMemberName(String memberName) { this.memberName = memberName; }
    public String getPlanName() { return planName; }
    public void setPlanName(String planName) { this.planName = planName; }
    public double getFee() { return fee; }
    public void setFee(double fee) { this.fee = fee; }
    public java.time.LocalDate getStartDate() { return startDate; }
    public void setStartDate(java.time.LocalDate startDate) { this.startDate = startDate; }
    public java.time.LocalDate getEndDate() { return endDate; }
    public void setEndDate(java.time.LocalDate endDate) { this.endDate = endDate; }
}
