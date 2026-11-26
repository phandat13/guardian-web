import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api, money } from '../api/client'
import { useApp } from '../context/AppContext'
import ProductArt from '../components/ProductArt'
import StockBadge from '../components/StockBadge'
import { putInRoutine } from '../routineDraft'

/**
 * Trợ lý tư vấn Guardian (rule-based, "dạng có khung" năm 1).
 * 3 câu hỏi (loại da · vấn đề da · ngân sách) -> tối đa 3 gợi ý kèm lý do, lưu ý, tồn kho tại cửa hàng đã chọn.
 * Sau đó xử lý 5 tình huống phân vân trong tài liệu: hợp da không, A hay B, rẻ hơn, dùng chung, dung tích nào lợi.
 */

const SKIN_HINT = {
  SENSITIVE: 'Dễ đỏ, châm chích khi đổi sản phẩm',
  DRY: 'Căng, bong nhẹ sau khi rửa mặt',
  OILY: 'Bóng dầu nhiều, lỗ chân lông to',
  COMBINATION: 'Dầu vùng chữ T, khô hai bên má',
  NORMAL: 'Ít vấn đề, cân bằng',
  UNKNOWN: 'Gợi ý chung, nên soi da tại Skin Lab',
}
const MAX_SCORE = 8 // hợp loại da 3 + khớp vấn đề da 4 + còn hàng 1 (xem AdvisorService)
const DAILY_ML = { CLEANSER: 4, SERUM: 1, MOISTURIZER: 2, SUNSCREEN: 1.2, BODY: 4 } // ước tính để so dung tích

// Hiểu câu gõ tự do đơn giản: "da dầu, hay nổi mụn, dưới 300k"
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replaceAll('đ', 'd')
const SKIN_WORDS = [['nhay cam', 'SENSITIVE'], ['hon hop', 'COMBINATION'], ['da dau', 'OILY'], ['nhon', 'OILY'], ['da kho', 'DRY'], ['thuong', 'NORMAL'], ['khong biet', 'UNKNOWN']]
const CONCERN_WORDS = [['kich ung', 'IRRITATION'], ['do rat', 'IRRITATION'], ['kho cang', 'TIGHT_DRY'], ['thieu am', 'TIGHT_DRY'], ['dau thua', 'EXCESS_OIL'], ['bong dau', 'EXCESS_OIL'], ['tham', 'POST_ACNE_MARK'], ['mun', 'ACNE_PRONE'], ['san', 'ROUGH_TEXTURE'], ['lo chan long', 'ROUGH_TEXTURE']]
function parseFree(text) {
  const t = fold(text)
  const skin = SKIN_WORDS.find(([w]) => t.includes(w))?.[1]
  const concern = CONCERN_WORDS.find(([w]) => t.includes(w))?.[1]
  let budget
  const m = t.match(/(\d+[.,]?\d*)\s*(k|nghin|ngan|tr|trieu|000)?/)
  if (m) {
    const n = parseFloat(m[1].replace(',', '.'))
    budget = m[2]?.startsWith('tr') ? n * 1_000_000 : m[2] === '000' ? n * 1000 : n < 10000 ? n * 1000 : n
  }
  return { skin, concern, budget }
}

