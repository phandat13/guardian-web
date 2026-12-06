import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NavLink, useLocation } from 'react-router-dom'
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
  const frame = useRef(null)
  const [src] = useState(pathname + search + hash)

  function close() {
    onClose()
    // Khởi tạo lại website từ giỏ hàng và phiên đăng nhập mới nhất trong khung.
    try {
      const l = frame.current.contentWindow.location
      if (l.origin === window.location.origin) window.location.assign(l.pathname + l.search + l.hash)
    } catch { /* bỏ qua */ }
  }

  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 820px)')
    if (mobile.matches) {
      onClose()
      return
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const esc = (e) => e.key === 'Escape' && close()
    const onResize = (e) => { if (e.matches) close() }
    window.addEventListener('keydown', esc)
    mobile.addEventListener('change', onResize)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', esc)
      mobile.removeEventListener('change', onResize)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return createPortal(
    <div className="phone-stage" role="dialog" aria-modal="true" aria-label="Xem giao diện app">
      <div className="phone-side">
        <b>Giao diện app</b>
        <p>Xem bản mẫu website trên khung điện thoại 393 px.</p>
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

/** Thanh điều hướng dưới đáy, chỉ hiện trên màn hình hẹp. */
export function AppNav() {
  const item = (to, icon, label, end) => (
    <NavLink to={to} end={end} className={({ isActive }) => isActive ? 'on' : ''}>
      <Icon name={icon} size={22} /><span>{label}</span>
    </NavLink>
  )
  return (
    <nav className="appnav" aria-label="Điều hướng mobile">
      {item('/', 'store', 'Trang chủ', true)}
      {item('/doc-quyen', 'tag', 'Độc quyền')}
      <NavLink to="/account" end className={({ isActive }) => 'app-member' + (isActive ? ' on' : '')}>
        <span className="app-member-disc"><Icon name="user" size={21} /></span><span>Hội Cam</span>
      </NavLink>
      {item('/danh-muc', 'list', 'Danh mục')}
      {item('/thong-bao', 'bell', 'Thông báo')}
    </nav>
  )
}
