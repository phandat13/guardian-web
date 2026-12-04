// Wrapper fetch gọi Spring Boot. Token Hội Cam lưu ở localStorage.
const BASE = import.meta.env.VITE_API_URL || ''
const TOKEN_KEY = 'gdn_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY))

export async function api(path, { method = 'GET', body, responseType, signal } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = 'Bearer ' + token

  const res = await fetch(BASE + path, {
    method,
    headers,
    signal,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (res.status === 204) return null
  if (res.ok && responseType === 'blob') return res.blob()
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const err = new Error(data?.message || 'Lỗi kết nối (' + res.status + ')')
    err.status = res.status
    err.code = data?.code
    err.fields = data?.fields
    throw err
  }
  return data
}

/** Tạo query string, bỏ giá trị rỗng: qs({q:'a', skin:['DRY','OILY']}) -> "?q=a&skin=DRY&skin=OILY" */
export function qs(params) {
  const p = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '' || v === false) return
    if (Array.isArray(v)) v.forEach((x) => p.append(k, x))
    else p.append(k, v)
  })
  const s = p.toString()
  return s ? '?' + s : ''
}

export const money = (n) => (n ?? 0).toLocaleString('vi-VN') + 'đ'

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('vi-VN') : '')
export const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : ''

/** Vị trí hiện tại của khách (chỉ hỏi khi khách bấm nút). */
export const locate = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Trình duyệt không hỗ trợ định vị'))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => reject(new Error('Chưa lấy được vị trí. Bạn có thể chọn tỉnh/thành và quận bên dưới.')),
      { timeout: 8000 }
    )
  })

export const mapUrl = (s) =>
  'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.latitude ? `${s.latitude},${s.longitude}` : s.address)

/** Đọc/ghi localStorage an toàn. */
export const readList = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
export const pushList = (key, value, max = 12) => {
  const next = [value, ...readList(key).filter((x) => x !== value)].slice(0, max)
  localStorage.setItem(key, JSON.stringify(next))
  return next
}
