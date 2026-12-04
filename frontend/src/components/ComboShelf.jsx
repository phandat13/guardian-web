import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, qs } from '../api/client'
import { useApp } from '../context/AppContext'
import { ProductGrid } from './ProductCard'

export default function ComboShelf({ department, excludeId }) {
  const { storeId } = useApp()
  const [items, setItems] = useState([])
  const query = qs({ storeId, department, collection: 'COMBO', sort: 'discount', limit: 5 })

  useEffect(() => {
    let alive = true
    api('/api/products' + query)
      .then((result) => { if (alive) setItems(result.items.filter((p) => p.id !== excludeId).slice(0, 4)) })
      .catch(() => { if (alive) setItems([]) })
    return () => { alive = false }
  }, [query, excludeId])

  return (
    <section className="block combo-shelf">
      <header><h2>Combo & bộ sản phẩm</h2><Link className="more" to="/combo?all=1">Xem tất cả combo</Link></header>
      {items.length > 0 && <ProductGrid items={items} cols={4} />}
    </section>
  )
}
