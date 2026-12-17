# Gym Membership and Fitness Tracker

A full-stack web application for running a gym's front desk: member
registration, membership plans and renewals, attendance check-in for
active members only, workout and body-weight logging, group classes,
diet plans, trainer management, equipment tracking and analytics.

**Live demo:** https://gym-membership-fitness-tracker-eta.vercel.app

## Features

- **Members** — register, search, filter (active / expired / expiring
  soon), edit, printable member card with member code, CSV export
- **Plans & renewals** — membership plans with duration and fee;
  renewals extend from the current end date when active, or restart
  from today when expired; printable renewal receipt
- **Attendance** — check-in only for active members, one check-in per
  day, bulk check-in, member-code desk check-in, monthly report
- **Workouts** — activity, minutes and body weight per session, with
  weight-progress chart and weekly activity breakdown
- **Classes** — weekly schedule with seat booking, capacity and
  duplicate-booking rules, cancellation
- **Diet plans** — plan library and assignment to members
  (general guidance only, not medical advice)
- **Trainers & ratings** — trainer directory with specialisation and
  experience; members rate their trainer
- **Equipment** — zone-wise equipment list with working / maintenance
  status and service-due indication
- **Analytics** — retention, expiring members, renewal value by
  month, plan mix, churn-risk list, renewal forecast, attendance
  heatmap and class popularity, all computed from live data
- **Roles** — admin, trainer and member logins (BCrypt-hashed
  passwords, Spring Security with CSRF protection); members see only
  their own profile, attendance, workouts, diet and bookings
- **Interface** — premium light theme (ivory, deep navy-teal, gold
  accent) with a dark-theme toggle, distinct gym photography per
  page, WebGL 3D dumbbell on login/dashboard, Ctrl+K command
  palette, notifications and toast feedback

## Tech stack

- Java 17, Spring Boot, Spring MVC, Thymeleaf
- Spring Security (form login, roles, CSRF), BCrypt
- JdbcTemplate with H2 file database (data persists across restarts)
- Vanilla JavaScript and CSS (no CDN, works offline), bundled
  Sora + Inter fonts
- JUnit tests (50 tests)

The `vercel-preview/` folder holds a hosted demo-preview build of the
same interface with cloud-synced demo data; the Spring Boot app is
the main application.

## Run locally

Requirements: JDK 17+ and Maven.

```bash
mvn spring-boot:run
```

Then open http://localhost:8085

To build and run the packaged jar:

```bash
mvn package
java -jar target/*.jar
```

Sample data loads automatically on first run. To reset to sample
data, stop the app, delete the `data/` folder, and start again.

## Demo logins

| Role    | Username                  | Password   |
| ------- | ------------------------- | ---------- |
| Admin   | `admin`                   | `admin123` |
| Trainer | `trainer`                 | `trainer123` |
| Member  | `arun.kumar@example.com`  | `member123` |

Newly registered members also get a login: username is their email,
default password `member123`.

## Business rules

- Member email must be valid and unique
- Check-in is allowed only while the membership is active
  (`valid_until >= today`), once per member per day
- A renewal starts the day after the current end date when the
  membership is active, or today when it has expired;
  end date = start + plan days − 1
- Workout date cannot be in the future; minutes must be positive;
  body weight must be between 0 and 500 kg
