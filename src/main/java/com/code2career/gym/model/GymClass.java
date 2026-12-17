package com.code2career.gym.model;

/**
 * One weekly group class (classes table), e.g. Yoga on Monday 06:00.
 * dayOfWeek stores MONDAY..SUNDAY, startTime stores "HH:mm" text.
 * The booked/seatsLeft/nextDate fields are filled in by the service
 * for the class's next occurrence; they are not stored columns.
 */
public class GymClass {
    private Long id;
    private String name;
    private Long trainerId;
    private String trainer;
    private String dayOfWeek;
    private String startTime;
    private int capacity;
    private long booked;
    private java.time.LocalDate nextDate;

    public GymClass() { }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Long getTrainerId() { return trainerId; }
    public void setTrainerId(Long trainerId) { this.trainerId = trainerId; }
    public String getTrainer() { return trainer; }
    public void setTrainer(String trainer) { this.trainer = trainer; }
    public String getDayOfWeek() { return dayOfWeek; }
    public void setDayOfWeek(String dayOfWeek) { this.dayOfWeek = dayOfWeek; }
    public String getStartTime() { return startTime; }
    public void setStartTime(String startTime) { this.startTime = startTime; }
    public int getCapacity() { return capacity; }
    public void setCapacity(int capacity) { this.capacity = capacity; }
    public long getBooked() { return booked; }
    public void setBooked(long booked) { this.booked = booked; }
    public java.time.LocalDate getNextDate() { return nextDate; }
    public void setNextDate(java.time.LocalDate nextDate) { this.nextDate = nextDate; }

    /** Seats still open for the next occurrence (never negative). */
    public long getSeatsLeft() { return Math.max(0, capacity - booked); }
    public boolean isFull() { return seatsLeft() <= 0; }
    private long seatsLeft() { return capacity - booked; }

    /** "Monday" style label for the stored MONDAY value. */
    public String getDayLabel() {
        if (dayOfWeek == null || dayOfWeek.isBlank()) return "";
        return dayOfWeek.charAt(0) + dayOfWeek.substring(1).toLowerCase();
    }
}
