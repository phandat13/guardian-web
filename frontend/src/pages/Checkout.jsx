import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { api, money } from '../api/client'
import PaymentPicker, { channelLabel } from '../components/PaymentPicker'
import { useApp } from '../context/AppContext'
import ReceiveOptions from '../components/ReceiveOptions'
import CartTotals from '../components/CartTotals'

export default function Checkout() {
  const { cart, customer, requireLogin, refreshCart } = useApp()
  const nav = useNavigate()
  const pickup = cart?.deliveryMode === 'PICKUP'
  const [form, setForm] = useState({ recipientName: '', phone: '', address: '', paymentMethod: 'PAY_AT_STORE' })
  const [channel, setChannel] = useState(null) // kênh online giả lập: MOMO / ZALOPAY / VNPAY / CARD
  const [errors, setErrors] = useState({})
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (customer) setForm((f) => ({ ...f, phone: f.phone || customer.phone, recipientName: f.recipientName || customer.fullName || '' }))
  }, [customer])

  // Đổi cách nhận -> đổi phương thức thanh toán mặc định cho hợp lệ
  useEffect(() => {
    setForm((f) => ({ ...f, paymentMethod: pickup ? 'PAY_AT_STORE' : 'COD' }))
  }, [pickup])

  if (!cart) return <p className="loading">Đang tải…</p>
  if (!cart.items.length) return <Navigate to="/cart" replace />

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function submit() {
    setBusy(true); setErrors({}); setError(null)
    try {
      const order = await api('/api/orders', { method: 'POST', body: { cartId: cart.id, ...form } })
      localStorage.setItem('gdn_last_order', JSON.stringify({ code: order.code, phone: form.phone }))
      if (channel) localStorage.setItem('gdn_pay_' + order.code, channel)
      nav(`/orders/${order.code}?phone=${form.phone}`)
      refreshCart() // giỏ đã được làm trống ở server
    } catch (e) {
      setErrors(e.fields || {})
      setError(e.message)
      await refreshCart()
    } finally { setBusy(false) }
  }

  return (
    <>
      <div className="crumb">Giỏ hàng / Thanh toán</div>
      <h1 className="title">Xác nhận đơn</h1>
      <div className="pair">
        <div className="box">
          <h2>1. Hình thức nhận</h2>
          <ReceiveOptions from="checkout" />
          <div className="rule" />

          <h2>2. Người nhận</h2>
          {!customer && (
            <p className="small">Không bắt buộc đăng nhập. <button className="textbtn" onClick={() => requireLogin()}>Gắn Hội Cam (tùy chọn)</button> để dùng ưu đãi thành viên.</p>
          )}
          <div className="fields">
            <label>Họ tên<input value={form.recipientName} onChange={set('recipientName')} />
              {errors.recipientName && <span className="err">{errors.recipientName}</span>}</label>
            <label>Số điện thoại<input inputMode="numeric" value={form.phone} onChange={set('phone')} />
              {errors.phone && <span className="err">{errors.phone}</span>}</label>
          </div>
          {!pickup && (
            <label style={{ marginTop: 12 }}>Địa chỉ giao hàng<input value={form.address} onChange={set('address')} /></label>
          )}
          <p className="small">{pickup ? 'Cửa hàng sẽ báo khi hàng sẵn sàng. Chỉ đến khi nhận được thông báo.' : 'Giao tiêu chuẩn 2–3 ngày.'}</p>
          <div className="rule" />

          <h2>3. Thanh toán</h2>
          <PaymentPicker mode={cart.deliveryMode} value={form.paymentMethod} channel={channel} total={money(cart.total)}
            onChange={(v, c) => { setForm({ ...form, paymentMethod: v }); setChannel(c) }} />
        </div>

        <div className="box sticky">
          <h2>Đơn của bạn</h2>
          {cart.items.map((i) => (
            <div className="line" key={i.productId}><small>{i.quantity} × {i.name}</small></div>
          ))}
          <div className="rule" />
          <CartTotals cart={cart} />
          <div className="rule" />
          {error && <p className="message">{error}</p>}
          {cart.canCheckout
            ? <button className="primary" disabled={busy} onClick={submit}>{busy ? 'Đang xử lý…' : form.paymentMethod === 'ONLINE_MOCK' ? `Thanh toán ${money(cart.total)} qua ${channelLabel(channel)}` : 'Xác nhận đặt hàng'}</button>
            : <p className="message">{cart.blockingReason}</p>}
        </div>
      </div>
    </>
  )
}