export default function Advice() {
  const { meta, storeId, store, addToCart, toast } = useApp()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const category = params.get('category') || 'CLEANSER'
  const period = params.get('period') // đến từ màn Routine
  const [answers, setAnswers] = useState({}) // {skin:{code,name}, concern, budget}
  const [step, setStep] = useState(0)
  const [result, setResult] = useState(null)
  const [thread, setThread] = useState([]) // hỏi đáp sau khi có kết quả
  const [typing, setTyping] = useState(false)
  const [picked, setPicked] = useState([]) // id sản phẩm chọn để so sánh
  const [free, setFree] = useState('')
  const [error, setError] = useState(null)
  const endRef = useRef(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [step, result, thread, typing])
  useEffect(() => { reset() }, [category]) // đổi nhóm sản phẩm -> tư vấn lại

  if (!meta) return <p className="loading">Đang tải…</p>
  const catName = meta.categories.find((c) => c.code === category)?.name || ''

  const questions = [
    { key: 'skin', prompt: 'Chào bạn! Mình là trợ lý Guardian. Trước tiên, bạn tự mô tả làn da của mình thế nào?',
      options: [...meta.skinTypes, { code: 'UNKNOWN', name: 'Chưa xác định' }].map((o) => ({ ...o, hint: SKIN_HINT[o.code] })) },
    { key: 'concern', prompt: 'Bạn đang muốn ưu tiên cải thiện điều gì nhất?',
      options: [...meta.concerns, { code: '', name: 'Không có / chưa chắc' }] },
    { key: 'budget', prompt: `Ngân sách tối đa cho một sản phẩm ${catName.toLowerCase()} là bao nhiêu?`,
      options: meta.budgets.map((b) => ({ code: b, name: 'Dưới ' + money(b) })) },
  ]

  function reset() {
    setAnswers({}); setStep(0); setResult(null); setThread([]); setPicked([]); setError(null)
  }

  async function recommend(a, budgetOverride) {
    return api('/api/advisor/recommend', {
      method: 'POST',
      body: { skinType: a.skin.code, concern: a.concern.code || null, budget: budgetOverride ?? a.budget.code, category, storeId },
    })
  }

  async function finish(a) {
    setStep(3); setTyping(true); setError(null)
    try {
      const [r] = await Promise.all([recommend(a), new Promise((ok) => setTimeout(ok, 700))])
      setResult(r); setPicked(r.items.slice(0, 2).map((x) => x.product.id))
    } catch (e) { setError(e.message) } finally { setTyping(false) }
  }

  function answer(opt) {
    const next = { ...answers, [questions[step].key]: opt }
    setAnswers(next)
    if (step < 2) setStep(step + 1)
    else finish(next)
  }

  function submitFree(e) {
    e.preventDefault()
    if (!free.trim()) return
    const p = parseFree(free)
    const next = { ...answers }
    if (p.skin) next.skin = questions[0].options.find((o) => o.code === p.skin)
    if (p.concern) next.concern = meta.concerns.find((o) => o.code === p.concern)
    if (p.budget) next.budget = { code: Math.round(p.budget), name: 'Dưới ' + money(Math.round(p.budget)) }
    if (!next.concern && next.skin && next.budget) next.concern = { code: '', name: 'Không có / chưa chắc' }
    setFree('')
    setAnswers(next)
    const nextStep = !next.skin ? 0 : !next.concern ? 1 : !next.budget ? 2 : 3
    if (nextStep === 3) finish(next)
    else {
      setStep(nextStep)
      if (!p.skin && !p.concern && !p.budget) toast('Mình chưa hiểu – bạn chọn nhanh bên dưới nhé')
    }
  }

  async function add(p) {
    try { await addToCart(p.id); toast('Đã thêm ' + p.name + ' vào giỏ') } catch (e) { toast(e.message) }
  }
  function toRoutine(p) { putInRoutine(p, period); toast('Đã thêm vào routine'); nav('/routine') }
  function togglePick(id) {
    setPicked((cur) => cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(-2))
  }

  // ---------- 5 tình huống phân vân ----------
  const items = result?.items || []
  const say = (me, bot) => setThread((t) => [...t, { me, bot }])

  async function askFit() {
    const top = items[0]
    say('Món phù hợp nhất có thực sự hợp da tôi không?', <FitAnswer r={top} answers={answers} />)
  }
  async function askCompare() {
    const [a, b] = picked.length === 2 ? picked : items.slice(0, 2).map((x) => x.product.id)
    setTyping(true)
    try {
      const c = await api('/api/advisor/compare', {
        method: 'POST',
        body: { productA: a, productB: b, skinType: answers.skin.code === 'UNKNOWN' ? null : answers.skin.code, concern: answers.concern.code || null },
      })
      say('Nên chọn A hay B?', <CompareAnswer c={c} />)
    } catch (e) { toast(e.message) } finally { setTyping(false) }
  }
  async function askCheaper() {
    const cheapest = Math.min(...items.map((x) => x.product.price))
    setTyping(true)
    try {
      const r = await recommend(answers, cheapest - 1)
      say('Có lựa chọn nào rẻ hơn không?', r.items.length
        ? <><p>Có {r.items.length} lựa chọn dưới {money(cheapest)} vẫn khớp loại da của bạn:</p>
            <div className="mini-list">{r.items.map((x) => <MiniProduct key={x.product.id} r={x} onAdd={add} onOpen={() => nav('/products/' + x.product.id)} />)}</div></>
        : <p>Hiện chưa có sản phẩm {catName.toLowerCase()} nào rẻ hơn {money(cheapest)} mà vẫn khớp loại da của bạn. Bạn có thể bỏ bớt tiêu chí vấn đề da để có thêm lựa chọn.</p>)
    } catch (e) { toast(e.message) } finally { setTyping(false) }
  }
  function askSize() {
    const perDay = DAILY_ML[category] || 2
    const rows = [...items].sort((a, b) => a.product.price / a.product.volumeMl - b.product.price / b.product.volumeMl)
    say('Nên mua dung tích nào để tiết kiệm hơn?', <>
      <p>So theo giá mỗi ml và số ngày dùng ước tính ({perDay} ml/ngày – bạn có thể chỉnh ở màn Nhắc mua lại):</p>
      <table className="compare"><thead><tr><th>Sản phẩm</th><th>Dung tích</th><th>Giá / ml</th><th>Dùng khoảng</th><th>Giá / ngày</th></tr></thead>
        <tbody>{rows.map((x, i) => {
          const p = x.product, days = Math.floor(p.volumeMl / perDay)
          return <tr key={p.id} className={i === 0 ? 'win' : ''}><td>{p.brand} {p.name}</td><td>{p.volumeLabel}</td>
            <td>{money(Math.round(p.price / p.volumeMl))}</td><td>{days} ngày</td><td>{money(Math.round(p.price / Math.max(days, 1)))}</td></tr>
        })}</tbody></table>
      <p className="small">Dòng tô xanh là lựa chọn tiết kiệm nhất theo giá/ml.</p></>)
  }
  function askCombine() {
    say('Tôi dùng chung với sản phẩm đang có được không?', <>
      <p>Câu này cần đối chiếu thành phần cụ thể của cả hai sản phẩm nên mình không tự kết luận, để tránh tư vấn sai.</p>
      <ul className="list-plain">
        <li>Tránh dùng cùng lúc nhiều sản phẩm có acid (AHA/BHA) hoặc retinol nếu da đang nhạy cảm.</li>
        <li>Đọc phần cảnh báo trên nhãn của từng sản phẩm.</li>
      </ul>
      <p><b>Mình chuyển câu hỏi này cho dược sĩ</b> tại {store?.name} hoặc qua chat hỗ trợ 1800 xxxx (mẫu).</p></>)
  }

  const QUICK = [
    ['Món số 1 có hợp da tôi không?', askFit],
    [picked.length === 2 ? 'So sánh 2 món đã chọn' : 'Nên chọn A hay B?', askCompare],
    ['Có lựa chọn rẻ hơn không?', askCheaper],
    ['Dùng chung với món đang dùng được không?', askCombine],
    ['Nên mua dung tích nào cho lợi?', askSize],
  ]

  const progress = Math.min(step, 3)

  return (
    <>
      <div className="crumb">Tư vấn / Trợ lý chọn sản phẩm</div>
      <div className="advisor-head">
        <div>
          <h1 className="title">Trợ lý tư vấn Guardian</h1>
          <p className="muted">Trả lời 3 câu hỏi, nhận tối đa 3 gợi ý kèm lý do, giá và cửa hàng còn hàng.</p>
        </div>
        <div className="chips" role="tablist" aria-label="Nhóm sản phẩm">
          {meta.categories.map((c) => (
            <button key={c.code} role="tab" aria-selected={c.code === category}
              className={'chip ' + (c.code === category ? 'picked' : '')}
              onClick={() => setParams(period ? { category: c.code, period } : { category: c.code })}>{c.name}</button>
          ))}
        </div>
      </div>

      <div className="advisor">
        <section className="chat">
          <header className="chat-head">
            <span className="avatar big">G</span>
            <div>
              <b>Trợ lý Guardian</b>
              <small><i className="dot" /> Chỉ gợi ý sản phẩm Guardian đang bán</small>
            </div>
            <button className="textbtn" onClick={reset}>Làm lại</button>
          </header>
          <div className="progress" aria-label={`Bước ${progress}/3`}><span style={{ width: (progress / 3) * 100 + '%' }} /></div>

          <div className="chat-body" aria-live="polite">
            {questions.slice(0, Math.min(step, 2) + 1).map((q, i) => (
              <div key={q.key}>
                <Bot>{q.prompt}</Bot>
                {answers[q.key] && (i < step) && (
                  <div className="me"><span>{answers[q.key].name}</span>
                    <button className="edit" onClick={() => { setStep(i); setResult(null); setThread([]) }}>Sửa</button></div>
                )}
              </div>
            ))}

            {step < 3 && (
              <div className={'answers ' + (step === 0 ? 'cards' : '')}>
                {questions[step].options.map((o) => (
                  <button key={String(o.code)} className={'answer ' + (answers[questions[step].key]?.code === o.code ? 'sel' : '')} onClick={() => answer(o)}>
                    <b>{o.name}</b>{o.hint && <small>{o.hint}</small>}
                  </button>
                ))}
              </div>
            )}

            {step === 3 && result && (
              <>
                <Bot>
                  {result.items.length
                    ? <>Dựa trên <b>{result.summary}</b>, đây là {result.items.length} lựa chọn {catName.toLowerCase()} phù hợp nhất. Tồn kho tính tại <b>{store?.name}</b>.</>
                    : <>Mình chưa tìm thấy sản phẩm khớp với <b>{result.summary}</b>. Bạn thử tăng ngân sách hoặc chọn "Không có / chưa chắc" ở câu 2 nhé.</>}
                </Bot>
                <div className="recos">
                  {result.items.map((r, i) => (
                    <Reco key={r.product.id} r={r} rank={i} picked={picked.includes(r.product.id)}
                      onPick={() => togglePick(r.product.id)} onAdd={() => add(r.product)}
                      onRoutine={() => toRoutine(r.product)} onOpen={() => nav('/products/' + r.product.id)} />
                  ))}
                </div>
                {result.items.length > 0 && <Bot>Bạn còn phân vân điều gì? Chọn một câu hỏi bên dưới.</Bot>}
              </>
            )}

            {thread.map((t, i) => (
              <div key={i}>
                <div className="me"><span>{t.me}</span></div>
                <Bot>{t.bot}</Bot>
              </div>
            ))}

            {typing && <div className="bot"><span className="avatar">G</span><div className="bubble typing"><i /><i /><i /></div></div>}
            {error && <p className="err">{error}</p>}
            <div ref={endRef} />
          </div>

          {step === 3 && items.length > 0 && (
            <div className="quick">
              {QUICK.map(([label, fn]) => <button key={label} className="chip" disabled={typing} onClick={fn}>{label}</button>)}
            </div>
          )}

          <form className="composer" onSubmit={submitFree}>
            <input value={free} onChange={(e) => setFree(e.target.value)}
              placeholder='Hoặc gõ tự do, ví dụ: "da dầu, hay nổi mụn, dưới 300k"' aria-label="Nhập câu hỏi" />
            <button className="primary" disabled={!free.trim()}>Gửi</button>
          </form>
        </section>

        <aside className="advisor-side">
          <div className="box">
            <h3>Hồ sơ tư vấn</h3>
            <dl className="profile">
              <dt>Nhóm sản phẩm</dt><dd>{catName}</dd>
              {questions.map((q, i) => (
                <div key={q.key}>
                  <dt>{['Loại da', 'Ưu tiên', 'Ngân sách'][i]}</dt>
                  <dd>{answers[q.key]?.name || <span className="muted">Chưa trả lời</span>}
                    {answers[q.key] && <button className="textbtn" onClick={() => { setStep(i); setResult(null); setThread([]) }}> · Sửa</button>}</dd>
                </div>
              ))}
              <dt>Cửa hàng nhận</dt><dd>{store?.name} <button className="textbtn" onClick={() => nav('/stores?from=home')}>· Đổi</button></dd>
            </dl>
          </div>
          <div className="box">
            <h3>Trợ lý làm gì?</h3>
            <ul className="list-plain small">
              <li>Đối chiếu loại da, vấn đề da và ngân sách với nhãn sản phẩm đã kiểm duyệt.</li>
              <li>Giá và tồn kho lấy trực tiếp từ hệ thống, không ước đoán.</li>
              <li>Không đưa ra tuyên bố điều trị. Kích ứng nặng, dị ứng → chuyển dược sĩ.</li>
            </ul>
          </div>
          {period && <div className="box"><p className="small">Đang chọn sản phẩm cho routine buổi <b>{period === 'MORNING' ? 'sáng' : 'tối'}</b>.</p></div>}
        </aside>
      </div>
    </>
  )
}

