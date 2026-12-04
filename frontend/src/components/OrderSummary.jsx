import { useState } from 'react'
import { money } from '../api/client'
import { useApp } from '../context/AppContext'

/** Ô "Áp Dụng Giảm Giá" + "Đơn Hàng Của Bạn". Dùng ở giỏ hàng và thanh toán. */
export default function OrderSummary({ children }) {
  const { cart, applyVoucher, removeVoucher, customer, requireLogin, toast } = useApp()
  const [code, setCode] = useState('')

  async function apply(value) {
    try {
      const updated = await applyVoucher(value)
      const info = updated.vouchers.find((v) => v.applied)
      toast(info?.message || 'Đã chọn mã')
      setCode('')
    } catch (e) { toast(e.message) }
  }

  return (
    <>
      <div className="card voucher-apply">
        <h3>Áp Dụng Giảm Giá</h3>
        <form onSubmit={(e) => { e.preventDefault(); if (code.trim()) apply(code) }}>
          <input placeholder="Nhập mã giảm giá" aria-label="Mã giảm giá" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <button className="btn dark">Áp dụng</button>
        </form>
        <ul>
          {cart.vouchers.map((v) => (
            <li key={v.code} className={v.applied ? 'on' : ''}>
              <div><b>{v.title}</b> <em>{v.code}</em><small>{v.message}</small></div>
              {v.applied ? <button className="textbtn" onClick={() => removeVoucher()}>Bỏ</button>
                : v.memberOnly && !customer ? <button className="textbtn" onClick={() => requireLogin()}>Đăng nhập</button>
                : <button className="textbtn" disabled={!v.eligible} onClick={() => apply(v.code)}>Dùng</button>}
            </li>
          ))}
        </ul>
      </div>
      <div className="card summary">
        <h3>Đơn Hàng Của Bạn</h3>
        <p><span>Tạm tính ({cart.itemCount} sản phẩm)</span><b>{money(cart.subtotal)}</b></p>
        <p><span>Giảm giá voucher</span><b>{cart.discount ? '-' + money(cart.discount) : money(0)}</b></p>
        <p><span>Phí vận chuyển</span><b>{cart.fee ? money(cart.fee) : 'Miễn phí'}</b></p>
        <p className="total"><span>Tổng cộng</span><b>{money(cart.total)}</b></p>
        <small>*Đã bao gồm VAT (nếu có). Số liệu minh họa.</small>
        {children}
      </div>
    </>
  )
}
