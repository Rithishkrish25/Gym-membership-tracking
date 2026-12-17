package com.code2career.gym.controller;

import com.code2career.gym.config.SecurityConfig;
import com.code2career.gym.service.AnalyticsService;
import com.code2career.gym.service.ClassBookingService;
import com.code2career.gym.service.EquipmentService;
import com.code2career.gym.service.DietService;
import com.code2career.gym.service.GymService;
import com.code2career.gym.service.RatingService;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

import java.time.LocalDate;

/** Login page, role-based home redirect, access-denied page and dashboard. */
@Controller
public class HomeController {

    private final GymService service;
    private final RatingService ratingService;
    private final DietService dietService;
    private final AnalyticsService analyticsService;
    private final ClassBookingService classBookingService;
    private final EquipmentService equipmentService;

    public HomeController(GymService service, RatingService ratingService,
                          DietService dietService,
                          AnalyticsService analyticsService,
                          ClassBookingService classBookingService,
                          EquipmentService equipmentService) {
        this.service = service;
        this.ratingService = ratingService;
        this.dietService = dietService;
        this.analyticsService = analyticsService;
        this.classBookingService = classBookingService;
        this.equipmentService = equipmentService;
    }

    /** Home: members go to their own area, staff go to the dashboard. */
    @GetMapping("/")
    public String home(Authentication authentication) {
        return SecurityConfig.hasRole(authentication, "MEMBER")
                ? "redirect:/my" : "redirect:/dashboard";
    }

    @GetMapping("/login")
    public String login(Model model) {
        // Live counts for the massive hero stats strip
        LocalDate today = LocalDate.now();
        model.addAttribute("memberCount", service.countMembers());
        model.addAttribute("classCount",
                classBookingService.getAllClasses(today).size());
        model.addAttribute("equipmentCount",
                equipmentService.getAllEquipment().size());
        model.addAttribute("activeCount", service.countActiveMembers(today));
        return "login";
    }

    /**
     * Friendly page shown when a role opens a page it cannot use.
     * Accepts GET and POST: when a form POST is denied, Spring Security
     * forwards to this page keeping the original POST method.
     */
    @org.springframework.web.bind.annotation.RequestMapping("/access-denied")
    public String accessDenied() {
        return "access-denied";
    }

    @GetMapping("/dashboard")
    public String dashboard(Model model) {
        LocalDate today = LocalDate.now();
        model.addAttribute("planCount", service.countPlans());
        model.addAttribute("memberCount", service.countMembers());
        model.addAttribute("renewalCount", service.countRenewals());
        model.addAttribute("attendanceCount", service.countAttendance());
        model.addAttribute("workoutCount", service.countWorkouts());
        model.addAttribute("activeCount", service.countActiveMembers(today));
        model.addAttribute("expiredCount", service.countExpiredMembers(today));
        model.addAttribute("expiringThisWeek", service.getMembersExpiringThisWeek(today));
        model.addAttribute("attendanceThisMonth", service.countAttendanceThisMonth(today));
        model.addAttribute("attendanceToday", service.countAttendanceToday(today));
        model.addAttribute("today", today);
        // Charts and lists for the richer dashboard
        long total = service.countMembers();
        long active = service.countActiveMembers(today);
        long activePercent = total == 0 ? 0 : Math.round(100.0 * active / total);
        model.addAttribute("activePercent", activePercent);
        // Donut chart: circle circumference is about 251.2 units (r = 40)
        model.addAttribute("donutDash", String.format(java.util.Locale.US, "%.1f 251.2",
                251.2 * activePercent / 100.0));
        model.addAttribute("expiringSoonCount", service.countExpiringSoon(today));
        model.addAttribute("workoutMinutesThisWeek", service.getWorkoutMinutesThisWeek(today));
        model.addAttribute("attendanceChart", service.getAttendanceLastSixMonths(today));
        model.addAttribute("planPopularity", service.getPlanPopularity());
        model.addAttribute("todayCheckIns", service.getTodayCheckIns(today));
        model.addAttribute("recentWorkouts", service.getRecentWorkouts(5));
        // Phase 2 cards: trainer rating and diet plans
        model.addAttribute("averageRating", ratingService.getAverageRating());
        model.addAttribute("ratingCount", ratingService.countRatings());
        model.addAttribute("dietPlanCount", dietService.countDietPlans());
        // Recent activity feed + filled stars for the hero rating
        model.addAttribute("activityFeed",
                analyticsService.getActivityFeed(8, today));
        model.addAttribute("insights", analyticsService.getInsights(today));
        model.addAttribute("ratingStarsFilled",
                Math.round(ratingService.getAverageRating()));
        // Massive dashboard: today's classes + program preview cards
        java.util.List<com.code2career.gym.model.GymClass> allClasses =
                classBookingService.getAllClasses(today);
        model.addAttribute("todayClasses", allClasses.stream()
                .filter(c -> c.getNextDate() != null
                        && c.getNextDate().equals(today))
                .toList());
        model.addAttribute("programClasses",
                allClasses.stream().limit(3).toList());
        model.addAttribute("classCount", allClasses.size());
        return "dashboard";
    }
}
