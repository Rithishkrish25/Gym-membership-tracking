-- =====================================================================
-- Sample data (seed). Dates are relative to CURRENT_DATE using H2
-- DATEADD, so a FRESH database always shows active, expiring-this-week
-- and expired members.
--
-- PERSISTENCE (Phase 2): the database is now a file (./data/gymdb), so
-- this script runs on every start but must NOT duplicate or overwrite
-- real data. Every insert below is guarded with
--   WHERE NOT EXISTS (SELECT 1 FROM <table>)
-- which means: seed rows are inserted only when the table is empty
-- (first run). After that, members you register, renewals, ratings
-- etc. stay exactly as they are across restarts.
-- To reset the demo to sample data: stop the app and delete the
-- ./data folder, then start again.
-- (The AS c1, c2, ... aliases name the columns of each seed SELECT;
-- H2 needs them when two seed values in a row are the same literal.)
-- =====================================================================


-- Membership plans offered by the gym
INSERT INTO plans (id, name, days, fee)
SELECT * FROM (
    SELECT 1 AS c1, 'Monthly' AS c2, 30 AS c3, 999 AS c4
    UNION ALL SELECT 2, 'Quarterly',   90,  2499
    UNION ALL SELECT 3, 'Half-Yearly', 180, 4499
    UNION ALL SELECT 4, 'Annual',      365, 7999
) WHERE NOT EXISTS (SELECT 1 FROM plans);

-- Members: mix of active / expiring this week / expired
INSERT INTO members (id, name, email, valid_until)
SELECT * FROM (
    SELECT 1 AS c1, 'Arun Kumar' AS c2, 'arun.kumar@example.com' AS c3, DATEADD('DAY', 45,  CURRENT_DATE) AS c4
    UNION ALL SELECT 2, 'Priya Sharma',  'priya.sharma@example.com',  DATEADD('DAY', 4,   CURRENT_DATE)
    UNION ALL SELECT 3, 'Karthik Raja',  'karthik.raja@example.com',  DATEADD('DAY', 89,  CURRENT_DATE)
    UNION ALL SELECT 4, 'Divya Nair',    'divya.nair@example.com',    DATEADD('DAY', -6,  CURRENT_DATE)
    UNION ALL SELECT 5, 'Mohamed Rizwan','rizwan.m@example.com',      DATEADD('DAY', 2,   CURRENT_DATE)
    UNION ALL SELECT 6, 'Sneha Reddy',   'sneha.reddy@example.com',   DATEADD('DAY', 160, CURRENT_DATE)
    UNION ALL SELECT 7, 'Vijay Anand',   'vijay.anand@example.com',   DATEADD('DAY', -20, CURRENT_DATE)
    UNION ALL SELECT 8, 'Anitha Bose',   'anitha.bose@example.com',   DATEADD('DAY', 12,  CURRENT_DATE)
) WHERE NOT EXISTS (SELECT 1 FROM members);

-- Login users (Phase 2 roles). Passwords are BCrypt hashes, never plain
-- text: admin/admin123, trainer/trainer123 and Arun's member login
-- arun.kumar@example.com/member123. New members get a login when the
-- admin registers them (username = email).
INSERT INTO users (id, username, password, role, member_id, display_name)
SELECT * FROM (
    SELECT 1 AS c1, 'admin' AS c2, '$2a$10$ajPuP102BDEe/YIvgD0ToervqfIbjqE0xPvVrB5hA0KjVY8qbIbFC' AS c3, 'ADMIN' AS c4, NULL AS c5, 'Gym Admin' AS c6
    UNION ALL SELECT 2, 'trainer', '$2a$10$hXQ80ii7DEWEvx1pYQC3zeXbT3oBjui4m5LLrIbXDLb14H5tiVitC', 'TRAINER', NULL, 'Head Trainer'
    UNION ALL SELECT 3, 'arun.kumar@example.com', '$2a$10$/AgI9iehz1z20enm6yvDFOZ59cSVhU58NLPWZUd5FLjf5l3aFtFDO', 'MEMBER', 1, 'Arun Kumar'
) WHERE NOT EXISTS (SELECT 1 FROM users);

