import { useState } from 'react'

const FILES = import.meta.glob('../assets/products/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' })
const BY_NAME = Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, '').toLowerCase(), url]))

export function photoOf(p, view = 0) {
  const suffix = view ? '-' + (view + 1) : ''
  const sku = (p.sku || '').toLowerCase()
  return BY_NAME[sku + suffix] || BY_NAME[String(p.id ?? p.productId) + suffix] || (view === 0 ? p.imageUrl : null)
}

export default function ProductArt({ p, view = 0 }) {
  const src = photoOf(p, view)
  const [failed, setFailed] = useState(null)

  if (!src || failed === src) return <span className="photo-unavailable">Chưa có ảnh</span>
  return <img className="art-img" src={src} alt={p.name} loading="lazy" onError={() => setFailed(src)} />
}
