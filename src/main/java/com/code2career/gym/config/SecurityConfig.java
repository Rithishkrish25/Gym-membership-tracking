package com.code2career.gym.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;

/**
 * Spring Security configuration: login, roles and URL rules (Phase 2).
 *
 * Users come from the users table (see UserService) with BCrypt-hashed
 * passwords. Three roles:
 *   ADMIN   - everything: members, plans, renewals, diet, ratings
 *   TRAINER - dashboard, members view/search, attendance (incl. bulk),
 *             workouts, diet plans + assign, ratings view.
 *             Cannot register/edit members, add/edit plans, or renew.
 *   MEMBER  - their own area under /my (own profile, workouts, diet,
 *             rate the trainer) plus /classes (book/cancel own seats)
 *             and /equipment (view only). Everything else is denied.
 *
 * After login, members land on /my and staff land on /dashboard.
 * A logged-in user who opens a page their role cannot see gets the
 * friendly /access-denied page instead of a raw error.
 * CSRF protection stays ON (Spring Security default), so every
 * Thymeleaf form automatically carries a hidden CSRF token.
 */
@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .authorizeHttpRequests(auth -> auth
                // Public: stylesheet, script, gym photos and the login page
                .requestMatchers("/css/**", "/js/**", "/images/**", "/fonts/**", "/login").permitAll()

                // Member's own area: MEMBER role only. The member id is
                // taken from the login session, never from the request,
                // so a member can only ever see their own data.
                .requestMatchers("/my", "/my/**").hasRole("MEMBER")

                // Plans: staff can view; only admin can add or edit
                .requestMatchers(HttpMethod.GET, "/plans").hasAnyRole("ADMIN", "TRAINER")
                .requestMatchers("/plans/**").hasRole("ADMIN")

                // Members: staff can view/search/check-in/log workouts;
                // only admin registers, edits or renews a member.
                // (Specific rules must come before the general ones.)
                .requestMatchers(HttpMethod.GET, "/members/new", "/members/*/edit")
                        .hasRole("ADMIN")
                .requestMatchers(HttpMethod.POST, "/members").hasRole("ADMIN")
                .requestMatchers(HttpMethod.POST, "/members/*/renew").hasRole("ADMIN")
                .requestMatchers(HttpMethod.POST, "/members/*/checkin", "/members/*/workouts")
                        .hasAnyRole("ADMIN", "TRAINER")
                .requestMatchers(HttpMethod.POST, "/members/*").hasRole("ADMIN")
                .requestMatchers("/members", "/members/**").hasAnyRole("ADMIN", "TRAINER")

                // Renewals (incl. receipts) are admin-only
                .requestMatchers("/renewals", "/renewals/**").hasRole("ADMIN")

                // Classes: every logged-in role can view the schedule
                // and book/cancel (members only their own seats - the
                // controller takes the member id from the session);
                // adding a class is staff only.
                .requestMatchers(HttpMethod.POST, "/classes")
                        .hasAnyRole("ADMIN", "TRAINER")
                .requestMatchers("/classes", "/classes/**").authenticated()

                // Equipment: every logged-in role can view; toggling
                // the status is staff only.
                .requestMatchers(HttpMethod.POST, "/equipment/**")
                        .hasAnyRole("ADMIN", "TRAINER")
                .requestMatchers(HttpMethod.GET, "/equipment").authenticated()

                // Trainer management: admin only (add/edit/deactivate).
                // Trainer and member logins only view trainer cards.
                .requestMatchers("/trainers", "/trainers/**").hasRole("ADMIN")

                // Staff areas: dashboard, attendance, workouts, diet, ratings,
                // analytics page and the command-palette member search JSON
                .requestMatchers("/dashboard", "/attendance", "/attendance/**",
                        "/workouts", "/workouts/**",
                        "/diet-plans", "/diet-plans/**", "/ratings",
                        "/analytics", "/api/**")
                        .hasAnyRole("ADMIN", "TRAINER")

                // Home page and access-denied page: any logged-in role
                // (the home controller redirects each role to its start page)
                .anyRequest().authenticated())
            .formLogin(form -> form
                .loginPage("/login")
                .successHandler(roleBasedSuccessHandler())
                .permitAll())
            .exceptionHandling(ex -> ex
                .accessDeniedPage("/access-denied"))
            .logout(logout -> logout
                .logoutSuccessUrl("/login?logout")
                .permitAll());
        return http.build();
    }

    /** After login: MEMBER goes to /my, ADMIN and TRAINER go to /dashboard. */
    private AuthenticationSuccessHandler roleBasedSuccessHandler() {
        return (request, response, authentication) -> {
            boolean isMember = authentication.getAuthorities().stream()
                    .anyMatch(a -> a.getAuthority().equals("ROLE_MEMBER"));
            response.sendRedirect(request.getContextPath()
                    + (isMember ? "/my" : "/dashboard"));
        };
    }

    /** Helper for controllers: true when the logged-in user has this role. */
    public static boolean hasRole(Authentication authentication, String role) {
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_" + role));
    }
}
