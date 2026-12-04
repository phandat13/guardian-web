import { useState } from 'react'

const FILES = import.meta.glob('../assets/products/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' })
const BY_NAME = Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, '').toLowerCase(), url]))

const EXAMPLES = {
  BABY_CARE: 'bath',
  BODY: 'body',
  CLEANSER: 'cleanser',
  EYE_MAKEUP: 'makeup',
  FACE_MAKEUP: 'makeup',
  HAIR_TREATMENT: 'hair',
  LIP: 'makeup',
  MAKEUP_REMOVER: 'bottle',
  MASK: 'mask',
  MEN_CARE: 'body',
  MOISTURIZER: 'cream',
  ORAL_CARE: 'oral',
  SERUM: 'serum',
  SHAMPOO: 'hair',
  SUNSCREEN: 'sun',
  SUPPLEMENT: 'supplements',
  TONER: 'bottle',
}

export function photoOf(p, view = 0) {
  const suffix = view ? '-' + (view + 1) : ''
  const sku = (p.sku || '').toLowerCase()
  const bundled = BY_NAME[sku + suffix] || BY_NAME[String(p.id ?? p.productId) + suffix]
  if (bundled || view) return bundled

  // Ảnh cũ chụp chai Cetaphil 125 ml từng được gán chung cho các dung tích khác.
  if (p.imageUrl === '/images/cetaphil-gentle.jpg' && sku !== '3026117') return null
  return p.imageUrl
}

export default function ProductArt({ p, view = 0 }) {
  const [failed, setFailed] = useState([])
  const photo = photoOf(p, view)
  const example = BY_NAME['example-' + (EXAMPLES[p.category] || 'bath')]
  const isExample = !photo || failed.includes(photo)
  const src = isExample ? example : photo

  if (!src || failed.includes(src)) return <span className="photo-unavailable">Chưa có ảnh</span>

  return (
    <>
      <img className={'art-img' + (isExample ? ' is-example' : '')} src={src}
        alt={isExample ? 'Ảnh minh họa theo nhóm sản phẩm' : p.name}
        loading="lazy" onError={() => setFailed((urls) => [...urls, src])} />
      {isExample && <small className="art-note" aria-hidden="true">Ảnh minh họa</small>}
    </>
  )
}
