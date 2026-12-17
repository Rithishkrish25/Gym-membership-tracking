package com.code2career.gym.controller;

import com.code2career.gym.model.AppUser;
import com.code2career.gym.model.Member;
import com.code2career.gym.service.GymService;
import com.code2career.gym.service.UserService;

import java.time.LocalDate;
import java.util.List;
import org.springframework.security.core.Authentication;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;

/**
 * Adds the logged-in user to EVERY page model, so the sidebar can show
 * the display name and role chip and hide menu items the role cannot
 * use. (This avoids needing the thymeleaf-extras-springsecurity library.)
 *
 * Attributes added: currentUser (display name), currentUsername,
 * currentRole (ADMIN/TRAINER/MEMBER), currentMemberId, currentInitials
 * and the booleans isAdmin / isTrainer / isMember for th:if checks.
 */
@ControllerAdvice
public class GlobalModelAdvice {

    private final UserService userService;
    private final GymService gymService;

    public GlobalModelAdvice(UserService userService, GymService gymService) {
        this.userService = userService;
        this.gymService = gymService;
    }

    @ModelAttribute
    public void addCurrentUser(Model model, Authentication authentication) {
        String displayName = "Guest";
        String username = "";
        String role = "";
        Long memberId = null;
        String initials = "?";

        if (authentication != null && authentication.isAuthenticated()
                && !"anonymousUser".equals(authentication.getName())) {
            username = authentication.getName();
            AppUser user = userService.findByUsername(username);
            if (user != null) {
                displayName = user.getDisplayName();
                role = user.getRole();
                memberId = user.getMemberId();
                initials = user.getInitials();
            }
        }

        model.addAttribute("currentUser", displayName);
        model.addAttribute("currentUsername", username);
        model.addAttribute("currentRole", role);
        model.addAttribute("currentMemberId", memberId);
        model.addAttribute("currentInitials", initials);
        model.addAttribute("isAdmin", "ADMIN".equals(role));
        model.addAttribute("isTrainer", "TRAINER".equals(role));
        model.addAttribute("isMember", "MEMBER".equals(role));
        addNotifications(model, role, memberId);
    }

    /**
     * Data for the topbar notification bell, added to every page.
     * Staff (ADMIN/TRAINER) see members expiring within 7 days, the
     * expired-member count and today's check-in count; the badge is
     * expiring + expired. A MEMBER sees only their own expiry notice
     * (badge 1 when their membership ends within 7 days or has ended,
     * otherwise no notice). Guests get empty values.
     */
    private void addNotifications(Model model, String role, Long memberId) {
        LocalDate today = LocalDate.now();
        List<Member> expiring = List.of();
        long expiredCount = 0;
        long todayCheckIns = 0;
        String memberNotice = null;
        long badge = 0;

        if ("ADMIN".equals(role) || "TRAINER".equals(role)) {
            expiring = gymService.getMembersExpiringThisWeek(today);
            expiredCount = gymService.countExpiredMembers(today);
            todayCheckIns = gymService.countAttendanceToday(today);
            badge = expiring.size() + expiredCount;
        } else if ("MEMBER".equals(role) && memberId != null) {
            try {
                Member own = gymService.getMemberById(memberId);
                if (!own.isActive()) {
                    memberNotice = "Your membership has expired. "
                            + "Please renew at the gym desk to check in again.";
                    badge = 1;
                } else if (own.getDaysLeft() <= 7) {
                    memberNotice = "Your membership ends in "
                            + own.getDaysLeft() + " day(s) ("
                            + own.getValidUntil() + "). Renew soon to "
                            + "keep checking in without a break.";
                    badge = 1;
                }
            } catch (IllegalArgumentException ignored) {
                // Member row missing: show no notice rather than break page.
            }
        }

        model.addAttribute("notifExpiring", expiring);
        model.addAttribute("notifExpiredCount", expiredCount);
        model.addAttribute("notifTodayCheckIns", todayCheckIns);
        model.addAttribute("notifMemberNotice", memberNotice);
        model.addAttribute("notifBadge", badge);
    }
}
