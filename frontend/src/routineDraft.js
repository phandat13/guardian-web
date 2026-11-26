// Routine nháp lưu ở trình duyệt để khách vãng lai vẫn dùng được; đăng nhập để lưu lên server.
const KEY = 'gdn_routine'

export function loadDraft() {
  try { return JSON.parse(localStorage.getItem(KEY)) || { MORNING: {}, EVENING: {} } }
  catch { return { MORNING: {}, EVENING: {} } }
}

export function saveDraft(d) { localStorage.setItem(KEY, JSON.stringify(d)) }

/** Gắn sản phẩm vào routine. Không chỉ định buổi -> tự chọn buổi hợp lý theo nhóm sản phẩm. */
export function putInRoutine(product, period) {
  const d = loadDraft()
  const periods = period ? [period]
    : product.category === 'SUNSCREEN' ? ['MORNING']
    : product.category === 'SERUM' ? ['EVENING']
    : ['MORNING', 'EVENING']
  periods.forEach((p) => { d[p] = { ...d[p], [product.category]: product } })
  saveDraft(d)
}