-- Renewal history (current period + earlier periods, so member-since
-- and plan popularity look real)
INSERT INTO renewals (member_id, plan_name, fee, start_date, end_date)
SELECT * FROM (
    SELECT 1 AS c1, 'Quarterly' AS c2, 2499 AS c3, DATEADD('DAY', -44, CURRENT_DATE) AS c4, DATEADD('DAY', 45,  CURRENT_DATE) AS c5
    UNION ALL SELECT 2, 'Monthly',     999,  DATEADD('DAY', -25, CURRENT_DATE), DATEADD('DAY', 4,   CURRENT_DATE)
    UNION ALL SELECT 3, 'Quarterly',   2499, DATEADD('DAY', 0,   CURRENT_DATE), DATEADD('DAY', 89,  CURRENT_DATE)
    UNION ALL SELECT 4, 'Monthly',     999,  DATEADD('DAY', -35, CURRENT_DATE), DATEADD('DAY', -6,  CURRENT_DATE)
    UNION ALL SELECT 5, 'Monthly',     999,  DATEADD('DAY', -27, CURRENT_DATE), DATEADD('DAY', 2,   CURRENT_DATE)
    UNION ALL SELECT 6, 'Half-Yearly', 4499, DATEADD('DAY', -19, CURRENT_DATE), DATEADD('DAY', 160, CURRENT_DATE)
    UNION ALL SELECT 7, 'Monthly',     999,  DATEADD('DAY', -49, CURRENT_DATE), DATEADD('DAY', -20, CURRENT_DATE)
    UNION ALL SELECT 8, 'Monthly',     999,  DATEADD('DAY', -17, CURRENT_DATE), DATEADD('DAY', 12,  CURRENT_DATE)
    UNION ALL SELECT 1, 'Monthly',     999,  DATEADD('DAY', -74,  CURRENT_DATE), DATEADD('DAY', -45,  CURRENT_DATE)
    UNION ALL SELECT 2, 'Monthly',     999,  DATEADD('DAY', -55,  CURRENT_DATE), DATEADD('DAY', -26,  CURRENT_DATE)
    UNION ALL SELECT 3, 'Monthly',     999,  DATEADD('DAY', -30,  CURRENT_DATE), DATEADD('DAY', -1,   CURRENT_DATE)
    UNION ALL SELECT 4, 'Monthly',     999,  DATEADD('DAY', -65,  CURRENT_DATE), DATEADD('DAY', -36,  CURRENT_DATE)
    UNION ALL SELECT 6, 'Monthly',     999,  DATEADD('DAY', -49,  CURRENT_DATE), DATEADD('DAY', -20,  CURRENT_DATE)
    UNION ALL SELECT 7, 'Quarterly',   2499, DATEADD('DAY', -139, CURRENT_DATE), DATEADD('DAY', -50,  CURRENT_DATE)
    UNION ALL SELECT 8, 'Monthly',     999,  DATEADD('DAY', -47,  CURRENT_DATE), DATEADD('DAY', -18,  CURRENT_DATE)
) WHERE NOT EXISTS (SELECT 1 FROM renewals);

