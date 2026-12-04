-- =====================================================================
-- V4: bổ sung theo web Guardian + tài liệu đề xuất (RMk Group 7)
-- TẤT CẢ giá, quà tặng, tồn kho, toạ độ, địa chỉ là DỮ LIỆU MẪU cho bản demo.
-- =====================================================================

ALTER TABLE products
    ADD COLUMN original_price INT NULL,
    ADD COLUMN member_price   INT NULL,
    ADD COLUMN benefits       TEXT NULL,
    ADD COLUMN origin         VARCHAR(60) NULL,
    ADD COLUMN made_in        VARCHAR(60) NULL,
    ADD COLUMN shelf_life     VARCHAR(80) NULL,
    ADD COLUMN features       VARCHAR(150) NULL,
    ADD COLUMN variant_group  VARCHAR(40) NULL,
    ADD COLUMN exclusive      BIT(1) NOT NULL DEFAULT 0,
    ADD COLUMN popularity     INT NOT NULL DEFAULT 0;

ALTER TABLE stores
    ADD COLUMN city      VARCHAR(60) NOT NULL DEFAULT 'TP. Hồ Chí Minh',
    ADD COLUMN district  VARCHAR(60) NOT NULL DEFAULT '',
    ADD COLUMN latitude  DOUBLE NULL,
    ADD COLUMN longitude DOUBLE NULL;

ALTER TABLE customers MODIFY phone VARCHAR(15) NULL;
ALTER TABLE customers
    ADD COLUMN email VARCHAR(120) NULL,
    ADD UNIQUE KEY uk_customer_email (email);

-- Mã OTP gửi qua số điện thoại hoặc email (giả lập)
ALTER TABLE otp_codes MODIFY phone VARCHAR(120) NOT NULL;

ALTER TABLE orders
    ADD COLUMN email               VARCHAR(120) NULL,
    ADD COLUMN pickup_person_name  VARCHAR(100) NULL,
    ADD COLUMN pickup_person_phone VARCHAR(15) NULL,
    ADD COLUMN issue_product_id    BIGINT NULL;

CREATE TABLE reviews (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    product_id  BIGINT       NOT NULL,
    customer_id BIGINT       NOT NULL,
    rating      INT          NOT NULL,
    content     VARCHAR(1000),
    created_at  DATETIME(6)  NOT NULL,
    UNIQUE KEY uk_review (product_id, customer_id),
    FOREIGN KEY (product_id) REFERENCES products(id),
    FOREIGN KEY (customer_id) REFERENCES customers(id)
);

