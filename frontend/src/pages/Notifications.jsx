import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, fmtDate, fmtDateTime } from '../api/client'
import Icon from '../components/Icon'
import { useApp } from '../context/AppContext'

export default function Notifications() {
  const { customer, requireLogin } = useApp()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    setData(null)
    setError('')
    if (customer) {
      Promise.all([api('/api/orders/me'), api('/api/refill/reminders')]).then(([orders, reminders]) => {
        if (alive) setData({ orders, reminders: reminders.filter((r) => r.due && r.enabled) })
      }).catch((e) => { if (alive) setError(e.message) })
    }
    return () => { alive = false }
  }, [customer, attempt])

  return (
    <div className="wrap notifications">
      <h1 className="page-title">Thông báo</h1>
      {!customer && <div className="card">
        <h3>Cập nhật đơn hàng và lịch nhắc</h3>
        <p>Đăng nhập để xem thông báo của Hội Cam hoặc tra cứu đơn bạn đã đặt.</p>
        <div className="chiprow">
          <button className="btn orange" onClick={() => requireLogin()}>Đăng nhập</button>
          <Link className="btn ghost" to="/account/orders">Tra cứu đơn hàng</Link>
        </div>
      </div>}
      {customer && !data && !error && <p className="loading">Đang tải thông báo…</p>}
      {error && <div className="card"><p className="err">{error}</p><button className="btn ghost" onClick={() => setAttempt(attempt + 1)}>Tải lại</button></div>}
      {data && <div className="card">
        {!data.orders.length && !data.reminders.length && <p className="muted">Bạn chưa có thông báo.</p>}
        {data.reminders.map((r) => (
          <Link className="notification" key={r.id} to="/refill">
            <Icon name="clock" size={22} /><span><b>Đến lúc mua lại {r.estimate.product.name}</b><small>{fmtDate(r.estimate.remindOn)}</small></span>
          </Link>
        ))}
        {data.orders.map((o) => (
          <Link className="notification" key={o.code} to={'/orders/' + o.code}>
            <Icon name="box" size={22} /><span><b>{o.statusLabel} · {o.code}</b>
              {o.notification && <span>{o.notification}</span>}
              <small>{fmtDateTime(o.events?.at(-1)?.at || o.createdAt)}</small>
            </span>
          </Link>
        ))}
      </div>}
    </div>
  )
}
