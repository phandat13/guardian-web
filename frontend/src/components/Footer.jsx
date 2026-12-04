import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import Icon from './Icon'

export default function Footer() {
  const { toast, openAdvisor } = useApp()
  return (
    <footer className="site-footer">
      <div className="newsletter">
        <div className="wrap newsletter-in">
          <div><b>Đăng ký nhận ưu đãi</b><span>Nhận tin khuyến mãi và cẩm nang làm đẹp (mô phỏng)</span></div>
          <form onSubmit={(e) => { e.preventDefault(); e.target.reset(); toast('Đã ghi nhận đăng ký (mô phỏng, không gửi email)') }}>
            <input type="email" required placeholder="Nhập email của bạn" aria-label="Email" />
            <button className="btn dark">Đăng ký</button>
          </form>
        </div>
      </div>
      <div className="wrap footer-cols">
        <div>
          <span className="logo small">guardian</span>
          <p>Bản mẫu cho đồ án Retail Marketing (RMk Group 7). Không phải website bán hàng chính thức; giá, tồn kho, ưu đãi, OTP và thanh toán đều là giả lập.</p>
          <p><Icon name="phone" size={14} /> Hotline (mẫu): 1900 xxxx</p>
        </div>
        <div>
          <h4>Về chúng tôi</h4>
          <Link to="/stores">Hệ thống cửa hàng</Link>
          <Link to="/cam-nang">Cẩm nang làm đẹp</Link>
          <Link to="/hoi-cam">Hội viên Hội Cam</Link>
          <a href="/nguon-anh.html">Nguồn ảnh</a>
        </div>
        <div>
          <h4>Hỗ trợ khách hàng</h4>
          <Link to="/account/orders">Tra cứu đơn hàng</Link>
          <Link to="/voucher">Cổng voucher</Link>
          <button onClick={() => openAdvisor()}>Trợ lý AI Beauty Advisor</button>
          <Link to="/routine">Routine của tôi</Link>
          <Link to="/refill">Nhắc mua lại</Link>
        </div>
        <div>
          <h4>Chính sách (mẫu)</h4>
          <span>Giao hàng & nhận tại cửa hàng</span>
          <span>Đổi trả trong 30 ngày</span>
          <span>Bảo mật thông tin</span>
          <h4>Thanh toán (giả lập)</h4>
          <div className="paytags"><em>COD</em><em>Tại quầy</em><em>MoMo</em><em>ZaloPay</em><em>VNPAY</em></div>
        </div>
      </div>
    </footer>
  )
}
