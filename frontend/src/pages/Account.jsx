import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, money } from '../api/client'
import AccountNav from '../components/AccountNav'
import Crumbs from '../components/Crumbs'
import Icon from '../components/Icon'
import ProductArt from '../components/ProductArt'
import { useApp } from '../context/AppContext'

const mask = (s) => (s && s.length > 6 ? s.slice(0, 3) + '****' + s.slice(-3) : s)

/** Thông tin tài khoản Hội Cam (bấm "Chào, ..." ở header sẽ vào đây). */
export default function Account() {
  const { customer, requireLogin, setCustomer, wishlist, toggleWish, toast, cart, store, logout } = useApp()
  const barcode = useRef(null)
  const memberId = customer ? 'GDN' + String(customer.id).padStart(10, '0') : null
  const [orders, setOrders] = useState(null)
  const [wished, setWished] = useState([])
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!memberId) return
    let alive = true
    import('jsbarcode').then(({ default: JsBarcode }) => {
      if (alive && barcode.current) JsBarcode(barcode.current, memberId, {
        format: 'CODE128', displayValue: false, height: 52, width: 2, margin: 10,
      })
    })
    return () => { alive = false }
  }, [memberId])
  useEffect(() => { setName(customer?.fullName || '') }, [customer])
  useEffect(() => {
    if (customer) api('/api/orders/me').then(setOrders).catch(() => setOrders([]))
    else setOrders(null)
  }, [customer])
  useEffect(() => {
    Promise.all(wishlist.slice(0, 8).map((id) => api('/api/products/' + id).then((r) => r.product).catch(() => null)))
      .then((r) => setWished(r.filter(Boolean)))
  }, [wishlist])

  async function save(e) {
    e.preventDefault()
    setSaving(true)
    try {
      setCustomer(await api('/api/auth/me', { method: 'PATCH', body: { fullName: name.trim() } }))
      toast('Đã lưu thông tin')
    } catch (err) { toast(err.message) } finally { setSaving(false) }
  }

  const active = orders?.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status)) || []
  const vouchers = cart?.vouchers?.filter((v) => v.eligible).length ?? 0

  return (
    <div className="wrap">
      <Crumbs items={[['Tài khoản']]} />
      <div className="account">
        <AccountNav />
        <div>
          <h1 className="page-title">Thông tin tài khoản</h1>

          {!customer ? (
            <div className="card join-card">
              <div>
                <h3>Bạn chưa đăng nhập Hội Cam</h3>
                <p>Đăng nhập bằng số điện thoại, Zalo hoặc email (OTP) để xem thông tin tài khoản, dùng giá thành viên và mã HOICAM33, lưu lịch nhắc mua lại.</p>
                <div className="chiprow">
                  <button className="btn orange" onClick={() => requireLogin()}>Đăng nhập / Đăng ký</button>
                  <Link to="/account/orders" className="btn ghost">Tra cứu đơn không cần đăng nhập</Link>
                </div>
              </div>
              <ul className="perks">
                <li><Icon name="tag" /> Giá riêng cho thành viên</li>
                <li><Icon name="ticket" /> Voucher Hội Cam</li>
                <li><Icon name="clock" /> Nhắc mua lại đúng lúc</li>
              </ul>
            </div>
          ) : (
            <>
              <div className="member-card">
                <div>
                  <small>THÀNH VIÊN HỘI CAM</small>
                  <b>{customer.fullName || 'Bạn chưa đặt tên'}</b>
                  <span>{customer.phone ? 'SĐT ' + mask(customer.phone) : customer.email}</span>
                </div>
              </div>

              <section className="card member-barcode">
                <h3>Mã tích điểm Hội Cam</h3>
                <svg ref={barcode} role="img" aria-label={`Mã vạch thành viên ${memberId}`} />
                <b>{memberId}</b>
                <small>Xuất trình mã khi mua tại quầy · Thẻ thành viên bản mẫu</small>
              </section>

              <div className="member-stats">
                <Link to="/account/orders"><b>{orders ? orders.length : '…'}</b><span>Đơn hàng</span></Link>
                <Link to="/account/orders"><b>{active.length}</b><span>Đang xử lý</span></Link>
                <Link to="/voucher"><b>{vouchers}</b><span>Voucher dùng được</span></Link>
                <a href="#yeu-thich"><b>{wishlist.length}</b><span>Yêu thích</span></a>
              </div>

              <form className="card" onSubmit={save}>
                <h3>Thông tin cá nhân</h3>
                <div className="field-row">
                  <label className="field"><span>Họ và tên</span>
                    <input value={name} maxLength={100} placeholder="Nhập họ tên để điền sẵn khi đặt hàng" onChange={(e) => setName(e.target.value)} />
                  </label>
                  <label className="field"><span>Số điện thoại</span><input value={customer.phone || 'Chưa có'} disabled /></label>
                  <label className="field"><span>Email</span><input value={customer.email || 'Chưa có'} disabled /></label>
                </div>
                <p className="tiny">Số điện thoại / email là thông tin đăng nhập OTP nên không sửa ở đây (bản mẫu).</p>
                <div className="chiprow">
                  <button className="btn orange" disabled={saving || name.trim() === (customer.fullName || '')}>{saving ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
                  <button type="button" className="btn ghost" onClick={logout}><Icon name="logout" size={16} /> Đăng xuất</button>
                </div>
              </form>

              <div className="card">
                <h3>Đơn đang xử lý</h3>
                {orders && active.length === 0 && <p className="muted">Không có đơn nào đang xử lý. <Link className="textbtn" to="/account/orders">Xem tất cả đơn</Link></p>}
                {active.slice(0, 3).map((o) => (
                  <Link key={o.code} to={'/orders/' + o.code} className="order-row">
                    <div><b>{o.code}</b><small>{o.deliveryMode === 'PICKUP' ? 'Nhận tại ' + o.store?.name : 'Giao tận nơi'}</small></div>
                    <span className="status-pill">{o.statusLabel}</span>
                    <b>{money(o.total)}</b>
                  </Link>
                ))}
              </div>
            </>
          )}

          <div className="shortcut-grid">
            {[['/account/orders', 'box', 'Đơn hàng'], ['/voucher', 'ticket', 'Voucher'],
              ['/refill', 'clock', 'Nhắc mua lại'], ['/stores', 'pin', store ? 'Guardian ' + store.name : 'Chọn cửa hàng'], ['/hoi-cam', 'tag', 'Ưu đãi Hội Cam']]
              .map(([to, icon, label]) => <Link key={to} to={to}><span><Icon name={icon} size={22} /></span>{label}</Link>)}
          </div>

          <div className="card" id="yeu-thich">
            <h3>Sản phẩm yêu thích</h3>
            {wished.length === 0 && <p className="muted">Bấm ♡ ở trang sản phẩm để lưu vào đây.</p>}
            {wished.map((p) => (
              <div key={p.id} className="order-row">
                <span className="thumb"><ProductArt p={p} /></span>
                <Link to={'/products/' + p.id}><b>{p.brand} {p.name}</b><small>{p.volumeLabel}</small></Link>
                <b className="price">{money(p.price)}</b>
                <button className="iconbtn" aria-label="Bỏ yêu thích" onClick={() => toggleWish(p.id)}><Icon name="x" /></button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
