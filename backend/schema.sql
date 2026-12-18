-- SunShare MySQL Database Schema
-- Community Renewable Energy Intelligence & Exchange Platform

CREATE DATABASE IF NOT EXISTS sunshare_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE sunshare_db;

-- 1. Communities
CREATE TABLE IF NOT EXISTS communities (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    address VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    contact_number VARCHAR(30) NOT NULL,
    contact_email VARCHAR(150),
    description TEXT,
    approx_residences INT,
    num_blocks INT,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_communities_status (status),
    INDEX idx_communities_city_state (city, state)
) ENGINE=InnoDB;

-- 2. Residences
CREATE TABLE IF NOT EXISTS residences (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    community_id BIGINT NOT NULL,
    block_number VARCHAR(30) NOT NULL,
    flat_number VARCHAR(30) NOT NULL,
    street VARCHAR(100),
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_residences_community FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE,
    CONSTRAINT uk_residence_community_block_flat UNIQUE (community_id, block_number, flat_number),
    INDEX idx_residences_community (community_id)
) ENGINE=InnoDB;

-- 3. Users
CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    community_id BIGINT NULL,
    residence_id BIGINT NULL,
    name VARCHAR(120) NOT NULL,
    username VARCHAR(80) NOT NULL,
    email VARCHAR(150),
    phone VARCHAR(30),
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL,
    member_type VARCHAR(20) NULL,
    account_status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    profile_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_users_community FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE SET NULL,
    CONSTRAINT fk_users_residence FOREIGN KEY (residence_id) REFERENCES residences(id) ON DELETE SET NULL,
    CONSTRAINT uk_users_community_username UNIQUE (community_id, username),
    INDEX idx_users_role (role),
    INDEX idx_users_community (community_id),
    INDEX idx_users_residence (residence_id)
) ENGINE=InnoDB;

-- 4. Installations
CREATE TABLE IF NOT EXISTS installations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    community_id BIGINT NOT NULL,
    residence_id BIGINT NOT NULL,
    owner_id BIGINT NOT NULL,
    installation_name VARCHAR(150) NOT NULL,
    installation_type VARCHAR(40) NOT NULL,
    capacity_kw DECIMAL(10, 2) NOT NULL,
    location VARCHAR(200),
    commissioned_on DATE,
    inverter_brand VARCHAR(100),
    inverter_model VARCHAR(100),
    supporting_doc_url VARCHAR(500),
    status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED',
    review_remarks TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_installations_community FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE,
    CONSTRAINT fk_installations_residence FOREIGN KEY (residence_id) REFERENCES residences(id) ON DELETE CASCADE,
    CONSTRAINT fk_installations_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_installations_community_status (community_id, status),
    INDEX idx_installations_residence (residence_id)
) ENGINE=InnoDB;

-- 5. Meters
CREATE TABLE IF NOT EXISTS meters (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    residence_id BIGINT NOT NULL,
    installation_id BIGINT NULL,
    meter_identifier VARCHAR(80) NOT NULL,
    meter_type VARCHAR(30) NOT NULL,
    source_type VARCHAR(40) NOT NULL,
    unit VARCHAR(10) NOT NULL DEFAULT 'kWh',
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_meters_residence FOREIGN KEY (residence_id) REFERENCES residences(id) ON DELETE CASCADE,
    CONSTRAINT fk_meters_installation FOREIGN KEY (installation_id) REFERENCES installations(id) ON DELETE SET NULL,
    CONSTRAINT uk_meters_residence_identifier UNIQUE (residence_id, meter_identifier),
    INDEX idx_meters_residence (residence_id)
) ENGINE=InnoDB;

