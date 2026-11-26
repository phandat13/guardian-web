import { useNavigate } from 'react-router-dom'
import { money } from '../api/client'
import { useApp } from '../context/AppContext'
import ProductArt from '../components/ProductArt'
import ReceiveOptions from '../components/ReceiveOptions'
import CartTotals from '../components/CartTotals'

export default function Cart() {
  const { cart, updateQty, applyVoucher, removeVoucher, requireLogin, toast } = useApp()
  const nav = useNavigate()
  if (!cart) return <p className="loading">Đang tải…</p>

  if (!cart.items.length) {
    return (
      <>
        <div className="crumb">Mua sắm / Giỏ hàng</div>
        <h1 className="title">Giỏ hàng của bạn</h1>
        <div className="box"><p>Giỏ đang trống.</p><button className="primary" onClick={() => nav('/search')}>Tìm sản phẩm</button></div>
      </>
    )
  }

  const safe = (fn) => async (...a) => { try { await fn(...a) } catch (e) { toast(e.message) } }

  return (
    <>
      <div className="crumb">Mua sắm / Giỏ hàng</div>
      <h1 className="title">Giỏ hàng của bạn</h1>
      <div className="pair">
        <div>
          <div className="box vertical">
            {cart.items.map((i) => (
              <div key={i.productId} className="cartitem">
                <ProductArt p={{ ...i }} />
                <div>
                  <b>{i.name}</b><br />
                  <small>{i.volumeLabel} · {money(i.unitPrice)}</small>
                  {cart.deliveryMode === 'PICKUP' && !i.enoughAtStore && (
                    <div><small className="err">Cửa hàng chỉ còn {i.availableAtStore}</small></div>
                  )}
                  <div>
                    <button className="mini" onClick={safe(() => updateQty(i.productId, i.quantity - 1))}>−</button>{' '}
                    {i.quantity}{' '}
                    <button className="mini" onClick={safe(() => updateQty(i.productId, i.quantity + 1))}>+</button>
                  </div>
                </div>
                <b>{money(i.lineTotal)}</b>
              </div>
            ))}
          </div>

          <div className="box"><h2>Cách nhận hàng</h2><ReceiveOptions from="cart" /></div>

          {cart.vouchers.map((v) => (
            <div className="box" key={v.code}>
              <h3>{v.title}</h3>
              <p>{v.description}</p>
              <p className="small">{v.message}</p>
              {v.memberOnly && !cart.member && (
                <button className="secondary" onClick={() => requireLogin()}>Đăng nhập Hội Cam bằng OTP</button>
              )}
              {v.eligible && (
                <button className="secondary" onClick={safe(() => (v.applied ? removeVoucher() : applyVoucher(v.code)))}>
                  {v.applied ? 'Bỏ mã' : 'Áp dụng mã'}
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="box sticky">
          <h2>Chi tiết giỏ</h2>
          <CartTotals cart={cart} />
          <div className="rule" />
          {cart.canCheckout ? (
            <button className="primary" onClick={() => nav('/checkout')}>Mua không cần đăng nhập →</button>
          ) : (
            <p className="message">{cart.blockingReason}</p>
          )}
        </div>
      </div>
    </>
  )
}
