ALTER TABLE products ADD COLUMN detail_source_url VARCHAR(500) NULL;

UPDATE products
SET detail_source_url = 'https://dalba.com/products/dalba-white-truffle-first-spray-serum',
    description = 'White Truffle First Spray Serum là tinh chất dưỡng ẩm dạng phun sương của d’Alba. Công thức tách thành lớp dầu dưỡng và lớp tinh chất. Khi lắc đều, hai lớp hòa vào nhau để tạo một lớp sương mịn, cho da cảm giác ẩm và vẻ căng bóng.',
    benefits = CONCAT_WS(CHAR(10), 'Bổ sung độ ẩm khi da có cảm giác khô căng', 'Cho da vẻ căng bóng tự nhiên sau khi xịt', 'Có thể dùng giữa các bước dưỡng hoặc trước khi trang điểm'),
    key_ingredients = 'Tuber Magnatum Extract (nấm truffle trắng), Tocopherol (vitamin E), Persea Gratissima Oil (dầu bơ), Niacinamide, Hydrolyzed Hyaluronic Acid, Fragrance (hương liệu)',
    usage_guide = CONCAT_WS(CHAR(10), 'Lắc đều để hòa hai lớp dầu và tinh chất.', 'Nhắm mắt rồi phun sương đều lên mặt sau khi làm sạch hoặc khi cần bổ sung độ ẩm.', 'Tiếp tục các bước dưỡng như thường lệ. Buổi sáng, thoa kem chống nắng ở bước cuối.'),
    usage_cautions = 'Có hương liệu. Đọc bảng thành phần trên chai nếu da dễ kích ứng. Tránh xịt vào mắt.',
    features = 'Tinh chất xịt hai lớp · Thuần chay'
WHERE sku = 'GDN-3033628';

INSERT INTO products (sku, brand, name, category, product_type, volume_ml, volume_label, price, image_url, source_url,
                      detail_source_url, tint, description, benefits, key_ingredients, usage_guide, usage_cautions, origin,
                      features, search_text, active, popularity, default_dose_ml, default_times_per_day)
VALUES ('GDN-3033629', 'D''ALBA', 'Kem Chống Nắng Waterfull Tone-Up Sun Cream SPF50+ PA++++', 'SUNSCREEN',
        'Chống nắng', 50, '50 ml', 489000, '/images/catalog/3033629.webp',
        'https://www.guardian.com.vn/kem-chong-nang-d-alba-waterfull-tone-up-sun-cream-50ml.html',
        'https://dalba.com/products/dalba-waterfull-tone-up-sunscreen-spf50', '#fff0e8',
        'Kem chống nắng d’Alba Waterfull Tone-Up có sắc hồng nhẹ, dùng ở bước cuối của quy trình chăm sóc da ban ngày. Có thể dùng làm lớp lót trước khi trang điểm.',
        CONCAT_WS(CHAR(10), 'Bảo vệ da trước tia UVA và UVB với chỉ số SPF50+ PA++++', 'Tạo hiệu ứng nâng tông hồng nhẹ'),
        'Tuber Magnatum Extract (nấm truffle trắng), Panthenol, Glycerin, Tocopherol (vitamin E), Ceramide NP',
        CONCAT_WS(CHAR(10), 'Thoa đều ở bước cuối của quy trình chăm sóc da buổi sáng, trước khi ra nắng.', 'Thoa lại theo hướng dẫn trên bao bì, nhất là sau khi bơi hoặc đổ nhiều mồ hôi.'),
        'Sản phẩm có sắc hồng. Đọc bảng thành phần trên bao bì nếu nhạy cảm với tinh dầu hoặc thành phần tạo mùi.',
        'Hàn Quốc', 'Nâng tông hồng', 'dalba kem chong nang waterfull tone up sun cream nang tong 50 ml spf50', 1, 320, 1.2, 1);

INSERT INTO product_skin_types (product_id, skin_type_code)
SELECT p.id, old.skin_type_code FROM products p
JOIN product_skin_types old ON old.product_id = 116
WHERE p.sku = 'GDN-3033629';

INSERT INTO inventory (store_id, product_id, quantity)
SELECT old.store_id, p.id, old.quantity FROM products p
JOIN inventory old ON old.product_id = 116
WHERE p.sku = 'GDN-3033629';

DELETE pairs FROM product_pairs pairs JOIN products p ON p.id = pairs.product_id
WHERE p.sku = 'GDN-3033628';

INSERT INTO product_pairs (product_id, pair_id)
SELECT a.id, b.id FROM products a CROSS JOIN products b
WHERE (a.sku, b.sku) IN (('GDN-3033628', 'GDN-3033629'), ('GDN-3033629', 'GDN-3033628'));

