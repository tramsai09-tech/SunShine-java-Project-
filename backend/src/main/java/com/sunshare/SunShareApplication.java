package com.sunshare;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Main entry point for the SunShare Spring Boot application.
 * Bootstraps auto-configuration, component scanning under {@code com.sunshare},
 * and the embedded servlet container.
 */
@SpringBootApplication
public class SunShareApplication {

    public static void main(String[] args) {
        SpringApplication.run(SunShareApplication.class, args);
    }
}
