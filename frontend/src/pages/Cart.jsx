import { Link, useNavigate } from 'react-router-dom'
import { money } from '../api/client'
import ComboShelf from '../components/ComboShelf'
import Crumbs from '../components/Crumbs'
import Icon from '../components/Icon'
import OrderSummary from '../components/OrderSummary'
import ProductArt from '../components/ProductArt'
import { useApp } from '../context/AppContext'

export default function Cart() {
  const { cart, customer, requireLogin, updateQty, toast, store, setStorePicker, clearStore } = useApp()
  const nav = useNavigate()
  if (!cart) return <p className="loading">Đang tải giỏ hàng…</p>

  const change = (id, q) => updateQty(id, q).catch((e) => toast(e.message))

  if (cart.items.length === 0) {
    return (
      <div className="wrap empty">
        <Icon name="bag" size={56} />
        <h2>Giỏ hàng đang trống</h2>
        <Link to="/search" className="btn orange">Tiếp tục mua sắm</Link>
      </div>
    )
  }

  return (
    <div className="wrap">
      <Crumbs items={[['Giỏ hàng']]} />
      <h1 className="page-title">Giỏ hàng ({cart.itemCount} sản phẩm)</h1>
      {!customer && cart.memberSaving > 0 && (
        <div className="member-box"><Icon name="user" />
          <span>Xác thực OTP Hội Cam để tiết kiệm thêm <b>{money(cart.memberSaving)}</b>. Giỏ hàng được giữ nguyên.</span>
          <button className="textbtn" onClick={() => requireLogin()}>Xác thực</button>
        </div>
      )}
      <div className="two-col">
        <div className="card cart-lines">
          {cart.items.map((l) => (
            <div key={l.productId} className="line">
              <span className="thumb lg"><ProductArt p={l} /></span>
              <div className="line-info">
                {l.active === false
                  ? <span>{l.brand} {l.name} <small className="err">Đã gỡ khỏi danh mục</small></span>
                  : <Link to={'/products/' + l.productId}>{l.brand} {l.name} {l.volumeLabel}</Link>}
                <span><b className="price">{money(l.unitPrice)}</b>{l.originalPrice > l.unitPrice && <s>{money(l.originalPrice)}</s>}</span>
                {l.gifts.map((g) => <small key={g} className="gift-line"><Icon name="gift" size={12} /> Tặng: {g}</small>)}
                {cart.deliveryMode === 'PICKUP' && store && (
                  <small className={l.enoughAtStore ? 'muted' : 'err'}>Tồn kho tại {store.name} · {l.availableAtStore} sản phẩm</small>
                )}
              </div>
              <div className="qty">
                <button aria-label="Giảm số lượng" disabled={l.active === false} onClick={() => change(l.productId, l.quantity - 1)}>−</button>
                <span>{l.quantity}</span>
                <button aria-label="Tăng số lượng" disabled={l.active === false || l.quantity >= 20 || (cart.deliveryMode === 'PICKUP' && store && l.quantity >= l.availableAtStore)} onClick={() => change(l.productId, l.quantity + 1)}>+</button>
              </div>
              <b className="line-total">{money(l.lineTotal)}</b>
              <button className="iconbtn" aria-label={'Xóa ' + l.name} onClick={() => change(l.productId, 0)}><Icon name="x" /></button>
            </div>
          ))}
          <div className="cart-store">
            <Icon name="store" />
            <span>{store ? <>Cửa hàng đã chọn: <b>Guardian {store.name}</b></> : 'Chưa chọn cửa hàng nhận'}</span>
            <button className="textbtn" onClick={() => setStorePicker({})}>{store ? 'Đổi' : 'Chọn'}</button>
            {store && <button className="textbtn muted-link" onClick={() => clearStore().catch((e) => toast(e.message))}>Bỏ chọn</button>}
          </div>
        </div>
        <div>
          <OrderSummary>
            <button className="btn orange block big" disabled={cart.items.some((l) => l.active === false)}
              onClick={() => nav('/checkout')}>Tiến hành đặt hàng</button>
            <small>Không cần đăng nhập để đặt hàng.</small>
          </OrderSummary>
        </div>
      </div>
      <ComboShelf />
    </div>
  )
}
