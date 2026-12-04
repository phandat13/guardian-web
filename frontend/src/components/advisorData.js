// Bộ 7 câu hỏi của AI Beauty Advisor theo tài liệu đề xuất.
export const SKIN_GROUPS = {
  SKINCARE: ['MAKEUP_REMOVER', 'CLEANSER', 'TONER', 'SERUM', 'MOISTURIZER', 'SUNSCREEN', 'MASK'],
  MAKEUP: ['FACE_MAKEUP', 'LIP', 'EYE_MAKEUP'],
  BODY: ['BODY'],
  HAIR: ['SHAMPOO', 'HAIR_TREATMENT'],
  PERSONAL: ['ORAL_CARE'],
  HEALTH: ['SUPPLEMENT'],
  UNSURE: [],
}

const o = (id, label, value = id) => ({ id, label, value })

export const questions = (meta) => [
  { key: 'skin', title: 'Bạn thuộc loại da nào?',
    options: [...meta.skinTypes.map((s) => o(s.code, 'Da ' + s.name.toLowerCase())), o('UNKNOWN', 'Chưa xác định / Không biết')] },
  { key: 'concerns', multi: true, title: 'Bạn đang quan tâm đến vấn đề da nào?',
    options: [o('acne', 'Mụn và mụn ẩn', 'ACNE_PRONE'), o('mark', 'Thâm mụn', 'POST_ACNE_MARK'), o('flaky', 'Da khô, bong tróc', 'TIGHT_DRY'),
      o('dehydrated', 'Da thiếu ẩm', 'TIGHT_DRY'), o('uneven', 'Da không đều màu', 'UNEVEN_TONE'), o('dull', 'Da xỉn màu', 'UNEVEN_TONE'),
      o('pores', 'Lỗ chân lông to', 'LARGE_PORES'), o('aging', 'Da lão hóa, nếp nhăn', 'AGING'), o('irritated', 'Da nhạy cảm, dễ kích ứng', 'IRRITATION'),
      o('other', 'Khác', null)] },
  { key: 'groups', multi: true, title: 'Bạn đang muốn tìm sản phẩm thuộc nhóm nào?',
    options: [o('SKINCARE', 'Chăm sóc da mặt'), o('MAKEUP', 'Trang điểm'), o('BODY', 'Chăm sóc cơ thể'), o('HAIR', 'Chăm sóc tóc'),
      o('PERSONAL', 'Chăm sóc cá nhân'), o('HEALTH', 'Chăm sóc sức khỏe'), o('UNSURE', 'Chưa xác định, cần tư vấn')] },
  { key: 'effects', multi: true, title: 'Bạn mong muốn sản phẩm mang lại hiệu quả gì?',
    options: [o('CLEANSE', 'Làm sạch da'), o('HYDRATE', 'Cấp ẩm và dưỡng ẩm'), o('OIL', 'Kiểm soát dầu'), o('ACNE', 'Hỗ trợ giảm mụn'),
      o('BRIGHTEN', 'Làm sáng và đều màu da'), o('SUN', 'Chống nắng và bảo vệ da'), o('AGING', 'Chống lão hóa'), o('REPAIR', 'Phục hồi, làm dịu da'),
      o('OTHER', 'Khác')] },
  { key: 'budget', title: 'Ngân sách bạn dự kiến cho sản phẩm?',
    options: [o('b1', 'Dưới 100.000đ', [null, 99999]), o('b2', '100.000 – 200.000đ', [100000, 200000]), o('b3', '200.000 – 500.000đ', [200000, 500000]),
      o('b4', '500.000 – 1.000.000đ', [500000, 1000000]), o('b5', 'Trên 1.000.000đ', [1000001, null]), o('b6', 'Linh hoạt, ưu tiên phù hợp', [null, null])] },
  { key: 'using', title: 'Hiện tại bạn có đang dùng sản phẩm nào cho nhu cầu này không?',
    options: [o('ok', 'Có, đang đáp ứng tốt'), o('weak', 'Có, nhưng chưa đạt mong muốn'), o('replace', 'Có, muốn tìm sản phẩm thay thế'),
      o('none', 'Chưa dùng sản phẩm nào'), o('unsure', 'Không chắc chắn')] },
  { key: 'reference', title: 'Bạn có muốn mình tham khảo sản phẩm đang dùng để đề xuất phù hợp hơn?',
    options: [o('name', 'Có, nhập tên sản phẩm'), o('photo', 'Có, tải ảnh sản phẩm'), o('no', 'Không, đề xuất theo nhu cầu hiện tại')] },
]

const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replaceAll('đ', 'd')

/** Hiểu câu gõ tự do đơn giản: "da dầu, hay nổi mụn, dưới 300k". */
export function parseFree(text, qs) {
  const t = fold(text)
  const found = {}
  const pick = (qi, id) => qs[qi].options.find((x) => x.id === id)
  const skin = [['nhay cam', 'SENSITIVE'], ['hon hop', 'COMBINATION'], ['da dau', 'OILY'], ['da kho', 'DRY'], ['da thuong', 'NORMAL']].find(([w]) => t.includes(w))
  if (skin) found.skin = [pick(0, skin[1])]
  const concerns = [['mun', 'acne'], ['tham', 'mark'], ['thieu am', 'dehydrated'], ['bong troc', 'flaky'], ['khong deu mau', 'uneven'], ['xin', 'dull'], ['lo chan long', 'pores'], ['lao hoa', 'aging'], ['kich ung', 'irritated']]
    .filter(([w]) => t.includes(w)).map(([, id]) => pick(1, id))
  if (concerns.length) found.concerns = concerns
  const types = [['tay trang', 'MAKEUP_REMOVER', 'Tẩy trang'], ['rua mat', 'CLEANSER', 'Sữa rửa mặt'], ['toner', 'TONER', 'Toner'],
    ['serum', 'SERUM', 'Serum'], ['kem duong', 'MOISTURIZER', 'Kem dưỡng'], ['chong nang', 'SUNSCREEN', 'Chống nắng'], ['mat na', 'MASK', 'Mặt nạ']]
    .filter(([w]) => new RegExp('\\b' + w + '\\b').test(t)).map(([, id, label]) => ({ id, label, value: id }))
  if (types.length) found.groups = types
  const m = t.match(/(?:duoi|toi da|khoang)\s*(\d+[.,]?\d*)\s*(k|nghin|ngan|tr|trieu)?|(\d+[.,]?\d*)\s*(k|tr|trieu)\b/)
  if (m) {
    const n = parseFloat((m[1] || m[3]).replace(',', '.'))
    const unit = m[2] || m[4]
    const max = Math.round(unit?.startsWith('tr') ? n * 1_000_000 : n < 10000 ? n * 1000 : n)
    found.budget = [{ id: 'free', label: 'Tối đa ' + max.toLocaleString('vi-VN') + 'đ', value: [null, max] }]
  }
  return found
}
