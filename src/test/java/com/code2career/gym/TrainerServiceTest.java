package com.code2career.gym;

import com.code2career.gym.model.Member;
import com.code2career.gym.model.Trainer;
import com.code2career.gym.service.ClassBookingService;
import com.code2career.gym.service.GymService;
import com.code2career.gym.service.RatingService;
import com.code2career.gym.service.TrainerService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.LocalDate;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Trainer management tests: admin add/edit validation, duplicate
 * email, deactivate keeps history, per-trainer rating average and
 * classes taught by a chosen trainer.
 */
@SpringBootTest
class TrainerServiceTest {

    @Autowired private TrainerService trainerService;
    @Autowired private RatingService ratingService;
    @Autowired private ClassBookingService classService;
    @Autowired private GymService gymService;

    private final LocalDate today = LocalDate.now();

    private String uniqueEmail() {
        return "trainer." + UUID.randomUUID().toString().substring(0, 8)
                + "@example.com";
    }

    private Long addMember() {
        Member member = new Member();
        member.setName("Trainer Test Member");
        member.setEmail("ttm." + UUID.randomUUID().toString()
                .substring(0, 8) + "@example.com");
        member.setValidUntil(today.plusDays(30));
        return gymService.addMember(member);
    }

    @Test
    void seedTrainersExistWithStats() {
        var trainers = trainerService.getAllTrainers();
        assertTrue(trainers.size() >= 3);
        Trainer head = trainerService.getTrainerById(1L);
        assertEquals("Head Trainer", head.getName());
        assertTrue(head.isActive());
        assertTrue(head.getClassCount() >= 1);
    }

    @Test
    void addTrainerValidationAndDuplicateEmail() {
        String email = uniqueEmail();
        Long id = trainerService.addTrainer("Cardio Coach", "Cardio & HIIT",
                email, "+91 90000 00009", 3);
        assertNotNull(id);
        // Duplicate email (even different case) is rejected.
        assertThrows(IllegalArgumentException.class, () ->
                trainerService.addTrainer("Copy Coach", "Cardio",
                        email.toUpperCase(), "+91 90000 00010", 1));
        // Invalid email, blank name, negative experience rejected.
        assertThrows(IllegalArgumentException.class, () ->
                trainerService.addTrainer("Bad Email", "Cardio",
                        "not-an-email", "+91 90000 00010", 1));
        assertThrows(IllegalArgumentException.class, () ->
                trainerService.addTrainer(" ", "Cardio",
                        uniqueEmail(), "+91 90000 00010", 1));
        assertThrows(IllegalArgumentException.class, () ->
                trainerService.addTrainer("Negative Exp", "Cardio",
                        uniqueEmail(), "+91 90000 00010", -1));
        // Edit keeps own email, rejects another trainer's email.
        trainerService.updateTrainer(id, "Cardio Coach Pro", "Cardio & HIIT",
                email, "+91 90000 00011", 4);
        assertEquals("Cardio Coach Pro",
                trainerService.getTrainerById(id).getName());
        assertThrows(IllegalArgumentException.class, () ->
                trainerService.updateTrainer(id, "Cardio Coach Pro", "Cardio",
                        "head.trainer@example.com", "+91 90000 00011", 4));
    }

    @Test
    void deactivateKeepsHistoryAndBlocksNewRatingAndClass() {
        Long trainerId = trainerService.addTrainer("Temp Coach", "Mobility",
                uniqueEmail(), "+91 90000 00012", 2);
        Long memberId = addMember();
        ratingService.addRating(memberId, trainerId, 5, "Great", today);
        assertEquals(5.0, ratingService.getAverageRatingForTrainer(trainerId));

        assertFalse(trainerService.toggleActive(trainerId));
        // History kept: average still readable, not in active pick-list.
        assertEquals(5.0, ratingService.getAverageRatingForTrainer(trainerId));
        assertTrue(trainerService.getActiveTrainers().stream()
                .noneMatch(t -> t.getId().equals(trainerId)));
        // New rating / class for an inactive trainer is rejected.
        Long member2 = addMember();
        assertThrows(IllegalArgumentException.class, () ->
                ratingService.addRating(member2, trainerId, 4, "x", today));
        assertThrows(IllegalArgumentException.class, () ->
                classService.addClass("Temp Class", trainerId,
                        today.getDayOfWeek().name(), "06:00", 10));
        // Reactivate works.
        assertTrue(trainerService.toggleActive(trainerId));
    }

    @Test
    void ratingAveragePerTrainerAndClassWithTrainer() {
        Long trainerId = trainerService.addTrainer("Spin Coach", "Spin Cycling",
                uniqueEmail(), "+91 90000 00013", 6);
        Long m1 = addMember();
        Long m2 = addMember();
        ratingService.addRating(m1, trainerId, 5, "Superb", today);
        ratingService.addRating(m2, trainerId, 3, "Okay", today);
        assertEquals(4.0, ratingService.getAverageRatingForTrainer(trainerId));
        Trainer trainer = trainerService.getTrainerById(trainerId);
        assertEquals(4.0, trainer.getAverageRating());
        assertEquals(2, trainer.getRatingCount());

        Long classId = classService.addClass(
                "Spin Test " + UUID.randomUUID().toString().substring(0, 6),
                trainerId, today.getDayOfWeek().name(), "07:00", 12);
        var gymClass = classService.getClassById(classId);
        assertEquals(trainerId, gymClass.getTrainerId());
        assertEquals("Spin Coach", gymClass.getTrainer());
        assertEquals(1, trainerService.getTrainerById(trainerId).getClassCount());
    }
}
