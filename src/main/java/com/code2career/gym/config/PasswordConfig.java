package com.code2career.gym.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Password hashing bean.
 * BCrypt turns a password like "admin123" into a one-way hash; the
 * database only ever stores the hash. It lives in its own config class
 * so UserService (which hashes new member passwords) and SecurityConfig
 * (which checks passwords at login) can both use it without a circular
 * dependency between the two classes.
 */
@Configuration
public class PasswordConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
