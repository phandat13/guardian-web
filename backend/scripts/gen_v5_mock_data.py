"""Sinh V5__mock_data_for_testing.sql: sản phẩm thương hiệu hư cấu phủ đủ lựa chọn của AI Advisor + thêm cửa hàng."""
import unicodedata, re, sys, itertools

def fold(s):
    n = unicodedata.normalize('NFD', s.lower()); n = ''.join(c for c in n if not unicodedata.combining(c)).replace('đ', 'd')
    return re.sub(r'\s+', ' ', re.sub(r'(\d+)\s*ml', r'\1ml', n)).strip()

q = lambda s: 'NULL' if s is None else ("'" + str(s).replace("'", "''") + "'" if isinstance(s, str) else str(s))

SKIN_NAME = {'OILY': 'da dầu', 'DRY': 'da khô', 'COMBINATION': 'da hỗn hợp', 'NORMAL': 'da thường', 'SENSITIVE': 'da nhạy cảm'}
CONCERN_NAME = {'ACNE_PRONE': 'mụn', 'POST_ACNE_MARK': 'thâm sau mụn', 'TIGHT_DRY': 'da khô thiếu ẩm', 'UNEVEN_TONE': 'da không đều màu',
                'IRRITATION': 'dễ kích ứng', 'LARGE_PORES': 'lỗ chân lông to', 'EXCESS_OIL': 'da dầu bóng nhờn', 'AGING': 'lão hoá',
                'ROUGH_TEXTURE': 'bề mặt sần'}
ALL = ('OILY', 'DRY', 'COMBINATION', 'NORMAL', 'SENSITIVE')
A = ('OILY', 'COMBINATION', 'NORMAL')       # nhóm da dầu
B = ('DRY', 'SENSITIVE', 'NORMAL')          # nhóm da khô / nhạy cảm

# 5 mức ngân sách của trợ lý AI: <100k · 100–200k · 200–500k · 500k–1tr · >1tr
BUCKETS = [(45000, 99000), (105000, 195000), (210000, 490000), (520000, 990000), (1050000, 1890000)]
BRANDS = [['Cam Care', 'Mộc Lan', 'Aqua Daily'], ['Hana Derm', 'Pure Lab', 'Sora Skin'], ['DermaVi', 'Botanika', 'Lumi Lab'],
          ['Maison Clé', 'Velvé', 'Nordic Derm'], ['Velvé Luxe', 'Seoul Atelier', 'Maison Clé Prestige']]
TINTS = ['#fdf0e4', '#e6f0fb', '#e8f4e6', '#fbe8ef', '#ece8f6', '#fff4d6', '#e3e8ef', '#f3dfd0', '#e4effa', '#fde4df']
NOTE = ' (Thương hiệu và sản phẩm hư cấu – dữ liệu mẫu để kiểm thử.)'

