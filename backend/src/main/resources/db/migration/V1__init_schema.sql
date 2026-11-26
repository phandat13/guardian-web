-- =========================================================
-- Guardian Web - schema
-- =========================================================

-- ---------- Danh mục tham chiếu ----------
CREATE TABLE skin_types (
    code        VARCHAR(30)  PRIMARY KEY,
    name        VARCHAR(60)  NOT NULL,
    sort_order  INT          NOT NULL DEFAULT 0
);

CREATE TABLE concerns (
    code        VARCHAR(30)  PRIMARY KEY,
    name        VARCHAR(60)  NOT NULL,
    sort_order  INT          NOT NULL DEFAULT 0
);

-- ---------- Sản phẩm ----------
CREATE TABLE products (
    id                    BIGINT AUTO_INCREMENT PRIMARY KEY,
    sku                   VARCHAR(30)   NOT NULL UNIQUE,
    barcode               VARCHAR(30)   UNIQUE,
    brand                 VARCHAR(80)   NOT NULL,
    name                  VARCHAR(200)  NOT NULL,
    category              VARCHAR(30)   NOT NULL,        -- CLEANSER, MOISTURIZER, SUNSCREEN, SERUM, BODY
    product_type          VARCHAR(80)   NOT NULL,        -- "Sữa rửa mặt", "Gel rửa mặt"...
    volume_ml             INT           NOT NULL,
    volume_label          VARCHAR(30)   NOT NULL,        -- "125 ml"
    price                 INT           NOT NULL,        -- VND
    image_url             VARCHAR(255),
    tint                  VARCHAR(20),                   -- màu nền thẻ sản phẩm
    description           TEXT,
    key_ingredients       TEXT,
    usage_guide           TEXT,
    default_dose_ml       DECIMAL(4,1)  NOT NULL DEFAULT 2.0,
    default_times_per_day INT           NOT NULL DEFAULT 2,
    search_text           VARCHAR(600)  NOT NULL,        -- chuỗi không dấu để tìm kiếm
    active                BIT(1)        NOT NULL DEFAULT 1,
    INDEX idx_products_category (category)
);

CREATE TABLE product_skin_types (
    product_id     BIGINT      NOT NULL,
    skin_type_code VARCHAR(30) NOT NULL,
    PRIMARY KEY (product_id, skin_type_code),
    FOREIGN KEY (product_id) REFERENCES products(id),
    FOREIGN KEY (skin_type_code) REFERENCES skin_types(code)
);

CREATE TABLE product_concerns (
    product_id   BIGINT      NOT NULL,
    concern_code VARCHAR(30) NOT NULL,
    PRIMARY KEY (product_id, concern_code),
    FOREIGN KEY (product_id) REFERENCES products(id),
    FOREIGN KEY (concern_code) REFERENCES concerns(code)
);

-- ---------- Cửa hàng & tồn kho ----------
CREATE TABLE stores (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    code        VARCHAR(20)  NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    area        VARCHAR(100) NOT NULL,
    address     VARCHAR(255) NOT NULL,
    open_hours  VARCHAR(60)  NOT NULL
);