CREATE TABLE promotions (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    product_id    BIGINT       NOT NULL,
    title         VARCHAR(200) NOT NULL,
    gift_name     VARCHAR(200) NOT NULL,
    gift_value    INT          NOT NULL DEFAULT 0,
    starts_on     DATE         NOT NULL,
    ends_on       DATE         NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- "Thường mua cùng nhau"
CREATE TABLE product_pairs (
    product_id BIGINT NOT NULL,
    pair_id    BIGINT NOT NULL,
    PRIMARY KEY (product_id, pair_id),
    FOREIGN KEY (product_id) REFERENCES products(id),
    FOREIGN KEY (pair_id) REFERENCES products(id)
);

-- Vai trò của thành phần nổi bật (so khớp theo từ khóa trong key_ingredients)
CREATE TABLE ingredient_notes (
    keyword VARCHAR(60)  PRIMARY KEY,
    role    VARCHAR(200) NOT NULL
);

-- ---------- Loại da & vấn đề da theo tài liệu ----------
UPDATE skin_types SET sort_order = CASE code WHEN 'OILY' THEN 0 WHEN 'DRY' THEN 1 WHEN 'COMBINATION' THEN 2 WHEN 'NORMAL' THEN 3 ELSE 4 END;

UPDATE concerns SET name='Mụn', sort_order=0 WHERE code='ACNE_PRONE';
UPDATE concerns SET name='Thâm sau mụn', sort_order=1 WHERE code='POST_ACNE_MARK';
UPDATE concerns SET name='Da khô, thiếu ẩm', sort_order=2 WHERE code='TIGHT_DRY';
INSERT INTO concerns (code,name,sort_order) VALUES ('UNEVEN_TONE','Da không đều màu',3);
UPDATE concerns SET name='Dễ kích ứng', sort_order=4 WHERE code='IRRITATION';
INSERT INTO concerns (code,name,sort_order) VALUES ('LARGE_PORES','Lỗ chân lông to',5);
UPDATE concerns SET name='Da dầu, bóng nhờn', sort_order=6 WHERE code='EXCESS_OIL';
INSERT INTO concerns (code,name,sort_order) VALUES ('AGING','Da lão hoá',7);
UPDATE concerns SET name='Bề mặt sần', sort_order=8 WHERE code='ROUGH_TEXTURE';

-- ---------- Tách danh mục Tẩy trang và Toner ----------
UPDATE products SET category='TONER' WHERE product_type='Toner';
UPDATE products SET category='MAKEUP_REMOVER' WHERE product_type IN ('Nước tẩy trang','Dầu tẩy trang');
UPDATE products SET search_text = REPLACE(search_text,' serum nhay',' toner nhay') WHERE category='TONER';
UPDATE products SET search_text = REPLACE(search_text,' serum kho',' toner kho') WHERE category='TONER';
UPDATE products SET search_text = REPLACE(search_text,' serum dau hon',' toner dau hon') WHERE category='TONER';

-- ---------- Giá niêm yết, giá Hội Cam, độ phổ biến (mẫu) ----------
UPDATE products SET original_price = ROUND(price / (1 - CASE MOD(id,6) WHEN 1 THEN 0.08 WHEN 2 THEN 0.15 WHEN 3 THEN 0.25 WHEN 4 THEN 0.33 ELSE 0.40 END) / 1000) * 1000
 WHERE MOD(id,6) <> 0;
UPDATE products SET member_price = ROUND(price * 0.9 / 1000) * 1000 WHERE MOD(id,7) = 3;
UPDATE products SET popularity = MOD(id * 37, 211);
UPDATE products SET exclusive = 1 WHERE MOD(id,11) = 0;
UPDATE products SET shelf_life = '36 tháng kể từ ngày sản xuất';
UPDATE products SET origin = CASE
    WHEN brand IN ('Cetaphil','CeraVe','Neutrogena','Paula''s Choice','Kiehl''s','Palmer''s','St.Ives') THEN 'Mỹ'
    WHEN brand IN ('La Roche-Posay','Bioderma','Vichy','Avène','SVR','Garnier','L''Oréal') THEN 'Pháp'
    WHEN brand IN ('COSRX','Klairs','Some By Mi','Innisfree','Skin1004','Torriden','Laneige','Beplain','Round Lab') THEN 'Hàn Quốc'
    WHEN brand IN ('Hada Labo','Senka','Anessa','Curél','Bioré','Skin Aqua','Sunplay','Kosé','Melano CC','Hatomugi') THEN 'Nhật Bản'
    WHEN brand IN ('Simple','Dove','Vaseline') THEN 'Anh'
    WHEN brand IN ('Eucerin','Nivea','Sebamed','Treaclemoon') THEN 'Đức'
    WHEN brand = 'Cocoon' THEN 'Việt Nam'
    ELSE NULL END;

-- Gắn thêm vấn đề da mới dựa trên thành phần
INSERT IGNORE INTO product_concerns (product_id, concern_code)
 SELECT id,'UNEVEN_TONE' FROM products WHERE category IN ('SERUM','TONER','MOISTURIZER') AND (key_ingredients LIKE '%Niacinamide%' OR key_ingredients LIKE '%Vitamin C%');
INSERT IGNORE INTO product_concerns (product_id, concern_code)
 SELECT id,'LARGE_PORES' FROM products WHERE category IN ('CLEANSER','SERUM','TONER') AND (key_ingredients LIKE '%Salicylic%' OR key_ingredients LIKE '%BHA%' OR key_ingredients LIKE '%Zinc%');
INSERT IGNORE INTO product_concerns (product_id, concern_code)
 SELECT id,'AGING' FROM products WHERE category IN ('SERUM','MOISTURIZER','SUNSCREEN') AND (key_ingredients LIKE '%Retinol%' OR name LIKE '%Age%');

-- ---------- Cửa hàng: thành phố, quận, toạ độ gần đúng ----------
UPDATE stores SET city='TP. Hồ Chí Minh', district='Quận 1', latitude=10.7721, longitude=106.6983 WHERE id=1;
UPDATE stores SET city='TP. Hồ Chí Minh', district='Quận 1', latitude=10.7893, longitude=106.6904 WHERE id=2;
UPDATE stores SET city='TP. Hồ Chí Minh', district='Bình Thạnh', latitude=10.8106, longitude=106.7091 WHERE id=3;
UPDATE stores SET city='TP. Hồ Chí Minh', district='Quận 3', latitude=10.7756, longitude=106.6879 WHERE id=4;
UPDATE stores SET city='TP. Hồ Chí Minh', district='Phú Nhuận', latitude=10.7992, longitude=106.688 WHERE id=5;
UPDATE stores SET city='TP. Hồ Chí Minh', district='TP. Thủ Đức', latitude=10.8035, longitude=106.734 WHERE id=6;
UPDATE stores SET city='TP. Hồ Chí Minh', district='Quận 7', latitude=10.729, longitude=106.7187 WHERE id=7;
UPDATE stores SET city='TP. Hồ Chí Minh', district='Gò Vấp', latitude=10.8387, longitude=106.6653 WHERE id=8;
UPDATE stores SET city='TP. Hồ Chí Minh', district='Tân Bình', latitude=10.8012, longitude=106.6525 WHERE id=9;
UPDATE stores SET city='Hà Nội', district='Hoàn Kiếm', latitude=21.025, longitude=105.855 WHERE id=10;
UPDATE stores SET city='Hà Nội', district='Cầu Giấy', latitude=21.0367, longitude=105.79 WHERE id=11;
UPDATE stores SET city='Đà Nẵng', district='Hải Châu', latitude=16.0678, longitude=108.2208 WHERE id=12;
UPDATE stores SET address='101 Tôn Dật Tiên, Quận 7, TP.HCM (địa chỉ mẫu)' WHERE id=7;
INSERT INTO stores (id,code,name,area,address,open_hours,city,district,latitude,longitude) VALUES
(13,'HCM-DK','Vincom Đồng Khởi','Quận 1, TP.HCM','72 Lê Thánh Tôn, Quận 1, TP.HCM (địa chỉ mẫu)','09:00–22:00','TP. Hồ Chí Minh','Quận 1',10.7782,106.7020),
(14,'HCM-AEON','AEON Tân Phú','Tân Phú, TP.HCM','30 Bờ Bao Tân Thắng, Quận Tân Phú, TP.HCM (địa chỉ mẫu)','09:00–22:00','TP. Hồ Chí Minh','Tân Phú',10.8016,106.6170);

-- ---------- Sản phẩm mới ----------
INSERT INTO products (id,sku,barcode,brand,name,category,product_type,volume_ml,volume_label,price,image_url,tint,description,key_ingredients,usage_guide,default_dose_ml,default_times_per_day,search_text,original_price,benefits,origin,shelf_life,features,variant_group,exclusive,popularity) VALUES
(114,'3033628','8930000002114','d''Alba','White Truffle First Spray Serum','SERUM','Serum',100,'100 ml',420000,NULL,'#fdf0e4','Tinh chất dưỡng da dạng xịt 2 lớp, kết cấu mỏng nhẹ, giúp cấp ẩm nhanh và cho làn da trông sáng, căng bóng tự nhiên.','Chiết xuất nấm truffle trắng, Dầu bơ, Niacinamide, Hyaluronic Acid','Lắc đều để hai lớp hoà vào nhau, xịt cách mặt 20–30 cm sau bước làm sạch, dùng sáng và tối hoặc khi da khô.',0.8,2,'d''alba white truffle first spray serum serum 100ml serum',717000,'Giúp da trông sáng hơn, cải thiện vẻ xỉn màu
Cấp ẩm tức thì cho da khô, thiếu nước
Hiệu ứng căng bóng tự nhiên, không nhờn rít
Kết cấu mỏng nhẹ, thấm nhanh','Hàn Quốc','36 tháng kể từ ngày sản xuất','Thuần chay (vegan)','dalba-first-spray',0,500),
(115,'3033627','8930000002115','d''Alba','White Truffle First Spray Serum','SERUM','Serum',50,'50 ml',279000,NULL,'#fdf0e4','Serum d''Alba White Truffle First Spray Serum. (Mô tả mẫu cho bản demo.)','Chiết xuất nấm truffle trắng, Niacinamide, Hyaluronic Acid','Dùng theo hướng dẫn trên nhãn sản phẩm.',0.8,2,'d''alba white truffle first spray serum serum 50ml serum',420000,NULL,'Hàn Quốc','36 tháng kể từ ngày sản xuất',NULL,'dalba-first-spray',0,260),
(116,'3040116','8930000002116','d''Alba','Waterfull Tone-Up Sun Cream SPF50+','SUNSCREEN','Kem chống nắng',50,'50 ml',370000,NULL,'#fdf0e4','Kem chống nắng d''Alba Waterfull Tone-Up Sun Cream SPF50+. (Mô tả mẫu cho bản demo.)','Chiết xuất nấm truffle trắng, Niacinamide, Màng lọc UVA/UVB','Thoa bước cuối buổi sáng, thoa lại sau 2–3 giờ khi ra nắng.',1.2,1,'d''alba waterfull tone-up sun cream spf50+ kem chong nang 50ml sunscreen',580000,NULL,'Hàn Quốc','36 tháng kể từ ngày sản xuất',NULL,NULL,0,320),
(117,'3040117','8930000002117','Cetaphil','Gentle Skin Cleanser','CLEANSER','Sữa rửa mặt',250,'250 ml',299000,'/images/cetaphil-gentle.jpg','#fdf0e4','Sữa rửa mặt Cetaphil Gentle Skin Cleanser. (Mô tả mẫu cho bản demo.)','Glycerin, Niacinamide, Panthenol','Dùng theo hướng dẫn trên nhãn sản phẩm.',2.0,2,'cetaphil gentle skin cleanser sua rua mat 250ml cleanser',365000,NULL,'Mỹ','36 tháng kể từ ngày sản xuất',NULL,'cetaphil-gsc',0,190),
(118,'3040118','8930000002118','Cetaphil','Gentle Skin Cleanser','CLEANSER','Sữa rửa mặt',500,'500 ml',429000,'/images/cetaphil-gentle.jpg','#fdf0e4','Sữa rửa mặt Cetaphil Gentle Skin Cleanser. (Mô tả mẫu cho bản demo.)','Glycerin, Niacinamide, Panthenol','Dùng theo hướng dẫn trên nhãn sản phẩm.',2.0,2,'cetaphil gentle skin cleanser sua rua mat 500ml cleanser',560000,NULL,'Mỹ','36 tháng kể từ ngày sản xuất',NULL,'cetaphil-gsc',0,150),
(119,'3040119','8930000002119','Bioderma','Sensibio H2O Micellar Water','MAKEUP_REMOVER','Nước tẩy trang',500,'500 ml',379000,NULL,'#fbe8ef','Nước tẩy trang Bioderma Sensibio H2O Micellar Water. (Mô tả mẫu cho bản demo.)','Micelles, Chiết xuất dưa chuột','Thấm ra bông, lau nhẹ đến khi bông sạch.',5.0,1,'bioderma sensibio h2o micellar water nuoc tay trang 500ml makeup_remover',560000,NULL,'Pháp','36 tháng kể từ ngày sản xuất',NULL,NULL,0,480),
(120,'3040120','8930000002120','L''Oréal','3-in-1 Micellar Water','MAKEUP_REMOVER','Nước tẩy trang',400,'400 ml',169000,NULL,'#e6f0fb','Nước tẩy trang L''Oréal 3-in-1 Micellar Water. (Mô tả mẫu cho bản demo.)','Micelles, Glycerin','Dùng theo hướng dẫn trên nhãn sản phẩm.',5.0,1,'l''oreal 3-in-1 micellar water nuoc tay trang 400ml makeup_remover',249000,NULL,'Pháp','36 tháng kể từ ngày sản xuất',NULL,NULL,0,430),
(121,'3040121','8930000002121','Maybelline','Super Stay 30H Foundation','FACE_MAKEUP','Kem nền',30,'30 ml',220000,NULL,'#f3dfd0','Kem nền Maybelline Super Stay 30H Foundation. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'maybelline super stay 30h foundation kem nen 30ml face_makeup',358000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,300),
(122,'3040122','8930000002122','Judydoll','Highlight & Contour Palette','FACE_MAKEUP','Phấn tạo khối',10,'10 g',199000,NULL,'#efe0d6','Phấn tạo khối Judydoll Highlight & Contour Palette. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'judydoll highlight & contour palette phan tao khoi 10 g face_makeup',329000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,277),
(123,'3040123','8930000002123','Maybelline','Superstay Matte Ink','LIP','Son kem lì',5,'5 ml',189000,NULL,'#fbe0e2','Son kem lì Maybelline Superstay Matte Ink. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'maybelline superstay matte ink son kem li 5ml lip',278000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,254),
(124,'3040124','8930000002124','Romand','Juicy Lasting Tint','LIP','Son tint',6,'5,5 g',165000,NULL,'#fde4df','Son tint Romand Juicy Lasting Tint. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'romand juicy lasting tint son tint 5,5 g lip',229000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,231),
(125,'3040125','8930000002125','Silkygirl','Cheeky Puff Blush','FACE_MAKEUP','Má hồng',4,'4 g',139000,NULL,'#fde1ea','Má hồng Silkygirl Cheeky Puff Blush. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'silkygirl cheeky puff blush ma hong 4 g face_makeup',179000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,208),
(126,'3040126','8930000002126','Maybelline','Hypercurl Mascara','EYE_MAKEUP','Mascara',9,'9 ml',129000,NULL,'#e9e4f2','Mascara Maybelline Hypercurl Mascara. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'maybelline hypercurl mascara mascara 9ml eye_makeup',168000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,185),
(127,'3040127','8930000002127','Fino','Premium Touch Hair Mask','HAIR_TREATMENT','Kem ủ tóc',230,'230 g',138000,NULL,'#fbe3e3','Kem ủ tóc Fino Premium Touch Hair Mask. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'fino premium touch hair mask kem u toc 230 g hair_treatment',206000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,280),
(128,'3040128','8930000002128','L''Oréal','Full Resist Anti Hair-Fall Shampoo','SHAMPOO','Dầu gội',440,'440 ml',202000,NULL,'#fce6ec','Dầu gội L''Oréal Full Resist Anti Hair-Fall Shampoo. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'l''oreal full resist anti hair-fall shampoo dau goi 440ml shampoo',289000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,249),
(129,'3040129','8930000002129','Selsun','Anti-Dandruff Shampoo','SHAMPOO','Dầu gội trị gàu',100,'100 ml',119000,NULL,'#e4effa','Dầu gội trị gàu Selsun Anti-Dandruff Shampoo. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'selsun anti-dandruff shampoo dau goi tri gau 100ml shampoo',139000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,218),
(130,'3040130','8930000002130','Tsubaki','Premium Repair Conditioner','HAIR_TREATMENT','Dầu xả',490,'490 ml',179000,NULL,'#f8e5e0','Dầu xả Tsubaki Premium Repair Conditioner. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'tsubaki premium repair conditioner dau xa 490ml hair_treatment',235000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,187),
(131,'3040131','8930000002131','L''Oréal','Extraordinary Hair Oil','HAIR_TREATMENT','Dầu dưỡng tóc',100,'100 ml',189000,NULL,'#fbf0da','Dầu dưỡng tóc L''Oréal Extraordinary Hair Oil. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'l''oreal extraordinary hair oil dau duong toc 100ml hair_treatment',259000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,156),
(132,'3040132','8930000002132','Swisse','Calcium + Vitamin D','SUPPLEMENT','Thực phẩm bổ sung',150,'150 viên',389000,NULL,'#e8f4e6','Thực phẩm này không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh. (Dữ liệu mẫu.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'swisse calcium + vitamin d thuc pham bo sung 150 vien supplement',520000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,240),
(133,'3040133','8930000002133','Blackmores','Evening Primrose Oil','SUPPLEMENT','Thực phẩm bổ sung',125,'125 viên',420000,NULL,'#f9e7f0','Thực phẩm này không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh. (Dữ liệu mẫu.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'blackmores evening primrose oil thuc pham bo sung 125 vien supplement',545000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,213),
(134,'3040134','8930000002134','Swisse','Ultiboost Sleep','SUPPLEMENT','Thực phẩm bổ sung',100,'100 viên',359000,NULL,'#ece8f6','Thực phẩm này không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh. (Dữ liệu mẫu.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'swisse ultiboost sleep thuc pham bo sung 100 vien supplement',449000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,186),
(135,'3040135','8930000002135','Sensodyne','Repair & Protect Toothpaste','ORAL_CARE','Kem đánh răng',100,'100 g',89000,NULL,'#e5f1fa','Kem đánh răng Sensodyne Repair & Protect Toothpaste. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'sensodyne repair & protect toothpaste kem danh rang 100 g oral_care',115000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,159),
(136,'3040136','8930000002136','Kotex','Soft & Smooth Ultra Thin','ORAL_CARE','Chăm sóc cá nhân',20,'20 miếng',45000,NULL,'#fbe9ee','Chăm sóc cá nhân Kotex Soft & Smooth Ultra Thin. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'kotex soft & smooth ultra thin cham soc ca nhan 20 mieng oral_care',NULL,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,132),
(137,'3040137','8930000002137','Cetaphil Baby','Wash & Shampoo','BABY_CARE','Chăm sóc bé',400,'400 ml',265000,NULL,'#e7f3f8','Chăm sóc bé Cetaphil Baby Wash & Shampoo. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'cetaphil baby wash & shampoo cham soc be 400ml baby_care',330000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,150),
(138,'3040138','8930000002138','Sebamed Baby','Protective Facial Cream','BABY_CARE','Chăm sóc bé',50,'50 ml',179000,NULL,'#e7f3f8','Chăm sóc bé Sebamed Baby Protective Facial Cream. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'sebamed baby protective facial cream cham soc be 50ml baby_care',NULL,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,131),
(139,'3040139','8930000002139','Johnson''s','Baby Lotion','BABY_CARE','Chăm sóc bé',500,'500 ml',119000,NULL,'#e7f3f8','Chăm sóc bé Johnson''s Baby Lotion. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'johnson''s baby lotion cham soc be 500ml baby_care',149000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,112),
(140,'3040140','8930000002140','Chicco','Baby Moments Body Wash','BABY_CARE','Chăm sóc bé',500,'500 ml',189000,NULL,'#e7f3f8','Chăm sóc bé Chicco Baby Moments Body Wash. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'chicco baby moments body wash cham soc be 500ml baby_care',239000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,93),
(141,'3040141','8930000002141','Nivea Men','Deep Clean Face Wash','MEN_CARE','Chăm sóc nam',100,'100 g',79000,NULL,'#e3e8ef','Chăm sóc nam Nivea Men Deep Clean Face Wash. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'nivea men deep clean face wash cham soc nam 100 g men_care',99000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,170),
(142,'3040142','8930000002142','Oxy','Perfect Wash','MEN_CARE','Chăm sóc nam',100,'100 g',69000,NULL,'#e3e8ef','Chăm sóc nam Oxy Perfect Wash. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'oxy perfect wash cham soc nam 100 g men_care',89000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,149),
(143,'3040143','8930000002143','Gatsby','Moving Rubber Hair Wax','MEN_CARE','Chăm sóc nam',80,'80 g',99000,NULL,'#e3e8ef','Chăm sóc nam Gatsby Moving Rubber Hair Wax. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'gatsby moving rubber hair wax cham soc nam 80 g men_care',129000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,128),
(144,'3040144','8930000002144','Romano','Classic Shower Gel','MEN_CARE','Chăm sóc nam',380,'380 ml',89000,NULL,'#e3e8ef','Chăm sóc nam Romano Classic Shower Gel. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'romano classic shower gel cham soc nam 380ml men_care',119000,NULL,NULL,'36 tháng kể từ ngày sản xuất',NULL,NULL,0,107),
(145,'3040145','8930000002145','Guardian','Cotton Pads','MAKEUP_REMOVER','Bông tẩy trang',150,'150 miếng',39000,NULL,'#ffe9d6','Bông tẩy trang Guardian Cotton Pads. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'guardian cotton pads bong tay trang 150 mieng makeup_remover',55000,NULL,'Việt Nam','36 tháng kể từ ngày sản xuất',NULL,NULL,1,210),
(146,'3040146','8930000002146','Guardian','Brightening Sheet Mask','MASK','Mặt nạ',25,'25 ml',19000,NULL,'#ffe9d6','Mặt nạ Guardian Brightening Sheet Mask. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'guardian brightening sheet mask mat na 25ml mask',25000,NULL,'Việt Nam','36 tháng kể từ ngày sản xuất',NULL,NULL,1,193),
(147,'3040147','8930000002147','Guardian','Family Care Body Wash','BODY','Sữa tắm',1000,'1000 ml',99000,NULL,'#ffe9d6','Sữa tắm Guardian Family Care Body Wash. (Mô tả mẫu cho bản demo.)',NULL,'Dùng theo hướng dẫn trên nhãn sản phẩm.',1.0,1,'guardian family care body wash sua tam 1000ml body',159000,NULL,'Việt Nam','36 tháng kể từ ngày sản xuất',NULL,NULL,1,176);
UPDATE products SET variant_group='cetaphil-gsc' WHERE id=1;
UPDATE products SET made_in='Korea' WHERE brand='d''Alba';
INSERT INTO product_skin_types (product_id,skin_type_code) VALUES (114,'DRY'),(114,'NORMAL'),(114,'COMBINATION'),(115,'DRY'),(115,'NORMAL'),(115,'COMBINATION'),(116,'DRY'),(116,'NORMAL'),(116,'COMBINATION'),(117,'SENSITIVE'),(117,'DRY'),(117,'COMBINATION'),(118,'SENSITIVE'),(118,'DRY'),(118,'COMBINATION'),(119,'OILY'),(119,'DRY'),(119,'COMBINATION'),(119,'NORMAL'),(119,'SENSITIVE'),(120,'OILY'),(120,'COMBINATION'),(120,'NORMAL'),(145,'OILY'),(145,'DRY'),(145,'COMBINATION'),(145,'NORMAL'),(145,'SENSITIVE'),(146,'OILY'),(146,'DRY'),(146,'COMBINATION'),(146,'NORMAL'),(146,'SENSITIVE');
INSERT IGNORE INTO product_concerns (product_id,concern_code) VALUES (114,'TIGHT_DRY'),(114,'UNEVEN_TONE'),(115,'TIGHT_DRY'),(115,'UNEVEN_TONE'),(116,'TIGHT_DRY'),(116,'UNEVEN_TONE'),(117,'TIGHT_DRY'),(117,'IRRITATION'),(118,'TIGHT_DRY'),(118,'IRRITATION'),(119,'IRRITATION'),(120,'EXCESS_OIL');

-- ---------- Tồn kho (mẫu): sản phẩm mới ở mọi cửa hàng, và 2 cửa hàng mới ----------
INSERT IGNORE INTO inventory (store_id, product_id, quantity)
 SELECT s.id, p.id, MOD(p.id * 7 + s.id * 13, 12) FROM stores s CROSS JOIN products p;
UPDATE inventory SET quantity = 9 WHERE product_id IN (114,116) AND store_id IN (1,13);
UPDATE inventory SET quantity = 2 WHERE product_id IN (114,116) AND store_id = 7;
UPDATE inventory SET quantity = 0 WHERE product_id = 114 AND store_id = 14;

-- ---------- Quà tặng kèm (mẫu) ----------
INSERT INTO promotions (product_id,title,gift_name,gift_value,starts_on,ends_on) VALUES
(114,'Tặng 1 mặt nạ tràm trà làm dịu da d''Alba','Mặt nạ d''Alba Clean Tea Tree Liposome Cica Calming Mask 25ml (1 miếng)',36000,'2026-11-25','2026-12-27'),
(114,'Tặng 1 kem chống nắng dưỡng sáng da d''Alba 10ml','Kem chống nắng d''Alba Waterfull Tone-Up Sun Cream (Cover Beige) 10ml',89000,'2026-11-25','2026-12-27'),
(114,'Hoá đơn d''Alba từ 399K tặng móc khoá & tone-up sun cream','Móc khoá trái tim d''Alba & mini Tone-Up Sun Cream',59000,'2026-11-25','2026-12-27'),
(116,'Tặng 1 mặt nạ d''Alba','Mặt nạ d''Alba 25ml (1 miếng)',36000,'2026-11-25','2026-12-27'),
(1,'Tặng kèm sữa rửa mặt mini','Cetaphil Gentle Skin Cleanser 29ml',45000,'2026-11-25','2026-12-27'),
(119,'Tặng bông tẩy trang','Bông tẩy trang 30 miếng',15000,'2026-11-25','2026-12-27'),
(127,'Mua 2 tặng 1 lược chải tóc','Lược chải tóc mini',25000,'2026-11-25','2026-12-27');

-- ---------- Thường mua cùng nhau ----------
INSERT INTO product_pairs (product_id,pair_id) VALUES (114,116),(115,116),(116,114),(1,9),(9,1),(117,9),(118,9),(119,1),(120,3),(3,13),(13,3),(127,128),(128,127);

-- ---------- Voucher công khai (mẫu, theo kiểu chương trình trên web) ----------
INSERT INTO vouchers (code,title,description,discount_amount,min_subtotal,member_only,active) VALUES
('KHOEDEP40','Giảm 40K','Giảm 40.000đ cho đơn từ 399.000đ.',40000,399000,0,1),
('KHOEDEP70','Giảm 70K','Giảm 70.000đ cho đơn từ 599.000đ.',70000,599000,0,1),
('KHOEDEP100','Giảm 100K','Giảm 100.000đ cho đơn từ 699.000đ.',100000,699000,0,1);

INSERT INTO ingredient_notes (keyword,role) VALUES
('Glycerin','Hút và giữ ẩm cho da'),
('Niacinamide','Hỗ trợ đều màu da, kiểm soát dầu và củng cố hàng rào da'),
('Panthenol','Làm dịu, hỗ trợ phục hồi hàng rào da'),
('Hyaluronic','Cấp ẩm, giúp da căng mướt'),
('Ceramide','Củng cố hàng rào bảo vệ da'),
('Salicylic','BHA – làm sạch sâu lỗ chân lông, hỗ trợ da mụn'),
('BHA','Tẩy tế bào chết trong lỗ chân lông'),
('AHA','Tẩy tế bào chết bề mặt, giúp da mịn hơn'),
('Glycolic','AHA – làm mịn bề mặt da'),
('Zinc','Hỗ trợ kiểm soát dầu thừa'),
('Retinol','Dẫn xuất vitamin A, hỗ trợ da lão hoá; nên dùng buổi tối'),
('Vitamin C','Chống oxy hoá, hỗ trợ làm sáng da'),
('Vitamin E','Chống oxy hoá, giữ ẩm'),
('Centella','Rau má – làm dịu da'),
('Madecassoside','Hoạt chất từ rau má, làm dịu da'),
('Urea','Giữ ẩm, làm mềm da thô ráp'),
('Tea Tree','Tràm trà – hỗ trợ da dầu mụn'),
('truffle','Chiết xuất giàu chất chống oxy hoá, dưỡng da'),
('Dầu bơ','Làm mềm và nuôi dưỡng da'),
('Micelles','Cuốn bụi bẩn và lớp trang điểm'),
('Snail','Chất nhầy ốc sên – cấp ẩm, hỗ trợ phục hồi'),
('Màng lọc','Bảo vệ da trước tia UVA/UVB');
