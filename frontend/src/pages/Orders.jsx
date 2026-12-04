import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, fmtDateTime, money, qs } from '../api/client'
import AccountNav from '../components/AccountNav'
import Crumbs from '../components/Crumbs'
import { useApp } from '../context/AppContext'

export default function Orders() {
  const { customer, requireLogin } = useApp()
  const nav = useNavigate()
  const [orders, setOrders] = useState([])
  const last = JSON.parse(localStorage.getItem('gdn_last_order') || 'null')
  const [lookup, setLookup] = useState({ code: last?.code || '', phone: last?.phone || '' })

  useEffect(() => {
    if (customer) api('/api/orders/me').then(setOrders).catch(() => setOrders([]))
    else setOrders([])
  }, [customer])


  return (
    <div className="wrap">
      <Crumbs items={[['Tài khoản', '/account'], ['Đơn hàng']]} />
      <div className="account">
        <AccountNav />
        <div>
          <h1 className="page-title">Đơn hàng của tôi</h1>
          <form className="card" onSubmit={(e) => { e.preventDefault(); if (lookup.code) nav(`/orders/${encodeURIComponent(lookup.code)}` + qs({ phone: lookup.phone })) }}>
            <h3>Tra cứu đơn hàng</h3>
            <div className="field-row">
              <label className="field"><span>Mã đơn</span><input value={lookup.code} placeholder="GDN-…" onChange={(e) => setLookup({ ...lookup, code: e.target.value.trim() })} /></label>
              <label className="field"><span>Số điện thoại đặt hàng</span><input value={lookup.phone} inputMode="numeric" onChange={(e) => setLookup({ ...lookup, phone: e.target.value.trim() })} /></label>
            </div>
            <button className="btn orange">Xem đơn</button>
          </form>

          <div className="card">
            <h3>Đơn gần đây</h3>
            {!customer && <p>Đăng nhập Hội Cam để xem toàn bộ đơn. <button className="textbtn" onClick={() => requireLogin()}>Đăng nhập</button></p>}
            {customer && orders.length === 0 && <p className="muted">Chưa có đơn nào.</p>}
            {orders.map((o) => (
              <Link key={o.code} to={'/orders/' + o.code} className="order-row">
                <div><b>{o.code}</b><small>{fmtDateTime(o.createdAt)} · {o.deliveryMode === 'PICKUP' ? 'Nhận tại ' + o.store?.name : 'Giao tận nơi'}</small></div>
                <span className="status-pill">{o.statusLabel}</span>
                <b>{money(o.total)}</b>
              </Link>
            ))}
          </div>

        </div>
      </div>
    </div>
  )
}
