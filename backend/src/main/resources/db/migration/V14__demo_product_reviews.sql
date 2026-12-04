CREATE TABLE demo_product_reviews (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    product_id BIGINT NOT NULL,
    rating TINYINT UNSIGNED NOT NULL,
    content VARCHAR(1000) NOT NULL,
    author VARCHAR(100) NOT NULL,
    created_at DATETIME NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id),
    INDEX idx_demo_reviews_product (product_id)
);

INSERT INTO demo_product_reviews (product_id, rating, content, author, created_at)
SELECT p.id, sample.rating, sample.content, sample.author, sample.created_at
FROM (
    SELECT 'GDN-3033628' AS sku, 5 AS rating, 'Tia xịt nhỏ và đều. Mình hay dùng sau khi rửa mặt, da có cảm giác mềm hơn.' AS content, 'Minh Anh' AS author, '2026-11-29 10:00:00' AS created_at
    UNION ALL SELECT 'GDN-3033628', 5, 'Dùng một lớp mỏng trước khi tán nền thì hai bên má trông đỡ khô hơn.', 'Khánh Linh', '2026-11-24 14:25:00'
    UNION ALL SELECT 'GDN-3033628', 4, 'Mình thấy vòi phun tốt và chai cầm chắc tay. Mùi thơm rõ lúc mới xịt.', 'Phương Vy', '2026-11-22 11:40:00'
    UNION ALL SELECT 'GDN-3033628', 3, 'Hợp khi ngồi phòng điều hòa, nhưng xịt nhiều làm vùng mũi của mình hơi bóng.', 'Hà Trang', '2026-11-19 16:20:00'
    UNION ALL SELECT 'GDN-3033628', 4, 'Mình lắc chai rồi xịt một lần vào buổi trưa. Thích lớp sương mịn, chỉ tiếc chai hơi nặng khi mang theo.', 'Diệu Nhi', '2026-11-17 12:35:00'
    UNION ALL SELECT 'GDN-3033628', 2, 'Mình thích mỹ phẩm không mùi nên mùi của chai này hơi đậm so với sở thích.', 'Bảo Ngọc', '2026-11-10 19:10:00'
    UNION ALL SELECT 'GDN-3033629', 5, 'Lên da có sắc hồng nhẹ. Mình dùng thay lớp lót vào những ngày trang điểm đơn giản.', 'An Nhiên', '2026-11-27 15:10:00'
    UNION ALL SELECT 'GDN-3033629', 4, 'Kem dễ tán. Vùng da quanh mũi mình cần tán kỹ hơn để màu được đều.', 'Ngọc Hân', '2026-11-18 09:30:00'
    UNION ALL SELECT 'GDN-3033629', 3, 'Sắc hồng hơi nổi trên da mình. Mình thích lớp nền tự nhiên hơn.', 'Thùy Dương', '2026-11-12 10:45:00'
    UNION ALL SELECT 'GDN-3026117', 5, 'Kết cấu lỏng, rửa buổi sáng tiện. Da mình ít có cảm giác căng sau khi rửa.', 'Mai Phương', '2026-11-28 11:11:00'
    UNION ALL SELECT 'GDN-3026117', 4, 'Sữa rửa mặt ít bọt. Sau ngày trang điểm mình tẩy trang trước rồi mới dùng.', 'Hải Yến', '2026-11-21 20:00:00'
    UNION ALL SELECT 'GDN-3026117', 4, 'Chai 125 ml vừa đủ để mang đi du lịch. Chất sữa nhẹ, dễ rửa lại với nước.', 'Gia Hân', '2026-11-13 17:20:00'
    UNION ALL SELECT 'GDN-3026449', 5, 'Gel dễ tạo bọt. Vùng trán và mũi bớt cảm giác nhờn sau khi rửa.', 'Hoàng Linh', '2026-11-23 20:30:00'
    UNION ALL SELECT 'GDN-3026449', 3, 'Bọt dễ rửa sạch nhưng hai má mình hơi khô khi dùng sáng và tối.', 'Hương Giang', '2026-11-12 18:00:00'
    UNION ALL SELECT 'GDN-3025301', 4, 'Chất sữa dễ tán thành lớp mỏng. Mình nhớ lắc chai trước khi thoa.', 'Khánh Ngân', '2026-11-24 08:05:00'
    UNION ALL SELECT 'GDN-3025301', 5, 'Lớp kem ráo trên vùng chữ T, tiện dùng trước khi đi làm.', 'Nhật Lê', '2026-11-16 08:25:00'
    UNION ALL SELECT 'GDN-3027578', 5, 'Kết cấu dạng sữa nhẹ, tán nhanh trên hai má.', 'Diễm Quỳnh', '2026-11-26 09:25:00'
    UNION ALL SELECT 'GDN-3027578', 4, 'Mình thích cảm giác mềm ẩm. Da dầu có thể muốn phủ thêm phấn ở trán.', 'Hồng Nhung', '2026-11-20 13:00:00'
    UNION ALL SELECT 'GDN-3024395', 4, 'Lau sạch kem chống nắng và lớp nền mỏng khá nhanh.', 'Thanh Vân', '2026-11-19 21:30:00'
    UNION ALL SELECT 'GDN-3024395', 5, 'Chai dùng được lâu. Mình thấy tiện cho những ngày trang điểm nhẹ.', 'Linh Chi', '2026-11-10 22:10:00'
) sample
JOIN products p ON p.sku = sample.sku;