UPDATE products
SET detail_source_url = 'https://www.cetaphil.com.vn/vi_VN/lam-sach/gentle-skin-cleanser/VN_3499320013048.html',
    description = 'Cetaphil Gentle Skin Cleanser là sữa rửa mặt ít bọt dành cho da thường đến da khô, kể cả da nhạy cảm. Công thức có glycerin, niacinamide và panthenol. Có thể làm sạch bằng nước hoặc lau sạch theo hướng dẫn của hãng.',
    benefits = CONCAT_WS(CHAR(10), 'Làm sạch nhẹ bụi bẩn và tạp chất trên da', 'Giúp da giữ cảm giác mềm ẩm sau khi làm sạch'),
    key_ingredients = 'Glycerin, Niacinamide (vitamin B3), Panthenol (tiền vitamin B5)',
    usage_guide = CONCAT_WS(CHAR(10), 'Có nước: massage nhẹ lên da rồi rửa sạch.', 'Khi không dùng nước: massage nhẹ và lau phần sữa rửa mặt còn lại bằng khăn mềm.'),
    features = 'Ít bọt'
WHERE sku = 'GDN-3026117';

UPDATE products
SET detail_source_url = 'https://www.cerave.com.vn/cham-soc-da/lam-sach/sua-rua-mat-danh-cho-da-dau',
    description = 'CeraVe Foaming Cleanser là gel rửa mặt tạo bọt cho da thường đến da dầu. Gel làm sạch bã nhờn và bụi bẩn, đồng thời chứa ceramides giúp duy trì hàng rào ẩm của da.',
    usage_guide = 'Làm ướt da, massage nhẹ gel lên mặt và rửa kỹ bằng nước. Tránh để sản phẩm tiếp xúc trực tiếp với mắt.'
WHERE sku = 'GDN-3026449';

UPDATE products
SET detail_source_url = 'https://www.anessa.vn/products/sua-chong-nang-duong-da-kiem-dau-bao-ve-hoan-hao-spf50-pa-60ml',
    description = 'Anessa Perfect UV Sunscreen Skincare Milk NA là sữa chống nắng SPF50+ PA++++ dùng cho mặt và cơ thể. Kết cấu dạng sữa có thể dùng trước lớp trang điểm.',
    benefits = CONCAT_WS(CHAR(10), 'Bảo vệ da trước tia UVA và UVB', 'Hỗ trợ kiểm soát độ bóng dầu trên da'),
    usage_guide = CONCAT_WS(CHAR(10), 'Lắc đều. Thoa một lượng đủ và tán đều trên da trước khi ra nắng.', 'Thoa lại theo hướng dẫn trên bao bì, đặc biệt sau khi lau da hoặc đổ mồ hôi nhiều.')
WHERE sku = 'GDN-3025301';

UPDATE products
SET detail_source_url = 'https://www.skin1004.com/products/hyalu-cica-water-fit-sun-serum-spf50-pa',
    description = 'SKIN1004 Hyalu-Cica Water-Fit Sun Serum SPF50+ PA++++ là tinh chất chống nắng có kết cấu nhẹ. Công thức kết hợp chiết xuất rau má và nhiều dạng hyaluronic acid.',
    benefits = CONCAT_WS(CHAR(10), 'Bảo vệ da trước tia UVA và UVB', 'Kết cấu dạng serum dùng ở bước cuối buổi sáng'),
    key_ingredients = 'Centella Asiatica Extract, Hyaluronic Acid, Sodium Hyaluronate, Diethylamino Hydroxybenzoyl Hexyl Benzoate'
WHERE sku = 'GDN-3027578';

UPDATE products
SET detail_source_url = 'https://www.bioderma.com.vn/san-pham/sensibio/h2o',
    description = 'Sensibio H2O là nước tẩy trang micellar của Bioderma dành cho da nhạy cảm. Các hạt micelle giúp cuốn đi bụi bẩn và lớp trang điểm trên bề mặt da.',
    usage_guide = 'Thấm đẫm miếng bông, lau nhẹ mặt và vùng mắt. Có thể lặp lại với miếng bông mới cho đến khi sạch. Công thức không cần rửa lại.',
    features = 'Dung dịch micellar'
WHERE sku IN ('GDN-3024395', 'GDN-3024394');

INSERT IGNORE INTO ingredient_notes (keyword, role) VALUES
('panthenol', 'Hỗ trợ giữ ẩm và làm dịu da'),
('tocopherol', 'Vitamin E, có vai trò chống oxy hóa trong công thức'),
('tuber magnatum', 'Chiết xuất nấm truffle trắng'),
('persea gratissima', 'Dầu bơ, giúp làm mềm da'),
('fragrance', 'Tạo mùi hương cho sản phẩm');
