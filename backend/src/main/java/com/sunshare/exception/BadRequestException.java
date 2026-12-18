package com.sunshare.exception;

/** Thrown when client input, parameters, or uploaded files fail validation (HTTP 400). */
public class BadRequestException extends RuntimeException {
    public BadRequestException(String message) {
        super(message);
    }
}
