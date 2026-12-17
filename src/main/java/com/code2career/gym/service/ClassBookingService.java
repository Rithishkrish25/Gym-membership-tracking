package com.code2career.gym.service;

import com.code2career.gym.model.GymClass;
import com.code2career.gym.model.Member;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;

import java.sql.Date;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Weekly class schedule and bookings (classes + class_bookings tables).
 *
 * Rules enforced here, each with a clear message for the page:
 *  - only ACTIVE members can book (same rule as check-in)
 *  - the booking date must be the class's weekday and not in the past
 *  - a class date cannot be booked beyond its capacity
 *  - one booking per member per class per date (also a UNIQUE rule)
 *  - a member can cancel only their own booking; staff can cancel any
 */
@Service
public class ClassBookingService {

    private final JdbcTemplate jdbc;
    private final GymService gymService;

    public ClassBookingService(JdbcTemplate jdbc, GymService gymService) {
        this.jdbc = jdbc;
        this.gymService = gymService;
    }

    private final RowMapper<GymClass> classMapper = (rs, rowNum) -> {
        GymClass c = new GymClass();
        c.setId(rs.getLong("id"));
        c.setName(rs.getString("name"));
        long trainerId = rs.getLong("trainer_id");
        c.setTrainerId(rs.wasNull() ? null : trainerId);
        c.setTrainer(rs.getString("trainer"));
        c.setDayOfWeek(rs.getString("day_of_week"));
        c.setStartTime(rs.getString("start_time"));
        c.setCapacity(rs.getInt("capacity"));
        return c;
    };

    // ============================== SCHEDULE ==============================

    /** Next date (today or later) on which this weekday falls. */
    public static LocalDate nextOccurrence(DayOfWeek day, LocalDate today) {
        int add = (day.getValue() - today.getDayOfWeek().getValue() + 7) % 7;
        return today.plusDays(add);
    }

