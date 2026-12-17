package com.code2career.gym.controller;

import com.code2career.gym.model.AppUser;
import com.code2career.gym.model.Workout;
import com.code2career.gym.service.ClassBookingService;
import com.code2career.gym.service.DietService;
import com.code2career.gym.service.GymService;
import com.code2career.gym.service.RatingService;
import com.code2career.gym.service.TrainerService;
import com.code2career.gym.service.UserService;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.TextStyle;
import java.util.Locale;

/**
 * The member's own area (/my). Only the MEMBER role can open these
 * pages (see SecurityConfig), and the member id ALWAYS comes from the
 * logged-in user's record - never from a request parameter - so a
 * member can only ever see and change their own data.
 */
@Controller
public class MyController {

    private final GymService gymService;
    private final DietService dietService;
    private final RatingService ratingService;
    private final TrainerService trainerService;
    private final UserService userService;
    private final ClassBookingService classService;

    public MyController(GymService gymService, DietService dietService,
                        RatingService ratingService, TrainerService trainerService,
                        UserService userService,
                        ClassBookingService classService) {
        this.gymService = gymService;
        this.dietService = dietService;
        this.ratingService = ratingService;
        this.trainerService = trainerService;
        this.userService = userService;
        this.classService = classService;
    }

    /** The member id of the logged-in MEMBER user (from the session). */
    private Long currentMemberId(Authentication authentication) {
        AppUser user = userService.findByUsername(authentication.getName());
        if (user == null || user.getMemberId() == null) {
            throw new IllegalArgumentException(
                    "This login is not linked to a member record. Please contact the gym admin.");
        }
        return user.getMemberId();
    }

    @GetMapping("/my")
    public String myPage(Authentication authentication, Model model) {
        Long memberId = currentMemberId(authentication);
        LocalDate today = LocalDate.now();
        YearMonth month = YearMonth.from(today);

        var member = gymService.getMemberById(memberId);
        model.addAttribute("member", member);
        model.addAttribute("memberCode", GymService.memberCode(memberId));
        model.addAttribute("codeCells", GymService.memberCodePattern(member));
        model.addAttribute("myBookings",
                classService.getBookingsOfMember(memberId, today));
        model.addAttribute("stats", gymService.getMemberStats(memberId, today));
        model.addAttribute("renewals", gymService.getRenewalsOfMember(memberId));
        model.addAttribute("workouts", gymService.getWorkoutsOfMember(memberId));
        model.addAttribute("attendanceList", gymService.getAttendanceOfMember(memberId));
        model.addAttribute("calendar", gymService.getAttendanceCalendar(memberId, month, today));
        model.addAttribute("calendarMonthLabel",
                month.getMonth().getDisplayName(TextStyle.FULL, Locale.ENGLISH)
                        + " " + month.getYear());
        model.addAttribute("currentDiet", dietService.getCurrentDietPlan(memberId));
        model.addAttribute("dietAssignment", dietService.getCurrentAssignment(memberId));
        model.addAttribute("trainerName", userService.getTrainerDisplayName());
        model.addAttribute("trainers", trainerService.getActiveTrainers());
        model.addAttribute("ratedToday", ratingService.hasRatedOn(memberId, today));
        model.addAttribute("myRatings", ratingService.getRatingsOfMember(memberId));
        model.addAttribute("today", today);
        return "my";
    }

    /** Member logs their own workout. */
    @PostMapping("/my/workouts")
    public String logWorkout(Authentication authentication,
                             @RequestParam String activity,
                             @RequestParam String workoutDate,
                             @RequestParam int minutes,
                             @RequestParam double weight,
                             RedirectAttributes flash) {
        try {
            Workout workout = new Workout();
            workout.setMemberId(currentMemberId(authentication));
            workout.setActivity(activity);
            workout.setWorkoutDate(LocalDate.parse(workoutDate));
            workout.setMinutes(minutes);
            workout.setWeight(weight);
            gymService.addWorkout(workout, LocalDate.now());
            flash.addFlashAttribute("success", "Workout logged successfully. Keep it up!");
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/my#workouts";
    }

    /** Member rates the trainer (1 to 5 stars, once per day). */
    @PostMapping("/my/rating")
    public String rateTrainer(Authentication authentication,
                              @RequestParam Long trainerId,
                              @RequestParam int stars,
                              @RequestParam(required = false) String comment,
                              RedirectAttributes flash) {
        try {
            ratingService.addRating(currentMemberId(authentication),
                    trainerId, stars, comment, LocalDate.now());
            flash.addFlashAttribute("success",
                    "Thank you! Your " + stars + "-star rating was saved.");
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/my#rate";
    }
}
