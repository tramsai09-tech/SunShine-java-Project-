package com.sunshare.exception;

/** Thrown when a requested entity ID or record does not exist (HTTP 404). */
public class ResourceNotFoundException extends RuntimeException {
    public ResourceNotFoundException(String message) {
        super(message);
    }
}
