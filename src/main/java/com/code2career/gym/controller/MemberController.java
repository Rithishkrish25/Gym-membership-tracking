package com.code2career.gym.controller;

import com.code2career.gym.model.Member;
import com.code2career.gym.model.Workout;
import com.code2career.gym.service.DietService;
import com.code2career.gym.service.GymService;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.time.LocalDate;
import java.util.List;

/**
 * Members module: list with search, add/edit forms, member details page
 * with Renew / Check in / Log workout actions and full history.
 */
@Controller
public class MemberController {

    private final GymService service;
    private final DietService dietService;

    public MemberController(GymService service, DietService dietService) {
        this.service = service;
        this.dietService = dietService;
    }

    @GetMapping("/members")
    public String list(@RequestParam(required = false) String search,
                       @RequestParam(required = false, defaultValue = "all") String filter,
                       Model model) {
        LocalDate today = LocalDate.now();
        model.addAttribute("members", service.filterMembers(search, filter, today));
        model.addAttribute("search", search);
        model.addAttribute("filter", filter);
        model.addAttribute("allCount", service.countMembers());
        model.addAttribute("activeCount", service.countActiveMembers(today));
        model.addAttribute("expiredCount", service.countExpiredMembers(today));
        model.addAttribute("expiringCount", service.countExpiringSoon(today));
        return "members";
    }

    /** Download all members as a CSV file (opens in Excel). */
    @GetMapping(value = "/members/export.csv", produces = "text/csv")
    @org.springframework.web.bind.annotation.ResponseBody
    public org.springframework.http.ResponseEntity<String> exportMembers() {
        return csvDownload("members.csv", service.buildMembersCsv(LocalDate.now()));
    }

    static org.springframework.http.ResponseEntity<String> csvDownload(String filename, String body) {
        return org.springframework.http.ResponseEntity.ok()
                .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=" + filename)
                .contentType(org.springframework.http.MediaType.parseMediaType("text/csv"))
                .body(body);
    }

    @GetMapping("/members/new")
    public String newForm(Model model) {
        model.addAttribute("member", new Member());
        return "member-form";
    }

    /**
     * Register a member and create their MEMBER login in one transaction
     * (username = email; password from the form, or member123 by default).
     */
    @PostMapping("/members")
    public String add(@ModelAttribute Member member,
                      @RequestParam(required = false) String loginPassword,
                      Model model, RedirectAttributes flash) {
        try {
            Long id = service.registerMember(member, loginPassword);
            flash.addFlashAttribute("success",
                    "Member registered with login " + member.getEmail().trim().toLowerCase()
                    + ". Now choose a plan and renew to activate the membership.");
            return "redirect:/members/" + id;
        } catch (IllegalArgumentException e) {
            model.addAttribute("error", e.getMessage());
            model.addAttribute("member", member);
            return "member-form";
        }
    }

    @GetMapping("/members/{id}/edit")
    public String editForm(@PathVariable Long id, Model model) {
        model.addAttribute("member", service.getMemberById(id));
        return "member-form";
    }

    @PostMapping("/members/{id}")
    public String update(@PathVariable Long id, @ModelAttribute Member member,
                         Model model, RedirectAttributes flash) {
        member.setId(id);
        try {
            service.updateMember(member);
            flash.addFlashAttribute("success", "Member updated successfully.");
            return "redirect:/members/" + id;
        } catch (IllegalArgumentException e) {
            model.addAttribute("error", e.getMessage());
            model.addAttribute("member", member);
            return "member-form";
        }
    }

    /** Details page: record, action buttons, history and weight chart. */
    @GetMapping("/members/{id}")
    public String details(@PathVariable Long id, Model model) {
        Member member = service.getMemberById(id);
        model.addAttribute("member", member);
        model.addAttribute("memberCode", GymService.memberCode(member.getId()));
        model.addAttribute("codeCells", GymService.memberCodePattern(member));
        model.addAttribute("plans", service.getAllPlans());
        model.addAttribute("renewals", service.getRenewalsOfMember(id));
        model.addAttribute("attendanceList", service.getAttendanceOfMember(id));
        model.addAttribute("workouts", service.getWorkoutsOfMember(id));
        model.addAttribute("today", LocalDate.now());
        model.addAttribute("stats", service.getMemberStats(id, LocalDate.now()));
        // Phase 2: current diet plan, assign form options, attendance calendar
        model.addAttribute("currentDiet", dietService.getCurrentDietPlan(id));
        model.addAttribute("dietAssignment", dietService.getCurrentAssignment(id));
        model.addAttribute("dietPlans", dietService.getAllDietPlans());
        java.time.YearMonth month = java.time.YearMonth.from(LocalDate.now());
        model.addAttribute("calendar",
                service.getAttendanceCalendar(id, month, LocalDate.now()));
        // Attendance-this-month progress ring (SVG circle r=34, so the
        // circumference is about 213.6 units): visits / days in month.
        java.util.Map<String, Object> stats =
                service.getMemberStats(id, LocalDate.now());
        long visitsThisMonth = ((Number) stats.get("attendanceThisMonth")).longValue();
        int daysInMonth = java.time.YearMonth.from(LocalDate.now()).lengthOfMonth();
        long ringPercent = Math.min(100,
                Math.round(100.0 * visitsThisMonth / daysInMonth));
        model.addAttribute("ringPercent", ringPercent);
        model.addAttribute("ringDash", String.format(java.util.Locale.US,
                "%.1f 213.6", 213.6 * ringPercent / 100.0));
        model.addAttribute("daysInMonth", daysInMonth);
        model.addAttribute("calendarMonthLabel",
                month.getMonth().getDisplayName(java.time.format.TextStyle.FULL,
                        java.util.Locale.ENGLISH) + " " + month.getYear());

        // Stand-out feature 2: body-weight progress chart (inline SVG points)
        List<Workout> history = service.getWorkoutsOfMemberOldestFirst(id);
        model.addAttribute("chartPoints", buildChartPoints(history));
        model.addAttribute("chartDots", buildChartDots(history));
        model.addAttribute("chartHistory", history);
        if (!history.isEmpty()) {
            double min = history.stream().mapToDouble(Workout::getWeight).min().orElse(0);
            double max = history.stream().mapToDouble(Workout::getWeight).max().orElse(0);
            model.addAttribute("minWeight", min);
            model.addAttribute("maxWeight", max);
            model.addAttribute("latestWeight", history.get(history.size() - 1).getWeight());
        }
        return "member-details";
    }

