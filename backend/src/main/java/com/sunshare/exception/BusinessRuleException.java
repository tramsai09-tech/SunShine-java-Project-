package com.sunshare.exception;

/** Thrown when an operation is syntactically valid but violates a domain business rule (HTTP 422). */
public class BusinessRuleException extends RuntimeException {
    public BusinessRuleException(String message) {
        super(message);
    }
}