function Bot({ children }) {
  return <div className="bot"><span className="avatar">G</span><div className="bubble">{children}</div></div>
}

function Reco({ r, rank, picked, onPick, onAdd, onRoutine, onOpen }) {
  const p = r.product
  const pct = Math.round((r.score / MAX_SCORE) * 100)
  return (
    <article className={'reco ' + (rank === 0 ? 'best' : '')}>
      <span className="rank">{rank === 0 ? 'Phù hợp nhất' : 'Lựa chọn ' + (rank + 1)}</span>
      <button className="reco-art" onClick={onOpen} aria-label={'Xem ' + p.name}><ProductArt p={p} /></button>
      <div className="reco-main">
        <span className="brand">{p.brand.toUpperCase()}</span>
        <button className="reco-name" onClick={onOpen}>{p.name}</button>
        <div className="row"><span className="price">{money(p.price)}</span>
          <span className="small">{p.volumeLabel} · {money(Math.round(p.price / p.volumeMl))}/ml</span> <StockBadge stock={p.stock} /></div>
        <div className="match"><span className="bar"><i style={{ width: pct + '%' }} /></span><small>Độ phù hợp {pct}%</small></div>
        <ul className="why">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
        {r.cautions.length > 0 && <ul className="warn">{r.cautions.map((x) => <li key={x}>{x}</li>)}</ul>}
        <div className="ctas">
          <button className="primary" onClick={onAdd}>Thêm vào giỏ</button>
          <button className="secondary" onClick={onRoutine}>Chọn cho routine</button>
          <label className="radio small"><input type="checkbox" checked={picked} onChange={onPick} /> So sánh</label>
        </div>
      </div>
    </article>
  )
}

