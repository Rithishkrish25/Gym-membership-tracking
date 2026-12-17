package com.code2career.gym.controller;

import com.code2career.gym.model.DietPlan;
import com.code2career.gym.service.DietService;
import com.code2career.gym.service.GymService;
import com.code2career.gym.service.UserService;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.time.LocalDate;

/**
 * Diet plans module (admin and trainer): diet plan cards, add a diet
 * plan, and assign a plan to a member. Members see their own assigned
 * diet on their /my page.
 */
@Controller
public class DietController {

    private final DietService dietService;
    private final GymService gymService;
    private final UserService userService;

    public DietController(DietService dietService, GymService gymService,
                          UserService userService) {
        this.dietService = dietService;
        this.gymService = gymService;
        this.userService = userService;
    }

    @GetMapping("/diet-plans")
    public String list(Model model) {
        model.addAttribute("dietPlans", dietService.getAllDietPlans());
        model.addAttribute("members", gymService.getAllMembers());
        model.addAttribute("recentAssignments", dietService.getRecentAssignments(8));
        model.addAttribute("today", LocalDate.now());
        return "diet-plans";
    }

    @GetMapping("/diet-plans/new")
    public String newForm(Model model) {
        model.addAttribute("dietPlan", new DietPlan());
        return "diet-plan-form";
    }

    @PostMapping("/diet-plans")
    public String add(@ModelAttribute DietPlan dietPlan, Model model,
                      RedirectAttributes flash) {
        try {
            dietService.addDietPlan(dietPlan);
            flash.addFlashAttribute("success",
                    "Diet plan \"" + dietPlan.getName().trim() + "\" added successfully.");
            return "redirect:/diet-plans";
        } catch (IllegalArgumentException e) {
            model.addAttribute("error", e.getMessage());
            model.addAttribute("dietPlan", dietPlan);
            return "diet-plan-form";
        }
    }

    /** Assign a diet plan to a member (from the diet page or member profile). */
    @PostMapping("/diet-plans/assign")
    public String assign(@RequestParam Long memberId,
                         @RequestParam Long dietPlanId,
                         @RequestParam(required = false, defaultValue = "diet") String from,
                         Authentication authentication,
                         RedirectAttributes flash) {
        try {
            // Record who assigned the diet (display name of the logged-in user)
            var user = userService.findByUsername(authentication.getName());
            String assignedBy = user == null ? authentication.getName() : user.getDisplayName();
            dietService.assignDiet(memberId, dietPlanId, assignedBy, LocalDate.now());
            var member = gymService.getMemberById(memberId);
            var plan = dietService.getDietPlanById(dietPlanId);
            flash.addFlashAttribute("success",
                    "Diet plan \"" + plan.getName() + "\" assigned to " + member.getName() + ".");
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "member".equals(from)
                ? "redirect:/members/" + memberId
                : "redirect:/diet-plans";
    }
}
