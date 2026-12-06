-- Ngừng hiển thị SKU này trong danh mục, giữ lại bản ghi cho đơn hàng cũ.
UPDATE products SET active = 0 WHERE sku = 'GDN-3031688';

-- Tên, quy cách, giá tham khảo và ảnh lấy từ trang sản phẩm Guardian Việt Nam.
INSERT INTO products (sku, brand, name, category, product_type, volume_ml, volume_label, price,
    original_price, source_url, image_url, description, key_ingredients, usage_guide, search_text, popularity)
VALUES
('GDN-3024630', 'SENKA', 'Serum Deep Moist 3X HA Cấp Ẩm Chuyên Sâu & Cải Thiện Nếp Nhăn',
    'SERUM', 'Tinh chất', 30, '30 ml', 361000, 451000,
    'https://www.guardian.com.vn/tinh-chat-senka-duong-am-chuyen-sau-va-ngua-lao-hoa-30ml-deep-moist-3x-ha-serum.html',
    '/images/catalog/3024630.webp', 'Tinh chất cấp ẩm cho da khô với hyaluronic acid và collagen.',
    'Hyaluronic Acid, Collagen', 'Dùng theo hướng dẫn trên bao bì.',
    'senka serum deep moist 3x ha cap am chuyen sau cai thien nep nhan tinh chat 30 ml da kho thieu am', 330),
('GDN-3026860', 'CARE:NEL', 'Tinh Chất Dưỡng Ẩm Mờ Thâm Hyaluvita B5 Cica Serum',
    'SERUM', 'Tinh chất', 30, '30 ml', 424000, 471000,
    'https://www.guardian.com.vn/tinh-chat-duong-am-mo-tham-care-nel-hyaluvita-b5-cica-serum-30ml.html',
    '/images/catalog/3026860.webp', 'Tinh chất dưỡng ẩm với vitamin B5 và hyaluronic acid.',
    'Panthenol, Hyaluronic Acid', 'Dùng theo hướng dẫn trên bao bì.',
    'care:nel carenel care nel tinh chat duong am mo tham hyaluvita b5 cica serum 30 ml da kho thieu am', 325),
('GDN-3029818', 'HADA LABO', 'Serum Dưỡng Ẩm Advanced Nourish Hyaluronic Acid',
    'SERUM', 'Tinh chất', 30, '30 ml', 258000, 323000,
    'https://www.guardian.com.vn/serum-duong-am-hada-labo-advanced-nourish-hyaluronic-acid-serum-30ml.html',
    '/images/catalog/3029818.webp', 'Tinh chất bổ sung độ ẩm cho da với hyaluronic acid.',
    'Hyaluronic Acid', 'Dùng theo hướng dẫn trên bao bì.',
    'hada labo hadalabo serum duong am advanced nourish hyaluronic acid tinh chat 30 ml da kho thieu am', 335);

UPDATE products
SET name = 'Serum Cấp Nước Dưỡng Ẩm Active Formula Hyaluronic Deep Moisture',
    volume_ml = 30, volume_label = '30 ml',
    search_text = 'balance serum cap nuoc duong am active formula hyaluronic deep moisture tinh chat 30 ml'
WHERE sku = 'GDN-3024076';

-- Regenerist phù hợp nhiều loại da và được xếp theo mối quan tâm về lão hóa.
INSERT INTO product_skin_types (product_id, skin_type_code)
SELECT p.id, 'DRY' FROM products p
WHERE p.sku IN ('GDN-3024630', 'GDN-3026860', 'GDN-3029818', 'GDN-3022653', 'GDN-3021765', 'GDN-3024076', 'GDN-3018207')
  AND NOT EXISTS (SELECT 1 FROM product_skin_types t WHERE t.product_id = p.id AND t.skin_type_code = 'DRY');

INSERT INTO product_concerns (product_id, concern_code)
SELECT p.id, 'TIGHT_DRY' FROM products p
WHERE p.sku IN ('GDN-3024630', 'GDN-3026860', 'GDN-3029818', 'GDN-3022653', 'GDN-3021765', 'GDN-3024076')
  AND NOT EXISTS (SELECT 1 FROM product_concerns c WHERE c.product_id = p.id AND c.concern_code = 'TIGHT_DRY');

INSERT INTO product_concerns (product_id, concern_code)
SELECT p.id, 'AGING' FROM products p
WHERE p.sku = 'GDN-3018207'
  AND NOT EXISTS (SELECT 1 FROM product_concerns c WHERE c.product_id = p.id AND c.concern_code = 'AGING');

-- Tồn kho mô phỏng của các SKU mới, gồm hai mức còn hàng tại Bến Thành.
INSERT INTO inventory (store_id, product_id, quantity)
SELECT s.id, p.id, CASE
    WHEN s.code = 'HCM-BT' THEN CASE p.sku WHEN 'GDN-3029818' THEN 3 ELSE 12 END
    WHEN MOD(s.id + p.id, 5) = 0 THEN 0
    WHEN MOD(s.id + p.id, 5) = 1 THEN 2
    ELSE 6 + MOD(s.id * 3 + p.id, 10)
END
FROM products p CROSS JOIN stores s
WHERE p.sku IN ('GDN-3024630', 'GDN-3026860', 'GDN-3029818');

UPDATE inventory i
JOIN stores s ON s.id = i.store_id
JOIN products p ON p.id = i.product_id
SET i.quantity = CASE p.sku WHEN 'GDN-3024076' THEN 0 WHEN 'GDN-3022653' THEN 2 END
WHERE s.code = 'HCM-BT' AND p.sku IN ('GDN-3024076', 'GDN-3022653');