-- Attendance: recent check-ins + history for the last-six-months chart
INSERT INTO attendance (member_id, visit_date)
SELECT * FROM (
    SELECT 1 AS c1, DATEADD('DAY', -6, CURRENT_DATE) AS c2
    UNION ALL SELECT 1, DATEADD('DAY', -4, CURRENT_DATE)
    UNION ALL SELECT 1, DATEADD('DAY', -2, CURRENT_DATE)
    UNION ALL SELECT 1, DATEADD('DAY', -1, CURRENT_DATE)
    UNION ALL SELECT 2, DATEADD('DAY', -5, CURRENT_DATE)
    UNION ALL SELECT 2, DATEADD('DAY', -3, CURRENT_DATE)
    UNION ALL SELECT 2, DATEADD('DAY', -1, CURRENT_DATE)
    UNION ALL SELECT 3, DATEADD('DAY', -4, CURRENT_DATE)
    UNION ALL SELECT 3, DATEADD('DAY', -2, CURRENT_DATE)
    UNION ALL SELECT 3, CURRENT_DATE
    UNION ALL SELECT 5, DATEADD('DAY', -3, CURRENT_DATE)
    UNION ALL SELECT 5, DATEADD('DAY', -1, CURRENT_DATE)
    UNION ALL SELECT 6, DATEADD('DAY', -6, CURRENT_DATE)
    UNION ALL SELECT 6, DATEADD('DAY', -3, CURRENT_DATE)
    UNION ALL SELECT 6, DATEADD('DAY', -1, CURRENT_DATE)
    UNION ALL SELECT 8, DATEADD('DAY', -2, CURRENT_DATE)
    UNION ALL SELECT 8, CURRENT_DATE
    UNION ALL SELECT 1, DATEADD('DAY', -160, CURRENT_DATE)
    UNION ALL SELECT 6, DATEADD('DAY', -160, CURRENT_DATE)
    UNION ALL SELECT 2, DATEADD('DAY', -152, CURRENT_DATE)
    UNION ALL SELECT 8, DATEADD('DAY', -152, CURRENT_DATE)
    UNION ALL SELECT 1, DATEADD('DAY', -145, CURRENT_DATE)
    UNION ALL SELECT 3, DATEADD('DAY', -145, CURRENT_DATE)
    UNION ALL SELECT 1, DATEADD('DAY', -132, CURRENT_DATE)
    UNION ALL SELECT 2, DATEADD('DAY', -132, CURRENT_DATE)
    UNION ALL SELECT 6, DATEADD('DAY', -132, CURRENT_DATE)
    UNION ALL SELECT 3, DATEADD('DAY', -124, CURRENT_DATE)
    UNION ALL SELECT 8, DATEADD('DAY', -124, CURRENT_DATE)
    UNION ALL SELECT 1, DATEADD('DAY', -118, CURRENT_DATE)
    UNION ALL SELECT 5, DATEADD('DAY', -118, CURRENT_DATE)
    UNION ALL SELECT 1, DATEADD('DAY', -102, CURRENT_DATE)
    UNION ALL SELECT 2, DATEADD('DAY', -102, CURRENT_DATE)
    UNION ALL SELECT 3, DATEADD('DAY', -102, CURRENT_DATE)
    UNION ALL SELECT 6, DATEADD('DAY', -102, CURRENT_DATE)
    UNION ALL SELECT 5, DATEADD('DAY', -94,  CURRENT_DATE)
    UNION ALL SELECT 8, DATEADD('DAY', -94,  CURRENT_DATE)
    UNION ALL SELECT 1, DATEADD('DAY', -88,  CURRENT_DATE)
    UNION ALL SELECT 2, DATEADD('DAY', -88,  CURRENT_DATE)
    UNION ALL SELECT 1, DATEADD('DAY', -72,  CURRENT_DATE)
    UNION ALL SELECT 2, DATEADD('DAY', -72,  CURRENT_DATE)
    UNION ALL SELECT 3, DATEADD('DAY', -72,  CURRENT_DATE)
    UNION ALL SELECT 5, DATEADD('DAY', -72,  CURRENT_DATE)
    UNION ALL SELECT 6, DATEADD('DAY', -72,  CURRENT_DATE)
    UNION ALL SELECT 8, DATEADD('DAY', -72,  CURRENT_DATE)
    UNION ALL SELECT 1, DATEADD('DAY', -64,  CURRENT_DATE)
    UNION ALL SELECT 3, DATEADD('DAY', -64,  CURRENT_DATE)
    UNION ALL SELECT 2, DATEADD('DAY', -58,  CURRENT_DATE)
    UNION ALL SELECT 6, DATEADD('DAY', -58,  CURRENT_DATE)
    UNION ALL SELECT 1, DATEADD('DAY', -42,  CURRENT_DATE)
    UNION ALL SELECT 2, DATEADD('DAY', -42,  CURRENT_DATE)
    UNION ALL SELECT 3, DATEADD('DAY', -42,  CURRENT_DATE)
    UNION ALL SELECT 5, DATEADD('DAY', -42,  CURRENT_DATE)
    UNION ALL SELECT 6, DATEADD('DAY', -42,  CURRENT_DATE)
    UNION ALL SELECT 8, DATEADD('DAY', -42,  CURRENT_DATE)
    UNION ALL SELECT 1, DATEADD('DAY', -35,  CURRENT_DATE)
    UNION ALL SELECT 2, DATEADD('DAY', -35,  CURRENT_DATE)
    UNION ALL SELECT 6, DATEADD('DAY', -35,  CURRENT_DATE)
    UNION ALL SELECT 3, DATEADD('DAY', -28,  CURRENT_DATE)
    UNION ALL SELECT 5, DATEADD('DAY', -28,  CURRENT_DATE)
    UNION ALL SELECT 8, DATEADD('DAY', -28,  CURRENT_DATE)
) WHERE NOT EXISTS (SELECT 1 FROM attendance);

