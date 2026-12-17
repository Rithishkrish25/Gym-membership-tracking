package com.code2career.gym.controller;

import com.code2career.gym.service.RatingService;
import com.code2career.gym.service.TrainerService;
import com.code2career.gym.service.UserService;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

/**
 * Ratings page (admin and trainer): the Our Trainers cards, every
 * trainer rating, the average stars, the total count and the star
 * distribution bars. The ADMIN also manages trainers here (add, edit,
 * deactivate/activate under /trainers/**, enforced in
 * SecurityConfig); the trainer login sees the cards read-only.
 * Members submit ratings from their /my page (see MyController).
 */
@Controller
public class RatingController {

    private final RatingService ratingService;
    private final TrainerService trainerService;
    private final UserService userService;

    public RatingController(RatingService ratingService,
                            TrainerService trainerService,
                            UserService userService) {
        this.ratingService = ratingService;
        this.trainerService = trainerService;
        this.userService = userService;
    }

    @GetMapping("/ratings")
    public String ratings(Model model) {
        model.addAttribute("trainers", trainerService.getAllTrainers());
        model.addAttribute("ratings", ratingService.getAllRatings());
        model.addAttribute("averageRating", ratingService.getAverageRating());
        model.addAttribute("ratingCount", ratingService.countRatings());
        model.addAttribute("starDistribution", ratingService.getStarDistribution());
        model.addAttribute("trainerName", userService.getTrainerDisplayName());
        return "ratings";
    }

    /** Add a trainer (admin only). */
    @PostMapping("/trainers")
    public String addTrainer(@RequestParam String name,
                             @RequestParam String specialization,
                             @RequestParam String email,
                             @RequestParam String phone,
                             @RequestParam int experienceYears,
                             RedirectAttributes flash) {
        try {
            trainerService.addTrainer(name, specialization, email, phone,
                    experienceYears);
            flash.addFlashAttribute("success",
                    "Trainer " + name.trim() + " added.");
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/ratings#trainers";
    }

    /** Edit a trainer's details (admin only). */
    @PostMapping("/trainers/{id}/edit")
    public String editTrainer(@PathVariable Long id,
                              @RequestParam String name,
                              @RequestParam String specialization,
                              @RequestParam String email,
                              @RequestParam String phone,
                              @RequestParam int experienceYears,
                              RedirectAttributes flash) {
        try {
            trainerService.updateTrainer(id, name, specialization, email,
                    phone, experienceYears);
            flash.addFlashAttribute("success",
                    "Trainer " + name.trim() + " updated.");
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/ratings#trainers";
    }

    /** Deactivate/activate a trainer (admin only, no hard delete). */
    @PostMapping("/trainers/{id}/toggle")
    public String toggleTrainer(@PathVariable Long id,
                                RedirectAttributes flash) {
        try {
            String name = trainerService.getTrainerById(id).getName();
            boolean active = trainerService.toggleActive(id);
            flash.addFlashAttribute("success", name + " is now "
                    + (active ? "active." : "inactive. Their ratings and "
                            + "classes are kept."));
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/ratings#trainers";
    }
}
