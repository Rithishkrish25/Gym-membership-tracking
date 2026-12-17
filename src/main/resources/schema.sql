-- =====================================================================
-- Gym Membership and Fitness Tracker - database schema (H2)
--
-- Phase 2: the database is a FILE (./data/gymdb), so tables must NOT be
-- dropped on startup. CREATE TABLE IF NOT EXISTS creates each table on
-- the first run and leaves existing data untouched on later runs.
-- To reset everything to sample data: stop the app, delete the ./data
-- folder, and start again.
-- =====================================================================

-- Membership plans offered by the gym (Monthly, Quarterly, ...)
CREATE TABLE IF NOT EXISTS plans (
    id   BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    days INT NOT NULL,
    fee  DOUBLE NOT NULL
);

-- Gym members. valid_until decides ACTIVE / EXPIRED status.
CREATE TABLE IF NOT EXISTS members (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    email       VARCHAR(150) NOT NULL UNIQUE,
    valid_until DATE
);

-- Login users with roles (Phase 2): ADMIN, TRAINER or MEMBER.
-- Passwords are stored as BCrypt hashes, never plain text.
-- member_id links a MEMBER login to its row in the members table
-- (NULL for admin and trainer logins).
CREATE TABLE IF NOT EXISTS users (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    username     VARCHAR(150) NOT NULL UNIQUE,
    password     VARCHAR(100) NOT NULL,
    role         VARCHAR(20) NOT NULL,
    member_id    BIGINT,
    display_name VARCHAR(100) NOT NULL,
    CONSTRAINT fk_users_member FOREIGN KEY (member_id) REFERENCES members(id)
);

-- Trainers managed by the admin (trainer-management round). Ratings
-- and classes reference a trainer; inactive trainers keep history.
CREATE TABLE IF NOT EXISTS trainers (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    name             VARCHAR(100) NOT NULL,
    specialization   VARCHAR(100) NOT NULL,
    email            VARCHAR(150) NOT NULL UNIQUE,
    phone            VARCHAR(30) NOT NULL,
    experience_years INT NOT NULL,
    active           BOOLEAN NOT NULL DEFAULT TRUE
);

-- One row per membership renewal (plan, fee, period covered)
CREATE TABLE IF NOT EXISTS renewals (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    member_id  BIGINT NOT NULL,
    plan_name  VARCHAR(100) NOT NULL,
    fee        DOUBLE NOT NULL,
    start_date DATE NOT NULL,
    end_date   DATE NOT NULL,
    CONSTRAINT fk_renewals_member FOREIGN KEY (member_id) REFERENCES members(id)
);

-- Daily check-ins. UNIQUE(member_id, visit_date) = one check-in per day.
CREATE TABLE IF NOT EXISTS attendance (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    member_id  BIGINT NOT NULL,
    visit_date DATE NOT NULL,
    CONSTRAINT fk_attendance_member FOREIGN KEY (member_id) REFERENCES members(id),
    CONSTRAINT uq_attendance_member_date UNIQUE (member_id, visit_date)
);

-- Workout log entries with body weight recorded that day
CREATE TABLE IF NOT EXISTS workouts (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    member_id    BIGINT NOT NULL,
    workout_date DATE NOT NULL,
    activity     VARCHAR(100) NOT NULL,
    minutes      INT NOT NULL,
    weight       DOUBLE NOT NULL,
    CONSTRAINT fk_workouts_member FOREIGN KEY (member_id) REFERENCES members(id)
);

-- Diet plans (Phase 2): goal, daily calories and the four meals
CREATE TABLE IF NOT EXISTS diet_plans (
    id        BIGINT AUTO_INCREMENT PRIMARY KEY,
    name      VARCHAR(100) NOT NULL,
    goal      VARCHAR(60) NOT NULL,
    calories  INT NOT NULL,
    breakfast VARCHAR(500) NOT NULL,
    lunch     VARCHAR(500) NOT NULL,
    dinner    VARCHAR(500) NOT NULL,
    snacks    VARCHAR(500)
);