    /**
     * Convert weight history into SVG polyline points for a 640 x 210 chart.
     * X spreads evenly across the width, Y is scaled between min and max weight.
     */
    private String buildChartPoints(List<Workout> history) {
        if (history.isEmpty()) return "";
        double min = history.stream().mapToDouble(Workout::getWeight).min().orElse(0);
        double max = history.stream().mapToDouble(Workout::getWeight).max().orElse(0);
        if (max == min) { max = min + 1; } // avoid divide-by-zero for a flat line
        StringBuilder points = new StringBuilder();
        for (int i = 0; i < history.size(); i++) {
            double x = history.size() == 1 ? 320
                    : 45 + (550.0 * i / (history.size() - 1));
            double y = 165 - (125.0 * (history.get(i).getWeight() - min) / (max - min));
            points.append(String.format("%.1f,%.1f ", x, y));
        }
        return points.toString().trim();
    }

    /**
     * Convert weight history into labelled dots for the SVG chart.
     * Each dot has x, y, the weight text and the date text.
     */
    private java.util.List<java.util.Map<String, Object>> buildChartDots(List<Workout> history) {
        java.util.List<java.util.Map<String, Object>> dots = new java.util.ArrayList<>();
        if (history.isEmpty()) return dots;
        double min = history.stream().mapToDouble(Workout::getWeight).min().orElse(0);
        double max = history.stream().mapToDouble(Workout::getWeight).max().orElse(0);
        if (max == min) { max = min + 1; }
        for (int i = 0; i < history.size(); i++) {
            double x = history.size() == 1 ? 320
                    : 45 + (550.0 * i / (history.size() - 1));
            double y = 165 - (125.0 * (history.get(i).getWeight() - min) / (max - min));
            java.util.Map<String, Object> dot = new java.util.LinkedHashMap<>();
            dot.put("x", String.format(java.util.Locale.US, "%.1f", x));
            dot.put("y", String.format(java.util.Locale.US, "%.1f", y));
            dot.put("labelY", String.format(java.util.Locale.US, "%.1f", y - 10));
            dot.put("weight", history.get(i).getWeight());
            dot.put("date", history.get(i).getWorkoutDate());
            dots.add(dot);
        }
        return dots;
    }

    /** Print-friendly member card page. */
    @GetMapping("/members/{id}/card")
    public String memberCard(@PathVariable Long id, Model model) {
        var member = service.getMemberById(id);
        model.addAttribute("member", member);
        model.addAttribute("memberCode", GymService.memberCode(member.getId()));
        model.addAttribute("codeCells", GymService.memberCodePattern(member));
        model.addAttribute("stats", service.getMemberStats(id, LocalDate.now()));
        model.addAttribute("today", LocalDate.now());
        return "member-card";
    }

    @PostMapping("/members/{id}/renew")
    public String renew(@PathVariable Long id, @RequestParam Long planId,
                        RedirectAttributes flash) {
        try {
            var renewal = service.renewMembership(id, planId, LocalDate.now());
            flash.addFlashAttribute("success",
                    "Membership renewed for " + renewal.getMemberName()
                    + ". Valid until " + renewal.getEndDate().format(
                            java.time.format.DateTimeFormatter.ofPattern("dd MMM yyyy")) + ".");
            return "redirect:/renewals/" + renewal.getId() + "/receipt";
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
            return "redirect:/members/" + id;
        }
    }

    @PostMapping("/members/{id}/checkin")
    public String checkIn(@PathVariable Long id, RedirectAttributes flash) {
        try {
            service.checkIn(id, LocalDate.now());
            flash.addFlashAttribute("success", "Checked in successfully for today.");
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/members/" + id;
    }

    @PostMapping("/members/{id}/workouts")
    public String addWorkout(@PathVariable Long id,
                             @RequestParam String activity,
                             @RequestParam String workoutDate,
                             @RequestParam int minutes,
                             @RequestParam double weight,
                             RedirectAttributes flash) {
        try {
            Workout workout = new Workout();
            workout.setMemberId(id);
            workout.setActivity(activity);
            workout.setWorkoutDate(LocalDate.parse(workoutDate));
            workout.setMinutes(minutes);
            workout.setWeight(weight);
            service.addWorkout(workout, LocalDate.now());
            flash.addFlashAttribute("success", "Workout logged successfully.");
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/members/" + id;
    }
}