P = []
def price_in(bucket, k):
    lo, hi = BUCKETS[bucket]
    step = max(1000, (hi - lo) // 7)
    return min(hi, lo + (k % 8) * step) // 1000 * 1000

def add(**p):
    p.setdefault('skins', ()); p.setdefault('concerns', ()); p.setdefault('ingr', None); p.setdefault('dose', 1.0); p.setdefault('times', 1)
    p.setdefault('usage', 'Dùng theo hướng dẫn trên nhãn sản phẩm.'); p.setdefault('excl', 0); p.setdefault('desc', None)
    p['id'] = 200 + len(P)
    P.append(p)

# ---------------- Da mặt: 9 mẫu × 2 nhóm da × 5 mức giá ----------------
# Mỗi vấn đề da xuất hiện ở ≥3 mẫu, mỗi hiệu quả (làm sạch, cấp ẩm, kiểm dầu, giảm mụn, sáng da, chống nắng,
# chống lão hoá, phục hồi) ở ≥2 mẫu -> mọi tổ hợp ngân sách × loại da × vấn đề/hiệu quả đều có ≥2 sản phẩm khớp.
FACE = [
    ('CLEANSER', 'Sữa rửa mặt', 'Gel Rửa Mặt BHA Clear', ('ACNE_PRONE', 'EXCESS_OIL', 'LARGE_PORES'), 'Salicylic Acid (BHA) 0.5%, Tea Tree, Zinc PCA', [100, 150, 200, 300, 500], 2.0, 2,
     'Làm ướt mặt, lấy lượng bằng hạt đậu, tạo bọt và massage 30 giây rồi rửa sạch.'),
    ('MAKEUP_REMOVER', 'Nước tẩy trang', 'Nước Tẩy Trang Dịu Nhẹ', ('IRRITATION', 'TIGHT_DRY'), 'Micelles, Panthenol, Glycerin', [100, 240, 400, 500, 1000], 5.0, 1,
     'Thấm ra bông, lau nhẹ đến khi bông sạch, rửa lại bằng sữa rửa mặt.'),
    ('SERUM', 'Serum', 'Serum Sáng Da Mờ Thâm', ('POST_ACNE_MARK', 'UNEVEN_TONE', 'ACNE_PRONE'), 'Niacinamide 10%, Vitamin C, Tranexamic Acid', [10, 20, 30, 30, 50], 0.5, 2,
     'Lấy 3–4 giọt sau bước toner, vỗ nhẹ cho thấm.'),
    ('TONER', 'Toner', 'Toner Se Khít Lỗ Chân Lông', ('LARGE_PORES', 'EXCESS_OIL', 'POST_ACNE_MARK', 'ROUGH_TEXTURE'), 'BHA 1%, Zinc PCA, Niacinamide', [100, 150, 200, 250, 400], 2.0, 2,
     'Thấm ra bông, lau nhẹ toàn mặt sau bước làm sạch.'),
    ('MOISTURIZER', 'Kem dưỡng', 'Kem Dưỡng Phục Hồi Ẩm', ('TIGHT_DRY', 'IRRITATION', 'AGING'), 'Ceramide, Hyaluronic Acid, Peptide', [30, 50, 50, 50, 75], 0.8, 2,
     'Thoa lượng vừa đủ lên mặt ở bước dưỡng cuối, sáng và tối.'),
    ('SERUM', 'Serum', 'Serum Chống Lão Hoá Retinol', ('AGING', 'UNEVEN_TONE', 'LARGE_PORES', 'ROUGH_TEXTURE'), 'Retinol 0.3%, Peptide, Niacinamide', [15, 20, 30, 30, 50], 0.5, 1,
     'Dùng buổi tối, bắt đầu 2–3 lần/tuần; ban ngày bắt buộc dùng kem chống nắng.'),
    ('SUNSCREEN', 'Kem chống nắng', 'Kem Chống Nắng Nâng Tông SPF50+', ('UNEVEN_TONE', 'AGING', 'POST_ACNE_MARK', 'ACNE_PRONE'), 'Màng lọc UVA/UVB, Niacinamide, Vitamin E', [30, 50, 50, 60, 100], 1.2, 1,
     'Thoa bước cuối buổi sáng, thoa lại sau 2–3 giờ khi ra nắng.'),
    ('MASK', 'Mặt nạ', 'Mặt Nạ Làm Dịu Rau Má', ('IRRITATION', 'TIGHT_DRY', 'POST_ACNE_MARK'), 'Centella Asiatica, Panthenol, Hyaluronic Acid', [25, 125, 250, 300, 500], 25.0, 1,
     'Đắp 15–20 phút, 2–3 lần/tuần, vỗ nhẹ phần tinh chất còn lại.'),
    ('SUNSCREEN', 'Kem chống nắng', 'Kem Chống Nắng Vật Lý Dịu Nhẹ SPF50', ('IRRITATION', 'TIGHT_DRY'), 'Zinc Oxide, Panthenol, Ceramide', [30, 40, 50, 60, 100], 1.2, 1,
     'Thoa bước cuối buổi sáng; phù hợp da sau treatment, thoa lại khi ra nắng.'),
]
GROUP_LABEL = {A: 'Cho Da Dầu & Hỗn Hợp', B: 'Cho Da Khô & Nhạy Cảm'}
for b in range(5):
    for t, (cat, typ, base, concerns, ingr, vols, dose, times, usage) in enumerate(FACE):
        for g, skins in enumerate((A, B)):
            k = t * 2 + g
            vol = vols[b]
            unit = 'miếng' if cat == 'MASK' and vol == 25 else 'ml'
            label = f'{vol} {unit}' if b < 4 or cat != 'MASK' else f'Hộp {vol // 25} miếng'
            if cat == 'MASK' and vol > 25:
                label = f'Hộp {vol // 25} miếng'
            name = base + ' ' + GROUP_LABEL[skins] + (' – Bộ Quà Tặng' if b == 4 and cat in ('CLEANSER', 'MAKEUP_REMOVER', 'TONER') else '')
            add(brand=BRANDS[b][k % 3], name=name, cat=cat, type=typ, vol=vol, label=label, price=price_in(b, k),
                skins=skins, concerns=concerns, ingr=ingr, dose=dose, times=times, usage=usage)

# ---------------- Các nhóm khác: 4 sản phẩm × 5 mức giá ----------------
# (category, loại, tên, dung tích, nhãn dung tích, vấn đề da)
OTHER = {
    'MAKEUP': [
        [('LIP', 'Son dưỡng có màu', 'Son Dưỡng Có Màu Berry', 4, '4 g', ()), ('EYE_MAKEUP', 'Chì kẻ mày', 'Chì Kẻ Mày Hai Đầu', 1, '0,3 g', ()),
         ('FACE_MAKEUP', 'Phấn má', 'Phấn Má Hồng Đào', 5, '5 g', ()), ('EYE_MAKEUP', 'Kẻ mắt', 'Bút Kẻ Mắt Nước Chống Trôi', 1, '0,6 ml', ())],
        [('LIP', 'Son kem lì', 'Son Kem Lì Velvet', 5, '5 ml', ()), ('EYE_MAKEUP', 'Mascara', 'Mascara Dài Mi Waterproof', 9, '9 ml', ()),
         ('FACE_MAKEUP', 'Phấn phủ', 'Phấn Phủ Kiềm Dầu', 10, '10 g', ('EXCESS_OIL',)), ('FACE_MAKEUP', 'Kem lót', 'Kem Lót Cấp Ẩm', 30, '30 ml', ('TIGHT_DRY',))],
        [('FACE_MAKEUP', 'Cushion', 'Cushion Lâu Trôi SPF50', 15, '15 g', ('EXCESS_OIL',)), ('FACE_MAKEUP', 'Kem nền', 'Kem Nền Mỏng Nhẹ Glow', 30, '30 ml', ('TIGHT_DRY',)),
         ('EYE_MAKEUP', 'Bảng phấn mắt', 'Bảng Phấn Mắt 9 Ô', 9, '9 g', ()), ('LIP', 'Son thỏi', 'Son Thỏi Satin', 4, '3,5 g', ())],
        [('FACE_MAKEUP', 'Kem nền', 'Kem Nền Che Phủ Cao 24H', 30, '30 ml', ('EXCESS_OIL',)), ('EYE_MAKEUP', 'Bảng phấn mắt', 'Bảng Phấn Mắt 12 Ô Studio', 12, '12 g', ()),
         ('LIP', 'Son thỏi', 'Son Thỏi Dưỡng Ẩm Cao Cấp', 4, '3,5 g', ()), ('FACE_MAKEUP', 'Phấn phủ', 'Phấn Phủ Bột Mịn Lì', 20, '20 g', ('EXCESS_OIL',))],
        [('FACE_MAKEUP', 'Bộ trang điểm', 'Bộ Trang Điểm Toàn Diện 6 Món', 6, '6 món', ()), ('FACE_MAKEUP', 'Kem nền', 'Kem Nền Dưỡng Da Serum Foundation', 30, '30 ml', ('TIGHT_DRY', 'AGING')),
         ('EYE_MAKEUP', 'Bộ cọ', 'Bộ Cọ Trang Điểm 12 Cây', 12, '12 cây', ()), ('LIP', 'Bộ son', 'Bộ Sưu Tập Son 5 Màu', 5, '5 thỏi', ())],
    ],
    'BODY': [
        [('BODY', 'Sữa tắm', 'Sữa Tắm Hương Cam', 250, '250 ml', ()), ('BODY', 'Lăn khử mùi', 'Lăn Khử Mùi Khô Thoáng', 50, '50 ml', ()),
         ('BODY', 'Kem dưỡng tay', 'Kem Dưỡng Tay Mềm Mịn', 50, '50 ml', ('TIGHT_DRY',)), ('BODY', 'Xà phòng', 'Xà Phòng Than Tre', 100, '100 g', ('ACNE_PRONE',))],
        [('BODY', 'Sữa dưỡng thể', 'Sữa Dưỡng Thể Cấp Ẩm 48H', 400, '400 ml', ('TIGHT_DRY',)), ('BODY', 'Tẩy tế bào chết', 'Muối Tẩy Tế Bào Chết Body', 300, '300 g', ('ROUGH_TEXTURE',)),
         ('BODY', 'Sữa tắm', 'Sữa Tắm Giảm Mụn Lưng BHA', 500, '500 ml', ('ACNE_PRONE',)), ('BODY', 'Xịt chống nắng', 'Xịt Chống Nắng Body SPF50', 150, '150 ml', ())],
        [('BODY', 'Dưỡng thể', 'Kem Dưỡng Thể Urea 10%', 200, '200 ml', ('TIGHT_DRY', 'ROUGH_TEXTURE')), ('BODY', 'Sữa tắm', 'Sữa Tắm Dịu Nhẹ Cho Da Nhạy Cảm', 1000, '1000 ml', ('IRRITATION',)),
         ('BODY', 'Dầu dưỡng', 'Dầu Dưỡng Thể Hạnh Nhân', 100, '100 ml', ('TIGHT_DRY',)), ('BODY', 'Xịt thơm', 'Xịt Thơm Toàn Thân Hoa Nhài', 236, '236 ml', ())],
        [('BODY', 'Bộ chăm sóc', 'Bộ Tắm & Dưỡng Thể Spa', 3, '3 món', ('TIGHT_DRY',)), ('BODY', 'Dưỡng thể', 'Kem Dưỡng Thể Săn Chắc', 200, '200 ml', ('AGING',)),
         ('BODY', 'Nước hoa', 'Nước Hoa Body Mist Cao Cấp', 100, '100 ml', ()), ('BODY', 'Tẩy tế bào chết', 'Tẩy Tế Bào Chết Body Cà Phê', 400, '400 g', ('ROUGH_TEXTURE',))],
        [('BODY', 'Nước hoa', 'Nước Hoa Eau de Parfum', 50, '50 ml', ()), ('BODY', 'Bộ chăm sóc', 'Bộ Quà Tặng Chăm Sóc Cơ Thể 5 Món', 5, '5 món', ('TIGHT_DRY',)),
         ('BODY', 'Máy cạo lông', 'Máy Triệt Lông Cầm Tay (mô phỏng)', 1, '1 máy', ()), ('BODY', 'Dưỡng thể', 'Kem Dưỡng Thể Phục Hồi Chuyên Sâu', 400, '400 ml', ('IRRITATION', 'TIGHT_DRY'))],
    ],
    'HAIR': [
        [('SHAMPOO', 'Dầu gội', 'Dầu Gội Bưởi Mini', 100, '100 ml', ()), ('HAIR_TREATMENT', 'Dầu xả', 'Dầu Xả Mềm Mượt Mini', 100, '100 ml', ()),
         ('HAIR_TREATMENT', 'Kem ủ tóc', 'Kem Ủ Tóc Gói 30 ml', 30, '30 ml', ()), ('SHAMPOO', 'Dầu gội khô', 'Dầu Gội Khô Dạng Xịt Mini', 50, '50 ml', ())],
        [('SHAMPOO', 'Dầu gội', 'Dầu Gội Sạch Gàu Bạc Hà', 400, '400 ml', ()), ('HAIR_TREATMENT', 'Dầu xả', 'Dầu Xả Phục Hồi Hư Tổn', 400, '400 ml', ()),
         ('HAIR_TREATMENT', 'Xịt dưỡng', 'Xịt Dưỡng Tóc Bảo Vệ Nhiệt', 150, '150 ml', ()), ('SHAMPOO', 'Dầu gội', 'Dầu Gội Bưởi Giảm Rụng Tóc', 300, '300 ml', ())],
        [('SHAMPOO', 'Dầu gội', 'Dầu Gội Không Sulfate Cho Da Đầu Nhạy Cảm', 500, '500 ml', ()), ('HAIR_TREATMENT', 'Serum tóc', 'Serum Mọc Tóc Bưởi', 100, '100 ml', ()),
         ('HAIR_TREATMENT', 'Mặt nạ tóc', 'Mặt Nạ Tóc Keratin', 250, '250 ml', ()), ('HAIR_TREATMENT', 'Dầu dưỡng', 'Dầu Dưỡng Tóc Argan', 100, '100 ml', ())],
        [('HAIR_TREATMENT', 'Bộ dưỡng tóc', 'Bộ Gội Xả Salon 2 x 500 ml', 2, '2 x 500 ml', ()), ('HAIR_TREATMENT', 'Tinh chất', 'Tinh Chất Phục Hồi Tóc Chuyên Sâu', 50, '50 ml', ()),
         ('SHAMPOO', 'Dầu gội', 'Dầu Gội Thảo Dược Cao Cấp', 1000, '1000 ml', ()), ('HAIR_TREATMENT', 'Lược', 'Lược Gỡ Rối Ion (mô phỏng)', 1, '1 chiếc', ())],
        [('HAIR_TREATMENT', 'Máy sấy tóc', 'Máy Sấy Tóc Ion 1800W (mô phỏng)', 1, '1 máy', ()), ('HAIR_TREATMENT', 'Bộ dưỡng tóc', 'Bộ Phục Hồi Tóc 4 Bước', 4, '4 món', ()),
         ('HAIR_TREATMENT', 'Máy uốn tóc', 'Máy Uốn Duỗi 2 Trong 1 (mô phỏng)', 1, '1 máy', ()), ('SHAMPOO', 'Bộ gội', 'Bộ Gội Xả Ủ Cao Cấp 3 Món', 3, '3 món', ())],
    ],
    'PERSONAL': [
        [('ORAL_CARE', 'Kem đánh răng', 'Kem Đánh Răng Than Hoạt Tính', 120, '120 g', ()), ('ORAL_CARE', 'Bàn chải', 'Bàn Chải Lông Mềm (Vỉ 2)', 2, '2 cây', ()),
         ('ORAL_CARE', 'Băng vệ sinh', 'Băng Vệ Sinh Siêu Mỏng Cánh', 20, '20 miếng', ()), ('ORAL_CARE', 'Khăn ướt', 'Khăn Ướt Không Cồn', 80, '80 tờ', ())],
        [('ORAL_CARE', 'Nước súc miệng', 'Nước Súc Miệng Không Cồn', 750, '750 ml', ()), ('ORAL_CARE', 'Kem đánh răng', 'Kem Đánh Răng Cho Răng Nhạy Cảm (Bộ 2)', 2, '2 x 100 g', ()),
         ('ORAL_CARE', 'Chỉ nha khoa', 'Tăm Chỉ Nha Khoa (Hộp 150)', 150, '150 cây', ()), ('ORAL_CARE', 'Dung dịch vệ sinh', 'Dung Dịch Vệ Sinh Phụ Nữ', 250, '250 ml', ())],
        [('ORAL_CARE', 'Bộ chăm sóc răng', 'Bộ Chăm Sóc Răng Miệng 4 Món', 4, '4 món', ()), ('ORAL_CARE', 'Cốc nguyệt san', 'Cốc Nguyệt San Silicone Y Tế', 1, '1 chiếc', ()),
         ('ORAL_CARE', 'Kem đánh răng', 'Kem Đánh Răng Trắng Răng Chuyên Sâu (Bộ 3)', 3, '3 x 100 g', ()), ('ORAL_CARE', 'Đầu bàn chải', 'Đầu Bàn Chải Điện Thay Thế (Vỉ 4)', 4, '4 đầu', ())],
        [('ORAL_CARE', 'Bàn chải điện', 'Bàn Chải Điện Sóng Âm (mô phỏng)', 1, '1 máy', ()), ('ORAL_CARE', 'Máy tăm nước', 'Máy Tăm Nước Mini (mô phỏng)', 1, '1 máy', ()),
         ('ORAL_CARE', 'Bộ chăm sóc', 'Bộ Chăm Sóc Cá Nhân Du Lịch', 8, '8 món', ()), ('ORAL_CARE', 'Kem đánh răng', 'Kem Đánh Răng Thảo Dược (Thùng 6)', 6, '6 x 150 g', ())],
        [('ORAL_CARE', 'Bàn chải điện', 'Bàn Chải Điện Cao Cấp Có App (mô phỏng)', 1, '1 máy', ()), ('ORAL_CARE', 'Máy tăm nước', 'Máy Tăm Nước Gia Đình (mô phỏng)', 1, '1 máy', ()),
         ('ORAL_CARE', 'Bộ quà', 'Bộ Quà Chăm Sóc Răng Miệng Gia Đình', 10, '10 món', ()), ('ORAL_CARE', 'Bàn chải điện', 'Bộ Đôi Bàn Chải Điện (mô phỏng)', 2, '2 máy', ())],
    ],
    'HEALTH': [
        [('SUPPLEMENT', 'Viên sủi', 'Viên Sủi Vitamin C 1000 mg', 20, '20 viên', ()), ('SUPPLEMENT', 'Kẹo ngậm', 'Kẹo Ngậm Thảo Dược', 20, '20 viên', ()),
         ('SUPPLEMENT', 'Viên sủi', 'Viên Sủi Điện Giải', 10, '10 viên', ()), ('SUPPLEMENT', 'Viên uống', 'Viên Kẽm 15 mg', 30, '30 viên', ())],
        [('SUPPLEMENT', 'Viên uống', 'Viên Uống Vitamin Tổng Hợp', 60, '60 viên', ()), ('SUPPLEMENT', 'Viên uống', 'Viên Dầu Cá Omega-3', 100, '100 viên', ()),
         ('SUPPLEMENT', 'Viên uống', 'Viên Uống Biotin Cho Tóc & Móng', 60, '60 viên', ()), ('SUPPLEMENT', 'Men vi sinh', 'Men Vi Sinh Hỗ Trợ Tiêu Hoá', 30, '30 gói', ())],
        [('SUPPLEMENT', 'Viên uống', 'Viên Uống Collagen Peptide', 90, '90 viên', ('AGING',)), ('SUPPLEMENT', 'Viên uống', 'Viên Uống Hỗ Trợ Giấc Ngủ', 60, '60 viên', ()),
         ('SUPPLEMENT', 'Viên uống', 'Viên Uống Chống Nắng Nội Sinh', 60, '60 viên', ()), ('SUPPLEMENT', 'Viên uống', 'Canxi + Vitamin D3K2', 120, '120 viên', ())],
        [('SUPPLEMENT', 'Nước uống', 'Nước Uống Collagen (Hộp 10 Chai)', 10, '10 chai', ('AGING',)), ('SUPPLEMENT', 'Viên uống', 'Viên Uống Glutathione', 60, '60 viên', ('UNEVEN_TONE',)),
         ('SUPPLEMENT', 'Viên uống', 'Viên Uống Bổ Khớp Glucosamine', 180, '180 viên', ()), ('SUPPLEMENT', 'Viên uống', 'Viên Uống Hỗ Trợ Giảm Mụn Kẽm & Vitamin A', 90, '90 viên', ('ACNE_PRONE',))],
        [('SUPPLEMENT', 'Bột uống', 'Collagen Dạng Bột (Hộp 30 Gói)', 30, '30 gói', ('AGING',)), ('SUPPLEMENT', 'Bộ vitamin', 'Bộ Vitamin Gia Đình 3 Hộp', 3, '3 hộp', ()),
         ('SUPPLEMENT', 'Viên uống', 'Viên Uống Dầu Cá Cao Cấp (Hộp 400)', 400, '400 viên', ()), ('SUPPLEMENT', 'Nước uống', 'Nước Yến Collagen Hộp Quà', 6, '6 hũ', ('AGING',))],
    ],
    'BABY': [
        [('BABY_CARE', 'Khăn ướt', 'Khăn Ướt Em Bé Không Mùi', 100, '100 tờ', ()), ('BABY_CARE', 'Kem chống hăm', 'Kem Chống Hăm Kẽm Oxide', 30, '30 g', ('IRRITATION',)),
         ('BABY_CARE', 'Sữa tắm', 'Sữa Tắm Gội Em Bé Mini', 100, '100 ml', ()), ('BABY_CARE', 'Phấn rôm', 'Phấn Rôm Em Bé', 100, '100 g', ())],
        [('BABY_CARE', 'Sữa tắm', 'Sữa Tắm Gội Em Bé 2 Trong 1', 500, '500 ml', ()), ('BABY_CARE', 'Kem dưỡng', 'Kem Dưỡng Ẩm Em Bé', 100, '100 ml', ('TIGHT_DRY',)),
         ('BABY_CARE', 'Dầu massage', 'Dầu Massage Em Bé', 200, '200 ml', ()), ('BABY_CARE', 'Kem chống muỗi', 'Kem Chống Muỗi Cho Bé', 60, '60 ml', ())],
        [('BABY_CARE', 'Bộ chăm sóc', 'Bộ Chăm Sóc Bé Sơ Sinh 4 Món', 4, '4 món', ()), ('BABY_CARE', 'Kem dưỡng', 'Kem Dưỡng Cho Da Bé Viêm Cơ Địa', 200, '200 ml', ('IRRITATION', 'TIGHT_DRY')),
         ('BABY_CARE', 'Kem chống nắng', 'Kem Chống Nắng Cho Bé SPF50', 75, '75 ml', ()), ('BABY_CARE', 'Khăn ướt', 'Khăn Ướt Em Bé (Thùng 8 Gói)', 8, '8 gói', ())],
        [('BABY_CARE', 'Máy hút mũi', 'Máy Hút Mũi Em Bé (mô phỏng)', 1, '1 máy', ()), ('BABY_CARE', 'Bộ quà', 'Bộ Quà Sơ Sinh Cao Cấp', 6, '6 món', ()),
         ('BABY_CARE', 'Nhiệt kế', 'Nhiệt Kế Hồng Ngoại (mô phỏng)', 1, '1 chiếc', ()), ('BABY_CARE', 'Sữa tắm', 'Sữa Tắm Hữu Cơ Cho Bé (Bộ 3)', 3, '3 x 500 ml', ())],
        [('BABY_CARE', 'Máy hâm sữa', 'Máy Hâm Sữa Đa Năng (mô phỏng)', 1, '1 máy', ()), ('BABY_CARE', 'Bộ quà', 'Giỏ Quà Đầy Tháng 12 Món', 12, '12 món', ()),
         ('BABY_CARE', 'Máy tiệt trùng', 'Máy Tiệt Trùng Bình Sữa (mô phỏng)', 1, '1 máy', ()), ('BABY_CARE', 'Bộ chăm sóc', 'Bộ Chăm Sóc Da Bé Hữu Cơ 6 Món', 6, '6 món', ())],
    ],
    'MEN': [
        [('MEN_CARE', 'Sữa rửa mặt nam', 'Sữa Rửa Mặt Nam Than Hoạt Tính', 100, '100 g', ('EXCESS_OIL', 'ACNE_PRONE')), ('MEN_CARE', 'Lăn khử mùi', 'Lăn Khử Mùi Nam 48H', 50, '50 ml', ()),
         ('MEN_CARE', 'Dao cạo', 'Dao Cạo Râu 3 Lưỡi (Vỉ 2)', 2, '2 cây', ()), ('MEN_CARE', 'Sáp vuốt tóc', 'Sáp Vuốt Tóc Mini', 30, '30 g', ())],
        [('MEN_CARE', 'Sữa rửa mặt nam', 'Sữa Rửa Mặt Nam Kiểm Soát Dầu', 150, '150 g', ('EXCESS_OIL',)), ('MEN_CARE', 'Sáp vuốt tóc', 'Sáp Vuốt Tóc Giữ Nếp Mạnh', 80, '80 g', ()),
         ('MEN_CARE', 'Sữa tắm gội', 'Sữa Tắm Gội Nam 3 Trong 1', 650, '650 ml', ()), ('MEN_CARE', 'Kem dưỡng', 'Kem Dưỡng Ẩm Nam Không Nhờn', 50, '50 ml', ('EXCESS_OIL', 'TIGHT_DRY'))],
        [('MEN_CARE', 'Serum nam', 'Serum Giảm Mụn Cho Nam', 30, '30 ml', ('ACNE_PRONE', 'POST_ACNE_MARK')), ('MEN_CARE', 'Kem chống nắng', 'Kem Chống Nắng Nam Kiềm Dầu SPF50', 50, '50 ml', ('EXCESS_OIL',)),
         ('MEN_CARE', 'Nước hoa', 'Nước Hoa Nam Eau de Toilette Mini', 30, '30 ml', ()), ('MEN_CARE', 'Bộ cạo râu', 'Bộ Cạo Râu Bọt & Dưỡng Sau Cạo', 2, '2 món', ('IRRITATION',))],
        [('MEN_CARE', 'Bộ chăm sóc', 'Bộ Chăm Sóc Da Nam 4 Bước', 4, '4 món', ('EXCESS_OIL', 'ACNE_PRONE')), ('MEN_CARE', 'Nước hoa', 'Nước Hoa Nam Eau de Parfum', 50, '50 ml', ()),
         ('MEN_CARE', 'Kem dưỡng', 'Kem Dưỡng Chống Lão Hoá Cho Nam', 50, '50 ml', ('AGING',)), ('MEN_CARE', 'Tông đơ', 'Tông Đơ Tỉa Râu (mô phỏng)', 1, '1 máy', ())],
        [('MEN_CARE', 'Máy cạo râu', 'Máy Cạo Râu Khô & Ướt (mô phỏng)', 1, '1 máy', ()), ('MEN_CARE', 'Nước hoa', 'Nước Hoa Nam Cao Cấp 100 ml', 100, '100 ml', ()),
         ('MEN_CARE', 'Bộ quà', 'Bộ Quà Tặng Quý Ông 5 Món', 5, '5 món', ()), ('MEN_CARE', 'Bộ chăm sóc', 'Bộ Chăm Sóc Da Nam Cao Cấp', 3, '3 món', ('AGING', 'EXCESS_OIL'))],
    ],
}
INGR = {'EXCESS_OIL': 'Zinc PCA, Kaolin', 'TIGHT_DRY': 'Glycerin, Hyaluronic Acid', 'ACNE_PRONE': 'Salicylic Acid, Tea Tree', 'ROUGH_TEXTURE': 'Urea, AHA',
        'IRRITATION': 'Panthenol, Centella', 'AGING': 'Peptide, Collagen', 'UNEVEN_TONE': 'Niacinamide, Vitamin C', 'POST_ACNE_MARK': 'Niacinamide'}
BASE_INGR = {'LIP': 'Sáp ong, Dầu jojoba, Vitamin E', 'FACE_MAKEUP': 'Glycerin, Niacinamide, Bột khoáng', 'EYE_MAKEUP': 'Bột khoáng, Sáp carnauba',
             'BODY': 'Glycerin, Bơ hạt mỡ', 'SHAMPOO': 'Chiết xuất bưởi, Panthenol', 'HAIR_TREATMENT': 'Keratin, Dầu argan', 'ORAL_CARE': 'Fluoride, Xylitol',
             'SUPPLEMENT': 'Vitamin & khoáng chất theo nhãn', 'BABY_CARE': 'Chiết xuất yến mạch, Glycerin', 'MEN_CARE': 'Than hoạt tính, Menthol'}
TOOLS = ('mô phỏng', 'Bộ Cọ', 'Bàn Chải', 'Dao Cạo', 'Lược', 'Đầu Bàn Chải', 'Cốc Nguyệt San', 'Tăm Chỉ', 'Khăn Ướt', 'Băng Vệ Sinh', 'Nhiệt Kế')
def ingredients(cat, name, concerns):
    if any(t.lower() in name.lower() for t in TOOLS):
        return 'Không áp dụng (dụng cụ / thiết bị)'
    parts = BASE_INGR[cat].split(', ') + [x for c in concerns for x in INGR[c].split(', ')]
    return ', '.join(dict.fromkeys(parts))
SUPP_DESC = 'Thực phẩm này không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh.'
for group, buckets in OTHER.items():
    for b, items in enumerate(buckets):
        for k, (cat, typ, name, vol, label, concerns) in enumerate(items):
            # Trang điểm và cơ thể có nhãn loại da xen kẽ; nhóm khác không áp dụng loại da
            skins = (A, B, ALL, ())[k] if group in ('MAKEUP', 'BODY') else ()
            ingr = ingredients(cat, name, concerns)
            add(brand=('Guardian' if group in ('PERSONAL', 'BABY') and k == 0 else BRANDS[b][(k + b) % 3]), name=name, cat=cat, type=typ, vol=vol,
                label=label, price=price_in(b, k * 2 + b), skins=skins, concerns=concerns, ingr=ingr,
                desc=(SUPP_DESC + NOTE) if cat == 'SUPPLEMENT' else None, excl=1 if group in ('PERSONAL', 'BABY') and k == 0 else 0)

# ---------------- Thuộc tính phụ: giá gốc, giá Hội Cam, độ phổ biến, xuất xứ ----------------
ORIGIN = ['Việt Nam', 'Hàn Quốc', 'Nhật Bản', 'Pháp', 'Mỹ', 'Úc', 'Thái Lan', 'Đức']
for p in P:
    i = p['id']
    off = (0, 0.08, 0.15, 0.25, 0.33, 0.4, 0, 0.12)[i % 8]
    p['orig'] = round(p['price'] / (1 - off) / 1000) * 1000 if off else None
    p['member'] = round(p['price'] * 0.9 / 1000) * 1000 if i % 5 == 2 else None
    p['pop'] = (i * 53) % 400
    p['origin'] = ORIGIN[i % len(ORIGIN)]
    p['tint'] = TINTS[i % len(TINTS)]
    p['excl'] = p['excl'] or (1 if i % 17 == 0 else 0)
    p['desc'] = (p['desc'] or f"{p['type']} {p['brand']} {p['name']}.{NOTE}")
    p['features'] = 'Không cồn, không hương liệu' if 'IRRITATION' in p['concerns'] else ('Thuần chay (vegan)' if i % 9 == 0 else None)

# ---------------- Cửa hàng mới (địa chỉ mẫu), đa dạng loại hình và giờ mở cửa ----------------
STORES = [
    # id, code, name, area, address, giờ, tỉnh/thành, khu vực, lat, lng, loại
    (15, 'HCM-VHM', 'Vạn Hạnh Mall', 'TTTM Vạn Hạnh Mall', 'Đường Sư Vạn Hạnh, Quận 10, TP.HCM (địa chỉ mẫu)', '10:00–22:00', 'TP. Hồ Chí Minh', 'Quận 10', 10.7706, 106.6694, 'mall'),
    (16, 'HCM-GIGA', 'Gigamall Thủ Đức', 'TTTM Gigamall', 'Đường Phạm Văn Đồng, TP. Thủ Đức (địa chỉ mẫu)', '10:00–22:00', 'TP. Hồ Chí Minh', 'TP. Thủ Đức', 10.8273, 106.7213, 'mall'),
    (17, 'HCM-VIVO', 'SC VivoCity', 'TTTM SC VivoCity', 'Đường Nguyễn Văn Linh, Quận 7, TP.HCM (địa chỉ mẫu)', '10:00–22:00', 'TP. Hồ Chí Minh', 'Quận 7', 10.7301, 106.7034, 'mall'),
    (18, 'HCM-SGN', 'Sân bay Tân Sơn Nhất', 'Ga quốc nội – sau soi chiếu', 'Ga quốc nội, Sân bay Tân Sơn Nhất, Tân Bình (địa chỉ mẫu)', '05:30–23:00', 'TP. Hồ Chí Minh', 'Tân Bình', 10.8131, 106.6630, 'kiosk'),
    (19, 'HCM-Q5', 'Nguyễn Trãi Quận 5', 'Cửa hàng mặt phố', 'Đường Nguyễn Trãi, Quận 5, TP.HCM (địa chỉ mẫu)', '08:00–22:30', 'TP. Hồ Chí Minh', 'Quận 5', 10.7546, 106.6672, 'street'),
    (20, 'HCM-BTAN', 'Tên Lửa Bình Tân', 'Cửa hàng mặt phố', 'Đường Tên Lửa, Bình Tân, TP.HCM (địa chỉ mẫu)', '08:00–22:00', 'TP. Hồ Chí Minh', 'Bình Tân', 10.7521, 106.6150, 'street'),
    (21, 'HCM-TDM', 'Thủ Dầu Một', 'Cửa hàng mặt phố', 'Đại lộ Bình Dương, Thủ Dầu Một (địa chỉ mẫu)', '08:00–22:00', 'TP. Hồ Chí Minh', 'Thủ Dầu Một', 10.9804, 106.6519, 'street'),
    (22, 'HCM-VT', 'Vũng Tàu', 'Cửa hàng mặt phố', 'Đường Thùy Vân, Vũng Tàu (địa chỉ mẫu)', '08:00–22:00', 'TP. Hồ Chí Minh', 'Vũng Tàu', 10.3460, 107.0843, 'street'),
    (23, 'HN-RC', 'Royal City', 'TTTM Vincom Mega Mall Royal City', 'Đường Nguyễn Trãi, Thanh Xuân, Hà Nội (địa chỉ mẫu)', '10:00–22:00', 'Hà Nội', 'Thanh Xuân', 21.0027, 105.8156, 'mall'),
    (24, 'HN-TC', 'Times City', 'TTTM Vincom Mega Mall Times City', 'Đường Minh Khai, Hai Bà Trưng, Hà Nội (địa chỉ mẫu)', '10:00–22:00', 'Hà Nội', 'Hai Bà Trưng', 20.9952, 105.8683, 'mall'),
    (25, 'HN-LB', 'AEON Long Biên', 'TTTM AEON Mall Long Biên', 'Đường Cổ Linh, Long Biên, Hà Nội (địa chỉ mẫu)', '10:00–22:00', 'Hà Nội', 'Long Biên', 21.0275, 105.8994, 'mall'),
    (26, 'HN-NB', 'Sân bay Nội Bài', 'Nhà ga T1 – sau soi chiếu', 'Nhà ga T1, Sân bay Nội Bài, Sóc Sơn (địa chỉ mẫu)', '05:00–23:30', 'Hà Nội', 'Sóc Sơn', 21.2187, 105.8042, 'kiosk'),
    (27, 'HP-LT', 'Lạch Tray', 'Cửa hàng mặt phố', 'Đường Lạch Tray, Ngô Quyền, Hải Phòng (địa chỉ mẫu)', '08:00–22:00', 'Hải Phòng', 'Ngô Quyền', 20.8505, 106.6900, 'street'),
    (28, 'QN-HL', 'Hạ Long', 'TTTM Vincom Hạ Long', 'Đường Hạ Long, Bãi Cháy, Quảng Ninh (địa chỉ mẫu)', '09:30–22:00', 'Quảng Ninh', 'Hạ Long', 20.9550, 107.0480, 'mall'),
    (29, 'DN-NVL', 'Nguyễn Văn Linh', 'Cửa hàng mặt phố', 'Đường Nguyễn Văn Linh, Thanh Khê, Đà Nẵng (địa chỉ mẫu)', '08:00–22:00', 'Đà Nẵng', 'Thanh Khê', 16.0605, 108.2093, 'street'),
    (30, 'HUE-HV', 'Huế Hùng Vương', 'Cửa hàng mặt phố', 'Đường Hùng Vương, Huế (địa chỉ mẫu)', '08:00–21:30', 'Huế', 'Phú Hội', 16.4637, 107.5909, 'street'),
    (31, 'KH-NT', 'Nha Trang', 'Cửa hàng mặt phố', 'Đường Trần Phú, Nha Trang, Khánh Hòa (địa chỉ mẫu)', '08:00–22:30', 'Khánh Hòa', 'Nha Trang', 12.2388, 109.1967, 'street'),
    (32, 'LD-DL', 'Đà Lạt', 'Cửa hàng mặt phố', 'Đường Nguyễn Văn Cừ, Đà Lạt, Lâm Đồng (địa chỉ mẫu)', '08:00–21:00', 'Lâm Đồng', 'Đà Lạt', 11.9420, 108.4380, 'street'),
    (33, 'DNA-BH', 'Biên Hòa', 'Siêu thị GO! Biên Hòa', 'Đường Đồng Khởi, Biên Hòa, Đồng Nai (địa chỉ mẫu)', '08:00–22:00', 'Đồng Nai', 'Biên Hòa', 10.9575, 106.8427, 'mall'),
    (34, 'CT-NK', 'Ninh Kiều', 'TTTM Sense City', 'Đường Hòa Bình, Ninh Kiều, Cần Thơ (địa chỉ mẫu)', '09:00–22:00', 'Cần Thơ', 'Ninh Kiều', 10.0339, 105.7871, 'mall'),
    (35, 'HCM-NH', 'Nhà thuốc & làm đẹp Nguyễn Huệ', 'Cửa hàng 24 giờ', 'Phố đi bộ Nguyễn Huệ, Quận 1, TP.HCM (địa chỉ mẫu)', '24/7', 'TP. Hồ Chí Minh', 'Quận 1', 10.7741, 106.7038, 'street'),
]

# ---------------- Ghi SQL ----------------
out = []
w = out.append
w("""-- =====================================================================
-- V5: DỮ LIỆU MẪU ĐỂ KIỂM THỬ (sinh tự động)
--  * Sản phẩm id 200+ thuộc THƯƠNG HIỆU HƯ CẤU, giá/tồn kho/khuyến mãi minh họa.
--    Được sắp để mọi lựa chọn của AI Beauty Advisor đều có >= 3 gợi ý:
--    7 nhóm sản phẩm x 5 mức ngân sách x 6 lựa chọn loại da,
--    và với da mặt: mỗi vấn đề da / hiệu quả mong muốn có >= 2 sản phẩm khớp ở mọi mức giá.
--  * 21 cửa hàng mới ở 12 tỉnh/thành (TTTM, mặt phố, sân bay, 24/7), địa chỉ mẫu.
-- Muốn bỏ dữ liệu này khi chạy thật: xoá file V5 trước khi Flyway chạy lần đầu.
-- =====================================================================
""")
w("-- ---------- Cửa hàng ----------")
w("UPDATE stores SET open_hours='10:00–22:00' WHERE id IN (7,13,14);")
w("UPDATE stores SET open_hours='08:00–22:00' WHERE id IN (3,5,8,9);")
w("INSERT INTO stores (id,code,name,area,address,open_hours,city,district,latitude,longitude) VALUES")
w(',\n'.join('(' + ','.join(q(v) for v in s[:10]) + ')' for s in STORES) + ';')

cols = "id,sku,barcode,brand,name,category,product_type,volume_ml,volume_label,price,image_url,tint,description,key_ingredients,usage_guide,default_dose_ml,default_times_per_day,search_text,original_price,member_price,origin,shelf_life,features,exclusive,popularity"
w(f"\n-- ---------- Sản phẩm mẫu ({len(P)}) ----------\nINSERT INTO products ({cols}) VALUES")
rows = []
for p in P:
    words = ' '.join([p['brand'], p['name'], p['type'], p['label'], p['cat'].lower()] + [SKIN_NAME[s] for s in p['skins']] + [CONCERN_NAME[c] for c in p['concerns']])
    vals = [p['id'], str(3050000 + p['id']), str(8930000005000 + p['id']), p['brand'], p['name'], p['cat'], p['type'], p['vol'], p['label'], p['price'], None, p['tint'],
            p['desc'], p['ingr'], p['usage'], p['dose'], p['times'], fold(words), p['orig'], p['member'], p['origin'], '36 tháng kể từ ngày sản xuất', p['features'],
            p['excl'], p['pop']]
    rows.append('(' + ','.join(q(v) for v in vals) + ')')
w(',\n'.join(rows) + ';')
w("INSERT INTO product_skin_types (product_id,skin_type_code) VALUES\n" + ',\n'.join(f"({p['id']},'{s}')" for p in P for s in p['skins']) + ';')
w("INSERT INTO product_concerns (product_id,concern_code) VALUES\n" + ',\n'.join(f"({p['id']},'{c}')" for p in P for c in p['concerns']) + ';')

kiosk = [s[0] for s in STORES if s[10] == 'kiosk']
first_new = STORES[0][0]
w(f"""
-- ---------- Tồn kho mẫu: đủ 3 mức (còn hàng / sắp hết / hết) ----------
-- Cửa hàng mới x mọi sản phẩm, và cửa hàng cũ x sản phẩm mới. Kiosk sân bay chỉ bày ~1/3 sản phẩm.
INSERT IGNORE INTO inventory (store_id, product_id, quantity)
SELECT s.id, p.id,
       CASE WHEN MOD(p.id * 31 + s.id * 17, 11) = 0 THEN 0
            WHEN MOD(p.id * 31 + s.id * 17, 11) < 3 THEN 1 + MOD(p.id + s.id, 3)
            ELSE 4 + MOD(p.id * s.id, 26) END
FROM stores s CROSS JOIN products p
WHERE (s.id >= {first_new} OR p.id >= 200)
  AND NOT (s.id IN ({','.join(map(str, kiosk))}) AND MOD(p.id, 3) <> 0);
""")

# Quà tặng kèm & mua cùng cho một số sản phẩm mới
promo = [p for p in P if p['id'] % 13 == 0][:12]
w("-- ---------- Quà tặng kèm mẫu ----------\nINSERT INTO promotions (product_id,title,gift_name,gift_value,starts_on,ends_on) VALUES")
w(',\n'.join(f"({p['id']},{q('Tặng kèm bản mini ' + p['type'].lower())},{q(p['brand'] + ' ' + p['type'] + ' mini (quà tặng mẫu)')},{max(15000, p['price'] // 10 // 1000 * 1000)},'2026-12-01','2027-01-31')" for p in promo) + ';')
pairs = []
face = [p for p in P if p['cat'] in ('CLEANSER', 'SERUM', 'MOISTURIZER', 'SUNSCREEN')]
for p in face:
    mate = next((x for x in face if x['cat'] != p['cat'] and x['skins'] == p['skins'] and abs(x['id'] - p['id']) < 20 and x['id'] != p['id']), None)
    if mate: pairs.append(f"({p['id']},{mate['id']})")
w("-- ---------- Thường mua cùng nhau ----------\nINSERT IGNORE INTO product_pairs (product_id,pair_id) VALUES " + ','.join(pairs) + ';')
w("""-- ---------- Ghi chú thành phần mới ----------
INSERT IGNORE INTO ingredient_notes (keyword,role) VALUES
('Tranexamic','Hỗ trợ làm mờ vết thâm, đều màu da'),
('Zinc Oxide','Màng lọc vật lý, ít gây kích ứng'),
('Peptide','Hỗ trợ da săn chắc, giảm dấu hiệu lão hoá'),
('Kaolin','Đất sét hút dầu thừa'),
('Collagen','Bổ sung độ ẩm, hỗ trợ độ đàn hồi'),
('Zinc PCA','Hỗ trợ kiểm soát dầu');""")

open(sys.argv[1], 'w').write('\n'.join(out) + '\n')
print(len(P), 'sản phẩm,', len(STORES), 'cửa hàng')
