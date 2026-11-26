import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, fmtDateTime, money, qs } from '../api/client'
import { channelLabel } from '../components/PaymentPicker'

export default function Order() {
  const { code } = useParams()
  const [params] = useSearchParams()
  const phone = params.get('phone') || ''
  const nav = useNavigate()
  const [o, setO] = useState(null)
  const [error, setError] = useState(null)

  const load = useCallback(() => {
    api(`/api/orders/${code}` + qs({ phone })).then(setO).catch((e) => setError(e.message))
  }, [code, phone])
  useEffect(() => { load() }, [load])

  async function act(path) {
    try { setO(await api(`/api/orders/${code}/${path}` + qs({ phone }), { method: 'POST' })) }
    catch (e) { setError(e.message) }
  }

  if (error) return <div className="box"><p>{error}</p></div>
  if (!o) return <p className="loading">Đang tải…</p>
  const pickup = o.deliveryMode === 'PICKUP'
  const ready = o.status === 'READY_FOR_PICKUP'
  const firstItem = o.items[0]

  return (
    <>
      <div className="crumb">Đơn của tôi / {o.code}</div>
      <h1 className="title">{o.statusLabel}</h1>
      <div className="pair">
        <div className="box">
          <h2>{pickup ? 'Nhận tại ' + o.store?.name : 'Giao tận nơi'}</h2>
          <p>{money(o.total)} · {o.paid ? 'Đã thanh toán' + (localStorage.getItem('gdn_pay_' + o.code) ? ' qua ' + channelLabel(localStorage.getItem('gdn_pay_' + o.code)) + ' (mô phỏng)' : '') : pickup ? 'Trả tại quầy khi nhận' : 'Thanh toán khi nhận'}</p>

          <div className="timeline">
            {o.timeline.map((s) => (
              <div key={s.status} className={'step ' + (s.done ? 'done' : 'todo') + (s.current ? ' current' : '')}>
                {s.done ? '✓' : '◷'} <b>{s.label}</b>
                {s.at && <small> · {fmtDateTime(s.at)}</small>}
              </div>
            ))}
          </div>

          {ready && (
            <div className="message">
              Mã nhận hàng <div className="code">{o.pickupCode}</div>
              Giữ đến {fmtDateTime(o.holdUntil)}. Người nhận thay chỉ cần đọc mã này.
            </div>
          )}

          {o.nextActions.includes('ADVANCE_DEMO') && (
            <div className="ctas" style={{ marginTop: 12 }}>
              <button className="secondary" onClick={() => act('advance')}>Mô phỏng cửa hàng chuyển bước tiếp theo</button>
              <button className="textbtn" onClick={() => act('cancel')}>Hủy đơn</button>
            </div>
          )}
          <p className="safety">🔒 {o.safetyNotice}</p>
        </div>

        <div>
          <div className="box">
            <h2>Chi tiết</h2>
            {o.items.map((i) => (
              <div className="line" key={i.productId}><span>{i.quantity} × {i.productName}</span><b>{money(i.lineTotal)}</b></div>
            ))}
            <div className="rule" />
            <div className="line"><span>Giảm giá</span><b>− {money(o.discount)}</b></div>
            <div className="line"><span>Phí</span><b>{money(o.fee)}</b></div>
            <div className="line"><strong>Tổng</strong><strong>{money(o.total)}</strong></div>
            <p className="small">Người nhận: {o.recipientName} · {o.phoneMasked}</p>
          </div>
          {firstItem && (
            <div className="box">
              <h2>Lần mua tiếp theo</h2>
              <p>Tự chọn lịch nhắc theo chai đã mua và cách dùng của bạn.</p>
              <button className="secondary" onClick={() => nav('/refill?productId=' + firstItem.productId)}>Ước tính ngày mua lại</button>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
