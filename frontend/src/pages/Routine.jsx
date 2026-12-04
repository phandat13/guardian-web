import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'
import { loadDraft, saveDraft } from '../routineDraft'

export default function Routine() {
  const { customer, requireLogin, toast } = useApp()
  const nav = useNavigate()
  const [period, setPeriod] = useState('MORNING')
  const [template, setTemplate] = useState(null)
  const [draft, setDraft] = useState(loadDraft)
  const [saved, setSaved] = useState(false)

  // Lấy khung routine; nếu đã đăng nhập và có routine trên server -> dùng bản server
  useEffect(() => {
    let alive = true
    api('/api/routine').then(async (r) => {
      const next = { MORNING: {}, EVENING: {} }
      if (r.saved) {
        for (const step of [...r.morning, ...r.evening]) {
          if (step.product) next[step.period][step.category] = step.product
        }
      } else {
        const previous = loadDraft()
        await Promise.all(Object.entries(previous).flatMap(([phase, steps]) => Object.entries(steps).map(async ([category, product]) => {
          try {
            const detail = await api('/api/products/' + product.id)
            next[phase][category] = detail.product
          } catch (e) {
            if (e.status !== 404) next[phase][category] = product
          }
        })))
      }
      if (!alive) return
      setDraft(next)
      saveDraft(next)
      setSaved(r.saved)
      setTemplate(r)
    }).catch((e) => { if (alive) toast(e.message) })
    return () => { alive = false }
  }, [customer, toast])

  if (!template) return <p className="loading">Đang tải…</p>
  const steps = period === 'MORNING' ? template.morning : template.evening

  function removeStep(cat) {
    const d = { ...draft, [period]: { ...draft[period] } }
    delete d[period][cat]
    setDraft(d); saveDraft(d); setSaved(false)
  }

  function save() {
    requireLogin(async () => {
      const body = { steps: [] }
      ;['MORNING', 'EVENING'].forEach((p) =>
        Object.values(draft[p]).forEach((prod) => body.steps.push({ period: p, category: prod.category, productId: prod.id })))
      try {
        await api('/api/routine', { method: 'PUT', body })
        setSaved(true); toast('Đã lưu routine vào tài khoản Hội Cam')
      } catch (e) { toast(e.message) }
    })
  }

  return (
    <div className="wrap">
      <div className="crumbs">Chăm sóc cá nhân / Routine</div>
      <h1 className="page-title">Routine của tôi</h1>
      <div className="two-col">
        <div className="card">
          <div className="chips">
            {[['MORNING', 'Sáng'], ['EVENING', 'Tối']].map(([p, label]) => (
              <button key={p} className={'chip ' + (period === p ? 'on' : '')} onClick={() => setPeriod(p)}>{label}</button>
            ))}
          </div>
          {steps.map((s) => {
            const prod = draft[period][s.category]
            return (
              <div className="step" key={s.category}>
                <b>{s.order} · {s.label}</b><br />
                {prod ? (
                  <>
                    <button className="textbtn" onClick={() => nav('/products/' + prod.id)}>{prod.brand} {prod.name}</button>{' '}
                    <button className="textbtn" onClick={() => removeStep(s.category)}>· Bỏ</button>
                  </>
                ) : <span className="muted">{s.hint}</span>}
                <div>
                  <button className="textbtn" onClick={() => nav(`/advice?category=${s.category}&period=${period}`)}>
                    {prod ? 'Thay sản phẩm' : 'Tìm sản phẩm phù hợp'}
                  </button>
                </div>
              </div>
            )
          })}
          <br />
          <button className="btn orange" onClick={save}>{saved ? 'Đã lưu · Lưu lại' : 'Lưu routine này'}</button>
          {!customer && <p className="small">Lưu routine cần đăng nhập Hội Cam (OTP).</p>}
        </div>
        <div className="card">
          <h2>Tùy chỉnh theo bạn</h2>
          <p>Mỗi bước chọn từ trợ lý tư vấn theo loại da và ngân sách, hoặc giữ sản phẩm bạn đang dùng.</p>
          <button className="btn ghost" onClick={() => nav('/advice')}>Thay bước làm sạch</button>
          <p className="small">Routine chỉ mang tính gợi ý theo nhãn sản phẩm, không thay thế tư vấn y khoa.</p>
        </div>
      </div>
    </div>
  )
}
