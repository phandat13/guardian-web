import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, fmtDateTime, mapUrl, money, qs } from '../api/client'
import AccountNav from '../components/AccountNav'
import Crumbs from '../components/Crumbs'
import Icon from '../components/Icon'
import ProductArt from '../components/ProductArt'

const STEP_ICON = { RECEIVED: 'check', PREPARING: 'bag', READY_FOR_PICKUP: 'store', SHIPPING: 'truck', COMPLETED: 'check', CANCELLED: 'x' }
const GUIDE = {
  RECEIVED: 'Guardian đã tiếp nhận đơn của bạn',
  PREPARING: 'Cửa hàng đang chuẩn bị sản phẩm',
  READY_FOR_PICKUP: 'Đơn đã sẵn sàng, bạn có thể đến nhận',
  SHIPPING: 'Đơn đang trên đường giao đến bạn',
  COMPLETED: 'Bạn đã nhận hàng',
  CANCELLED: 'Đơn đã bị hủy',
}
const LABEL = {
  RECEIVED: 'Đã tiếp nhận đơn', PREPARING: 'Đang chuẩn bị hàng', READY_FOR_PICKUP: 'Sẵn sàng nhận',
  SHIPPING: 'Đang giao hàng', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy',
}
const PAYMENT = { PAY_AT_STORE: 'Trả tại quầy khi nhận', COD: 'Thanh toán khi nhận hàng (COD)', ONLINE_MOCK: 'Online (mô phỏng)' }

