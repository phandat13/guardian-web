import { useNavigate } from 'react-router-dom'
import { money } from '../api/client'
import ProductArt from './ProductArt'
import StockBadge from './StockBadge'

export default function ProductCard({ p }) {
  const nav = useNavigate()
  return (
    <button className="card" onClick={() => nav('/products/' + p.id)}>
      <ProductArt p={p} />
      <div className="cardtxt">
        <span className="brand">{p.brand.toUpperCase()}</span>
        <b>{p.name}</b>
        <span className="small">{p.productType} · {p.volumeLabel}</span>
        <div className="price">{money(p.price)}</div>
        <StockBadge stock={p.stock} />
      </div>
    </button>
  )
}