-- Workouts with body-weight progression (for the weight chart)
INSERT INTO workouts (member_id, workout_date, activity, minutes, weight)
SELECT * FROM (
    SELECT 1 AS c1, DATEADD('DAY', -28, CURRENT_DATE) AS c2, 'Weight Training' AS c3, 60 AS c4, 78.5 AS c5
    UNION ALL SELECT 1, DATEADD('DAY', -21, CURRENT_DATE), 'Weight Training', 65, 77.8
    UNION ALL SELECT 1, DATEADD('DAY', -14, CURRENT_DATE), 'Cardio',          45, 77.0
    UNION ALL SELECT 1, DATEADD('DAY', -7,  CURRENT_DATE), 'Weight Training', 60, 76.4
    UNION ALL SELECT 1, DATEADD('DAY', -1,  CURRENT_DATE), 'Yoga',            40, 75.9
    UNION ALL SELECT 2, DATEADD('DAY', -21, CURRENT_DATE), 'Cardio',          40, 62.0
    UNION ALL SELECT 2, DATEADD('DAY', -14, CURRENT_DATE), 'Yoga',            45, 61.4
    UNION ALL SELECT 2, DATEADD('DAY', -7,  CURRENT_DATE), 'Cardio',          50, 60.9
    UNION ALL SELECT 2, DATEADD('DAY', -1,  CURRENT_DATE), 'Weight Training', 55, 60.3
    UNION ALL SELECT 3, DATEADD('DAY', -14, CURRENT_DATE), 'Weight Training', 70, 84.2
    UNION ALL SELECT 3, DATEADD('DAY', -7,  CURRENT_DATE), 'Weight Training', 70, 84.8
    UNION ALL SELECT 3, CURRENT_DATE,                     'Cardio',          35, 85.1
    UNION ALL SELECT 6, DATEADD('DAY', -14, CURRENT_DATE), 'Yoga',            50, 55.6
    UNION ALL SELECT 6, DATEADD('DAY', -7,  CURRENT_DATE), 'Cardio',          45, 55.2
    UNION ALL SELECT 6, DATEADD('DAY', -1,  CURRENT_DATE), 'Yoga',            50, 54.9
    UNION ALL SELECT 8, DATEADD('DAY', -7,  CURRENT_DATE), 'Cardio',          40, 68.4
    UNION ALL SELECT 8, CURRENT_DATE,                     'Weight Training', 50, 68.0
    UNION ALL SELECT 1, DATEADD('DAY', -56, CURRENT_DATE), 'Weight Training', 55, 80.2
    UNION ALL SELECT 1, DATEADD('DAY', -49, CURRENT_DATE), 'Cardio',          40, 79.6
    UNION ALL SELECT 1, DATEADD('DAY', -42, CURRENT_DATE), 'Weight Training', 60, 79.0
    UNION ALL SELECT 1, DATEADD('DAY', -35, CURRENT_DATE), 'Weight Training', 60, 78.9
    UNION ALL SELECT 2, DATEADD('DAY', -42, CURRENT_DATE), 'Cardio',          35, 63.4
    UNION ALL SELECT 2, DATEADD('DAY', -35, CURRENT_DATE), 'Yoga',            40, 62.8
    UNION ALL SELECT 2, DATEADD('DAY', -28, CURRENT_DATE), 'Cardio',          40, 62.5
    UNION ALL SELECT 3, DATEADD('DAY', -28, CURRENT_DATE), 'Weight Training', 65, 83.4
    UNION ALL SELECT 3, DATEADD('DAY', -21, CURRENT_DATE), 'Weight Training', 65, 83.9
    UNION ALL SELECT 4, DATEADD('DAY', -20, CURRENT_DATE), 'Yoga',            30, 58.2
    UNION ALL SELECT 5, DATEADD('DAY', -14, CURRENT_DATE), 'Cardio',          40, 72.4
    UNION ALL SELECT 5, DATEADD('DAY', -7,  CURRENT_DATE), 'Weight Training', 50, 72.0
    UNION ALL SELECT 5, DATEADD('DAY', -2,  CURRENT_DATE), 'Cardio',          35, 71.6
    UNION ALL SELECT 6, DATEADD('DAY', -35, CURRENT_DATE), 'Yoga',            45, 56.8
    UNION ALL SELECT 6, DATEADD('DAY', -28, CURRENT_DATE), 'Cardio',          40, 56.3
    UNION ALL SELECT 6, DATEADD('DAY', -21, CURRENT_DATE), 'Yoga',            45, 55.9
    UNION ALL SELECT 8, DATEADD('DAY', -28, CURRENT_DATE), 'Cardio',          35, 69.5
    UNION ALL SELECT 8, DATEADD('DAY', -21, CURRENT_DATE), 'Weight Training', 45, 69.0
    UNION ALL SELECT 8, DATEADD('DAY', -14, CURRENT_DATE), 'Cardio',          40, 68.8
    UNION ALL SELECT 8, DATEADD('DAY', -6, CURRENT_DATE), 'Weight Training', 45, 68.2
    UNION ALL SELECT 2, DATEADD('DAY', -5, CURRENT_DATE), 'Cardio',          40, 60.6
    UNION ALL SELECT 1, DATEADD('DAY', -4, CURRENT_DATE), 'Yoga',            35, 76.2
    UNION ALL SELECT 3, DATEADD('DAY', -3, CURRENT_DATE), 'Weight Training', 60, 85.0
    UNION ALL SELECT 6, DATEADD('DAY', -3, CURRENT_DATE), 'Cardio',          40, 55.0
) WHERE NOT EXISTS (SELECT 1 FROM workouts);

