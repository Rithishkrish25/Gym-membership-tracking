package com.code2career.gym.controller;

import com.code2career.gym.service.AnalyticsService;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Analytics page (ADMIN + TRAINER only, enforced in SecurityConfig) and
 * the small JSON member search used by the Ctrl+K command palette.
 * All numbers come from AnalyticsService, computed live from the tables.
 */
@Controller
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/analytics")
    public String analytics(Model model) {
        LocalDate today = LocalDate.now();
        model.addAttribute("today", today);
        model.addAttribute("insights", analyticsService.getInsights(today));
        model.addAttribute("renewalValueByMonth",
                analyticsService.getRenewalValueByMonth(today));
        model.addAttribute("memberGrowthByMonth",
                analyticsService.getMemberGrowthByMonth(today));
        model.addAttribute("attendanceByWeekday",
                analyticsService.getAttendanceByWeekday());
        model.addAttribute("planMix", analyticsService.getPlanMix());
        model.addAttribute("dietAssignmentCounts",
                analyticsService.getDietAssignmentCounts());
        model.addAttribute("ratingDistribution",
                analyticsService.getRatingDistribution());
        // Fix-round analytics, all computed live in AnalyticsService
        model.addAttribute("churnRisk", analyticsService.getChurnRisk(today));
        model.addAttribute("renewalForecast",
                analyticsService.getRenewalForecast(today));
        model.addAttribute("attendanceHeatmap",
                analyticsService.getAttendanceHeatmap(today));
        model.addAttribute("consistencyLeaderboard",
                analyticsService.getConsistencyLeaderboard(today));
        model.addAttribute("classPopularity",
                analyticsService.getClassPopularity());
        model.addAttribute("calorieAnalytics", analyticsService.getCalorieAnalytics(today));
        model.addAttribute("equipmentHealth",
                analyticsService.getEquipmentHealth(today));
        // Retention donut: circumference about 251.2 units for r = 40
        long retention = (Long) analyticsService.getRetention(today)
                .get("retentionPercent");
        model.addAttribute("retentionDash", String.format(java.util.Locale.US,
                "%.1f 251.2", 251.2 * retention / 100.0));
        return "analytics";
    }

    /**
     * JSON for the command palette member search. Spring converts the
     * list of maps to JSON automatically. Staff-only via SecurityConfig,
     * so a MEMBER login cannot list other members through this endpoint.
     */
    @GetMapping("/api/members/search")
    @ResponseBody
    public List<Map<String, Object>> searchMembers(
            @RequestParam(required = false, defaultValue = "") String q) {
        return analyticsService.searchMembersForPalette(q, LocalDate.now());
    }
}