export default function Order() {
  const { code } = useParams()
  const [params] = useSearchParams()
  const phone = params.get('phone') || ''
  const nav = useNavigate()
  const [o, setO] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const url = `/api/orders/${encodeURIComponent(code)}`
  const load = useCallback(() => api(url + qs({ phone })).then((r) => { setO(r); setError(null) }).catch((e) => setError(e.message)), [url, phone])

  useEffect(() => {
    load()
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
  }, [load])

  async function act(path, body) {
    setBusy(true)
    try {
      setO(await api(url + path, { method: 'POST', body })); setError(null)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  const cancel = () => window.confirm('Hủy đơn hàng này?') && act('/cancel' + qs({ phone }))

  if (!o) {
    return <div className="wrap empty">{error ? <><h2>{error}</h2><button className="btn orange" onClick={() => nav('/account/orders')}>Tra cứu lại</button></> : <p className="loading">Đang tải đơn hàng…</p>}</div>
  }

  const pickup = o.deliveryMode === 'PICKUP'
  const cancelled = o.status === 'CANCELLED'
  const flow = pickup ? ['RECEIVED', 'PREPARING', 'READY_FOR_PICKUP', 'COMPLETED', 'CANCELLED'] : ['RECEIVED', 'PREPARING', 'SHIPPING', 'COMPLETED', 'CANCELLED']
  const reached = Object.fromEntries(o.timeline.filter((s) => s.done || s.current).map((s) => [s.status, s]))
  const count = o.items.reduce((s, i) => s + i.quantity, 0)

  return (
    <div className="wrap">
      <Crumbs items={[['Tài khoản', '/account'], ['Đơn hàng', '/account/orders'], ['Chi tiết đơn']]} />
      <div className="account">
        <AccountNav />
        <div>
          <h1 className="page-title"><button className="iconbtn" aria-label="Quay lại" onClick={() => nav('/account/orders')}><Icon name="left" /></button> Chi tiết đơn hàng</h1>
          {error && <p className="err">{error}</p>}

          <div className="card">
            <ol className="stepper">
              {flow.map((s) => {
                const step = reached[s]
                const current = o.status === s
                const done = !!step && !current
                const on = current || (done && s !== 'CANCELLED')
                return (
                  <li key={s} className={(on ? 'on ' : '') + (current ? 'current ' : '') + (cancelled && s === 'CANCELLED' ? 'bad' : '')}>
                    <span className="dot"><Icon name={done ? 'check' : STEP_ICON[s]} size={20} /></span>
                    <b>{LABEL[s]}</b>
                    {current && <em>Trạng thái hiện tại</em>}
                    {step?.at && <small>{fmtDateTime(step.at)}</small>}
                  </li>
                )
              })}
            </ol>

            {pickup && !cancelled && o.status !== 'COMPLETED' && (
              <div className="notice"><Icon name="warn" /> Chỉ đến cửa hàng khi đơn chuyển sang “Sẵn sàng nhận”.</div>
            )}
            {o.notification && <div className="notice strong"><Icon name="info" /> {o.notification}</div>}
            {o.pickupCode && (
              <div className="pickup-code">
                <span>Mã nhận hàng</span><b>{o.pickupCode}</b>
                <small>Giữ hàng đến {fmtDateTime(o.holdUntil)}. Người nhận hộ chỉ cần đọc mã này{o.pickupPersonName ? ` (đã đăng ký: ${o.pickupPersonName})` : ''}.</small>
              </div>
            )}

            <div className={o.issue ? 'status-help two' : 'status-help'}>
              <div className="guide">
                <h3><Icon name="info" /> Ý nghĩa trạng thái</h3>
                <table><tbody>
                  {flow.map((s) => <tr key={s}><th><Icon name={STEP_ICON[s]} size={16} /> {LABEL[s]}</th><td>{GUIDE[s]}</td></tr>)}
                </tbody></table>
              </div>
              {o.issue && <StockIssue o={o} busy={busy} resolve={(body) => act('/resolve' + qs({ phone }), body)} />}
            </div>
          </div>

          <div className="order-grid">
            <div>
              <div className="card">
                <h3>Thông tin đơn hàng</h3>
                <div className="order-info">
                  <div><small>Mã đơn</small><b>{o.code}</b></div>
                  <div><small>Ngày đặt</small><b>{fmtDateTime(o.createdAt)}</b></div>
                  <div><small>Trạng thái</small><span className="status-pill">{o.statusLabel}</span></div>
                </div>
                <div className="pickup-store">
                  <Icon name={pickup ? 'pin' : 'truck'} size={22} />
                  <div>
                    <small>{pickup ? 'Cửa hàng nhận' : 'Giao đến'}</small>
                    <b>{pickup ? 'Guardian ' + o.store.name : o.address}</b>
                    <span>{pickup ? o.store.address : ''}</span>
                    <span>{o.recipientName} · {o.phoneMasked} · {PAYMENT[o.paymentMethod]}</span>
                  </div>
                  {pickup && <a className="btn ghost small" href={mapUrl(o.store)} target="_blank" rel="noreferrer">Xem bản đồ</a>}
                </div>
                <h4>Sản phẩm ({count})</h4>
                {o.items.map((i) => (
                  <div key={i.productId} className="line compact">
                    <span className="thumb"><ProductArt p={{ ...i, name: i.productName }} /></span>
                    <div className="line-info"><span>{i.productName} {i.volumeLabel}</span><small>SKU: {i.sku} · SL: {i.quantity}</small></div>
                    <div className="right"><b>{money(i.lineTotal)}</b><small>{money(i.unitPrice)} × {i.quantity}</small></div>
                  </div>
                ))}
              </div>
              <p className="tiny">{o.safetyNotice}</p>
            </div>
            <div>
              <div className="card summary">
                <h3>Tóm tắt thanh toán</h3>
                <p><span>Tạm tính ({count} sản phẩm)</span><b>{money(o.subtotal)}</b></p>
                <p><span>Giảm giá {o.voucherCode}</span><b>{o.discount ? '-' + money(o.discount) : money(0)}</b></p>
                <p><span>Phí vận chuyển</span><b>{o.fee ? money(o.fee) : 'Miễn phí'}</b></p>
                <p className="total"><span>Tổng cộng</span><b>{money(o.total)}</b></p>
                <small>{o.paid ? 'Đã thanh toán (mô phỏng)' : 'Chưa thanh toán'}</small>
              </div>
              {o.nextActions.length > 0 && (
                <div className="card demo">
                  <h3>Mô phỏng nhân viên (demo)</h3>
                  {o.nextActions.includes('ADVANCE_DEMO') && <button className="btn ghost block" disabled={busy || !!o.issue} onClick={() => act('/advance')}>Chuyển bước tiếp theo</button>}
                  {o.nextActions.includes('SHORTAGE_DEMO') && <button className="btn ghost block" disabled={busy} onClick={() => act('/shortage')}>Báo hết hàng khi đang soạn</button>}
                  {o.nextActions.includes('CANCEL') && <button className="textbtn" disabled={busy} onClick={cancel}>Hủy đơn</button>}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Hết hàng trong lúc soạn: khách chọn một trong ba phương án trước khi cửa hàng làm tiếp. */
function StockIssue({ o, busy, resolve }) {
  const [mode, setMode] = useState(null)
  const [address, setAddress] = useState('')
  const options = [
    ['store', 'pin', 'Đổi cửa hàng nhận'],
    ['item', 'box', 'Đổi sản phẩm khác'],
    ['delivery', 'truck', 'Chuyển giao tận nơi'],
  ]
  return (
    <div className="issue">
      <h3><Icon name="warn" /> Hết hàng trong lúc chuẩn bị</h3>
      <p><b>{o.issue.productName}</b> vừa hết tại Guardian {o.store.name}. Đơn tạm dừng cho đến khi bạn chọn phương án.</p>
      <div className="issue-opts">
        {options.map(([key, icon, label]) => (
          <button key={key} className={mode === key ? 'on' : ''} aria-pressed={mode === key} onClick={() => setMode(key)}><Icon name={icon} size={22} /> {label}</button>
        ))}
      </div>
      {mode === 'store' && (
        <ul className="issue-list">
          {o.issue.otherStores.length === 0 && <li>Không còn cửa hàng nào đủ hàng cho cả đơn. Hãy chọn phương án khác.</li>}
          {o.issue.otherStores.slice(0, 5).map((s) => (
            <li key={s.id}><span><b>Guardian {s.name}</b><small>{s.address}</small></span>
              <button className="btn orange small" disabled={busy} onClick={() => resolve({ action: 'CHANGE_STORE', storeId: s.id })}>Nhận tại đây</button></li>
          ))}
        </ul>
      )}
      {mode === 'item' && (
        <ul className="issue-list">
          {o.issue.alternatives.length === 0 && <li>Chưa có sản phẩm tương tự còn hàng tại cửa hàng này.</li>}
          {o.issue.alternatives.map((p) => (
            <li key={p.id}><span className="thumb"><ProductArt p={p} /></span><span><b>{p.brand} {p.name} {p.volumeLabel}</b><small>{money(p.price)} · tổng đơn sẽ được tính lại</small></span>
              <button className="btn orange small" disabled={busy} onClick={() => resolve({ action: 'REPLACE_ITEM', newProductId: p.id })}>Đổi sang món này</button></li>
          ))}
        </ul>
      )}
      {mode === 'delivery' && (
        <form className="issue-form" onSubmit={(e) => { e.preventDefault(); resolve({ action: 'DELIVERY', address }) }}>
          <input required placeholder="Địa chỉ giao hàng" aria-label="Địa chỉ giao hàng" value={address} onChange={(e) => setAddress(e.target.value)} />
          <button className="btn orange" disabled={busy || !address.trim()}>Xác nhận giao tận nơi</button>
        </form>
      )}
    </div>
  )
}