CREATE TABLE inventory (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    store_id    BIGINT NOT NULL,
    product_id  BIGINT NOT NULL,
    quantity    INT    NOT NULL DEFAULT 0,
    UNIQUE KEY uk_inventory (store_id, product_id),
    FOREIGN KEY (store_id) REFERENCES stores(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- ---------- Khách hàng / Hội Cam / OTP ----------
CREATE TABLE customers (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    phone       VARCHAR(15)  NOT NULL UNIQUE,
    full_name   VARCHAR(100),
    is_member   BIT(1)       NOT NULL DEFAULT 1,     -- đăng ký qua OTP = thành viên Hội Cam (MEMBER là từ khóa MySQL 8)
    created_at  DATETIME(6)  NOT NULL
);

CREATE TABLE otp_codes (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    phone       VARCHAR(15)  NOT NULL,
    code_hash   VARCHAR(64)  NOT NULL,
    expires_at  DATETIME(6)  NOT NULL,
    attempts    INT          NOT NULL DEFAULT 0,
    consumed    BIT(1)       NOT NULL DEFAULT 0,
    created_at  DATETIME(6)  NOT NULL,
    INDEX idx_otp_phone (phone)
);

CREATE TABLE auth_tokens (
    token        VARCHAR(64) PRIMARY KEY,
    customer_id  BIGINT      NOT NULL,
    expires_at   DATETIME(6) NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES customers(id)
);

-- ---------- Voucher ----------
CREATE TABLE vouchers (
    code             VARCHAR(30)  PRIMARY KEY,
    title            VARCHAR(100) NOT NULL,
    description      VARCHAR(255),
    discount_amount  INT          NOT NULL,
    min_subtotal     INT          NOT NULL DEFAULT 0,
    member_only      BIT(1)       NOT NULL DEFAULT 1,
    active           BIT(1)       NOT NULL DEFAULT 1
);

-- ---------- Giỏ hàng (khách vãng lai dùng cart id lưu ở trình duyệt) ----------
CREATE TABLE carts (
    id             VARCHAR(36)  PRIMARY KEY,
    customer_id    BIGINT,
    delivery_mode  VARCHAR(20)  NOT NULL DEFAULT 'PICKUP',  -- PICKUP | DELIVERY
    store_id       BIGINT,
    voucher_code   VARCHAR(30),
    updated_at     DATETIME(6)  NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES customers(id),
    FOREIGN KEY (store_id) REFERENCES stores(id),
    FOREIGN KEY (voucher_code) REFERENCES vouchers(code)
);

CREATE TABLE cart_items (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    cart_id     VARCHAR(36) NOT NULL,
    product_id  BIGINT      NOT NULL,
    quantity    INT         NOT NULL,
    UNIQUE KEY uk_cart_product (cart_id, product_id),
    FOREIGN KEY (cart_id) REFERENCES carts(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- ---------- Đơn hàng ----------
CREATE TABLE orders (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    code            VARCHAR(20)  NOT NULL UNIQUE,
    customer_id     BIGINT,
    delivery_mode   VARCHAR(20)  NOT NULL,
    store_id        BIGINT,
    recipient_name  VARCHAR(100) NOT NULL,
    phone           VARCHAR(15)  NOT NULL,
    address         VARCHAR(255),
    payment_method  VARCHAR(20)  NOT NULL,     -- PAY_AT_STORE | COD | ONLINE_MOCK
    paid            BIT(1)       NOT NULL DEFAULT 0,
    subtotal        INT          NOT NULL,
    discount        INT          NOT NULL,
    fee             INT          NOT NULL,
    total           INT          NOT NULL,
    voucher_code    VARCHAR(30),
    status          VARCHAR(30)  NOT NULL,     -- RECEIVED | PREPARING | READY_FOR_PICKUP | SHIPPING | COMPLETED | CANCELLED
    pickup_code     VARCHAR(20),
    hold_until      DATETIME(6),
    created_at      DATETIME(6)  NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES customers(id),
    FOREIGN KEY (store_id) REFERENCES stores(id)
);

CREATE TABLE order_items (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id      BIGINT       NOT NULL,
    product_id    BIGINT       NOT NULL,
    product_name  VARCHAR(200) NOT NULL,
    volume_ml     INT          NOT NULL,
    unit_price    INT          NOT NULL,
    quantity      INT          NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE TABLE order_status_history (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id    BIGINT       NOT NULL,
    status      VARCHAR(30)  NOT NULL,
    note        VARCHAR(255),
    created_at  DATETIME(6)  NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

-- ---------- Routine sáng / tối ----------
CREATE TABLE routine_steps (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    customer_id    BIGINT      NOT NULL,
    period         VARCHAR(10) NOT NULL,   -- MORNING | EVENING
    step_order     INT         NOT NULL,
    step_category  VARCHAR(30) NOT NULL,   -- CLEANSER | SERUM | MOISTURIZER | SUNSCREEN
    product_id     BIGINT,
    UNIQUE KEY uk_routine (customer_id, period, step_category),
    FOREIGN KEY (customer_id) REFERENCES customers(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- ---------- Nhắc mua lại ----------
CREATE TABLE refill_reminders (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    customer_id    BIGINT        NOT NULL,
    product_id     BIGINT        NOT NULL,
    volume_ml      INT           NOT NULL,
    dose_ml        DECIMAL(4,1)  NOT NULL,
    times_per_day  INT           NOT NULL,
    lead_days      INT           NOT NULL,
    start_date     DATE          NOT NULL,
    remind_on      DATE          NOT NULL,
    enabled        BIT(1)        NOT NULL DEFAULT 1,
    notified_at    DATETIME(6),
    FOREIGN KEY (customer_id) REFERENCES customers(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
);
