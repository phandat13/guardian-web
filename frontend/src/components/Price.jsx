import { money } from '../api/client'
import Icon from './Icon'

export function Price({ p, big }) {
  return (
    <div className={'price-row' + (big ? ' big' : '')}>
      <b className="price">{money(p.price)}</b>
      {p.discountPercent > 0 && (
        <>
          <s>{money(p.originalPrice)}</s>
          <span className="off">-{p.discountPercent}%</span>
        </>
      )}
    </div>
  )
}

/** Sao đánh giá. Chưa có đánh giá thì để sao xám, không tự bịa điểm. */
export function Stars({ value = 0, count, size = 14 }) {
  return (
    <span className="stars" aria-label={count ? `${value} trên 5 sao` : 'Chưa có đánh giá'}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" size={size} fill="currentColor" className={i <= Math.round(value) ? 'on' : ''} />
      ))}
      {count !== undefined && (count > 0 ? <small>{value} ({count})</small> : <small className="none">Chưa có đánh giá</small>)}
    </span>
  )
}
