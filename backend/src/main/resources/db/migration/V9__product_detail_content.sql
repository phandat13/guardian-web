-- Thông tin được tóm tắt từ source_url hiện có của từng SKU trong danh mục Guardian.
ALTER TABLE products ADD COLUMN storage_instructions TEXT NULL, ADD COLUMN usage_cautions TEXT NULL;

UPDATE products SET description = 'Sữa rửa mặt kết cấu dịu nhẹ, dùng cho da khô và da nhạy cảm.',
    benefits = CONCAT_WS(CHAR(10), 'Làm sạch bề mặt da', 'Giúp hạn chế cảm giác khô căng sau khi rửa'),
    origin = 'Hoa Kỳ',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3026117';

UPDATE products SET description = 'Sữa rửa mặt tạo bọt dành cho da thường đến da dầu.',
    benefits = CONCAT_WS(CHAR(10), 'Làm sạch bã nhờn và bụi bẩn', 'Công thức chứa ceramide và niacinamide'),
    key_ingredients = 'Ceramides, Niacinamide, Hyaluronic Acid',
    usage_guide = 'Làm ẩm mặt. Massage nhẹ sữa rửa mặt trên da khoảng 30 giây, rồi rửa lại với nước.',
    origin = 'Hoa Kỳ',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3026449';

UPDATE products SET description = 'Gel rửa mặt tạo bọt cho da dầu và da dầu nhạy cảm.',
    benefits = CONCAT_WS(CHAR(10), 'Làm sạch da', 'Hỗ trợ loại bỏ bã nhờn dư thừa'),
    key_ingredients = 'Zinc PCA',
    usage_guide = 'Làm ướt mặt, tạo bọt gel với nước trong lòng bàn tay, massage nhẹ rồi rửa sạch.',
    origin = 'Pháp',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3015668';

UPDATE products SET description = 'Sữa chống nắng SPF50+ PA++++ dùng cho mặt và cơ thể.',
    benefits = CONCAT_WS(CHAR(10), 'Bảo vệ da trước tia UVA và UVB', 'Kết cấu dạng sữa'),
    key_ingredients = 'Zinc Oxide, Octocrylene, Ethylhexyl Salicylate',
    usage_guide = 'Lắc đều trước khi dùng. Thoa đều lên phần da cần bảo vệ và thoa lại theo hướng dẫn trên bao bì.',
    origin = 'Nhật Bản',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3025301';

UPDATE products SET description = 'Tinh chất chống nắng hóa học SPF50+ PA++++, kết cấu dạng serum.',
    benefits = 'Bảo vệ da trước tia UVA và UVB',
    key_ingredients = 'Diethylamino Hydroxybenzoyl Hexyl Benzoate, Propanediol',
    usage_guide = 'Dùng ở bước cuối buổi sáng. Thoa khoảng 15 phút trước khi ra ngoài và thoa lại theo hướng dẫn trên bao bì.',
    origin = 'Hàn Quốc',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3027578';

UPDATE products SET description = 'Kem rửa mặt dưỡng ẩm của dòng Hada Labo Advanced Nourish.',
    benefits = CONCAT_WS(CHAR(10), 'Làm sạch bụi bẩn và bã nhờn', 'Giúp da giữ cảm giác mềm ẩm sau khi rửa'),
    key_ingredients = 'Hyaluronic Acid',
    usage_guide = 'Làm ướt mặt, tạo bọt một lượng kem vừa đủ, massage nhẹ và rửa sạch với nước.',
    origin = 'Nhật Bản',
    shelf_life = '48 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3004658';

UPDATE products SET description = 'Nước tẩy trang micellar dành cho da nhạy cảm.',
    benefits = 'Làm sạch lớp trang điểm và bụi bẩn trên bề mặt da',
    usage_guide = 'Thấm nước tẩy trang vào bông. Lau nhẹ vùng cần làm sạch theo hướng dẫn trên chai.',
    origin = 'Pháp',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3024395';

UPDATE products SET description = 'Nước hoa hồng Supple Preparation phiên bản có hương, dùng sau bước làm sạch.',
    benefits = 'Cấp ẩm và làm mềm da',
    key_ingredients = 'Butylene Glycol, Betaine, Glycyrrhiza Glabra (Licorice) Root Extract',
    usage_guide = 'Sau khi làm sạch, lấy một lượng vừa đủ ra tay hoặc bông, rồi thoa nhẹ lên mặt.',
    origin = 'Hàn Quốc',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3020999';

