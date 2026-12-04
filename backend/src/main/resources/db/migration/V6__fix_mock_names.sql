-- V6: sửa tên sản phẩm mẫu bị lặp dung tích ("Kem Ủ Tóc Gói 30 ml 30 ml").
-- Tách thành migration riêng để không đổi checksum của V5 trên database đã chạy.
UPDATE products SET name = 'Kem Ủ Tóc Dạng Gói', search_text = REPLACE(search_text, 'kem u toc goi 30ml', 'kem u toc dang goi')
WHERE id >= 200 AND name = 'Kem Ủ Tóc Gói 30 ml';
