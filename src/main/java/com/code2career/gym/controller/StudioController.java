package com.code2career.gym.controller;

import com.code2career.gym.config.SecurityConfig;
import com.code2career.gym.model.AppUser;
import com.code2career.gym.service.ClassBookingService;
import com.code2career.gym.service.EquipmentService;
import com.code2career.gym.service.GymService;
import com.code2career.gym.service.TrainerService;
import com.code2career.gym.service.UserService;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.time.LocalDate;

/**
 * Class schedule + booking (/classes) and equipment tracker
 * (/equipment). Role rules live in SecurityConfig:
 *   /classes          any logged-in role; members book/cancel only
 *                     their own seats, staff book for a chosen member,
 *                     adding a class is admin/trainer only.
 *   /equipment        any logged-in role can view; toggling status
 *                     is admin/trainer only.
 * For a MEMBER login the member id always comes from the session,
 * never from a request parameter.
 */
@Controller
public class StudioController {

    private final ClassBookingService classService;
    private final EquipmentService equipmentService;
    private final GymService gymService;
    private final TrainerService trainerService;
    private final UserService userService;

    public StudioController(ClassBookingService classService,
                            EquipmentService equipmentService,
                            GymService gymService,
                            TrainerService trainerService,
                            UserService userService) {
        this.classService = classService;
        this.equipmentService = equipmentService;
        this.gymService = gymService;
        this.trainerService = trainerService;
        this.userService = userService;
    }

    /** Member id of a MEMBER login, or null for admin/trainer. */
    private Long currentMemberId(Authentication authentication) {
        if (!SecurityConfig.hasRole(authentication, "MEMBER")) return null;
        AppUser user = userService.findByUsername(authentication.getName());
        if (user == null || user.getMemberId() == null) {
            throw new IllegalArgumentException(
                    "This login is not linked to a member record. "
                            + "Please contact the gym admin.");
        }
        return user.getMemberId();
    }

    // ------------------------------ Classes ------------------------------
    @GetMapping("/classes")
    public String classes(Authentication authentication, Model model) {
        LocalDate today = LocalDate.now();
        Long memberId = currentMemberId(authentication);
        model.addAttribute("scheduleByDay",
                classService.getScheduleByDay(today, memberId));
        model.addAttribute("today", today);
        model.addAttribute("trainers", trainerService.getActiveTrainers());
        if (memberId != null) {
            model.addAttribute("myBookings",
                    classService.getBookingsOfMember(memberId, today));
            model.addAttribute("member", gymService.getMemberById(memberId));
        } else {
            model.addAttribute("members", gymService.getAllMembers());
            model.addAttribute("upcomingBookings",
                    classService.getUpcomingBookings(today));
        }
        return "classes";
    }

    /**
     * Book a seat. Members book for themselves (session id); staff
     * pick the member in the form. Date defaults to the class's next
     * occurrence when the form does not send one.
     */
    @PostMapping("/classes/{id}/book")
    public String book(@PathVariable Long id,
                       @RequestParam(required = false) Long memberId,
                       @RequestParam(required = false) String bookingDate,
                       Authentication authentication,
                       RedirectAttributes flash) {
        try {
            Long ownId = currentMemberId(authentication);
            Long bookFor = ownId != null ? ownId : memberId;
            if (bookFor == null)
                throw new IllegalArgumentException("Please choose a member.");
            LocalDate date = bookingDate == null || bookingDate.isBlank()
                    ? null : LocalDate.parse(bookingDate);
            if (date == null) {
                var gymClass = classService.getClassById(id);
                date = ClassBookingService.nextOccurrence(
                        java.time.DayOfWeek.valueOf(gymClass.getDayOfWeek()),
                        LocalDate.now());
            }
            classService.bookClass(id, bookFor, date, LocalDate.now());
            flash.addFlashAttribute("success",
                    "Class booked for " + date + ". See you there!");
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/classes";
    }

    /** Cancel a booking: own only for members, any for staff. */
    @PostMapping("/classes/bookings/{bookingId}/cancel")
    public String cancel(@PathVariable Long bookingId,
                         Authentication authentication,
                         RedirectAttributes flash) {
        try {
            classService.cancelBooking(bookingId,
                    currentMemberId(authentication));
            flash.addFlashAttribute("success", "Booking cancelled.");
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/classes";
    }

    /** Add a weekly class (admin/trainer only, see SecurityConfig). */
    @PostMapping("/classes")
    public String addClass(@RequestParam String name,
                           @RequestParam Long trainerId,
                           @RequestParam String dayOfWeek,
                           @RequestParam String startTime,
                           @RequestParam int capacity,
                           RedirectAttributes flash) {
        try {
            classService.addClass(name, trainerId, dayOfWeek, startTime, capacity);
            flash.addFlashAttribute("success",
                    "Class added to the weekly schedule.");
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/classes";
    }

    // ----------------------------- Equipment -----------------------------
    @GetMapping("/equipment")
    public String equipment(Model model) {
        LocalDate today = LocalDate.now();
        var items = equipmentService.getAllEquipment();
        model.addAttribute("equipmentList", items);
        model.addAttribute("workingCount",
                items.stream().filter(e -> e.isWorking()).count());
        model.addAttribute("maintenanceCount",
                items.stream().filter(e -> !e.isWorking()).count());
        model.addAttribute("dueCount",
                equipmentService.countMaintenanceDue(today));
        model.addAttribute("today", today);
        return "equipment";
    }

    /** Flip WORKING / MAINTENANCE (admin/trainer only). */
    @PostMapping("/equipment/{id}/toggle")
    public String toggle(@PathVariable Long id, RedirectAttributes flash) {
        try {
            var item = equipmentService.getEquipmentById(id);
            String newStatus =
                    equipmentService.toggleStatus(id, LocalDate.now());
            flash.addFlashAttribute("success", item.getName()
                    + " is now " + newStatus.toLowerCase()
                    + ("WORKING".equals(newStatus)
                            ? " (service date updated to today)." : "."));
        } catch (IllegalArgumentException e) {
            flash.addFlashAttribute("error", e.getMessage());
        }
        return "redirect:/equipment";
    }
}
