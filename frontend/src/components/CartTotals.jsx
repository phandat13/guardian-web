import { money } from '../api/client'

export default function CartTotals({ cart }) {
  const pickup = cart.deliveryMode === 'PICKUP'
  return (
    <>
      <div className="line"><span>Tạm tính</span><b>{money(cart.subtotal)}</b></div>
      <div className="line"><span>Giảm giá Hội Cam</span><b>− {money(cart.discount)}</b></div>
      <div className="line"><span>Phí {pickup ? 'nhận tại quầy' : 'giao hàng'}</span><b>{money(cart.fee)}</b></div>
      <div className="rule" />
      <div className="line"><strong>Tổng phải trả</strong><strong className="price">{money(cart.total)}</strong></div>
    </>
  )
}
