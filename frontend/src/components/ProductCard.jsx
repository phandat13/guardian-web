import { Link } from 'react-router-dom'
import { money } from '../api/client'
import { useApp } from '../context/AppContext'
import Icon from './Icon'
import { Price, Stars } from './Price'
import ProductArt from './ProductArt'
import StockBadge from './StockBadge'

export default function ProductCard({ p, badge }) {
  const { quickAdd, store, cart } = useApp()
  const outAtPickup = cart?.deliveryMode === 'PICKUP' && p.stock?.storeId === store?.id && p.stock?.available === false
  return (
    <article className="pcard">
      <Link to={'/products/' + p.id} className="pcard-link">
        <div className="pcard-art">
          <ProductArt p={p} />
          {badge && <span className="rank-badge">{badge}</span>}
          <div className="flags">
            {p.exclusive && <span className="flag excl">Độc quyền</span>}
            {p.hasGift && <span className="flag gift"><Icon name="gift" size={12} /> Mua là có quà</span>}
          </div>
        </div>
        <span className="pcard-brand">{p.brand}</span>
        <h3>{p.name} {p.volumeLabel}</h3>
        <Stars value={p.rating} count={p.ratingCount} size={12} />
        <Price p={p} />
        <span className="member-line">{p.memberPrice ? <>Giá Hội Cam <b>{money(p.memberPrice)}</b></> : null}</span>
        {p.stock && <span className="card-stock"><StockBadge stock={p.stock} /> <small>tại {p.stock.storeName}</small></span>}
      </Link>
      <button className="btn orange pill block" disabled={!cart || outAtPickup} onClick={() => quickAdd(p)}>
        {outAtPickup ? 'Hết hàng tại cửa hàng' : 'Thêm vào giỏ'}
      </button>
    </article>
  )
}

export function ProductGrid({ items, cols = 5, badge }) {
  return <div className={'pgrid cols-' + cols}>{items.map((p, i) => <ProductCard key={p.id} p={p} badge={badge?.(p, i)} />)}</div>
}
