CREATE TABLE skin_profiles (
    customer_id BIGINT PRIMARY KEY,
    store_id BIGINT NOT NULL,
    skin_type_code VARCHAR(30) NOT NULL,
    concerns VARCHAR(300) NOT NULL,
    hydration TINYINT UNSIGNED NOT NULL,
    oiliness TINYINT UNSIGNED NOT NULL,
    measured_at TIMESTAMP(6) NOT NULL,
    is_demo BOOLEAN NOT NULL,
    personalization_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
    FOREIGN KEY (store_id) REFERENCES stores(id),
    FOREIGN KEY (skin_type_code) REFERENCES skin_types(code)
);

CREATE TABLE skin_scan_sessions (
    customer_id BIGINT PRIMARY KEY,
    pairing_code CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
    expires_at TIMESTAMP(6) NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);
