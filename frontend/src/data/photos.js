// Ảnh banner: ảnh stock miễn phí trên Unsplash (Unsplash License), tải trực tiếp từ images.unsplash.com.
// Muốn dùng ảnh của nhóm: thả file vào src/assets/banners/<key>.jpg|png|webp (ví dụ hero1.jpg) -> tự thay.
// Banner luôn có lớp nền màu bên dưới, nên ảnh không tải được thì vẫn hiển thị bình thường.

const STOCK = {
  hero1: { id: 'photo-1761864293811-d6e937225df4', by: 'Mailchimp' },
  hero2: { id: 'photo-1608571423902-eed4a5ad8108', by: 'Kadarius Seegars' },
  hero3: { id: 'photo-1552046122-03184de85e08', by: 'Toa Heftiba' },
  voucher: { id: 'photo-1741896136777-deb999cab264', by: 'Maria Lupan' },
  pickup: { id: 'photo-1619451427882-6aaaded0cc61', by: 'Nataliya Melnychuk' },
  awards: { id: 'photo-1785581778868-79100f7fe56c', by: 'Henry Davidson' },
  combo: { id: 'photo-1787569499510-ef18cc7ba7a5', by: 'Ela De Pure' },
  newArrivals: { id: 'photo-1764694187667-f28a05a52c0e', by: 'Pavlo' },
  travel: { id: 'photo-1585945037805-5fd82c2e60b1', by: 'Kelsey Curtis' },
  gift: { id: 'photo-1608068811588-3a67006b7489', by: 'Jocelyn Morales' },
  exclusive: { id: 'photo-1764694187688-454d172e5ca0', by: 'Pavlo' },
  member: { id: 'photo-1552046122-03184de85e08', by: 'Toa Heftiba' },
}

const LOCAL = import.meta.glob('../assets/banners/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' })
const localByKey = Object.fromEntries(Object.entries(LOCAL).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]))

/** URL ảnh cho banner `key`: ảnh của nhóm (nếu có) trước, rồi tới ảnh Unsplash. */
export function photo(key, width = 1400) {
  if (localByKey[key]) return localByKey[key]
  const s = STOCK[key]
  return s ? `https://images.unsplash.com/${s.id}?auto=format&fit=crop&w=${width}&q=70` : null
}

/** Nền ảnh + lớp phủ màu để chữ trắng luôn đọc được. */
export function photoBg(key, overlay = 'rgba(232,112,12,.9), rgba(232,112,12,.35)', width) {
  const url = photo(key, width)
  return url ? { backgroundImage: `linear-gradient(100deg, ${overlay}), url("${url}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined
}

export const CREDITS = [...new Map(Object.values(STOCK).map((s) => [s.by, s])).values()].map((s) => s.by)
