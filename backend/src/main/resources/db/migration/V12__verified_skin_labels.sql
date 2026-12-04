-- Bổ sung nhãn dùng cho mục "Phù hợp với" và gợi ý theo hồ sơ da.
-- Nguồn cho từng SKU được lưu trong detail_source_url.
INSERT INTO product_skin_types (product_id, skin_type_code)
SELECT p.id, labels.skin_type_code
FROM (
    SELECT 'GDN-3033628' AS sku, 'DRY' AS skin_type_code
    UNION ALL SELECT 'GDN-3026117', 'DRY'
    UNION ALL SELECT 'GDN-3026117', 'NORMAL'
    UNION ALL SELECT 'GDN-3026117', 'SENSITIVE'
    UNION ALL SELECT 'GDN-3026449', 'NORMAL'
    UNION ALL SELECT 'GDN-3026449', 'OILY'
    UNION ALL SELECT 'GDN-3025301', 'OILY'
    UNION ALL SELECT 'GDN-3024395', 'SENSITIVE'
    UNION ALL SELECT 'GDN-3024394', 'SENSITIVE'
) labels
JOIN products p ON p.sku = labels.sku
LEFT JOIN product_skin_types existing ON existing.product_id = p.id AND existing.skin_type_code = labels.skin_type_code
WHERE existing.product_id IS NULL;

INSERT INTO product_concerns (product_id, concern_code)
SELECT p.id, 'TIGHT_DRY'
FROM products p
LEFT JOIN product_concerns existing ON existing.product_id = p.id AND existing.concern_code = 'TIGHT_DRY'
WHERE p.sku IN ('GDN-3033628', 'GDN-3026117') AND existing.product_id IS NULL;
