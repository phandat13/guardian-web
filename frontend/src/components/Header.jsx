import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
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
      <button className="head-pill" aria-label={`Tài khoản của ${name}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="user" /> <span>Chào, {name}</span> <Icon name="down" size={14} />
      </button>
      {open && (
        <div className="user-drop" role="menu">
          <p><small>Thành viên Hội Cam</small><b>{name}</b></p>
          <Link role="menuitem" to="/account"><Icon name="user" size={16} /> Thông tin tài khoản</Link>
          <Link role="menuitem" to="/account/skin-profile"><Icon name="face" size={16} /> Hồ sơ da</Link>
          <Link role="menuitem" to="/account/orders"><Icon name="box" size={16} /> Đơn hàng của tôi</Link>
          <Link role="menuitem" to="/voucher"><Icon name="ticket" size={16} /> Voucher của tôi</Link>
          <button role="menuitem" className="logout" onClick={() => { setOpen(false); onLogout() }}><Icon name="logout" size={16} /> Đăng xuất</button>
        </div>
      )}
    </div>
  )
}

export default function Header() {
  const { meta, cart, customer, requireLogin, store, setStorePicker, clearStore, logout, toast } = useApp()
  const location = useLocation()
  const [menu, setMenu] = useState(null) // 'all' | 'face'
  const [appView, setAppView] = useAppView()

  useEffect(() => { setMenu(null) }, [location])
  useEffect(() => {
    if (!menu) return
    const closeOnEscape = (e) => { if (e.key === 'Escape') setMenu(null) }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [menu])

  const departments = meta?.departments || []
  const name = customer && (customer.fullName || customer.phone || customer.email)

  return (
    <header className="site-header" onMouseLeave={() => setMenu(null)}>
      <div className="promo">
        <div className="wrap promo-in">
          <small className="proto">Bản mẫu đồ án · Dữ liệu minh họa</small>
          <Link to="/voucher" className="promo-deal"><Icon name="ticket" size={15} /> Voucher đến 100.000₫</Link>
          {!inPreview && (
            <button className="modebutton" onClick={() => setAppView(true)}>Xem giao diện app</button>
          )}
        </div>
      </div>

      <div className="topbar">
        <div className="wrap topbar-in">
          <div className="logo-block"><Logo /></div>
          <div className="toprow">
            <SearchBox />
            {customer ? <UserMenu name={name} onLogout={logout} /> : (
              <button className="head-pill head-account" aria-label="Đăng nhập Hội Cam" onClick={() => requireLogin()}>
                <Icon name="user" size={22} />
                <span><small>Tài khoản</small>Hội Cam</span>
              </button>
            )}
            <Link to="/cart" className="head-pill cart-pill" aria-label={`Giỏ hàng, ${cart?.itemCount || 0} sản phẩm`}>
              <Icon name="bag" size={22} />
              <span>Giỏ hàng</span>
              <b className="cart-count">{cart?.itemCount || 0}</b>
            </Link>
          </div>
        </div>
        <nav className="wrap toplinks" aria-label="Liên kết nhanh">
          <span className="store-link">
            <button onClick={() => setStorePicker({})}><Icon name="pin" size={16} /> {store ? 'Cửa hàng: ' + store.name : 'Chọn cửa hàng'}</button>
            {store && <button className="unpick" aria-label="Bỏ chọn cửa hàng" title="Bỏ chọn cửa hàng" onClick={() => clearStore().catch((e) => toast(e.message))}><Icon name="x" size={12} /></button>}
          </span>
          <Link to="/stores"><Icon name="store" size={16} /> Hệ thống cửa hàng</Link>
          <Link to="/account/orders"><Icon name="box" size={16} /> Tra cứu đơn hàng</Link>
          <Link to="/thong-bao"><Icon name="bell" size={16} /> Thông báo</Link>
          <Link to="/cam-nang"><Icon name="book" size={16} /> Cẩm nang mua sắm</Link>
        </nav>
      </div>

      <div className="mainnav">
        <div className="wrap mainnav-in">
          <button className="allcat" aria-expanded={menu === 'all'} aria-controls="category-menu"
            onClick={() => setMenu((current) => current === 'all' ? null : 'all')}>
            <Icon name="menu" size={16} /> Danh Mục Sản Phẩm
          </button>
          <nav className="navlinks" aria-label="Danh mục">
            <Link to="/search">Tất cả sản phẩm</Link>
            <Link to="/doc-quyen" onMouseEnter={() => setMenu(null)}>Độc Quyền Guardian</Link>
            {departments.map((d) => (
              <Link key={d.code} to={'/c/' + d.slug} className={location.pathname === '/c/' + d.slug ? 'on' : ''}
                onMouseEnter={() => setMenu(window.matchMedia('(hover: hover) and (min-width: 821px)').matches && d.code === 'FACE' ? 'face' : null)}>{d.name}</Link>
            ))}
            <Link to="/thuong-hieu" onMouseEnter={() => setMenu(null)}>Tất Cả Thương Hiệu</Link>
          </nav>
        </div>
      </div>

      {menu === 'all' && (
        <div className="wrap anchor">
          <ul id="category-menu" className="catmenu">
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