-- Diet plans (Phase 2): realistic Indian meals. General guidance only.
INSERT INTO diet_plans (id, name, goal, calories, breakfast, lunch, dinner, snacks)
SELECT * FROM (
    SELECT 1 AS c1, 'Weight Loss Plan' AS c2, 'Weight Loss' AS c3, 1600 AS c4, '2 idli with sambar and mint chutney, or vegetable upma (1 cup) with buttermilk' AS c5, '1 cup brown rice or 2 phulka, dal, mixed vegetable poriyal, curd and salad' AS c6, '2 phulka with vegetable curry and clear soup, or grilled paneer with sauteed vegetables' AS c7, 'Sprouted moong chaat, one fruit, or roasted chana (small handful)' AS c8
    UNION ALL SELECT 2, 'Muscle Gain Plan', 'Muscle Gain', 2800,
        '4 idli with sambar and coconut chutney, 2 boiled eggs, banana and a glass of milk',
        '2 cups rice, chicken curry or paneer butter masala, dal, curd and vegetables',
        '3 phulka or 1.5 cups rice, egg curry or soya chunk curry, dal and salad',
        'Peanut butter sandwich, protein shake or milk with banana, handful of mixed nuts'
    UNION ALL SELECT 3, 'Balanced Plan', 'Balanced', 2200,
        '2 dosa with sambar and chutney, or pongal (1 cup) with boiled egg',
        '1.5 cups rice or 3 phulka, dal, vegetable curry, curd and salad',
        '2 phulka with paneer or chicken curry and sauteed vegetables',
        'Curd with fruit, sprouts salad, or a small bowl of roasted makhana'
    UNION ALL SELECT 4, 'High Protein Plan', 'High Protein', 2400,
        'Moong dal chilla (2) with paneer filling, or 3 boiled eggs with whole wheat toast',
        '1.5 cups rice or 2 phulka, grilled chicken or paneer (150 g), dal and curd',
        'Egg white omelette or soya chunk curry with 2 phulka and salad',
        'Greek curd / hung curd bowl, sprouted chana, or a glass of milk'
) WHERE NOT EXISTS (SELECT 1 FROM diet_plans);

