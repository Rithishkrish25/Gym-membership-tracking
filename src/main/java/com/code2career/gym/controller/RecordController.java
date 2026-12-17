package com.code2career.gym.controller;

import com.code2career.gym.model.Workout;
import com.code2career.gym.service.GymService;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.time.LocalDate;

/**
 * Renewals, Attendance and Workouts pages.
 * Renewals page has the renew form (with live date preview) and history.
 * Attendance page has quick check-in, today's list and monthly summary.
 * Workouts page has the log form, weekly chart and activity breakdown.
 */
@Controller
public class RecordController {

    private final GymService service;

    public RecordController(GymService service) {
        this.service = service;
    }

    // ------------------------------ Renewals ------------------------------
    @GetMapping("/renewals")
    public String renewals(@RequestParam(required = false) String search,
                           @RequestParam(required = false) Long memberId,
                           Model model) {
        model.addAttribute("renewals", service.searchRenewals(search));
        model.addAttribute("members", service.getAllMembers());
        model.addAttribute("plans", service.getAllPlans());
        model.addAttribute("selectedMemberId", memberId);
        model.addAttribute("search", search);
        model.addAttribute("today", LocalDate.now());
        return "renewals";
    }

    /** Renew from the Renewals page, then show the printable receipt. */
    @PostMapping("/renewals")
    public String renew(@RequestParam Long memberId, @RequestParam Long planId,
                        RedirectAttributes flash) {
        try {
            var renewal = service.renewMembership(memberId, planId, LocalDate.now());
            flash.addFlashAttribute("success",
                    "Membership renewed for " + renewal.getMemberName()
                    + ". Valid until " + renewal.getEndDate().format(
                            java.time.format.DateTimeFormatter.ofPattern("dd MMM yyyy")) + ".");
            return "redirect:/renewals/" + renewal.getId() + "/receipt";
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
            return "redirect:/renewals";
        }
    }

    /** Print-friendly renewal receipt page. */
    @GetMapping("/renewals/{id}/receipt")
    public String receipt(@PathVariable Long id, Model model) {
        var renewal = service.getRenewalById(id);
        model.addAttribute("renewal", renewal);
        model.addAttribute("member", service.getMemberById(renewal.getMemberId()));
        model.addAttribute("today", LocalDate.now());
        return "renewal-receipt";
    }

    // ------------------------------ Attendance ------------------------------
    @GetMapping("/attendance")
    public String attendance(@RequestParam(required = false) String search, Model model) {
        LocalDate today = LocalDate.now();
        model.addAttribute("attendanceList", service.searchAttendance(search));
        model.addAttribute("members", service.getAllMembers());
        model.addAttribute("todayCheckIns", service.getTodayCheckIns(today));
        model.addAttribute("perMemberThisMonth", service.getAttendancePerMemberThisMonth(today));
        model.addAttribute("attendanceThisMonth", service.countAttendanceThisMonth(today));
        model.addAttribute("attendanceToday", service.countAttendanceToday(today));
        model.addAttribute("search", search);
        model.addAttribute("today", today);
        // Phase 2: bulk check-in list (expired / already-in are disabled)
        model.addAttribute("bulkRows", service.getBulkAttendanceRows(today));
        return "attendance";
    }

    /** Check in directly from the Attendance page. */
    @PostMapping("/attendance/checkin")
    public String checkInFromAttendance(@RequestParam Long memberId, RedirectAttributes flash) {
        try {
            service.checkIn(memberId, LocalDate.now());
            flash.addFlashAttribute("success", "Checked in successfully for today.");
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/attendance";
    }

    /** Check in by typed member code (GYM-0001) from the member card. */
    @PostMapping("/attendance/checkin-code")
    public String checkInByCode(@RequestParam String memberCode,
                                RedirectAttributes flash) {
        try {
            var member = service.checkInByCode(memberCode, LocalDate.now());
            flash.addFlashAttribute("success",
                    "Checked in " + member.getName() + " ("
                            + GymService.memberCode(member.getId())
                            + ") for today.");
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/attendance";
    }

    /**
     * Bulk check-in: tick many members and mark them all present.
     * Expired or already-checked-in members are skipped and reported.
     */
    @PostMapping("/attendance/bulk")
    public String bulkCheckIn(@RequestParam(required = false) java.util.List<Long> memberIds,
                              RedirectAttributes flash) {
        var result = service.bulkCheckIn(memberIds, LocalDate.now());
        int marked = (Integer) result.get("marked");
        int skipped = (Integer) result.get("skipped");
        flash.addFlashAttribute("success",
                "Bulk check-in done: " + marked + " marked present, "
                + skipped + " skipped.");
        if (skipped > 0) {
            @SuppressWarnings("unchecked")
            java.util.List<String> skippedNames =
                    (java.util.List<String>) result.get("skippedNames");
            flash.addFlashAttribute("warning",
                    "Skipped: " + String.join("; ", skippedNames) + ".");
        }
        return "redirect:/attendance";
    }

    /** Download all attendance records as a CSV file. */
    @GetMapping(value = "/attendance/export.csv", produces = "text/csv")
    @ResponseBody
    public org.springframework.http.ResponseEntity<String> exportAttendance() {
        return MemberController.csvDownload("attendance.csv", service.buildAttendanceCsv());
    }

    // ------------------------------ Workouts ------------------------------
    @GetMapping("/workouts")
    public String workouts(@RequestParam(required = false) String search, Model model) {
        LocalDate today = LocalDate.now();
        model.addAttribute("workouts", service.searchWorkouts(search));
        model.addAttribute("members", service.getAllMembers());
        model.addAttribute("weeklyChart", service.getWeeklyWorkoutMinutes(today));
        model.addAttribute("activityBreakdown", service.getActivityBreakdown());
        model.addAttribute("workoutMinutesThisWeek", service.getWorkoutMinutesThisWeek(today));
        model.addAttribute("caloriesWeek",
                com.code2career.gym.service.CalorieService.summary(service.getAllWorkouts(), today).get("caloriesWeek"));
        model.addAttribute("search", search);
        model.addAttribute("today", today);
        return "workouts";
    }

    /** Log a workout directly from the Workouts page. */
    @PostMapping("/workouts")
    public String addWorkout(@RequestParam Long memberId,
                             @RequestParam String activity,
                             @RequestParam String workoutDate,
                             @RequestParam int minutes,
                             @RequestParam double weight,
                             RedirectAttributes flash) {
        try {
            Workout workout = new Workout();
            workout.setMemberId(memberId);
            workout.setActivity(activity);
            workout.setWorkoutDate(LocalDate.parse(workoutDate));
            workout.setMinutes(minutes);
            workout.setWeight(weight);
            service.addWorkout(workout, LocalDate.now());
            flash.addFlashAttribute("success", "Workout logged — approx "
                    + workout.getCaloriesBurned() + " kcal burned (estimate).");
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/workouts";
    }
}
