package com.sunshare.exception;

/** Thrown when an authenticated user attempts cross-community or unauthorized resource access (HTTP 403). */
public class ForbiddenOperationException extends RuntimeException {
    public ForbiddenOperationException(String message) {
        super(message);
    }
}
