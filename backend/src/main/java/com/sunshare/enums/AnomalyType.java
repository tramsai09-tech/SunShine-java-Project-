package com.sunshare.enums;

/** Rule-based data quality anomaly categories flagged during reading validation. */
public enum AnomalyType {
    NEGATIVE_VALUE,
    DUPLICATE_PERIOD,
    MISSING_PERIOD,
    CAPACITY_EXCEEDED,
    HISTORICAL_SPIKE,
    CUMULATIVE_SEQUENCE_ERROR,
    MISSING_EVIDENCE,
    INVALID_PERIOD
}
