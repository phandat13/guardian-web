import { useState } from 'react'
import { Link, Outlet, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import LoginModal from './LoginModal'
import SearchBox from './SearchBox'

export default function Layout() {
  const { cart, customer, toastMsg, requireLogin, bootError } = useApp()
  const nav = useNavigate()
  const [appView, setAppView] = useState(false)

  function toggleView() {
    document.body.classList.toggle('appview')
    setAppView(document.body.classList.contains('appview'))
    window.scrollTo(0, 0)
  }


  return (
    <>
      <div className="notice">
        Retail Project · Prototype · Dữ liệu minh họa ·{' '}
        <button className="modebutton" onClick={toggleView}>{appView ? 'Xem website' : 'Xem giao diện app'}</button>
      </div>
      <header className="head wrap">
        <Link className="logo" to="/" style={{ textDecoration: 'none' }}>guardian</Link>
        <SearchBox />
        <nav>
          <button onClick={() => nav('/stores?from=home')}>⌖ Cửa hàng</button>
          <button onClick={() => (customer ? nav('/account') : requireLogin())}>
            {customer ? 'Hội Cam' : 'Đăng nhập'}
          </button>
          <button onClick={() => nav('/cart')}>Giỏ ({cart?.itemCount ?? 0})</button>
        </nav>
      </header>
      <div className="nav">
        <div className="wrap">
          <button onClick={() => nav('/search')}>Chăm sóc da</button>
          <button onClick={() => nav('/filters')}>Lọc theo làn da</button>
          <button onClick={() => nav('/advice')}>Tư vấn chọn sản phẩm</button>
          <button onClick={() => nav('/routine')}>Routine của tôi</button>
          <button onClick={() => nav('/refill')}>Nhắc mua lại</button>
          <button onClick={() => nav('/account')}>Đơn của tôi</button>
        </div>
      </div>
      <main className="stage wrap">
        {bootError ? (
          <div className="box">
            <h2>Không kết nối được máy chủ</h2>
            <p>{bootError}. Kiểm tra backend Spring Boot đang chạy ở cổng 8080.</p>
          </div>
        ) : (
          <Outlet />
        )}
      </main>
      <footer className="foot">Bản thiết kế đề xuất cho Guardian Việt Nam · Giá, tồn kho, OTP và thanh toán là dữ liệu mô phỏng.</footer>
      <div className="appnav">
        <button onClick={() => nav('/')}>Trang chủ</button>
        <button onClick={() => nav('/search')}>Tìm kiếm</button>
        <button onClick={() => nav('/routine')}>Routine</button>
        <button onClick={() => nav('/cart')}>Giỏ hàng</button>
      </div>
      <LoginModal />
      {toastMsg && <div className="toast">{toastMsg}</div>}
    </>
  )
}
