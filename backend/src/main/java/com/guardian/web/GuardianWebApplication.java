package com.guardian.web;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class GuardianWebApplication {
    public static void main(String[] args) {
        SpringApplication.run(GuardianWebApplication.class, args);
    }
}
