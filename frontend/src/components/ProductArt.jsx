import { useState } from 'react'

/**
 * Ảnh sản phẩm, theo thứ tự ưu tiên:
 *  1. ảnh nhóm tự thêm vào src/assets/products/<SKU>.jpg|png|webp (ảnh phụ: <SKU>-2, <SKU>-3)
 *  2. imageUrl lưu trong database (cột products.image_url)
 *  3. hình minh hoạ vẽ theo dạng bao bì (luôn có, dùng khi chưa có ảnh hoặc ảnh lỗi)
 */
const FILES = import.meta.glob('../assets/products/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' })
const BY_NAME = Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, '').toLowerCase(), url]))

export function photoOf(p, view = 0) {
  const suffix = view ? '-' + (view + 1) : ''
  return BY_NAME[(p.sku || '').toLowerCase() + suffix] || BY_NAME[String(p.id ?? p.productId) + suffix] || (view === 0 ? p.imageUrl : null)
}
const SHAPE = {
  CLEANSER: 'tube', MAKEUP_REMOVER: 'bottle', TONER: 'bottle', SERUM: 'dropper', MOISTURIZER: 'jar', SUNSCREEN: 'tube', MASK: 'jar',
  FACE_MAKEUP: 'jar', LIP: 'stick', EYE_MAKEUP: 'stick', BODY: 'pump', SUPPLEMENT: 'canister', ORAL_CARE: 'tube',
  SHAMPOO: 'pump', HAIR_TREATMENT: 'jar', BABY_CARE: 'pump', MEN_CARE: 'tube',
}

function accent(brand = '') {
  let h = 0
  for (const ch of brand) h = (h * 31 + ch.charCodeAt(0)) % 360
  return `hsl(${h} 45% 42%)`
}

export default function ProductArt({ p, view = 0 }) {
  const url = photoOf(p, view)
  const [broken, setBroken] = useState(null)
  if (url && broken !== url) return <img className="art-img" src={url} alt={p.name} loading="lazy" onError={() => setBroken(url)} />
  const shape = SHAPE[p.category] || 'bottle'
  const c = accent(p.brand)
  const brand = (p.brand || '').slice(0, 14)
  const body = { fill: '#fff', stroke: c, strokeOpacity: 0.35, strokeWidth: 1.5 }
  const cap = { fill: c }
  return (
    <svg className="art" viewBox="0 0 200 200" role="img" aria-label={p.name}>
      <rect width="200" height="200" fill={p.tint || '#fdf0e4'} />
      {view === 1 && <circle cx="150" cy="52" r="34" fill="#fff" opacity=".7" />}
      {view === 2 && <path d="M0 150Q100 110 200 160V200H0Z" fill="#fff" opacity=".7" />}
      <ellipse cx="100" cy="182" rx="46" ry="6" fill="#000" opacity=".07" />
      {shape === 'bottle' && <><rect x="88" y="26" width="24" height="22" rx="3" {...cap} /><rect x="66" y="46" width="68" height="134" rx="18" {...body} /></>}
      {shape === 'pump' && <><path d="M96 20h30v8h-18v18h-12Z" {...cap} /><rect x="88" y="44" width="24" height="14" {...cap} /><rect x="62" y="56" width="76" height="124" rx="16" {...body} /></>}
      {shape === 'dropper' && <><rect x="90" y="22" width="20" height="30" rx="10" {...cap} /><rect x="84" y="50" width="32" height="18" rx="3" fill="#caa86a" /><rect x="70" y="68" width="60" height="112" rx="14" {...body} /></>}
      {shape === 'jar' && <><rect x="56" y="76" width="88" height="30" rx="7" {...cap} /><rect x="50" y="104" width="100" height="76" rx="18" {...body} /></>}
      {shape === 'tube' && <><path d="M62 28h76l-10 130H72Z" {...body} /><rect x="76" y="158" width="48" height="22" rx="4" {...cap} /></>}
      {shape === 'stick' && <><path d="M90 30l20 14v34H90Z" fill="#d9536a" /><rect x="82" y="76" width="36" height="22" fill="#caa86a" /><rect x="76" y="96" width="48" height="84" rx="6" {...body} /></>}
      {shape === 'canister' && <><rect x="66" y="48" width="68" height="24" rx="6" {...cap} /><rect x="58" y="70" width="84" height="110" rx="14" {...body} /></>}
      <text x="100" y="128" textAnchor="middle" fontSize={brand.length > 9 ? 11 : 14} fontWeight="700" fill={c}>{brand}</text>
      <text x="100" y="146" textAnchor="middle" fontSize="9" fill="#7a746f">{p.productType}</text>
      <text x="100" y="160" textAnchor="middle" fontSize="9" fill="#a09a94">{p.volumeLabel}</text>
    </svg>
  )
}
