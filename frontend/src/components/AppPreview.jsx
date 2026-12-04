import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import Icon from './Icon'

/** Đang được hiển thị bên trong khung điện thoại (iframe) hay không. */
export const inPreview = (() => { try { return window.self !== window.top } catch { return true } })()

const KEY = 'gdn_app_view'

/** Nút "Xem giao diện app" / "Xem website" ở dải thông báo trên cùng. */
export function useAppView() {
  const [on, setOn] = useState(() => { try { return sessionStorage.getItem(KEY) === '1' } catch { return false } })
  const set = (v) => { setOn(v); try { sessionStorage.setItem(KEY, v ? '1' : '0') } catch { /* bỏ qua */ } }
  return [on, set]
}

/**
 * Khung điện thoại 393px chạy chính web này trong iframe, nên đúng bố cục mobile thật
 * (media query, thanh điều hướng dưới đáy, bộ lọc dạng ngăn kéo). Giỏ hàng và đăng nhập dùng chung.
 */
export function PhoneFrame({ onClose }) {
  const { pathname, search, hash } = useLocation()
  const nav = useNavigate()
  const frame = useRef(null)
  const [src] = useState(pathname + search + hash)

  function close() {
    // Đưa trang web về đúng màn đang xem trong khung điện thoại
    try {
      const l = frame.current.contentWindow.location
      nav(l.pathname + l.search + l.hash)
    } catch { /* bỏ qua */ }
    onClose()
  }

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const esc = (e) => e.key === 'Escape' && close()
    window.addEventListener('keydown', esc)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', esc) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return createPortal(
    <div className="phone-stage" role="dialog" aria-modal="true" aria-label="Xem giao diện app">
      <div className="phone-side">
        <b>Giao diện app</b>
        <p>Khung 393 × 852 (iPhone 15). Bấm, cuộn và đặt hàng như trên điện thoại.</p>
        <button className="btn orange pill" onClick={close}><Icon name="left" size={16} /> Xem website</button>
        <button className="btn ghost pill" onClick={() => frame.current?.contentWindow.location.reload()}><Icon name="refresh" size={16} /> Tải lại</button>
      </div>
      <div className="phone">
        <span className="phone-notch" aria-hidden="true" />
        <iframe ref={frame} title="Giao diện app" src={src} />
      </div>
    </div>,
    document.body,
  )
}

/** Thanh điều hướng dưới đáy, chỉ hiện trên màn hình hẹp (giống app). */
export function AppNav() {
  const { cart, customer, requireLogin } = useApp()
  const nav = useNavigate()
  const item = (to, icon, label, end) => (
    <NavLink to={to} end={end} className={({ isActive }) => (isActive ? 'on' : '')}>
      <Icon name={icon} size={22} /><span>{label}</span>
    </NavLink>
  )
  return (
    <nav className="appnav" aria-label="Điều hướng app">
      {item('/', 'store', 'Trang chủ', true)}
      {item('/c/cham-soc-da-mat', 'menu', 'Danh mục')}
      {item('/advice', 'sparkle', 'Trợ lý AI')}
      <NavLink to="/cart" className={({ isActive }) => (isActive ? 'on' : '')}>
        <Icon name="bag" size={22} />{cart?.itemCount > 0 && <em>{cart.itemCount}</em>}<span>Giỏ hàng</span>
      </NavLink>
      <button onClick={() => (customer ? nav('/account') : requireLogin())}><Icon name="user" size={22} /><span>{customer ? 'Tài khoản' : 'Đăng nhập'}</span></button>
    </nav>
  )
}
