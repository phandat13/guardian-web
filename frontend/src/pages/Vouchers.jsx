import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, money } from '../api/client'
import Crumbs from '../components/Crumbs'
import Icon from '../components/Icon'
import { useApp } from '../context/AppContext'
import { photoBg } from '../data/photos'

/** Cổng voucher: xem điều kiện, sao chép mã, áp thẳng vào giỏ. */
export default function Vouchers() {
  const { cart, customer, requireLogin, applyVoucher, toast } = useApp()
  const [list, setList] = useState(null)
  const [busy, setBusy] = useState(null)

  useEffect(() => { api('/api/vouchers').then(setList).catch(() => setList([])) }, [])

  const status = (code) => cart?.vouchers?.find((v) => v.code === code)
  const subtotal = cart?.subtotal || 0

  async function use(v) {
    if (v.memberOnly && !customer) return requireLogin()
    setBusy(v.code)
    try {
      await applyVoucher(v.code)
      toast(`Đã áp mã ${v.code} vào giỏ hàng`)
    } catch (e) { toast(e.message) } finally { setBusy(null) }
  }

  async function copy(code) {
    try { await navigator.clipboard.writeText(code); toast('Đã sao chép mã ' + code) } catch { toast('Mã: ' + code) }
  }

  return (
    <div className="wrap">
      <Crumbs items={[['Cổng voucher']]} />
      <div className="voucher-hero" style={photoBg('voucher')}>
        <div>
          <small>CỔNG VOUCHER</small>
          <h1>Voucher Xtra đến 100K</h1>
          <p>Áp mã ngay vào giỏ hàng. Mỗi đơn dùng 1 mã. Mã Hội Cam dành cho thành viên đã đăng nhập.</p>
        </div>
        <Link to="/cart" className="btn pill"><Icon name="bag" size={16} /> Giỏ hàng · {money(subtotal)}</Link>
      </div>

      {!list && <p className="loading">Đang tải…</p>}
      <div className="voucher-grid">
        {list?.map((v) => {
          const st = status(v.code)
          const applied = st?.applied
          const missing = Math.max(0, v.minSubtotal - subtotal)
          const pct = v.minSubtotal ? Math.min(100, Math.round((subtotal / v.minSubtotal) * 100)) : 100
          return (
            <article key={v.code} className={'ticket' + (v.memberOnly ? ' member' : '') + (applied ? ' applied' : '')}>
              <div className="ticket-left">
                <b>{Math.round(v.discountAmount / 1000)}K</b>
                <small>{v.memberOnly ? 'HỘI CAM' : 'VOUCHER XTRA'}</small>
              </div>
              <div className="ticket-body">
                <h3>{v.title}</h3>
                <p>{v.description}</p>
                <div className="ticket-bar" aria-label={`Đã đạt ${pct}% điều kiện`}><i style={{ width: pct + '%' }} /></div>
                <small className="muted">
                  {applied ? 'Đang áp dụng cho giỏ hàng' : missing > 0 ? `Mua thêm ${money(missing)} để dùng` : 'Giỏ hàng đã đủ điều kiện'}
                  {v.memberOnly && !customer && ' · cần đăng nhập Hội Cam'}
                </small>
                <div className="ticket-acts">
                  <button className="code" onClick={() => copy(v.code)} title="Sao chép mã">{v.code} <Icon name="box" size={13} /></button>
                  {applied
                    ? <span className="stock IN_STOCK">Đã áp dụng</span>
                    : <button className="btn orange small pill" disabled={busy === v.code} onClick={() => use(v)}>
                        {v.memberOnly && !customer ? 'Đăng nhập để dùng' : 'Dùng ngay'}
                      </button>}
                </div>
              </div>
            </article>
          )
        })}
      </div>
      <p className="tiny">Voucher là dữ liệu mẫu cho bản prototype. Điều kiện tính trên tạm tính của giỏ hàng.</p>
    </div>
  )
}
