import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, locate, money, qs } from '../api/client'
import { rememberOrder } from '../api/orderHistory'
import Icon from '../components/Icon'
import MockPayment from '../components/MockPayment'
import { BootGate, Overlays } from '../components/Layout'
import Logo from '../components/Logo'
import OrderSummary from '../components/OrderSummary'
import PaymentPicker, { channelLabel } from '../components/PaymentPicker'
import ProductArt from '../components/ProductArt'
import { useApp } from '../context/AppContext'

export default function Checkout() {
  return (
    <div className="checkout-page">
      <header className="checkout-head"><div className="wrap"><Logo /><BackToCart /></div></header>
      <main className="wrap"><BootGate><Form /></BootGate></main>
      <p className="tiny center">Retail Project · Prototype · thanh toán và đơn hàng đều là mô phỏng</p>
      <Overlays />
    </div>
  )
}

function BackToCart() {
  const { cart } = useApp()
  return (
    <Link to="/cart" className="back-cart">
      <Icon name="left" size={16} /> <span>Quay lại giỏ hàng</span>
      <em><Icon name="bag" size={14} /> {cart?.itemCount ?? 0}</em>
    </Link>
  )
}

function Form() {
  const { cart, customer, requireLogin, setDelivery, setStoreId, clearStore, storeId, refreshCart, toast } = useApp()
  const nav = useNavigate()
  const [step, setStep] = useState(1)
  const [info, setInfo] = useState({ recipientName: '', phone: '', email: '', address: '', pickupPersonName: '', pickupPersonPhone: '' })
  const [proxy, setProxy] = useState(false)
  const [pay, setPay] = useState({ method: null, channel: null })
  const [stores, setStores] = useState([])
  const [pos, setPos] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [quote, setQuote] = useState(null)

  useEffect(() => {
    if (!customer) return
    setInfo((i) => ({ ...i, recipientName: i.recipientName || customer.fullName || '', phone: i.phone || customer.phone || '', email: i.email || customer.email || '' }))
  }, [customer])

  const cartKey = cart ? cart.id + ':' + cart.items.map((i) => i.productId + 'x' + i.quantity).join(',') : ''
  useEffect(() => {
    if (!cart?.items.length) return
    api(`/api/carts/${cart.id}/stores` + qs(pos || {})).then(setStores).catch(() => setStores([]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey, pos])

  if (!cart) return <p className="loading">Đang tải…</p>
  if (!cart.items.length) return <div className="empty"><h2>Giỏ hàng đang trống</h2><Link to="/search" className="btn orange">Mua sắm</Link></div>
  if (cart.items.some((l) => l.active === false)) return (
    <div className="empty"><h2>Giỏ có sản phẩm đã gỡ khỏi danh mục</h2><Link to="/cart" className="btn orange">Quay lại giỏ hàng</Link></div>
  )

  const pickup = cart.deliveryMode === 'PICKUP'
  const method = pay.method && !(pickup && pay.method === 'COD') && !(!pickup && pay.method === 'PAY_AT_STORE')
    ? pay.method : pickup ? 'PAY_AT_STORE' : 'COD'
  // Cửa hàng chỉ tính là "đã chọn" khi khách tự chọn
  const chosenStore = cart.store?.id === storeId && cart.store
    ? { store: cart.store, canFulfill: cart.storeCanFulfill } : null
  const set = (k) => (e) => {
    setInfo({ ...info, [k]: e.target.value })
    setErrors(({ [k]: _fixed, ...rest }) => rest)
  }

  function validate() {
    const e = {}
    if (!info.recipientName.trim()) e.recipientName = 'Vui lòng nhập họ tên'
    if (!/^0\d{9}$/.test(info.phone)) e.phone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0'
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(info.email)) e.email = 'Vui lòng nhập email hợp lệ'
    if (!pickup && !info.address.trim()) e.address = 'Vui lòng nhập địa chỉ giao hàng'
    if (pickup && !chosenStore) e.store = 'Vui lòng chọn cửa hàng nhận'
    else if (pickup && !chosenStore.canFulfill) e.store = 'Cửa hàng này thiếu hàng, vui lòng chọn cửa hàng khác hoặc giao tận nơi'
    if (proxy && info.pickupPersonPhone && !/^0\d{9}$/.test(info.pickupPersonPhone)) e.pickupPersonPhone = 'Số điện thoại chưa đúng'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function submit(demoConfirmation) {
    if (!validate()) return setStep(1)
    setBusy(true)
    try {
      const order = await api('/api/orders', {
        method: 'POST',
        body: {
          cartId: cart.id, recipientName: info.recipientName, phone: info.phone, email: info.email,
          address: pickup ? null : info.address, paymentMethod: method,
          paymentChannel: method === 'ONLINE_MOCK' ? pay.channel : undefined,
          demoConfirmation, expectedTotal: quote,
          pickupPersonName: pickup && proxy ? info.pickupPersonName : null,
          pickupPersonPhone: pickup && proxy ? info.pickupPersonPhone : null,
        },
      })
      rememberOrder(order, info.phone, customer)
      await refreshCart().catch(() => {})
      toast(pay.channel && method === 'ONLINE_MOCK' ? `Đã thanh toán mô phỏng qua ${channelLabel(pay.channel)}` : 'Đặt hàng thành công')
      nav(`/orders/${order.code}` + qs({ phone: customer ? null : info.phone }), { replace: true })
    } catch (e) {
      if (e.fields) { setErrors(e.fields); setStep(1) }
      if (e.code === 'PAYMENT_TOTAL_CHANGED' || e.code === 'OUT_OF_STOCK') {
        await refreshCart().catch(() => {})
        setStep(e.code === 'OUT_OF_STOCK' ? 1 : 2)
      }
      toast(e.message)
    } finally { setBusy(false) }
  }

  const field = (k, label, props = {}) => (
    <div className="field">
      <label htmlFor={k}>{label}</label>
      <input id={k} value={info[k]} onChange={set(k)} aria-invalid={!!errors[k]}
        aria-describedby={errors[k] ? k + '-error' : undefined} {...props} />
      {errors[k] && <small id={k + '-error'} className="err">{errors[k]}</small>}
    </div>
  )

  async function updateReceiving(update) {
    try {
      await update()
      setErrors(({ store: _fixed, ...rest }) => rest)
    } catch (e) { toast(e.message) }
  }

  return (
    <>
      <ol className="co-steps">
        <li className={step === 1 ? 'on' : 'done'}><button disabled={busy} onClick={() => setStep(1)}><span>1</span> Nhận hàng</button></li>
        <li className={step === 2 ? 'on' : step === 3 ? 'done' : ''}><button disabled={busy} onClick={() => validate() && setStep(2)}><span>2</span> Thanh toán</button></li>
        {method === 'ONLINE_MOCK' && <li className={step === 3 ? 'on' : ''}><span>3</span> Xác nhận</li>}
      </ol>

      <div className="two-col">
        <div>
          {!customer && (
            <div className="member-box">
              <Icon name="user" />
              <span>Đăng ký <b>Hội Cam</b> bằng OTP để nhận giá và voucher thành viên – chỉ xác thực một lần, giỏ hàng được giữ nguyên.
                {cart.memberSaving > 0 && <> Tiết kiệm thêm <b>{money(cart.memberSaving)}</b>.</>}</span>
              <button className="textbtn" onClick={() => requireLogin()}>Xác thực ngay</button>
            </div>
          )}

          {step === 1 ? (
            <div className="card">
              <h3>Hình thức nhận hàng</h3>
              <div className="radio-cards">
                {[['PICKUP', 'store', 'Nhận tại cửa hàng', 'Miễn phí · sẵn sàng trong 2 giờ'], ['DELIVERY', 'truck', 'Giao tận nơi', 'Giao đến địa chỉ của bạn']].map(([m, icon, title, sub]) => (
                  <label key={m} className={cart.deliveryMode === m ? 'on' : ''}>
                    <input type="radio" name="mode" checked={cart.deliveryMode === m} onChange={() => updateReceiving(() => setDelivery(m))} />
                    <Icon name={icon} size={24} /><span><b>{title}</b><small>{sub}</small></span>
                  </label>
                ))}
              </div>

              {pickup && (
                <>
                  <div className="row-between">
                    <h3>Chọn cửa hàng nhận</h3>
                    <button className="textbtn" onClick={async () => { try { setPos(await locate()) } catch (e) { toast(e.message) } }}>
                      <Icon name="pin" size={14} /> Sử dụng vị trí hiện tại
                    </button>
                  </div>
                  <div className="pick-list">
                    {stores.map((s) => (
                      <label key={s.store.id} className={storeId === s.store.id ? 'on' : ''}>
                        <input type="radio" name="store" checked={storeId === s.store.id} disabled={!s.canFulfill}
                          onChange={() => updateReceiving(() => setStoreId(s.store.id))} />
                        <span>
                          <b>Guardian {s.store.name}</b>
                          <small>{s.store.address}{s.store.distanceKm != null && ` · ${s.store.distanceKm} km`}</small>
                          {!s.canFulfill && <small className="err">Thiếu: {s.missingItems.join(', ')}</small>}
                        </span>
                        <span className={'stock ' + s.level}>{s.label}</span>
                        {storeId === s.store.id && (
                          <button type="button" className="textbtn" onClick={(e) => { e.preventDefault(); clearStore().catch((err) => toast(err.message)) }}>Bỏ chọn</button>
                        )}
                      </label>
                    ))}
                  </div>
                  {errors.store && <p className="err">{errors.store}</p>}
                  <p className="note">Đơn được chuẩn bị trong khoảng 2 giờ. Vui lòng chỉ đến khi trạng thái là “Sẵn sàng nhận”.</p>
                </>
              )}

              <h3>Thông tin người nhận</h3>
              {field('recipientName', 'Họ tên *', { autoComplete: 'name', maxLength: 100 })}
              <div className="field-row">
                {field('phone', 'Số điện thoại *', { inputMode: 'numeric', maxLength: 10, autoComplete: 'tel' })}
                {field('email', 'Email *', { type: 'email', autoComplete: 'email', maxLength: 254 })}
              </div>
              {!pickup && field('address', 'Địa chỉ giao hàng *', { autoComplete: 'street-address', maxLength: 255 })}
              {pickup && (
                <>
                  <label className="opt-line"><input type="checkbox" checked={proxy} onChange={(e) => setProxy(e.target.checked)} /> Nhờ người khác nhận hộ (đọc mã nhận hàng tại quầy)</label>
                  {proxy && (
                    <div className="field-row">
                      {field('pickupPersonName', 'Tên người nhận hộ')}
                      {field('pickupPersonPhone', 'SĐT người nhận hộ', { inputMode: 'numeric', maxLength: 10 })}
                    </div>
                  )}
                </>
              )}
              <button className="btn orange block big" onClick={() => validate() && setStep(2)}>Tiếp tục đến thanh toán</button>
            </div>
          ) : step === 3 ? (
            <MockPayment channel={pay.channel} total={quote} busy={busy} onConfirm={submit} onBack={() => setStep(2)} />
          ) : (
            <div className="card">
              <h3>Phương thức thanh toán</h3>
              <PaymentPicker mode={cart.deliveryMode} value={method} channel={pay.channel} total={money(cart.total)}
                onChange={(m, channel) => setPay({ method: m, channel })} />
              <button className="btn orange block big" disabled={busy} onClick={() => {
                if (method !== 'ONLINE_MOCK') return submit()
                if (validate()) { setQuote(cart.total); setStep(3) }
                else setStep(1)
              }}>{busy ? 'Đang đặt hàng…' : method === 'ONLINE_MOCK' ? 'Tiếp tục xác nhận' : 'Đặt hàng'}</button>
              <button className="textbtn" onClick={() => setStep(1)}>Quay lại thông tin giao hàng</button>
            </div>
          )}
        </div>

        <div>
          <div className="card co-items">
            <h3>Giỏ hàng ({cart.itemCount})</h3>
            {cart.items.map((l) => (
              <div key={l.productId} className="line compact">
                <span className="thumb"><ProductArt p={l} /></span>
                <div className="line-info">
                  <span>{l.brand} {l.name} {l.volumeLabel}</span>
                  <small>SL: {l.quantity}{pickup && cart.store && ` · Tồn kho: ${l.availableAtStore}`}</small>
                  {l.gifts.map((g) => <small key={g} className="gift-line"><Icon name="gift" size={12} /> {g} (0đ)</small>)}
                </div>
                <b>{money(l.lineTotal)}</b>
              </div>
            ))}
          </div>
          <OrderSummary />
        </div>
      </div>
    </>
  )
}