UPDATE diet_plans SET breakfast_kcal=400, lunch_kcal=560, dinner_kcal=480, snacks_kcal=160 WHERE id=1 AND breakfast_kcal=0;
UPDATE diet_plans SET breakfast_kcal=700, lunch_kcal=980, dinner_kcal=840, snacks_kcal=280 WHERE id=2 AND breakfast_kcal=0;
UPDATE diet_plans SET breakfast_kcal=550, lunch_kcal=770, dinner_kcal=660, snacks_kcal=220 WHERE id=3 AND breakfast_kcal=0;
UPDATE diet_plans SET breakfast_kcal=600, lunch_kcal=840, dinner_kcal=720, snacks_kcal=240 WHERE id=4 AND breakfast_kcal=0;

-- Diet assignments: Arun follows Muscle Gain, Priya follows Weight Loss.
INSERT INTO member_diets (id, member_id, diet_plan_id, assigned_date, assigned_by)
SELECT * FROM (
    SELECT 1 AS c1, 1 AS c2, 2 AS c3, DATEADD('DAY', -10, CURRENT_DATE) AS c4, 'Head Trainer' AS c5
    UNION ALL SELECT 2, 2, 1, DATEADD('DAY', -6, CURRENT_DATE), 'Head Trainer'
) WHERE NOT EXISTS (SELECT 1 FROM member_diets);

-- Trainer ratings (Phase 2): members rate the Head Trainer, 1 to 5 stars.
INSERT INTO ratings (id, member_id, trainer_name, stars, comment, rating_date)
SELECT * FROM (
    SELECT 1 AS c1, 3 AS c2, 'Head Trainer' AS c3, 5 AS c4, 'Very motivating. Corrects my form in every session.' AS c5, DATEADD('DAY', -12, CURRENT_DATE) AS c6
    UNION ALL SELECT 2, 6, 'Head Trainer', 5, 'Diet plan is practical and easy to follow at home.', DATEADD('DAY', -9, CURRENT_DATE)
    UNION ALL SELECT 3, 2, 'Head Trainer', 4, 'Good guidance. Morning batch is a little crowded.', DATEADD('DAY', -5, CURRENT_DATE)
    UNION ALL SELECT 4, 8, 'Head Trainer', 4, 'Explains each workout clearly. Happy with progress.', DATEADD('DAY', -3, CURRENT_DATE)
    UNION ALL SELECT 5, 1, 'Head Trainer', 5, 'Weight is coming down steadily. Best trainer here.', DATEADD('DAY', -2, CURRENT_DATE)
) WHERE NOT EXISTS (SELECT 1 FROM ratings);

-- Restart auto-increment ids safely on EVERY start: next id is always
-- one more than the biggest existing id (and at least 100 for plans and
-- members, after the explicit sample ids). This dynamic form can never
-- go backwards, so a member registered as id 100 before a restart is
-- followed by id 101 after the restart - no duplicate-key clash.
ALTER TABLE plans ALTER COLUMN id RESTART WITH (SELECT GREATEST(COALESCE(MAX(id), 0) + 1, 100) FROM plans);
ALTER TABLE members ALTER COLUMN id RESTART WITH (SELECT GREATEST(COALESCE(MAX(id), 0) + 1, 100) FROM members);
ALTER TABLE users ALTER COLUMN id RESTART WITH (SELECT COALESCE(MAX(id), 0) + 1 FROM users);
ALTER TABLE renewals ALTER COLUMN id RESTART WITH (SELECT COALESCE(MAX(id), 0) + 1 FROM renewals);
ALTER TABLE attendance ALTER COLUMN id RESTART WITH (SELECT COALESCE(MAX(id), 0) + 1 FROM attendance);
ALTER TABLE workouts ALTER COLUMN id RESTART WITH (SELECT COALESCE(MAX(id), 0) + 1 FROM workouts);
ALTER TABLE diet_plans ALTER COLUMN id RESTART WITH (SELECT COALESCE(MAX(id), 0) + 1 FROM diet_plans);
ALTER TABLE member_diets ALTER COLUMN id RESTART WITH (SELECT COALESCE(MAX(id), 0) + 1 FROM member_diets);
ALTER TABLE ratings ALTER COLUMN id RESTART WITH (SELECT COALESCE(MAX(id), 0) + 1 FROM ratings);