UPDATE products SET description = 'Dưỡng chất Vichy Minéral 89 chứa 89% nước khoáng và 0,4% hyaluronic acid theo thông tin niêm yết.',
    benefits = CONCAT_WS(CHAR(10), 'Cấp ẩm', 'Dùng sau bước làm sạch'),
    key_ingredients = 'Nước khoáng Vichy, Hyaluronic Acid',
    usage_guide = 'Sử dụng sáng và tối sau khi làm sạch. Lấy một lượng nhỏ, chấm lên mặt và tán đều.',
    origin = 'Pháp',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3016572';

UPDATE products SET description = 'Tinh chất rau má Madagascar Centella dạng lỏng.',
    benefits = 'Làm dịu và hỗ trợ cấp ẩm cho da nhạy cảm',
    key_ingredients = 'Centella Asiatica Extract',
    usage_guide = 'Lấy vài giọt, thoa nhẹ lên mặt và vỗ nhẹ để tinh chất phân bố đều.',
    origin = 'Hàn Quốc',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3021692';

UPDATE products SET description = 'Kem dưỡng ẩm Cetaphil dành cho da khô đến rất khô, gồm cả da nhạy cảm.',
    benefits = CONCAT_WS(CHAR(10), 'Dưỡng ẩm', 'Làm mềm vùng da khô'),
    key_ingredients = 'Glycerin, Petrolatum, Dimethicone, Helianthus Annuus Seed Oil',
    usage_guide = 'Lấy một lượng vừa đủ và thoa đều trên vùng da cần dưỡng.',
    origin = 'Hoa Kỳ',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3017524';

UPDATE products SET description = 'Kem chống nắng SPF50+ của dòng Oil Control, dành cho da dầu.',
    benefits = CONCAT_WS(CHAR(10), 'Bảo vệ da trước tia UV', 'Kết cấu khô ráo'),
    key_ingredients = 'Butyl Methoxydibenzoylmethane, Dibutyl Adipate',
    usage_guide = 'Thoa vào buổi sáng sau kem dưỡng, trước khi tiếp xúc với ánh nắng. Xem bao bì để biết cách thoa lại.',
    origin = 'Đức',
    shelf_life = '37 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3015441';

UPDATE products SET description = 'Tinh chất xịt dưỡng ẩm hai lớp của D’Alba.',
    benefits = CONCAT_WS(CHAR(10), 'Cấp ẩm cho bề mặt da', 'Dạng xịt'),
    key_ingredients = 'Niacinamide, Tuber Magnatum Extract',
    usage_guide = 'Lắc đều để trộn hai lớp dưỡng trước khi xịt lên da.',
    usage_cautions = 'Để xa tầm tay trẻ em.',
    origin = 'Hàn Quốc',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3033628';

UPDATE products SET description = 'Dung dịch micellar Sensibio H2O của Bioderma, dành cho da nhạy cảm.',
    benefits = CONCAT_WS(CHAR(10), 'Làm sạch và tẩy trang vùng mặt', 'Có thể dùng không cần rửa lại'),
    usage_guide = 'Thấm dung dịch vào bông và lau nhẹ để làm sạch hoặc tẩy trang.',
    storage_instructions = 'Đậy kín sau khi dùng. Cất nơi thoáng mát, tránh nắng và nhiệt cao.',
    usage_cautions = 'Để xa tầm tay trẻ em.',
    origin = 'Pháp',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3017868';

UPDATE products SET description = 'Dầu gội Selsun chứa selenium sulfide, dành cho người có gàu.',
    benefits = CONCAT_WS(CHAR(10), 'Làm sạch tóc và da đầu', 'Hỗ trợ giảm gàu'),
    key_ingredients = 'Selenium Sulfide 1%, Dimethicone',
    usage_guide = 'Lắc trước khi dùng. Dùng trên tóc và da đầu ướt rồi xả kỹ. Làm theo tần suất và thời gian tiếp xúc ghi trên nhãn.',
    origin = 'Nhật Bản',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3001812';

UPDATE products SET description = 'Mặt nạ giấy dưỡng ẩm Yuejin B5 Repair Control EGF.',
    benefits = CONCAT_WS(CHAR(10), 'Cấp ẩm', 'Giúp da có cảm giác dịu hơn sau khi đắp'),
    usage_guide = 'Sau khi rửa mặt, đắp trong 15–20 phút. Gỡ mặt nạ và vỗ nhẹ phần tinh chất còn lại.',
    origin = 'Hàn Quốc',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3027550';

