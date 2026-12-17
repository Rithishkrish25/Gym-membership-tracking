package com.code2career.gym.controller;

import com.code2career.gym.model.Plan;
import com.code2career.gym.service.GymService;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

/** Plans module: list with search, add and edit forms. */
@Controller
public class PlanController {

    private final GymService service;

    public PlanController(GymService service) {
        this.service = service;
    }

    @GetMapping("/plans")
    public String list(@RequestParam(required = false) String search, Model model) {
        java.util.List<com.code2career.gym.model.Plan> plans = service.getPlansWithPopularity();
        if (search != null && !search.isBlank()) {
            String keyword = search.toLowerCase();
            plans.removeIf(plan -> !plan.getName().toLowerCase().contains(keyword));
        }
        model.addAttribute("plans", plans);
        model.addAttribute("maxRenewalCount", plans.stream()
                .mapToLong(com.code2career.gym.model.Plan::getRenewalCount).max().orElse(0));
        model.addAttribute("search", search);
        return "plans";
    }

    @GetMapping("/plans/new")
    public String newForm(Model model) {
        model.addAttribute("plan", new Plan());
        return "plan-form";
    }

    @PostMapping("/plans")
    public String add(@ModelAttribute Plan plan, Model model, RedirectAttributes flash) {
        try {
            service.addPlan(plan);
            flash.addFlashAttribute("success", "Plan added successfully.");
            return "redirect:/plans";
        } catch (IllegalArgumentException e) {
            model.addAttribute("error", e.getMessage());
            model.addAttribute("plan", plan);
            return "plan-form";
        }
    }

    @GetMapping("/plans/{id}/edit")
    public String editForm(@PathVariable Long id, Model model) {
        model.addAttribute("plan", service.getPlanById(id));
        return "plan-form";
    }

    @PostMapping("/plans/{id}")
    public String update(@PathVariable Long id, @ModelAttribute Plan plan,
                         Model model, RedirectAttributes flash) {
        plan.setId(id);
        try {
            service.updatePlan(plan);
            flash.addFlashAttribute("success", "Plan updated successfully.");
            return "redirect:/plans";
        } catch (IllegalArgumentException e) {
            model.addAttribute("error", e.getMessage());
            model.addAttribute("plan", plan);
            return "plan-form";
        }
    }
}
