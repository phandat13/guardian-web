import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import AdvisorWidget from './AdvisorWidget'
import { AppNav } from './AppPreview'
import CompareModal from './CompareModal'
import Footer from './Footer'
import Header from './Header'
import LoginModal from './LoginModal'
import StoreModal from './StoreModal'

function useHashScroll(ready) {
  const { hash, key } = useLocation()
  useEffect(() => {
    if (!ready || !hash) return
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 250)
    return () => clearTimeout(t)
  }, [ready, hash, key])
}

/** Các hộp thoại + thông báo dùng chung cho cả trang thường lẫn trang thanh toán. */
export function Overlays() {
  const { toastMsg } = useApp()
  return (
    <>
      <LoginModal />
      <StoreModal />
      <CompareModal />
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </>
  )
}

export function BootGate({ children }) {
  const { meta, bootError } = useApp()
  if (bootError) {
    return (
      <div className="wrap empty">
        <h2>Chưa kết nối được máy chủ</h2>
        <p>{bootError}</p>
        <p className="muted">Kiểm tra backend đang chạy ở cổng 8080 rồi tải lại trang.</p>
      </div>
    )
  }
  return meta ? children : <p className="loading">Đang tải…</p>
}

export default function Layout() {
  const { meta } = useApp()
  useHashScroll(!!meta)
  return (
    <>
      <Header />
      <main><BootGate><Outlet /></BootGate></main>
      <Footer />
      <AdvisorWidget />
      <AppNav />
      <button className="totop" aria-label="Lên đầu trang" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>↑</button>
      <Overlays />
    </>
  )
}
