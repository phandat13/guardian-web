import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, fmtDateTime, money } from '../api/client'
import { useApp } from '../context/AppContext'

export default function Account() {
  const { customer, requireLogin, logout } = useApp()
  const nav = useNavigate()
  const [orders, setOrders] = useState([])
  const last = JSON.parse(localStorage.getItem('gdn_last_order') || 'null')
  const [lookup, setLookup] = useState({ code: last?.code || '', phone: last?.phone || '' })

  useEffect(() => {
    if (customer) api('/api/orders/me').then(setOrders)
    else setOrders([])
  }, [customer])

  return (
    <>
      <div className="crumb">Tài khoản / Đơn hàng</div>
      <h1 className="title">Đơn của tôi</h1>
      <div className="pair">
        <div className="box">
          <h2>Tra cứu đơn</h2>
          <p className="small">Khách vãng lai: nhập mã đơn và số điện thoại đặt hàng.</p>
          <div className="fields">
            <label>Mã đơn<input value={lookup.code} onChange={(e) => setLookup({ ...lookup, code: e.target.value.trim() })} placeholder="GDN-..." /></label>
            <label>Số điện thoại<input value={lookup.phone} onChange={(e) => setLookup({ ...lookup, phone: e.target.value.trim() })} /></label>
          </div>
          <br />
          <button className="primary" onClick={() => nav(`/orders/${lookup.code}?phone=${lookup.phone}`)}>Xem đơn</button>

          {customer && (
            <>
              <div className="rule" />
              <h2>Đơn gần đây</h2>
              {orders.length === 0 && <p className="muted">Chưa có đơn nào.</p>}
              {orders.map((o) => (
                <div className="step" key={o.code}>
                  <button className="textbtn" onClick={() => nav('/orders/' + o.code)}>{o.code}</button> · {o.statusLabel}<br />
                  <small>{fmtDateTime(o.createdAt)} · {money(o.total)} · {o.deliveryMode === 'PICKUP' ? 'Nhận tại ' + o.store?.name : 'Giao tận nơi'}</small>
                </div>
              ))}
            </>
          )}
        </div>
        <div className="box">
          <h2>Hội Cam</h2>
          {customer ? (
            <>
              <p>Đã đăng nhập: <b>{customer.phone}</b>{customer.member && ' · Thành viên Hội Cam'}</p>
              <div className="ctas">
                <button className="secondary" onClick={() => nav('/routine')}>Routine của tôi</button>
                <button className="secondary" onClick={() => nav('/refill')}>Lịch nhắc mua lại</button>
              </div>
              <br />
              <button className="textbtn" onClick={logout}>Đăng xuất</button>
            </>
          ) : (
            <>
              <p>Đăng nhập bằng số điện thoại + OTP để dùng giá thành viên, lưu routine và lịch nhắc. Không bắt buộc tải app.</p>
              <button className="primary" onClick={() => requireLogin()}>Đăng nhập / Đăng ký</button>
            </>
          )}
        </div>
      </div>
    </>
  )
}