-- Weekly classes (fix round): six classes spread across the week.
INSERT INTO classes (id, name, trainer, day_of_week, start_time, capacity)
SELECT * FROM (
    SELECT 1 AS c1, 'Yoga' AS c2, 'Head Trainer' AS c3, 'MONDAY' AS c4, '06:00' AS c5, 20 AS c6
    UNION ALL SELECT 2, 'HIIT',       'Head Trainer', 'TUESDAY',   '07:00', 16
    UNION ALL SELECT 3, 'Strength',   'Head Trainer', 'WEDNESDAY', '18:00', 14
    UNION ALL SELECT 4, 'Zumba',      'Head Trainer', 'THURSDAY',  '17:30', 25
    UNION ALL SELECT 5, 'Spin',       'Head Trainer', 'FRIDAY',    '06:30', 12
    UNION ALL SELECT 6, 'CrossFit',   'Head Trainer', 'SATURDAY',  '08:00', 15
) WHERE NOT EXISTS (SELECT 1 FROM classes);

-- A few bookings for the NEXT occurrence of each class day, computed
-- from CURRENT_DATE (H2 DAYOFWEEK: 1 = Sunday .. 7 = Saturday, so
-- Monday = 2, Tuesday = 3, Wednesday = 4, Saturday = 7). MOD gives
-- the days to add; 0 means the class runs today.
INSERT INTO class_bookings (class_id, member_id, booking_date)
SELECT * FROM (
    SELECT 1 AS c1, 1 AS c2, DATEADD('DAY', MOD(2 - DAYOFWEEK(CURRENT_DATE) + 7, 7), CURRENT_DATE) AS c3
    UNION ALL SELECT 1, 3, DATEADD('DAY', MOD(2 - DAYOFWEEK(CURRENT_DATE) + 7, 7), CURRENT_DATE)
    UNION ALL SELECT 1, 6, DATEADD('DAY', MOD(2 - DAYOFWEEK(CURRENT_DATE) + 7, 7), CURRENT_DATE)
    UNION ALL SELECT 2, 1, DATEADD('DAY', MOD(3 - DAYOFWEEK(CURRENT_DATE) + 7, 7), CURRENT_DATE)
    UNION ALL SELECT 2, 2, DATEADD('DAY', MOD(3 - DAYOFWEEK(CURRENT_DATE) + 7, 7), CURRENT_DATE)
    UNION ALL SELECT 3, 3, DATEADD('DAY', MOD(4 - DAYOFWEEK(CURRENT_DATE) + 7, 7), CURRENT_DATE)
    UNION ALL SELECT 3, 8, DATEADD('DAY', MOD(4 - DAYOFWEEK(CURRENT_DATE) + 7, 7), CURRENT_DATE)
    UNION ALL SELECT 6, 1, DATEADD('DAY', MOD(7 - DAYOFWEEK(CURRENT_DATE) + 7, 7), CURRENT_DATE)
    UNION ALL SELECT 6, 5, DATEADD('DAY', MOD(7 - DAYOFWEEK(CURRENT_DATE) + 7, 7), CURRENT_DATE)
) WHERE NOT EXISTS (SELECT 1 FROM class_bookings);

