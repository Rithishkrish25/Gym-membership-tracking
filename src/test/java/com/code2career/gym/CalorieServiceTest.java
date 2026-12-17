package com.code2career.gym;
import com.code2career.gym.model.Workout;
import com.code2career.gym.service.CalorieService;
import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;
class CalorieServiceTest {
    @Test void metTable() {
        assertEquals(3.5, CalorieService.metFor("Walking"));
        assertEquals(9.8, CalorieService.metFor("Running"));
        assertEquals(6.0, CalorieService.metFor("Weight Training"));
        assertEquals(2.5, CalorieService.metFor("Yoga"));
        assertEquals(8.0, CalorieService.metFor("HIIT"));
        assertEquals(5.0, CalorieService.metFor("Something Else"));
    }
    @Test void estimateFormula() { // 6 MET x 70kg x 1h = 420
        assertEquals(420, CalorieService.estimateKcal("Weight Training", 60, 70));
        assertEquals(0, CalorieService.estimateKcal("Yoga", 0, 70));
    }
    @Test void projection() { // 7700/week -> ~4.33 kg/month
        assertEquals(4.33, CalorieService.projectedKgPerMonth(7700), 0.001);
        assertEquals(0.0, CalorieService.projectedKgPerMonth(0), 0.001);
    }
    @Test void summaryWindows() {
        LocalDate today = LocalDate.of(2026,12,17);
        Workout a=new Workout(); a.setActivity("Cardio"); a.setMinutes(60); a.setWeight(70); a.setWorkoutDate(today);
        Workout b=new Workout(); b.setActivity("Yoga"); b.setMinutes(60); b.setWeight(70); b.setWorkoutDate(today.minusDays(30));
        var s=CalorieService.summary(List.of(a,b), today);
        assertEquals(490L, s.get("caloriesToday")); // 7*70*1
        assertEquals(490L, s.get("caloriesWeek"));
        assertEquals(665L, s.get("caloriesTotal")); // +2.5*70
    }
}
