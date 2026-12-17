package com.code2career.gym.model;

/** One gym visit (check-in) of a member on a date. */
public class Attendance {
    private Long id;
    private Long memberId;
    private String memberName;
    private java.time.LocalDate visitDate;

    public Attendance() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getMemberId() { return memberId; }
    public void setMemberId(Long memberId) { this.memberId = memberId; }
    public String getMemberName() { return memberName; }
    public void setMemberName(String memberName) { this.memberName = memberName; }
    public java.time.LocalDate getVisitDate() { return visitDate; }
    public void setVisitDate(java.time.LocalDate visitDate) { this.visitDate = visitDate; }
}
