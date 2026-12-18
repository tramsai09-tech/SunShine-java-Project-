package com.sunshare.enums;

/** Verification lifecycle states for submitted energy readings (only APPROVED counts in totals). */
public enum ReadingStatus {
    SUBMITTED,
    AUTOMATIC_VALIDATION,
    PENDING_REVIEW,
    APPROVED,
    REJECTED,
    CORRECTION_REQUESTED
}