UPDATE products SET description = 'Kem nền lì MERREZ’CA phiên bản mini, tông Light Nude.',
    benefits = CONCAT_WS(CHAR(10), 'Làm đều màu da', 'Tạo lớp nền lì'),
    key_ingredients = 'Zinc Oxide, Titanium Dioxide, Silica',
    usage_guide = 'Lắc nhẹ. Lấy một lượng nhỏ rồi dặm đều bằng bông tán hoặc dụng cụ trang điểm.',
    origin = 'Thái Lan',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3031175';

UPDATE products SET description = 'Nước hoa nam Gatsby Secret Style, dạng chai 60 ml.',
    benefits = 'Tạo hương thơm cá nhân',
    origin = 'Nhật Bản',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3018464';

UPDATE products SET description = 'Sữa tắm Reihaku Hatomugi với chiết xuất ý dĩ, chai 800 ml.',
    benefits = CONCAT_WS(CHAR(10), 'Làm sạch cơ thể', 'Hỗ trợ duy trì độ ẩm'),
    key_ingredients = 'Glycerin, Chiết xuất ý dĩ',
    usage_guide = 'Tạo bọt với tay hoặc bông tắm, thoa lên da ướt rồi xả sạch với nước.',
    origin = 'Nhật Bản',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3021518';

UPDATE products SET description = 'Dầu xả Lashe Super Food dành cho tóc khô và xơ rối.',
    benefits = 'Giúp tóc mềm mượt và dễ chải',
    key_ingredients = 'Chiết xuất kỷ tử, Dầu hạnh nhân',
    origin = 'Việt Nam',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3026777';

UPDATE products SET description = 'Mascara chống nước Pinkflash PF-E08 phiên bản Night.',
    benefits = 'Tạo hiệu ứng mi dài và cong',
    usage_guide = 'Chải từ gốc tới ngọn mi theo đường zigzag. Lặp lại nếu cần tăng độ dày.',
    origin = 'Trung Quốc',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3028037';

UPDATE products SET description = 'Chì kẻ viền môi Sace Lady Velvet Mousse Multi Pencil, màu số 01.',
    benefits = CONCAT_WS(CHAR(10), 'Tạo đường viền', 'Định hình môi trước khi tô màu'),
    usage_guide = 'Kẻ theo đường viền môi và chỉnh lại các mép trước khi hoàn thiện lớp son.',
    origin = 'Trung Quốc',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3030141';

UPDATE products SET description = 'Bộ hai bàn chải P/S với lông chải chứa than hoạt tính và ion bạc.',
    benefits = 'Dùng để vệ sinh răng miệng hằng ngày',
    origin = 'Việt Nam',
    shelf_life = '49 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3015016';

UPDATE products SET description = 'Bộ chăm sóc răng miệng du lịch gồm kem đánh răng Darlie Double Action và bàn chải.',
    benefits = 'Bộ dụng cụ có thể mang khi đi xa',
    key_ingredients = 'Sodium Monofluorophosphate 0.76% w/w trong kem đánh răng',
    usage_guide = 'Chải răng với kem đánh răng rồi súc miệng. Đọc hướng dẫn trên nhãn khi dùng cho trẻ.',
    usage_cautions = 'Không nuốt kem đánh răng.',
    origin = 'Trung Quốc',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3030672';

UPDATE products SET description = 'Lốc 6 lọ yến chưng Justnest vị nguyên bản, 160 ml mỗi lọ.',
    benefits = 'Đóng theo lốc 6 lọ',
    key_ingredients = 'Yến tổ (8%), Đường',
    usage_guide = 'Lắc nhẹ trước khi uống. Có thể dùng lạnh.',
    origin = 'Việt Nam',
    shelf_life = '24 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3032297';

UPDATE products SET description = 'Dầu gội Thorakao chiết xuất quả bồ kết, chai 750 ml.',
    benefits = CONCAT_WS(CHAR(10), 'Làm sạch tóc', 'Giúp tóc có cảm giác mềm mại'),
    key_ingredients = 'Gleditsia Australis Fruit Extract',
    usage_guide = 'Làm ướt tóc, tạo bọt dầu gội, massage da đầu nhẹ và xả kỹ bằng nước.',
    origin = 'Việt Nam',
    shelf_life = '36 tháng (xem hạn in trên bao bì)'
WHERE sku = 'GDN-3005289';

UPDATE products SET description = 'Bộ SVR Sebiaclear gồm tinh chất 30 ml, nước tẩy trang 75 ml và gel rửa mặt.',
    benefits = 'Bộ ba sản phẩm chăm sóc da'
WHERE sku = 'GDN-3033485';
