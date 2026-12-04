import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api, fmtDateTime, money, qs } from '../api/client'
import { readGuestOrders } from '../api/orderHistory'
import AccountNav from '../components/AccountNav'
import Crumbs from '../components/Crumbs'
import { useApp } from '../context/AppContext'

export default function Orders() {
  const { customer, requireLogin } = useApp()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const [guest] = useState(readGuestOrders)
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState('')
  const [lookup, setLookup] = useState({ code: '', phone: '' })
  const history = params.get('tab') !== 'lookup'

  useEffect(() => {
    let alive = true
    setError('')
    setOrders(null)
    if (customer) {
      api('/api/orders/me').then((data) => { if (alive) setOrders(data) })
        .catch((e) => { if (alive) setError(e.message) })
    }
    return () => { alive = false }
  }, [customer])

  const memberCodes = new Set(orders?.map((o) => o.code))
  const rows = [...(orders || []), ...guest.filter((o) => !memberCodes.has(o.code))]
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))

  return (
    <div className="wrap">
      <Crumbs items={[['Tài khoản', '/account'], ['Đơn hàng']]} />
      <div className="account">
        <AccountNav />
        <div>
          <h1 className="page-title">Tra cứu đơn hàng</h1>
          <div className="tabs order-switch" aria-label="Cách tra cứu">
            <button className={history ? 'on' : ''} aria-pressed={history} onClick={() => setParams({})}>Đơn đã đặt</button>
            <button className={!history ? 'on' : ''} aria-pressed={!history} onClick={() => setParams({ tab: 'lookup' })}>Tra cứu bằng mã</button>
          </div>

          {!history ? (
            <form className="card" onSubmit={(e) => {
              e.preventDefault()
              nav(`/orders/${encodeURIComponent(lookup.code.trim().toUpperCase())}` + qs({ phone: lookup.phone.trim() }))
            }}>
              <h3>Tra cứu bằng mã đơn</h3>
              <div className="field-row">
                <label className="field"><span>Mã đơn</span><input required maxLength={24} value={lookup.code} placeholder="GDN-…" onChange={(e) => setLookup({ ...lookup, code: e.target.value })} /></label>
                <label className="field"><span>Số điện thoại đặt hàng</span><input required={!customer} maxLength={10} value={lookup.phone} inputMode="numeric" onChange={(e) => setLookup({ ...lookup, phone: e.target.value })} /></label>
              </div>
              <button className="btn orange">Xem đơn</button>
            </form>
          ) : (
            <div className="card">
              <h3>Đơn đã đặt</h3>
              {!customer && <p>Đơn mua với tư cách khách được lưu trên trình duyệt này. <button className="textbtn" onClick={() => requireLogin()}>Đăng nhập để xem đơn Hội Cam</button></p>}
              {customer && !orders && !error && <p className="loading">Đang tải đơn hàng…</p>}
              {error && <p className="err">{error}</p>}
              {!rows.length && (!customer || orders) && <p className="muted">Chưa có đơn đã đặt.</p>}
              {rows.map((o) => (
                <Link key={o.code} to={'/orders/' + o.code + qs({ phone: o.phone })} className="order-row">
                  <div><b>{o.code}</b><small>{fmtDateTime(o.createdAt) || 'Đã lưu trên thiết bị'}{o.deliveryMode &&
                    (o.deliveryMode === 'PICKUP' ? ' · Nhận tại ' + o.store?.name : ' · Giao tận nơi')}</small></div>
                  <span className="status-pill">{o.statusLabel || 'Xem tiến độ'}</span>
                  {o.total != null && <b>{money(o.total)}</b>}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
