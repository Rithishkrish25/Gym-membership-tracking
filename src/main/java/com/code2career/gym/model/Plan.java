package com.code2career.gym.model;

/** Membership plan offered by the gym (for example Monthly, 30 days). */
public class Plan {
    private Long id;
    private String name;
    private int days;
    private double fee;
    private long renewalCount; // how many renewals used this plan (for popularity)

    public Plan() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public int getDays() { return days; }
    public void setDays(int days) { this.days = days; }
    public double getFee() { return fee; }
    public void setFee(double fee) { this.fee = fee; }
    public long getRenewalCount() { return renewalCount; }
    public void setRenewalCount(long renewalCount) { this.renewalCount = renewalCount; }

    /** Fee per day, shown on the pricing cards. */
    public double getFeePerDay() { return days == 0 ? 0 : fee / days; }
}