-- Equipment (fix round): eight items across three zones. Three are
-- past the 90-day service mark on a fresh database (Cable Station,
-- Smith Machine, Rowing Machine) so the maintenance-due badge shows.
INSERT INTO equipment (id, name, zone, quantity, status, last_service_date)
SELECT * FROM (
    SELECT 1 AS c1, 'Treadmill' AS c2, 'Cardio Zone' AS c3, 6 AS c4, 'WORKING' AS c5, DATEADD('DAY', -20, CURRENT_DATE) AS c6
    UNION ALL SELECT 2, 'Elliptical Trainer', 'Cardio Zone',   4,  'WORKING',     DATEADD('DAY', -45, CURRENT_DATE)
    UNION ALL SELECT 3, 'Cable Station',      'Strength Zone', 2,  'WORKING',     DATEADD('DAY', -100, CURRENT_DATE)
    UNION ALL SELECT 4, 'Smith Machine',      'Strength Zone', 1,  'MAINTENANCE', DATEADD('DAY', -95, CURRENT_DATE)
    UNION ALL SELECT 5, 'Dumbbell Set',       'Free Weights',  12, 'WORKING',     DATEADD('DAY', -30, CURRENT_DATE)
    UNION ALL SELECT 6, 'Bench Press',        'Free Weights',  3,  'WORKING',     DATEADD('DAY', -15, CURRENT_DATE)
    UNION ALL SELECT 7, 'Rowing Machine',     'Cardio Zone',   3,  'MAINTENANCE', DATEADD('DAY', -120, CURRENT_DATE)
    UNION ALL SELECT 8, 'Leg Press',          'Strength Zone', 2,  'WORKING',     DATEADD('DAY', -60, CURRENT_DATE)
) WHERE NOT EXISTS (SELECT 1 FROM equipment);

-- Same restart-safe id rule for the fix-round tables.
ALTER TABLE classes ALTER COLUMN id RESTART WITH (SELECT COALESCE(MAX(id), 0) + 1 FROM classes);
ALTER TABLE class_bookings ALTER COLUMN id RESTART WITH (SELECT COALESCE(MAX(id), 0) + 1 FROM class_bookings);
ALTER TABLE equipment ALTER COLUMN id RESTART WITH (SELECT COALESCE(MAX(id), 0) + 1 FROM equipment);

-- Trainers (trainer-management round): demo seed, admin can edit.
INSERT INTO trainers (id, name, specialization, email, phone, experience_years, active)
SELECT * FROM (
    SELECT 1 AS c1, 'Head Trainer' AS c2, 'Head Coach' AS c3, 'head.trainer@example.com' AS c4, '+91 90000 00001' AS c5, 8 AS c6, TRUE AS c7
    UNION ALL SELECT 2, 'Strength Coach', 'Strength & Conditioning', 'strength.coach@example.com', '+91 90000 00002', 5, TRUE
    UNION ALL SELECT 3, 'Yoga Instructor', 'Yoga & Mobility', 'yoga.instructor@example.com', '+91 90000 00003', 4, TRUE
) WHERE NOT EXISTS (SELECT 1 FROM trainers);

-- Link existing ratings/classes to trainers (only rows not linked yet,
-- so admin edits are never overwritten on restart).
UPDATE ratings SET trainer_id = CASE id WHEN 2 THEN 2 WHEN 3 THEN 3 ELSE 1 END,
       trainer_name = CASE id WHEN 2 THEN 'Strength Coach'
                              WHEN 3 THEN 'Yoga Instructor'
                              ELSE trainer_name END
 WHERE trainer_id IS NULL;
UPDATE classes SET trainer_id = CASE name WHEN 'Yoga' THEN 3
                                           WHEN 'Strength' THEN 2
                                           WHEN 'CrossFit' THEN 2
                                           ELSE 1 END,
       trainer = CASE name WHEN 'Yoga' THEN 'Yoga Instructor'
                           WHEN 'Strength' THEN 'Strength Coach'
                           WHEN 'CrossFit' THEN 'Strength Coach'
                           ELSE trainer END
 WHERE trainer_id IS NULL;
ALTER TABLE trainers ALTER COLUMN id RESTART WITH (SELECT COALESCE(MAX(id), 0) + 1 FROM trainers);
