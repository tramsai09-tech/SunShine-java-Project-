package com.sunshare.exception;

/** Thrown when a request conflicts with existing state, such as duplicate usernames or overlapping readings (HTTP 409). */
public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}