    /** All classes, each with booked count and seats left for its next date. */
    public List<GymClass> getAllClasses(LocalDate today) {
        List<GymClass> classes = jdbc.query(
                "SELECT * FROM classes ORDER BY start_time, name", classMapper);
        for (GymClass c : classes) {
            LocalDate next = nextOccurrence(DayOfWeek.valueOf(c.getDayOfWeek()), today);
            c.setNextDate(next);
            Long booked = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM class_bookings "
                            + "WHERE class_id = ? AND booking_date = ?",
                    Long.class, c.getId(), Date.valueOf(next));
            c.setBooked(booked == null ? 0 : booked);
        }
        // Monday-first order for the schedule grid.
        classes.sort((a, b) -> {
            int byDay = Integer.compare(
                    DayOfWeek.valueOf(a.getDayOfWeek()).getValue(),
                    DayOfWeek.valueOf(b.getDayOfWeek()).getValue());
            return byDay != 0 ? byDay
                    : a.getStartTime().compareTo(b.getStartTime());
        });
        return classes;
    }

    /**
     * Schedule grouped by weekday (Monday first, only days that have a
     * class). Each row is the class plus, for a member login, whether
     * that member already booked the next occurrence (myBookingId).
     */
    public List<Map<String, Object>> getScheduleByDay(LocalDate today,
                                                      Long memberId) {
        Map<DayOfWeek, List<Map<String, Object>>> byDay = new LinkedHashMap<>();
        for (GymClass c : getAllClasses(today)) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("gymClass", c);
            row.put("myBookingId", memberId == null ? null
                    : findBookingId(c.getId(), memberId, c.getNextDate()));
            byDay.computeIfAbsent(DayOfWeek.valueOf(c.getDayOfWeek()),
                    d -> new ArrayList<>()).add(row);
        }
        List<Map<String, Object>> days = new ArrayList<>();
        for (Map.Entry<DayOfWeek, List<Map<String, Object>>> entry
                : byDay.entrySet()) {
            Map<String, Object> day = new LinkedHashMap<>();
            day.put("dayLabel", entry.getKey()
                    .getDisplayName(TextStyle.FULL, Locale.ENGLISH));
            day.put("classes", entry.getValue());
            days.add(day);
        }
        return days;
    }

    public GymClass getClassById(Long id) {
        List<GymClass> list = jdbc.query(
                "SELECT * FROM classes WHERE id = ?", classMapper, id);
        if (list.isEmpty())
            throw new IllegalArgumentException("Class not found.");
        return list.get(0);
    }

    /**
     * Add a class taught by a chosen ACTIVE trainer (admin/trainer
     * only, enforced in SecurityConfig). The trainer name is copied
     * onto the class row for display.
     */
    public Long addClass(String name, Long trainerId, String dayOfWeek,
                         String startTime, int capacity) {
        if (trainerId == null)
            throw new IllegalArgumentException("Please choose a trainer for the class.");
        List<Map<String, Object>> trainers = jdbc.query(
                "SELECT name, active FROM trainers WHERE id = ?",
                (rs, rowNum) -> Map.of("name", rs.getString("name"),
                        "active", rs.getBoolean("active")), trainerId);
        if (trainers.isEmpty())
            throw new IllegalArgumentException("Trainer not found.");
        if (!Boolean.TRUE.equals(trainers.get(0).get("active")))
            throw new IllegalArgumentException(
                    "That trainer is not active. Please choose another trainer.");
        validateClass(name, dayOfWeek, startTime, capacity);
        jdbc.update("INSERT INTO classes (name, trainer_id, trainer, day_of_week, "
                        + "start_time, capacity) VALUES (?, ?, ?, ?, ?, ?)",
                name.trim(), trainerId, trainers.get(0).get("name"),
                dayOfWeek.trim().toUpperCase(), startTime.trim(), capacity);
        return jdbc.queryForObject("SELECT MAX(id) FROM classes", Long.class);
    }

    /** Older name-based entry point: resolves the trainer by name. */
    public Long addClass(String name, String trainer, String dayOfWeek,
                         String startTime, int capacity) {
        List<Long> ids = jdbc.query(
                "SELECT id FROM trainers WHERE name = ? ORDER BY id",
                (rs, rowNum) -> rs.getLong("id"), trainer);
        if (!ids.isEmpty()) {
            return addClass(name, ids.get(0), dayOfWeek, startTime, capacity);
        }
        if (trainer == null || trainer.isBlank())
            throw new IllegalArgumentException("Trainer name is required.");
        validateClass(name, dayOfWeek, startTime, capacity);
        jdbc.update("INSERT INTO classes (name, trainer, day_of_week, "
                        + "start_time, capacity) VALUES (?, ?, ?, ?, ?)",
                name.trim(), trainer.trim(),
                dayOfWeek.trim().toUpperCase(), startTime.trim(), capacity);
        return jdbc.queryForObject("SELECT MAX(id) FROM classes", Long.class);
    }

    private void validateClass(String name, String dayOfWeek,
                               String startTime, int capacity) {
        if (name == null || name.isBlank())
            throw new IllegalArgumentException("Class name is required.");
        try {
            DayOfWeek.valueOf(dayOfWeek == null ? "" : dayOfWeek.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException(
                    "Please choose a valid day of the week.");
        }
        if (startTime == null
                || !startTime.trim().matches("([01]\\d|2[0-3]):[0-5]\\d"))
            throw new IllegalArgumentException(
                    "Start time must be in HH:mm format, for example 06:00.");
        if (capacity <= 0)
            throw new IllegalArgumentException("Capacity must be more than 0.");
    }

    // ============================== BOOKINGS ==============================

    private Long findBookingId(Long classId, Long memberId, LocalDate date) {
        List<Long> ids = jdbc.query(
                "SELECT id FROM class_bookings WHERE class_id = ? "
                        + "AND member_id = ? AND booking_date = ?",
                (rs, rowNum) -> rs.getLong("id"),
                classId, memberId, Date.valueOf(date));
        return ids.isEmpty() ? null : ids.get(0);
    }

    /**
     * Book a member into a class on a date. Rejected with a clear
     * message when the membership is expired, the date is in the past
     * or not the class's weekday, the member already booked that date,
     * or the class is full for that date.
     */
    public Long bookClass(Long classId, Long memberId, LocalDate bookingDate,
                          LocalDate today) {
        GymClass gymClass = getClassById(classId);
        Member member = gymService.getMemberById(memberId);
        if (!gymService.isActive(member, today)) {
            throw new IllegalArgumentException(
                    "Membership expired for " + member.getName()
                            + ". Please renew the plan to book a class.");
        }
        if (bookingDate == null)
            throw new IllegalArgumentException("Please choose a booking date.");
        if (bookingDate.isBefore(today))
            throw new IllegalArgumentException(
                    "Booking date cannot be in the past.");
        DayOfWeek classDay = DayOfWeek.valueOf(gymClass.getDayOfWeek());
        if (bookingDate.getDayOfWeek() != classDay) {
            throw new IllegalArgumentException(gymClass.getName()
                    + " runs on " + gymClass.getDayLabel()
                    + "s. Please pick a " + gymClass.getDayLabel() + " date.");
        }
        if (findBookingId(classId, memberId, bookingDate) != null) {
            throw new IllegalArgumentException(member.getName()
                    + " has already booked " + gymClass.getName()
                    + " for " + bookingDate + ".");
        }
        Long booked = jdbc.queryForObject(
                "SELECT COUNT(*) FROM class_bookings "
                        + "WHERE class_id = ? AND booking_date = ?",
                Long.class, classId, Date.valueOf(bookingDate));
        if (booked != null && booked >= gymClass.getCapacity()) {
            throw new IllegalArgumentException(gymClass.getName()
                    + " is full for " + bookingDate + " ("
                    + gymClass.getCapacity() + " seats). "
                    + "Please try the next week.");
        }
        jdbc.update("INSERT INTO class_bookings (class_id, member_id, "
                        + "booking_date) VALUES (?, ?, ?)",
                classId, memberId, Date.valueOf(bookingDate));
        return jdbc.queryForObject(
                "SELECT MAX(id) FROM class_bookings", Long.class);
    }

    /**
     * Cancel a booking. When memberId is not null (member login) the
     * booking must belong to that member; staff pass null and can
     * cancel any booking.
     */
    public void cancelBooking(Long bookingId, Long memberId) {
        List<Map<String, Object>> rows = jdbc.query(
                "SELECT member_id FROM class_bookings WHERE id = ?",
                (rs, rowNum) -> Map.of("memberId", rs.getLong("member_id")),
                bookingId);
        if (rows.isEmpty())
            throw new IllegalArgumentException("Booking not found.");
        if (memberId != null && !memberId.equals(rows.get(0).get("memberId")))
            throw new IllegalArgumentException(
                    "You can cancel only your own bookings.");
        jdbc.update("DELETE FROM class_bookings WHERE id = ?", bookingId);
    }

    /** Upcoming bookings of one member, soonest first. */
    public List<Map<String, Object>> getBookingsOfMember(Long memberId,
                                                         LocalDate today) {
        return jdbc.query(
                "SELECT b.id, b.booking_date, c.name AS class_name, "
                        + "c.trainer, c.day_of_week, c.start_time "
                        + "FROM class_bookings b "
                        + "JOIN classes c ON c.id = b.class_id "
                        + "WHERE b.member_id = ? AND b.booking_date >= ? "
                        + "ORDER BY b.booking_date, c.start_time",
                (rs, rowNum) -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("bookingId", rs.getLong("id"));
                    row.put("bookingDate",
                            rs.getDate("booking_date").toLocalDate());
                    row.put("className", rs.getString("class_name"));
                    row.put("trainer", rs.getString("trainer"));
                    row.put("startTime", rs.getString("start_time"));
                    return row;
                }, memberId, Date.valueOf(today));
    }

    /** All upcoming bookings (staff view), soonest first. */
    public List<Map<String, Object>> getUpcomingBookings(LocalDate today) {
        return jdbc.query(
                "SELECT b.id, b.booking_date, c.name AS class_name, "
                        + "c.start_time, m.name AS member_name "
                        + "FROM class_bookings b "
                        + "JOIN classes c ON c.id = b.class_id "
                        + "JOIN members m ON m.id = b.member_id "
                        + "WHERE b.booking_date >= ? "
                        + "ORDER BY b.booking_date, c.start_time, m.name",
                (rs, rowNum) -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("bookingId", rs.getLong("id"));
                    row.put("bookingDate",
                            rs.getDate("booking_date").toLocalDate());
                    row.put("className", rs.getString("class_name"));
                    row.put("startTime", rs.getString("start_time"));
                    row.put("memberName", rs.getString("member_name"));
                    return row;
                }, Date.valueOf(today));
    }
}
