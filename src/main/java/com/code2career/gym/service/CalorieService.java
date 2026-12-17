package com.code2career.gym.service;

import com.code2career.gym.model.Workout;
import java.time.LocalDate;
import java.util.*;

/** Calorie-burn estimates. Formula: kcal = MET x weight(kg) x hours.
 *  MET = metabolic equivalent of task (standard activity intensity).
 *  Estimates only — actual burn varies; not medical advice. */
public final class CalorieService {
    private CalorieService() {}
    public static final int WEEKLY_GOAL_KCAL = 2000;
    public static final String DISCLAIMER =
        "Estimate only (MET formula) — actual calories vary by person. Not medical advice.";

    public static double metFor(String activity) {
        String a = activity == null ? "" : activity.toLowerCase(Locale.ROOT);
        if (a.contains("hiit") || a.contains("crossfit")) return 8.0;
        if (a.contains("run") || a.contains("jog")) return 9.8;
        if (a.contains("swim")) return 8.3;
        if (a.contains("zumba") || a.contains("dance")) return 7.3;
        if (a.contains("cycl") || a.contains("spin") || a.contains("bike")) return 7.5;
        if (a.contains("cardio")) return 7.0;
        if (a.contains("weight") || a.contains("strength") || a.contains("lift")) return 6.0;
        if (a.contains("walk")) return 3.5;
        if (a.contains("yoga") || a.contains("stretch")) return 2.5;
        return 5.0; // default moderate activity
    }
    public static long estimateKcal(String activity, int minutes, double weightKg) {
        if (minutes <= 0 || weightKg <= 0) return 0;
        return Math.round(metFor(activity) * weightKg * (minutes / 60.0));
    }
    /** Approx kg/month if weekly burn continues: 7700 kcal ~ 1 kg, ~4.33 weeks/month. */
    public static double projectedKgPerMonth(long weeklyKcal) {
        return Math.round(weeklyKcal * 4.33 / 7700.0 * 100) / 100.0;
    }
    public static Map<String,Object> summary(List<Workout> workouts, LocalDate today) {
        long todayKcal=0, weekKcal=0, totalKcal=0;
        for (Workout w : workouts) {
            long k = estimateKcal(w.getActivity(), w.getMinutes(), w.getWeight());
            totalKcal += k;
            if (w.getWorkoutDate().equals(today)) todayKcal += k;
            if (w.getWorkoutDate().isAfter(today.minusDays(7)) && !w.getWorkoutDate().isAfter(today)) weekKcal += k;
        }
        Map<String,Object> m = new LinkedHashMap<>();
        m.put("caloriesToday", todayKcal);
        m.put("caloriesWeek", weekKcal);
        m.put("caloriesTotal", totalKcal);
        m.put("calorieGoal", WEEKLY_GOAL_KCAL);
        m.put("calorieGoalPercent", Math.min(100, Math.round(100.0*weekKcal/WEEKLY_GOAL_KCAL)));
        m.put("projectedKgPerMonth", projectedKgPerMonth(weekKcal));
        return m;
    }
}
