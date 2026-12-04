ALTER TABLE skin_profiles ADD COLUMN scan_report JSON NULL;

CREATE TABLE skin_scan_photos (
    customer_id BIGINT NOT NULL,
    capture_index TINYINT UNSIGNED NOT NULL,
    image_bytes MEDIUMBLOB NOT NULL,
    PRIMARY KEY (customer_id, capture_index),
    FOREIGN KEY (customer_id) REFERENCES skin_profiles(customer_id) ON DELETE CASCADE
);