-- 6. Energy Readings
CREATE TABLE IF NOT EXISTS energy_readings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    community_id BIGINT NOT NULL,
    residence_id BIGINT NOT NULL,
    meter_id BIGINT NOT NULL,
    installation_id BIGINT NULL,
    submitted_by BIGINT NOT NULL,
    reading_type VARCHAR(20) NOT NULL,
    reading_mode VARCHAR(30) NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    quantity_kwh DECIMAL(12, 3) NOT NULL,
    calculated_kwh DECIMAL(12, 3) NULL,
    is_correction BOOLEAN NOT NULL DEFAULT FALSE,
    parent_reading_id BIGINT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_readings_community FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE,
    CONSTRAINT fk_readings_residence FOREIGN KEY (residence_id) REFERENCES residences(id) ON DELETE CASCADE,
    CONSTRAINT fk_readings_meter FOREIGN KEY (meter_id) REFERENCES meters(id) ON DELETE CASCADE,
    CONSTRAINT fk_readings_installation FOREIGN KEY (installation_id) REFERENCES installations(id) ON DELETE SET NULL,
    CONSTRAINT fk_readings_submitted_by FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_readings_parent FOREIGN KEY (parent_reading_id) REFERENCES energy_readings(id) ON DELETE SET NULL,
    INDEX idx_readings_community_status (community_id, status),
    INDEX idx_readings_meter_period (meter_id, period_start, period_end),
    INDEX idx_readings_type_status (reading_type, status)
) ENGINE=InnoDB;

-- 7. Reading Evidence
CREATE TABLE IF NOT EXISTS reading_evidence (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    reading_id BIGINT NOT NULL,
    file_url VARCHAR(500) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    file_type VARCHAR(50) NOT NULL,
    evidence_type VARCHAR(40) NOT NULL,
    uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_evidence_reading FOREIGN KEY (reading_id) REFERENCES energy_readings(id) ON DELETE CASCADE,
    INDEX idx_evidence_reading (reading_id)
) ENGINE=InnoDB;

-- 8. Reading Reviews
CREATE TABLE IF NOT EXISTS reading_reviews (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    reading_id BIGINT NOT NULL,
    reviewer_id BIGINT NOT NULL,
    decision VARCHAR(30) NOT NULL,
    remarks TEXT,
    reviewed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_reviews_reading FOREIGN KEY (reading_id) REFERENCES energy_readings(id) ON DELETE CASCADE,
    CONSTRAINT fk_reviews_reviewer FOREIGN KEY (reviewer_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_reviews_reading (reading_id)
) ENGINE=InnoDB;

-- 9. Anomalies
CREATE TABLE IF NOT EXISTS anomalies (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    reading_id BIGINT NOT NULL,
    community_id BIGINT NOT NULL,
    anomaly_type VARCHAR(50) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    detected_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at DATETIME NULL,
    CONSTRAINT fk_anomalies_reading FOREIGN KEY (reading_id) REFERENCES energy_readings(id) ON DELETE CASCADE,
    CONSTRAINT fk_anomalies_community FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE,
    INDEX idx_anomalies_community_status (community_id, status),
    INDEX idx_anomalies_reading (reading_id)
) ENGINE=InnoDB;

-- 10. Community Posts (Opportunity Board)
CREATE TABLE IF NOT EXISTS community_posts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    community_id BIGINT NOT NULL,
    author_id BIGINT NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(40) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_posts_community FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE,
    CONSTRAINT fk_posts_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_posts_community_status (community_id, status)
) ENGINE=InnoDB;

-- 11. Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    message VARCHAR(500) NOT NULL,
    notification_type VARCHAR(50) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_notifications_user_read (user_id, is_read)
) ENGINE=InnoDB;

-- 12. Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_id BIGINT NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(80) NOT NULL,
    entity_id BIGINT NULL,
    details TEXT,
    timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_entity (entity_type, entity_id),
    INDEX idx_audit_actor (actor_id)
) ENGINE=InnoDB;

-- 13. Emission Factors
CREATE TABLE IF NOT EXISTS emission_factors (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    region VARCHAR(100) NOT NULL,
    factor_kg_per_kwh DECIMAL(8, 4) NOT NULL,
    source VARCHAR(255) NOT NULL,
    effective_from DATE NOT NULL,
    effective_to DATE NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    INDEX idx_emission_region_active (region, is_active)
) ENGINE=InnoDB;