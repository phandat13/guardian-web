import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { inPreview, PhoneFrame, useAppView } from './AppPreview'
import Icon from './Icon'
import Logo from './Logo'
import MegaMenu from './MegaMenu'
import SearchBox from './SearchBox'

/** Nút "Chào, ..." có menu: tài khoản, đơn hàng, voucher, đăng xuất. */
function UserMenu({ name, onLogout }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const location = useLocation()
  useEffect(() => { setOpen(false) }, [location])
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])
  return (
    <div className="user-menu" ref={ref}>
      <button className="head-pill" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="user" /> <span>Chào, {name}</span> <Icon name="down" size={14} />
      </button>
      {open && (
        <div className="user-drop" role="menu">
          <p><small>Thành viên Hội Cam</small><b>{name}</b></p>
          <Link role="menuitem" to="/account"><Icon name="user" size={16} /> Thông tin tài khoản</Link>
          <Link role="menuitem" to="/account/orders"><Icon name="box" size={16} /> Đơn hàng của tôi</Link>
          <Link role="menuitem" to="/voucher"><Icon name="ticket" size={16} /> Voucher của tôi</Link>
          <Link role="menuitem" to="/routine"><Icon name="list" size={16} /> Routine của tôi</Link>
          <button role="menuitem" className="logout" onClick={() => { setOpen(false); onLogout() }}><Icon name="logout" size={16} /> Đăng xuất</button>
        </div>
      )}
    </div>
  )
}

export default function Header() {
  const { meta, cart, customer, requireLogin, store, setStorePicker, clearStore, logout } = useApp()
  const nav = useNavigate()
  const location = useLocation()
  const [menu, setMenu] = useState(null) // 'all' | 'face'
  const [appView, setAppView] = useAppView()

  useEffect(() => { setMenu(null) }, [location])

  const departments = meta?.departments || []
  const name = customer && (customer.fullName || customer.phone || customer.email)

  return (
    <header className="site-header" onMouseLeave={() => setMenu(null)}>
      <div className="promo">
        <span>VOUCHER Xtra: <b>-100K</b> đơn 699K · <b>-70K</b> đơn 599K · <b>-40K</b> đơn 399K</span>
        <span className="proto">Retail Project · Prototype · dữ liệu minh họa, không phải website chính thức</span>
        {!inPreview && (
          <button className="modebutton" onClick={() => setAppView(true)}><Icon name="phone" size={13} /> Xem giao diện app</button>
        )}
      </div>

      <div className="topbar">
        <div className="wrap topbar-in">
          <div className="logo-block"><Logo /></div>
          <div className="top-main">
            <nav className="toplinks" aria-label="Liên kết nhanh">
              <span className="store-link">
                <button onClick={() => setStorePicker({})}><Icon name="pin" size={14} /> {store ? 'Cửa hàng: ' + store.name : 'Chọn cửa hàng'}</button>
                {store && <button className="unpick" aria-label="Bỏ chọn cửa hàng" title="Bỏ chọn cửa hàng" onClick={() => clearStore()}><Icon name="x" size={12} /></button>}
              </span>
              <Link to="/account/orders"><Icon name="box" size={14} /> Tra cứu đơn hàng</Link>
              <Link to="/stores"><Icon name="store" size={14} /> Hệ thống cửa hàng</Link>
              <Link to="/cam-nang"><Icon name="book" size={14} /> Cẩm nang mua sắm</Link>
            </nav>
            <div className="toprow">
              <SearchBox />
              {customer ? <UserMenu name={name} onLogout={logout} /> : (
                <button className="head-pill" onClick={() => requireLogin()}>
                  <Icon name="user" /> <span>Đăng nhập / Đăng ký Hội Cam</span>
                </button>
              )}
              <Link to="/cart" className="head-pill cart-pill">
                <Icon name="bag" size={22} />
                <span><small>GIỎ HÀNG</small>{cart?.itemCount || 0} Sản phẩm</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="mainnav">
        <div className="wrap mainnav-in">
          <button className="allcat" aria-expanded={menu === 'all'} onMouseEnter={() => setMenu('all')}
            onClick={() => setMenu(menu === 'all' ? null : 'all')}>
            <Icon name="menu" size={16} /> Danh Mục Sản Phẩm
          </button>
          <nav className="navlinks" aria-label="Danh mục">
            <Link to="/doc-quyen" onMouseEnter={() => setMenu(null)}>Độc Quyền Guardian</Link>
            {departments.map((d) => (
              <Link key={d.code} to={'/c/' + d.slug} className={location.pathname === '/c/' + d.slug ? 'on' : ''}
                onMouseEnter={() => setMenu(d.code === 'FACE' ? 'face' : null)}>{d.name}</Link>
            ))}
            <Link to="/thuong-hieu" onMouseEnter={() => setMenu(null)}>Tất Cả Thương Hiệu</Link>
          </nav>
        </div>
      </div>

      {menu === 'all' && (
        <div className="wrap anchor">
          <ul className="catmenu">
            <li><Link to="/#lua-chon" className="strong"><Icon name="sparkle" size={16} /> Lựa chọn cho bạn</Link></li>
            <li><Link to="/doc-quyen">Độc Quyền Guardian</Link></li>
            {departments.map((d) => (
              <li key={d.code} className="has-sub">
                <Link to={'/c/' + d.slug}>{d.name} <Icon name="right" size={14} /></Link>
                <div className="submenu">
                  {d.categories.map((c) => <Link key={c.code} to={`/c/${d.slug}?category=${c.code}`}>{c.name}</Link>)}
                  {d.code === 'FACE' && (
                    <>
                      <b>Mua theo loại da</b>
                      {meta.skinTypes.map((s) => <Link key={s.code} to={`/c/${d.slug}?skin=${s.code}`}>Da {s.name.toLowerCase()}</Link>)}
                      <b>Mua theo vấn đề da</b>
                      {meta.concerns.map((c) => <Link key={c.code} to={`/c/${d.slug}?concern=${c.code}`}>{c.name}</Link>)}
                    </>
                  )}
                </div>
              </li>
            ))}
            <li><Link to="/thuong-hieu">Tất Cả Thương Hiệu</Link></li>
          </ul>
        </div>
      )}
      {menu === 'face' && meta && <MegaMenu onClose={() => setMenu(null)} />}
      {appView && !inPreview && <PhoneFrame onClose={() => setAppView(false)} />}
    </header>
  )
}