-- Which diet plan is assigned to which member (latest row = current)
CREATE TABLE IF NOT EXISTS member_diets (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    member_id     BIGINT NOT NULL,
    diet_plan_id  BIGINT NOT NULL,
    assigned_date DATE NOT NULL,
    assigned_by   VARCHAR(100),
    CONSTRAINT fk_member_diets_member FOREIGN KEY (member_id) REFERENCES members(id),
    CONSTRAINT fk_member_diets_plan FOREIGN KEY (diet_plan_id) REFERENCES diet_plans(id)
);

-- Trainer ratings (Phase 2). UNIQUE(member_id, rating_date) means a
-- member can rate the trainer only once per day.
CREATE TABLE IF NOT EXISTS ratings (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    member_id    BIGINT NOT NULL,
    trainer_id   BIGINT,
    trainer_name VARCHAR(100) NOT NULL,
    stars        INT NOT NULL,
    comment      VARCHAR(500),
    rating_date  DATE NOT NULL,
    CONSTRAINT fk_ratings_member FOREIGN KEY (member_id) REFERENCES members(id),
    CONSTRAINT fk_ratings_trainer FOREIGN KEY (trainer_id) REFERENCES trainers(id),
    CONSTRAINT uq_ratings_member_date UNIQUE (member_id, rating_date)
);

-- Weekly group classes (fix round): one row per recurring class.
-- day_of_week stores MONDAY..SUNDAY, start_time stores "HH:mm" text.
CREATE TABLE IF NOT EXISTS classes (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    trainer_id  BIGINT,
    trainer     VARCHAR(100) NOT NULL,
    day_of_week VARCHAR(20) NOT NULL,
    start_time  VARCHAR(5) NOT NULL,
    capacity    INT NOT NULL,
    CONSTRAINT fk_classes_trainer FOREIGN KEY (trainer_id) REFERENCES trainers(id)
);

-- Class bookings. UNIQUE(class_id, member_id, booking_date) means a
-- member can book the same class only once for a given date.
CREATE TABLE IF NOT EXISTS class_bookings (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    class_id     BIGINT NOT NULL,
    member_id    BIGINT NOT NULL,
    booking_date DATE NOT NULL,
    CONSTRAINT fk_bookings_class FOREIGN KEY (class_id) REFERENCES classes(id),
    CONSTRAINT fk_bookings_member FOREIGN KEY (member_id) REFERENCES members(id),
    CONSTRAINT uq_booking_class_member_date UNIQUE (class_id, member_id, booking_date)
);

-- Gym equipment tracker (fix round). status is WORKING or MAINTENANCE;
-- maintenance is due when last_service_date is more than 90 days ago.
CREATE TABLE IF NOT EXISTS equipment (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    name              VARCHAR(100) NOT NULL,
    zone              VARCHAR(60) NOT NULL,
    quantity          INT NOT NULL,
    status            VARCHAR(20) NOT NULL,
    last_service_date DATE NOT NULL
);

-- Migration for databases created before trainer management: add the
-- trainer_id columns + foreign keys if they are not there yet.
ALTER TABLE diet_plans ADD COLUMN IF NOT EXISTS breakfast_kcal INT DEFAULT 0;
ALTER TABLE diet_plans ADD COLUMN IF NOT EXISTS lunch_kcal INT DEFAULT 0;
ALTER TABLE diet_plans ADD COLUMN IF NOT EXISTS dinner_kcal INT DEFAULT 0;
ALTER TABLE diet_plans ADD COLUMN IF NOT EXISTS snacks_kcal INT DEFAULT 0;
ALTER TABLE ratings ADD COLUMN IF NOT EXISTS trainer_id BIGINT;
ALTER TABLE classes ADD COLUMN IF NOT EXISTS trainer_id BIGINT;
ALTER TABLE ratings ADD CONSTRAINT IF NOT EXISTS fk_ratings_trainer
    FOREIGN KEY (trainer_id) REFERENCES trainers(id);
ALTER TABLE classes ADD CONSTRAINT IF NOT EXISTS fk_classes_trainer
    FOREIGN KEY (trainer_id) REFERENCES trainers(id);
