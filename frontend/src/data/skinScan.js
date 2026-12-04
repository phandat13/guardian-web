export const SCAN_REGIONS = {
  FACE: 'Toàn mặt', FOREHEAD: 'Trán', LEFT_CHEEK: 'Má trái', RIGHT_CHEEK: 'Má phải',
  NOSE: 'Mũi', CHIN: 'Cằm', MOLE: 'Nốt ruồi', SCALP: 'Da đầu',
}

export const SCAN_LIGHTS = { STANDARD: 'Ánh sáng thường', POLARIZED: 'Ánh sáng phân cực', UV: 'Ánh sáng UV' }
export const SCAN_CONTACT = { CONTACT: 'Tiếp xúc', NON_CONTACT: 'Không tiếp xúc' }

export const SCAN_FEATURES = {
  CLOSED_COMEDONES: 'Mụn ẩn', INFLAMED_ACNE: 'Mụn viêm', WRINKLES: 'Nếp nhăn', SCARS: 'Sẹo',
  MELASMA: 'Nám', FRECKLES: 'Tàn nhang', PIGMENT_SPOTS: 'Đốm sắc tố',
  VASCULAR_PATTERN: 'Cấu trúc mạch máu', MOLE_FOLLOW_UP: 'Nốt ruồi cần theo dõi',
}

export const SCAN_METRICS = [
  ['hydration', 'Độ ẩm', 'drop', 36],
  ['oiliness', 'Dầu / bã nhờn', 'sparkle', 28],
  ['pores', 'Kích thước lỗ chân lông', 'scan', 44],
  ['elasticity', 'Độ đàn hồi', 'face', 72],
  ['sensitivity', 'Độ nhạy cảm', 'shield', 32],
  ['redness', 'Độ đỏ da', 'info', 26],
]