function MiniProduct({ r, onAdd, onOpen }) {
  const p = r.product
  return (
    <div className="mini-item">
      <button className="textbtn" onClick={onOpen}>{p.brand} {p.name}</button>
      <span className="small">{p.volumeLabel} · {money(p.price)}</span> <StockBadge stock={p.stock} />
      <button className="secondary" onClick={() => onAdd(p)}>Thêm</button>
    </div>
  )
}

function FitAnswer({ r, answers }) {
  const p = r.product
  const skinOk = answers.skin.code === 'UNKNOWN' ? null : p.skinTypes.some((s) => s.code === answers.skin.code)
  const concernOk = !answers.concern.code ? null : p.concerns.some((c) => c.code === answers.concern.code)
  return (
    <>
      <p><b>{p.brand} {p.name}</b> theo nhãn sản phẩm:</p>
      <ul className="checks">
        <li className={skinOk === false ? 'no' : skinOk ? 'yes' : 'na'}>Loại da: ghi phù hợp {p.skinTypes.map((s) => s.name.toLowerCase()).join(', ')}
          {skinOk === null && ' (bạn chưa xác định loại da)'}</li>
        <li className={concernOk === false ? 'no' : concernOk ? 'yes' : 'na'}>Vấn đề da: {p.concerns.map((c) => c.name).join(', ')}
          {concernOk === false && ` – chưa có nhãn “${answers.concern.name}”`}</li>
        <li className={p.stock?.available ? 'yes' : 'no'}>Tại {p.stock?.storeName}: {p.stock?.label}</li>
      </ul>
      {r.cautions.length > 0 && <p className="small">Lưu ý: {r.cautions.join('; ')}.</p>}
      <p className="small">Muốn chắc hơn, bạn có thể soi da miễn phí tại Skin Lab hoặc hỏi dược sĩ tại cửa hàng.</p>
    </>
  )
}

function CompareAnswer({ c }) {
  return (
    <>
      <table className="compare">
        <thead><tr><th>Tiêu chí</th><th>A · {c.a.name}</th><th>B · {c.b.name}</th></tr></thead>
        <tbody>{c.rows.map((row) => (
          <tr key={row.criterion}><td>{row.criterion}</td>
            <td className={row.better === 'A' ? 'win' : ''}>{row.a}</td>
            <td className={row.better === 'B' ? 'win' : ''}>{row.b}</td></tr>
        ))}</tbody>
      </table>
      <p><b>{c.verdict}</b></p>
    </>
  )
}
