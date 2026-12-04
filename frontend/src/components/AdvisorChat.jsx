import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, money, qs } from '../api/client'
import { useApp } from '../context/AppContext'
import { putInRoutine } from '../routineDraft'
import { parseFree, questions, SKIN_GROUPS } from './advisorData'
import Icon from './Icon'
import ProductArt from './ProductArt'
import StockBadge from './StockBadge'

/**
 * Trợ lý AI Guardian (rule-based, dạng có khung). Không cần đăng nhập.
 * 7 câu hỏi -> tối đa 3 gợi ý -> 5 tình huống phân vân.
 * context = sản phẩm đang xem (nếu mở từ trang sản phẩm).
 */
export default function AdvisorChat({ context, routine, category }) {
  const { meta, storeId, store, quickAdd, setCompare, setStorePicker, toast } = useApp()
  const nav = useNavigate()
  const list = useMemo(() => questions(meta), [meta])
  // Đến từ một bước routine: nhóm sản phẩm đã biết sẵn nên không hỏi lại
  const initial = () => {
    const c = category && meta.departments.flatMap((d) => d.categories).find((x) => x.code === category)
    return c ? { groups: [{ id: c.code, label: c.name, value: c.code }] } : {}
  }
  const [answers, setAnswers] = useState(initial)
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState([]) // lựa chọn đang tick của câu nhiều đáp án
  const [refName, setRefName] = useState(null) // null | '' = đang chờ nhập tên
  const [refHits, setRefHits] = useState([])
  const [reference, setReference] = useState(null) // sản phẩm khách đang dùng
  const [result, setResult] = useState(null)
  const [thread, setThread] = useState([])
  const [busy, setBusy] = useState(false)
  const [free, setFree] = useState('')
  const body = useRef(null)
  const total = list.length
  const done = step >= total

  useEffect(() => {
    const el = body.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [step, result, thread, busy, refName])

  useEffect(() => {
    if (!refName || refName.length < 2) { setRefHits([]); return }
    const t = setTimeout(() => api('/api/products/suggest' + qs({ q: refName })).then((r) => setRefHits(r.items)), 250)
    return () => clearTimeout(t)
  }, [refName])

  function reset() {
    setAnswers(initial()); setStep(0); setDraft([]); setRefName(null); setRefHits([]); setReference(null); setResult(null); setThread([])
  }

  const values = (a, key) => (a[key] || []).map((x) => x.value)

  function request(a, override = {}) {
    const [min, max] = a.budget?.[0]?.value || [null, null]
    const categories = [...new Set(values(a, 'groups').flatMap((g) => SKIN_GROUPS[g] || [g]))]
    return api('/api/advisor/recommend', {
      method: 'POST',
      body: {
        skinType: a.skin?.[0]?.value || 'UNKNOWN',
        concerns: [...new Set(values(a, 'concerns').filter(Boolean))],
        categories,
        effects: values(a, 'effects').filter((x) => x !== 'OTHER'),
        minBudget: min, budget: max, storeId,
        ...override,
      },
    })
  }

  async function finish(a, ref) {
    setStep(total); setBusy(true)
    try {
      setResult(await request(a, ref ? { excludeId: ref.id } : {}))
    } catch (e) { toast(e.message) } finally { setBusy(false) }
  }

  function commit(q, chosen) {
    const next = { ...answers, [q.key]: chosen }
    setAnswers(next); setDraft([])
    if (q.key === 'reference' && chosen[0].id === 'name') { setRefName(''); return }
    if (q.key === 'reference' && chosen[0].id === 'photo') {
      toast('Bản mẫu chưa nhận diện được ảnh – bạn nhập tên sản phẩm giúp mình nhé')
      setRefName(''); return
    }
    // Câu đã trả lời sẵn (từ câu gõ tự do) thì bỏ qua
    let i = step + 1
    while (i < total && next[list[i].key]) i++
    if (i >= total) finish(next, reference)
    else setStep(i)
  }

  function useReference(p) {
    setReference(p); setRefName(null); setRefHits([])
    finish(answers, p)
  }

  function toggle(q, opt) {
    if (!q.multi) return commit(q, [opt])
    setDraft((d) => (d.some((x) => x.id === opt.id) ? d.filter((x) => x.id !== opt.id) : [...d, opt]))
  }

  function submitFree(e) {
    e.preventDefault()
    const text = free.trim()
    if (!text) return
    setFree('')
    if (refName !== null) { setRefName(text); return }
    const found = parseFree(text, list)
    if (!Object.keys(found).length) {
      say(text, <p>Mình chưa hiểu câu này. Bạn chọn nhanh theo các gợi ý nhé, hoặc hỏi dược sĩ tại cửa hàng.</p>)
      return
    }
    const next = { ...answers, ...found }
    setAnswers(next)
    let i = 0
    while (i < total && next[list[i].key]) i++
    if (i >= total) finish(next, reference)
    else { setStep(i); setDraft([]) }
  }

  // ---------------- 5 tình huống ----------------
  const say = (me, bot) => setThread((t) => [...t, { me, bot }])
  const items = result?.items || []
  const subject = context || items[0]?.product

  async function guard(fn) {
    setBusy(true)
    try { await fn() } catch (e) { toast(e.message) } finally { setBusy(false) }
  }

  const askFit = () => guard(async () => {
    const d = await api('/api/products/' + subject.id + qs({ storeId }))
    say('Sản phẩm này có phù hợp với da tôi không?', <FitAnswer d={d} answers={answers} />)
  })

  const askCompare = () => guard(async () => {
    let other = items.find((x) => x.product.id !== subject.id)?.product
    if (!other) other = (await api('/api/products/' + subject.id)).related[0]
    if (!other) return say('Nên chọn A hay B?', <p>Chưa có sản phẩm cùng nhóm để so sánh.</p>)
    const c = await api('/api/advisor/compare', {
      method: 'POST',
      body: { productA: subject.id, productB: other.id, skinType: answers.skin?.[0]?.value === 'UNKNOWN' ? null : answers.skin?.[0]?.value },
    })
    say('Nên chọn A hay B?', <CompareAnswer c={c} />)
  })

  const askCheaper = () => guard(async () => {
    const r = await request(answers, { budget: subject.price - 1, minBudget: null, categories: [subject.category], excludeId: subject.id })
    say('Có sản phẩm tương tự nhưng rẻ hơn không?', r.items.length
      ? <><p>Các lựa chọn cùng nhóm, rẻ hơn {money(subject.price)}:</p>{r.items.map((x) => <Mini key={x.product.id} p={x.product} />)}</>
      : <p>Chưa tìm thấy lựa chọn tương tự rẻ hơn {money(subject.price)} trong dữ liệu hiện có.</p>)
  })

  const askCombine = () => say('Tôi dùng cùng sản phẩm đang có được không?', (
    <>
      <p>Mình cần đối chiếu thành phần và hướng dẫn trên nhãn của cả hai sản phẩm{reference ? <> (bạn đang dùng <b>{reference.name}</b>)</> : ''}, nên không tự kết luận.</p>
      <ul>
        <li>Tránh dùng cùng lúc nhiều sản phẩm có AHA/BHA hoặc retinol nếu da nhạy cảm.</li>
        <li>Đọc kỹ phần cảnh báo trên nhãn.</li>
      </ul>
      <p><b>Mình chuyển câu hỏi này cho dược sĩ</b>{store ? ' tại Guardian ' + store.name : ' tại cửa hàng'} (mô phỏng).</p>
    </>
  ))

  const askSize = () => guard(async () => {
    const d = await api('/api/products/' + subject.id)
    const variants = d.variants.filter((p) => p.liquidVolume)
    const sameProduct = variants.length > 1
    const rows = sameProduct ? variants : [subject, ...items.map((x) => x.product).filter((p) => p.id !== subject.id)]
    say('Nên mua dung tích nào để tiết kiệm hơn?', <SizeAnswer rows={rows.filter((p) => p.liquidVolume)}
      dose={Number(d.defaultDoseMl) * d.defaultTimesPerDay} sameProduct={sameProduct} />)
  })

  function relaxBudget() {
    const flexible = list.find((q) => q.key === 'budget').options.find((o) => o.id === 'b6')
    const next = { ...answers, budget: [flexible] }
    setAnswers(next)
    finish(next, reference)
  }

  const quick = [
    ['Có hợp da tôi không?', askFit], ['Nên chọn A hay B?', askCompare], ['Có món rẻ hơn?', askCheaper],
    ['Dùng chung được không?', askCombine], ['Dung tích nào lợi hơn?', askSize],
  ]

  const current = !done ? list[step] : null

  return (
    <div className="chat">
      <div className="chat-body" ref={body} aria-live="polite">
        <Bot>Chào bạn, mình là trợ lý AI Guardian. Trả lời vài câu hỏi để nhận tối đa 3 gợi ý phù hợp. Không cần đăng nhập.</Bot>
        {context && (
          <Bot>Bạn đang xem <b>{context.name}</b>. Bạn có thể hỏi nhanh bên dưới, hoặc trả lời câu hỏi để mình đối chiếu kỹ hơn.</Bot>
        )}

        {list.map((q, i) => (answers[q.key] && (i < step || done)) && (
          <div key={q.key}>
            <Bot>{q.title}</Bot>
            <div className="me">
              <span>{answers[q.key].map((x) => x.label).join(', ')}</span>
              <button onClick={() => { setStep(i); setDraft(answers[q.key]); setResult(null); setThread([]); setRefName(null); if (q.key === 'reference') setReference(null) }}>Sửa</button>
            </div>
          </div>
        ))}

        {current && (
          <>
            <Bot><small>Câu {step + 1}/{total}{current.multi ? ' · có thể chọn nhiều' : ''}</small><br />{current.title}</Bot>
            {refName === null && (
              <div className="opts">
                {current.options.map((x) => {
                  const on = draft.some((d) => d.id === x.id)
                  return <button key={x.id} className={'opt' + (on ? ' on' : '')} aria-pressed={on} onClick={() => toggle(current, x)}>{x.label}</button>
                })}
                {current.multi && <button className="btn orange small" disabled={!draft.length} onClick={() => commit(current, draft)}>Tiếp tục</button>}
              </div>
            )}
            {refName !== null && (
              <>
                <Bot>Nhập tên sản phẩm bạn đang dùng vào ô bên dưới rồi chọn trong danh sách.</Bot>
                <div className="opts">
                  {refHits.map((p) => <button key={p.id} className="opt" onClick={() => useReference(p)}>{p.brand} {p.name} {p.volumeLabel}</button>)}
                  <button className="opt" onClick={() => { setRefName(null); finish(answers, null) }}>Bỏ qua</button>
                </div>
              </>
            )}
          </>
        )}

        {done && result && (
          <>
            <Bot>
              {items.length
                ? <>Dựa trên <b>{result.summary}</b>, đây là {items.length} lựa chọn phù hợp nhất.</>
                : <>Chưa có sản phẩm khớp với <b>{result.summary}</b>. Bạn có thể đổi tiêu chí để xem thêm.</>}
              {!items.length && answers.budget?.[0]?.id !== 'b6' && (
                <><br /><button className="textbtn" onClick={relaxBudget}>Xem theo ngân sách linh hoạt</button></>
              )}
              {!store && <><br /><button className="textbtn" onClick={() => setStorePicker({})}>Chọn cửa hàng để xem tình trạng hàng</button></>}
            </Bot>
            {items.map((r) => (
              <article className="reco" key={r.product.id}>
                <Link to={'/products/' + r.product.id} className="thumb lg"><ProductArt p={r.product} /></Link>
                <div>
                  <Link to={'/products/' + r.product.id} className="reco-name">{r.product.brand} {r.product.name} {r.product.volumeLabel}</Link>
                  <b className="price">{money(r.product.price)}</b>
                  {r.product.stock && <span className="card-stock"><StockBadge stock={r.product.stock} /> <small>{store?.name}</small></span>}
                  <p><b>Thành phần:</b> {r.keyIngredients || 'Chưa có dữ liệu'}</p>
                  <ul className="why">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
                  {r.cautions.length > 0 && <ul className="warns">{r.cautions.map((x) => <li key={x}>{x}</li>)}</ul>}
                  <div className="reco-acts">
                    <button className="btn ghost small" onClick={() => nav('/products/' + r.product.id)}>Xem</button>
                    <button className="btn ghost small" disabled={items.length < 2 && !reference}
                      onClick={() => setCompare([r.product.id, reference?.id || items.find((x) => x !== r).product.id])}>So sánh</button>
                    <button className="btn orange small" onClick={() => quickAdd(r.product)}>Thêm vào giỏ</button>
                    {routine && <button className="btn ghost small" onClick={() => { putInRoutine(r.product, routine); nav('/routine') }}>Chọn cho routine</button>}
                  </div>
                </div>
              </article>
            ))}
            <p className="tiny">{result.notes.join(' ')}</p>
          </>
        )}

        {thread.map((t, i) => (
          <div key={i}>
            <div className="me"><span>{t.me}</span></div>
            <Bot>{t.bot}</Bot>
          </div>
        ))}
        {busy && <Bot><span className="typing"><i /><i /><i /></span></Bot>}
      </div>

      {subject && (
        <div className="quick">
          {quick.map(([label, fn]) => <button key={label} className="opt" disabled={busy} onClick={fn}>{label}</button>)}
        </div>
      )}

      <form className="composer" onSubmit={submitFree}>
        <input value={refName !== null ? refName : free} aria-label="Nhập tin nhắn"
          placeholder={refName !== null ? 'Tên sản phẩm bạn đang dùng…' : 'Nhập câu hỏi, ví dụ: da dầu mụn dưới 300k'}
          onChange={(e) => (refName !== null ? setRefName(e.target.value) : setFree(e.target.value))} />
        <button aria-label="Gửi"><Icon name="send" /></button>
        <button type="button" aria-label="Làm lại từ đầu" onClick={reset}><Icon name="refresh" /></button>
      </form>
    </div>
  )
}

function Bot({ children }) {
  return <div className="bot"><span className="avatar"><Icon name="sparkle" size={14} /></span><div className="bubble">{children}</div></div>
}

function Mini({ p }) {
  return (
    <Link to={'/products/' + p.id} className="mini">
      <span className="thumb"><ProductArt p={p} /></span>
      <span>{p.brand} {p.name} {p.volumeLabel}<br /><b className="price">{money(p.price)}</b></span>
    </Link>
  )
}

/** Phù hợp / Cần lưu ý / Chưa khuyến nghị – chỉ dựa trên nhãn đã có. */
function FitAnswer({ d, answers }) {
  const p = d.product
  const skin = answers.skin?.[0]
  const wanted = (answers.concerns || []).map((x) => x.value).filter(Boolean)
  const hasSkin = p.skinTypes.length > 0
  const skinOk = skin && p.skinTypes.some((s) => s.code === skin.value)
  const strong = /salicylic|bha|retinol|aha|glycolic/i.test(d.keyIngredients || '')
  const matched = p.concerns.filter((c) => wanted.includes(c.code))

  let verdict = 'Cần lưu ý'
  if (skin && skin.value !== 'UNKNOWN' && hasSkin && !skinOk) verdict = 'Chưa khuyến nghị'
  else if (skinOk && !(strong && skin.value === 'SENSITIVE')) verdict = 'Phù hợp'

  return (
    <>
      <p><span className={'verdict ' + (verdict === 'Phù hợp' ? 'ok' : verdict === 'Cần lưu ý' ? 'warn' : 'no')}>{verdict}</span></p>
      <ul>
        <li>Nhãn loại da: {hasSkin ? p.skinTypes.map((s) => s.name).join(', ') : 'chưa có dữ liệu'}</li>
        <li>Vấn đề da hỗ trợ: {p.concerns.length ? p.concerns.map((c) => c.name).join(', ') : 'chưa có dữ liệu'}</li>
        {matched.length > 0 && <li>Khớp mối quan tâm của bạn: {matched.map((c) => c.name).join(', ')}</li>}
        <li>Thành phần nổi bật: {d.keyIngredients || 'chưa có dữ liệu'}</li>
        {strong && <li>Có hoạt chất mạnh: thử trên vùng da nhỏ trước, bắt đầu với tần suất thấp.</li>}
        {!skin && <li>Bạn chưa cho mình biết loại da – trả lời câu 1 để đối chiếu chính xác hơn.</li>}
      </ul>
    </>
  )
}

function CompareAnswer({ c }) {
  return (
    <>
      <table className="mini-table">
        <thead><tr><th /><th>A: {c.a.brand}</th><th>B: {c.b.brand}</th></tr></thead>
        <tbody>
          {c.rows.map((r) => (
            <tr key={r.criterion}><th>{r.criterion}</th>
              <td className={r.better === 'A' ? 'win' : ''}>{r.a}</td><td className={r.better === 'B' ? 'win' : ''}>{r.b}</td></tr>
          ))}
        </tbody>
      </table>
      <p>{c.verdict}</p>
      <Mini p={c.a} /><Mini p={c.b} />
    </>
  )
}

function SizeAnswer({ rows, dose, sameProduct }) {
  if (!rows.length) return <p>Chưa có dung tích theo ml để tính đơn giá và thời gian dùng.</p>
  const sorted = [...rows].sort((a, b) => a.price / a.volumeMl - b.price / b.volumeMl)
  return (
    <>
      <p>{sameProduct ? 'Các dung tích của cùng sản phẩm' : 'Các lựa chọn có dung tích theo ml'} (giả định dùng {dose} ml/ngày):</p>
      <table className="mini-table">
        <thead><tr><th>Sản phẩm</th><th>Giá/ml</th><th>Dùng khoảng</th></tr></thead>
        <tbody>
          {sorted.map((p, i) => (
            <tr key={p.id}><td>{p.brand} {p.volumeLabel}</td><td className={i === 0 ? 'win' : ''}>{money(Math.round(p.price / p.volumeMl))}</td>
              <td>{dose > 0 ? Math.floor(p.volumeMl / dose) + ' ngày' : '—'}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
