import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, fmtDate } from '../api/client'
import { useApp } from '../context/AppContext'

/** Smart Replenishment: ước tính ngày mua lại theo dung tích + nhịp dùng khách tự chỉnh. */
export default function Refill() {
  const { customer, requireLogin, toast } = useApp()
  const [params] = useSearchParams()
  const [products, setProducts] = useState([])
  const [productId, setProductId] = useState(Number(params.get('productId')) || null)
  const [input, setInput] = useState({ doseMl: 2, timesPerDay: 2, leadDays: 3 })
  const [est, setEst] = useState(null)
  const [reminders, setReminders] = useState([])

  useEffect(() => {
    api('/api/products').then((r) => {
      setProducts(r.items)
      if (!productId && r.items.length) setProductId(r.items[0].id)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Đổi sản phẩm -> lấy nhịp dùng gợi ý từ nhãn
  useEffect(() => {
    if (!productId) return
    api('/api/products/' + productId).then((d) =>
      setInput((i) => ({ ...i, doseMl: Number(d.defaultDoseMl), timesPerDay: d.defaultTimesPerDay })))
  }, [productId])

  useEffect(() => {
    if (!productId) return
    api('/api/refill/estimate', { method: 'POST', body: { productId, ...input } }).then(setEst).catch(() => setEst(null))
  }, [productId, input])

  const loadReminders = () => customer && api('/api/refill/reminders').then(setReminders)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadReminders() }, [customer])

  function enable() {
    requireLogin(async () => {
      await api('/api/refill/reminders', { method: 'POST', body: { productId, ...input } })
      toast('Đã bật lịch nhắc')
      api('/api/refill/reminders').then(setReminders)
    })
  }

  async function toggle(r) {
    await api('/api/refill/reminders/' + r.id, { method: 'PATCH', body: { enabled: !r.enabled } })
    loadReminders()
  }
  async function remove(r) {
    await api('/api/refill/reminders/' + r.id, { method: 'DELETE' })
    loadReminders()
  }

  const set = (k) => (e) => setInput({ ...input, [k]: Number(e.target.value) })

  return (
    <div className="wrap">
      <div className="crumbs">Sau mua / Lịch nhắc</div>
      <h1 className="page-title">Khi nào cần mua lại?</h1>
      <div className="two-col">
        <div className="card">
          <label className="field">Sản phẩm
            <select value={productId ?? ''} onChange={(e) => setProductId(Number(e.target.value))}>
              {products.map((p) => <option key={p.id} value={p.id}>{p.brand} {p.name} · {p.volumeLabel}</option>)}
            </select>
          </label>
          <br />
          <div className="field-row">
            <label className="field">Lượng dùng ước tính (ml/lần)
              <select value={input.doseMl} onChange={set('doseMl')}>
                {[0.5, 0.8, 1, 1.2, 1.5, 2, 3, 4].map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
            <label className="field">Số lần dùng mỗi ngày
              <select value={input.timesPerDay} onChange={set('timesPerDay')}>
                {[1, 2, 3].map((v) => <option key={v}>{v}</option>)}
              </select>
            </label>
          </div>
          <br />
          <label className="field">Nhắc trước khi hết
            <select value={input.leadDays} onChange={set('leadDays')}>
              {[1, 3, 7].map((v) => <option key={v} value={v}>{v} ngày</option>)}
            </select>
          </label>
        </div>
        <div className="card">
          {est ? (
            <>
              <h2>Khoảng {est.daysOfUse} ngày sử dụng</h2>
              <p>{est.product.name} · {est.volumeMl} ml. Ước tính từ hôm nay, dự kiến hết khoảng <b>{fmtDate(est.runOutOn)}</b>.<br />
                Ngày nhắc dự kiến <b>{fmtDate(est.remindOn)}</b>.</p>
              <button className="btn orange" onClick={enable}>Bật lịch nhắc</button>
              <p className="small">{est.note} Bạn có thể sửa nhịp dùng hoặc tắt bất cứ lúc nào.</p>
            </>
          ) : <p className="loading">Đang tính…</p>}
        </div>
      </div>

      {customer && reminders.length > 0 && (
        <div className="card" style={{ marginTop: 19 }}>
          <h2>Lịch nhắc của bạn</h2>
          {reminders.map((r) => (
            <div className="step" key={r.id}>
              <b>{r.estimate.product.brand} {r.estimate.product.name}</b>{r.due && <span className="stock LOW_STOCK"> Đến hạn</span>}<br />
              <small>Nhắc ngày {fmtDate(r.estimate.remindOn)} · {r.estimate.doseMl} ml × {r.estimate.timesPerDay} lần/ngày · {r.enabled ? 'Đang bật' : 'Đã tắt'}</small>
              <div>
                <button className="textbtn" onClick={() => toggle(r)}>{r.enabled ? 'Tắt nhắc' : 'Bật lại'}</button>{' · '}
                <button className="textbtn" onClick={() => remove(r)}>Xóa</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
