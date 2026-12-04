import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, money, qs } from '../api/client'
import { useApp } from '../context/AppContext'
import { questions, SKIN_GROUPS } from './advisorData'
import Icon from './Icon'
import ProductArt from './ProductArt'
import StockBadge from './StockBadge'

const PROVIDER_STATUS_TEXT = {
  not_configured: 'Chưa cấu hình API AI',
  auth_failed: 'Nhà cung cấp từ chối khóa API',
  rate_limited: 'API AI đang bị giới hạn lượt gọi',
  unavailable: 'API AI tạm thời không phản hồi',
  busy: 'Trợ lý đang bận',
  tool_limit: 'Đã đạt giới hạn truy vấn AI; đang hiển thị dữ liệu tra được',
}

const HISTORY_TURNS = 12
const CURRENT_FIT_QUESTION = /^(?:(?:sản phẩm|món|chai|kem|serum) (?:này|đó) )?(?:có )?(?:phù hợp với|hợp(?: với)?) da (?:tôi|mình|em)(?: không)?[?!.]*$/i

const STARTERS = [
  'Da dầu mụn nên dùng sữa rửa mặt nào?',
  'Kem chống nắng dưới 300k cho da nhạy cảm',
  'Đang có ưu đãi gì hay?',
  'Cửa hàng Guardian ở Quận 1',
  'Nhận hàng tại cửa hàng thế nào?',
]

export default function AdvisorChat({ context, category, intent }) {
  const { meta, storeId, store, quickAdd, setCompare, setStorePicker, toast, skinProfile } = useApp()
  const usesProfile = skinProfile?.personalizationEnabled
  const fitMode = !!context && intent === 'fit'
  const [showGuide, setShowGuide] = useState(!fitMode)
  const [showFitForm, setShowFitForm] = useState(fitMode && !usesProfile)
  const [manualFit, setManualFit] = useState(false)
  const [fitDetail, setFitDetail] = useState(null)
  const [fitError, setFitError] = useState('')
  const fitProductId = fitMode ? context.id : null
  const list = useMemo(() => questions(meta), [meta])
  const categoryOption = category && meta.departments.flatMap((d) => d.categories).find((x) => x.code === category)
  const initial = () => {
    const chosen = categoryOption
      ? { groups: [{ id: categoryOption.code, label: categoryOption.name, value: categoryOption.code }] }
      : {}
    if (usesProfile) {
      chosen.skin = list[0].options.filter((option) => option.value === skinProfile.skinType)
      chosen.concerns = meta.concerns.filter((concern) => skinProfile.concerns.includes(concern.code))
        .map((concern) => list[1].options.find((option) => option.value === concern.code)
          || { id: concern.code, label: concern.name, value: concern.code })
    }
    return chosen
  }
  const [answers, setAnswers] = useState(initial)
  const firstStep = usesProfile ? (categoryOption ? 3 : 2) : 0
  const [step, setStep] = useState(firstStep)
  const [draft, setDraft] = useState([]) // lựa chọn đang tick của câu nhiều đáp án
  const [refName, setRefName] = useState(null) // null | '' = đang chờ nhập tên
  const [refHits, setRefHits] = useState([])
  const [reference, setReference] = useState(null) // sản phẩm khách đang dùng
  const [result, setResult] = useState(null)
  const [thread, setThread] = useState([])
  const [pendingQuestion, setPendingQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState([])
  const [free, setFree] = useState('')
  const body = useRef(null)
  const total = list.length
  const done = step >= total

  useEffect(() => {
    const el = body.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [step, result, thread, busy, refName, pendingQuestion])

  useEffect(() => {
    if (!refName || refName.length < 2) { setRefHits([]); return }
    let alive = true
    const t = setTimeout(() => api('/api/products/suggest' + qs({ q: refName }))
      .then((r) => { if (alive) setRefHits(r.items.slice(0, 3)) }).catch(() => { if (alive) setRefHits([]) }), 250)
    return () => { alive = false; clearTimeout(t) }
  }, [refName])

  useEffect(() => {
    if (!fitProductId) return
    const controller = new AbortController()
    setFitError('')
    api('/api/products/' + fitProductId, { signal: controller.signal })
      .then((detail) => { if (!controller.signal.aborted) setFitDetail(detail) })
      .catch((error) => { if (error.name !== 'AbortError') setFitError(error.message) })
    return () => controller.abort()
  }, [fitProductId])

  function reset() {
    setAnswers(initial()); setStep(firstStep); setDraft([]); setRefName(null); setRefHits([]); setReference(null); setResult(null); setThread([]); setHistory([]); setFree(''); setShowGuide(!fitMode); setShowFitForm(fitMode && !usesProfile); setManualFit(false)
  }

  const values = (a, key) => (a[key] || []).map((x) => x.value)

  function request(a, override = {}, explain = false) {
    const [min, max] = a.budget?.[0]?.value || [null, null]
    const categories = [...new Set(values(a, 'groups').flatMap((g) => SKIN_GROUPS[g] || [g]))]
    return api('/api/advisor/recommend' + qs({ explain }), {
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
      const recommendation = await request(a, ref ? { excludeId: ref.id } : {})
      setResult(recommendation)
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
    // Bỏ qua câu đã trả lời hoặc đã chọn sẵn từ trang danh mục.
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
    ask(free)
  }

  async function ask(raw) {
    const text = raw.trim()
    if (busy || !text) return
    if (fitDetail && CURRENT_FIT_QUESTION.test(text)) {
      setFree('')
      say(text, <FitAnswer d={fitDetail} answers={answers} />)
      return
    }
    const question = { role: 'user', content: text }
    setFree('')
    setPendingQuestion(text)
    setBusy(true)
    try {
      const reply = await api('/api/advisor/chat', {
        method: 'POST',
        body: { message: text, history, productId: (context || result?.items[0]?.product)?.id, storeId },
      })
      const cards = (reply.products || []).slice(0, 4)
      // Gửi kèm ID + giá của thẻ đã hiển thị để lượt sau AI hiểu "cái thứ hai", "loại rẻ hơn"…
      const catalogContext = cards.map((p) => `[catalog-id:${p.id}] ${p.brand} ${p.name} ${p.volumeLabel} [catalog-price:${p.price}]`).join('\n')
      setHistory([...history, question, { role: 'assistant', content: (reply.answer + '\n' + catalogContext).slice(0, 4000) }].slice(-HISTORY_TURNS))
      say(text, <>
        <RichText text={reply.answer} />
        {cards.map((p) => <div key={p.id} className="ai-product">
          <Mini p={p} />
          <button type="button" className="btn orange small" disabled={p.stock?.available === false || (p.stock && p.stock.storeId !== storeId)} onClick={() => quickAdd(p)}>Thêm vào giỏ</button>
        </div>)}
        {!store && /chọn cửa hàng|tồn kho|còn hàng/i.test(reply.answer) && <button type="button" className="textbtn" onClick={() => setStorePicker({})}>Chọn cửa hàng để kiểm tra tồn kho</button>}
        {PROVIDER_STATUS_TEXT[reply.providerStatus] && <small>{PROVIDER_STATUS_TEXT[reply.providerStatus]}</small>}
      </>, reply.suggestions || [])
    } catch (error) {
      setFree(text)
      toast(error.message)
    } finally {
      setPendingQuestion('')
      setBusy(false)
    }
  }

  // ---------------- 5 tình huống ----------------
  const say = (me, bot, next = []) => setThread((t) => [...t, { me, bot, next }])
  const items = result?.items.slice(0, 3) || []
  const subject = context || items[0]?.product

  async function guard(fn) {
    setBusy(true)
    try { await fn() } catch (e) { toast(e.message) } finally { setBusy(false) }
  }

  const explainChoices = () => guard(async () => {
    setResult(await request(answers, reference ? { excludeId: reference.id } : {}, true))
  })

  const askFit = () => guard(async () => {
    const d = await api('/api/products/' + subject.id + qs({ storeId }))
    say('Sản phẩm này có phù hợp với da tôi không?', <FitAnswer d={d} answers={answers} />)
  })

  const askCompare = () => guard(async () => {
    let other = items.find((x) => x.product.id !== subject.id && x.product.category === subject.category)?.product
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
      ? <><p>Các lựa chọn cùng nhóm, rẻ hơn {money(subject.price)}:</p>{r.items.slice(0, 3).map((x) => <Mini key={x.product.id} p={x.product} />)}</>
      : <p>Chưa tìm thấy lựa chọn tương tự rẻ hơn {money(subject.price)} trong dữ liệu hiện có.</p>)
  })

  const askCombine = () => say('Tôi dùng cùng sản phẩm đang có được không?', (
    <>
      <p>Mình cần đối chiếu thành phần và hướng dẫn trên nhãn của cả hai sản phẩm{reference ? <> (bạn đang dùng <b>{reference.name}</b>)</> : ''}, nên không tự kết luận.</p>
      <ul>
        <li>Tránh dùng cùng lúc nhiều sản phẩm có AHA/BHA hoặc retinol nếu da nhạy cảm.</li>
        <li>Đọc kỹ phần cảnh báo trên nhãn.</li>
      </ul>
      <p>Bạn có thể hỏi dược sĩ {store ? 'tại Guardian ' + store.name : 'tại cửa hàng'} khi cần kiểm tra hai sản phẩm cụ thể.</p>
    </>
  ))

  const askSize = () => guard(async () => {
    const d = await api('/api/products/' + subject.id)
    const variants = d.variants.filter((p) => p.liquidVolume)
    const sameProduct = variants.length > 1
    const rows = sameProduct ? variants : [subject, ...items.map((x) => x.product).filter((p) => p.id !== subject.id && p.category === subject.category)]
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
    ...(!fitMode ? [['Có hợp da tôi không?', askFit]] : []), ['Nên chọn A hay B?', askCompare], ['Có món rẻ hơn?', askCheaper],
    ['Dùng chung được không?', askCombine], ['Dung tích nào lợi hơn?', askSize],
  ]

  const current = showGuide && !done ? list[step] : null
  const hasSkin = answers.skin?.[0]?.value && answers.skin[0].value !== 'UNKNOWN'
  const selectionLabel = hasSkin ? answers.skin[0].label : 'Chưa chọn loại da'
  const concernLabels = (answers.concerns || []).filter((item) => item.value).map((item) => item.label)
  function useFitCriteria(skin, concerns) {
    setAnswers((previous) => ({
      ...previous,
      skin: list[0].options.filter((option) => option.value === skin),
      concerns: meta.concerns.filter((item) => concerns.includes(item.code))
        .map(({ code, name }) => ({ id: code, label: name, value: code })),
    }))
    setManualFit(true)
    setShowFitForm(false)
    if (showGuide) {
      setResult(null)
      setStep(categoryOption ? 3 : 2)
      setDraft([])
      setRefName(null)
    }
  }

  return (
    <div className="chat">
      <div className="chat-body" ref={body} aria-live="polite">
        {!fitMode && <Bot>Chào bạn! Bạn có thể hỏi về sản phẩm, giá, ưu đãi hoặc cửa hàng còn hàng.</Bot>}
        {context && !fitMode && <Bot>Bạn đang xem <b>{context.name}</b>.</Bot>}

        {(fitMode || usesProfile) && <div className="chat-skin-card">
          <div className="chat-skin-title">
            <strong><Icon name="face" size={17} /> {usesProfile && !manualFit ? 'Hồ sơ da của bạn' : 'Thông tin da dùng để tư vấn'}</strong>
            <button type="button" className="textbtn" disabled={busy} onClick={() => setShowFitForm((current) => !current)}>
              {showFitForm ? 'Đóng' : 'Sửa'}
            </button>
          </div>
          <p><b>{selectionLabel}</b>{concernLabels.length > 0 && <> · {concernLabels.join(', ')}</>}</p>
          {usesProfile && !manualFit && <Link className="textbtn" to="/account/skin-profile">Xem hồ sơ da</Link>}
          {showFitForm && <FitCriteria key={JSON.stringify([answers.skin, answers.concerns])} meta={meta}
            answers={answers} onApply={useFitCriteria} />}
        </div>}

        {fitMode && <Bot>
          <p><b>{context.brand} {context.name} {context.volumeLabel}</b></p>
          {fitError ? <p className="err">{fitError}</p> : fitDetail ? <FitAnswer d={fitDetail} answers={answers} /> :
            <p role="status">Đang đối chiếu thông tin sản phẩm…</p>}
          {!showGuide && <button type="button" className="textbtn" onClick={() => {
            if (hasSkin) setStep(categoryOption ? 3 : 2)
            setShowGuide(true)
          }}>Tư vấn thêm sản phẩm</button>}
        </Bot>}

        {showGuide && list.map((q, i) => (answers[q.key] && (i < step || done)
          && !((fitMode || usesProfile) && ['skin', 'concerns'].includes(q.key))) && (
          <div key={q.key}>
            <Bot>{q.title}</Bot>
            <div className="me">
              <span>{answers[q.key].map((x) => x.label).join(', ')}</span>
              <button disabled={busy} onClick={() => { setStep(i); setDraft(answers[q.key]); setResult(null); setThread([]); setHistory([]); setFree(''); setRefName(null); if (q.key === 'reference') setReference(null) }}>Sửa</button>
            </div>
          </div>
        ))}

        {current && (
          <>
            <Bot>{current.title}{current.multi && <><br /><small>Có thể chọn nhiều</small></>}</Bot>
            {refName === null && (
              <div className="opts">
                {current.options.map((x) => {
                  const on = draft.some((d) => d.id === x.id)
                  return <button key={x.id} className={'opt' + (on ? ' on' : '')} aria-pressed={on} disabled={busy} onClick={() => toggle(current, x)}>{x.label}</button>
                })}
                {current.multi && <button className="btn orange small" disabled={busy || !draft.length} onClick={() => commit(current, draft)}>Tiếp tục</button>}
              </div>
            )}
            {refName !== null && (
              <>
                <Bot>
                  <label className="field">Sản phẩm bạn đang dùng
                    <input type="search" value={refName} maxLength={120} onChange={(e) => setRefName(e.target.value)} />
                  </label>
                </Bot>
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
              {items.length > 0 && !result.aiExplanation?.text && (
                <div><button className="textbtn" disabled={busy} onClick={explainChoices}>Giải thích lựa chọn</button></div>
              )}
              {PROVIDER_STATUS_TEXT[result.aiExplanation?.providerStatus] && <small>{PROVIDER_STATUS_TEXT[result.aiExplanation.providerStatus]}</small>}
            </Bot>
            {result.aiExplanation?.text && <Bot><RichText text={result.aiExplanation.text} /></Bot>}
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
                    <Link className="btn ghost small" to={'/products/' + r.product.id}>Xem</Link>
                    <button className="btn ghost small" disabled={items.length < 2 && !reference}
                      onClick={() => setCompare([r.product.id, reference?.id || items.find((x) => x !== r).product.id])}>So sánh</button>
                    <button className="btn orange small" onClick={() => quickAdd(r.product)}>Thêm vào giỏ</button>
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
            {i === thread.length - 1 && !busy && t.next?.length > 0 && (
              <div className="opts follow-ups">
                {t.next.map((q) => <button key={q} type="button" className="opt" onClick={() => ask(q)}>{q}</button>)}
              </div>
            )}
          </div>
        ))}
        {pendingQuestion && <div className="me"><span>{pendingQuestion}</span></div>}
        {busy && <Bot><span className="typing" role="status" aria-label="Trợ lý đang trả lời"><i /><i /><i /></span></Bot>}
      </div>

      {subject && (
        <div className="quick">
          {quick.map(([label, fn]) => <button key={label} className="opt" disabled={busy} onClick={fn}>{label}</button>)}
        </div>
      )}
      {!subject && thread.length === 0 && !pendingQuestion && (
        <div className="quick" aria-label="Câu hỏi gợi ý">
          {usesProfile && <button type="button" className="opt" disabled={busy}
            onClick={() => ask('Gợi ý sản phẩm theo hồ sơ da của tôi')}>Gợi ý theo hồ sơ da của tôi</button>}
          {STARTERS.map((q) => <button key={q} type="button" className="opt" disabled={busy} onClick={() => ask(q)}>{q}</button>)}
        </div>
      )}

      <form className="composer" onSubmit={submitFree}>
        <input value={free} maxLength={1000} aria-label="Nhập tin nhắn"
          placeholder="Ví dụ: da dầu mụn nên dùng sữa rửa mặt nào?"
          onChange={(e) => setFree(e.target.value)} />
        <button aria-label="Gửi" disabled={busy || !free.trim()}><Icon name="send" /></button>
        <button type="button" aria-label="Làm lại từ đầu" disabled={busy} onClick={reset}><Icon name="refresh" /></button>
      </form>
    </div>
  )
}

/** Hiển thị câu trả lời AI: xuống dòng, gạch đầu dòng "- " và **chữ đậm** (không dùng HTML thô). */
function RichText({ text }) {
  const blocks = []
  for (const line of (text || '').split('\n')) {
    const item = line.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/)
    const last = blocks[blocks.length - 1]
    if (item) {
      if (last?.type === 'ul') last.items.push(item[1])
      else blocks.push({ type: 'ul', items: [item[1]] })
    } else if (line.trim()) blocks.push({ type: 'p', text: line.trim() })
  }
  return (
    <div className="ai-answer">
      {blocks.map((b, i) => b.type === 'ul'
        ? <ul key={i}>{b.items.map((x, j) => <li key={j}><Inline text={x} /></li>)}</ul>
        : <p key={i}><Inline text={b.text} /></p>)}
    </div>
  )
}

function Inline({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <b key={i}>{part.slice(2, -2)}</b> : part)
}

function Bot({ children }) {
  return <div className="bot"><span className="avatar"><Icon name="sparkle" size={14} /></span><div className="bubble">{children}</div></div>
}

function Mini({ p }) {
  return (
    <Link to={'/products/' + p.id} className="mini">
      <span className="thumb"><ProductArt p={p} /></span>
      <span>{p.brand} {p.name} {p.volumeLabel}<br /><b className="price">{money(p.price)}</b>
        {p.stock && <><br /><StockBadge stock={p.stock} /> <small>{p.stock.storeName} · {p.stock.quantity} còn trong dữ liệu mẫu</small></>}
      </span>
    </Link>
  )
}

function FitCriteria({ meta, answers, onApply }) {
  const [skin, setSkin] = useState(answers.skin?.[0]?.value || '')
  const [concerns, setConcerns] = useState((answers.concerns || []).map((item) => item.value))
  return (
    <form className="chat-fit-form" onSubmit={(event) => { event.preventDefault(); onApply(skin, concerns) }}>
      <label className="field"><span>Loại da</span><select aria-label="Loại da" value={skin} onChange={(e) => setSkin(e.target.value)} required>
        <option value="">Chọn loại da</option>
        {meta.skinTypes.map(({ code, name }) => <option key={code} value={code}>Da {name.toLowerCase()}</option>)}
      </select></label>
      <fieldset>
        <legend>Mối quan tâm (tùy chọn)</legend>
        <div className="chiprow">
          {meta.concerns.map(({ code, name }) => <label className="chip skin-check" key={code}>
            <input type="checkbox" checked={concerns.includes(code)}
              onChange={() => setConcerns((items) => items.includes(code) ? items.filter((item) => item !== code) : [...items, code])} />
            {name}
          </label>)}
        </div>
      </fieldset>
      <button type="submit" className="btn orange small">Đối chiếu với da của tôi</button>
    </form>
  )
}

function FitAnswer({ d, answers }) {
  const p = d.product
  const skin = answers.skin?.find((item) => item.value !== 'UNKNOWN')
  const wanted = (answers.concerns || []).map((item) => item.value).filter(Boolean)
  const matched = p.concerns.filter((concern) => wanted.includes(concern.code))
  const skinFits = skin && p.skinTypes.some((type) => type.code === skin.value)
  const ingredients = d.keyIngredients || ''
  const fragrant = /(?:^|,\s*)(fragrance|parfum|hương liệu)(?:\b|$)/i.test(ingredients)
  const strong = /salicylic|\bbha\b|retinol|\baha\b|glycolic/i.test(ingredients)
  const caution = (skin?.value === 'SENSITIVE' || wanted.includes('IRRITATION')) && (fragrant || strong)

  let verdict = 'Chưa đủ thông tin'
  let reason = 'Chọn loại da trong ô thông tin phía trên để mình đối chiếu.'
  let tone = 'warn'
  if (skin && p.skinTypes.length > 0) {
    if (skinFits && !caution) {
      verdict = 'Có thể phù hợp'
      reason = selectionReason(skin.label, matched)
      tone = 'ok'
    } else {
      verdict = 'Cần cân nhắc'
      reason = skinFits ? 'Loại da của bạn khớp với nhãn, nhưng thành phần có thể cần lưu ý với da dễ kích ứng.'
        : 'Nhãn sản phẩm hiện chưa ghi phù hợp với ' + skin.label.toLowerCase() + '.'
    }
  } else if (skin) {
    reason = 'Danh mục chưa có dữ liệu về loại da phù hợp cho sản phẩm này.'
  }

  return (
    <>
      <p><span className={'verdict ' + tone}>{verdict}</span></p>
      <p>{reason}</p>
      {skin && (
        <ul>
          {p.skinTypes.length > 0 && <li>Loại da trên nhãn: {p.skinTypes.map((type) => type.name).join(', ')}.</li>}
          {wanted.length > 0 && matched.length === 0 && <li>Chưa có nhãn trùng với mối quan tâm bạn chọn.</li>}
          {fragrant && <li>Có hương liệu. Kiểm tra nhãn nếu da bạn dễ kích ứng.</li>}
          {strong && <li>Có hoạt chất cần lưu ý. Đọc hướng dẫn của sản phẩm trước khi dùng.</li>}
          {!fragrant && !strong && d.cautions && <li>{d.cautions}</li>}
        </ul>
      )}
    </>
  )
}

function selectionReason(skinLabel, matched) {
  const skin = skinLabel.toLowerCase()
  return matched.length ? 'Nhãn sản phẩm khớp với ' + skin + ' và mối quan tâm: ' + matched.map((item) => item.name).join(', ') + '.'
    : 'Nhãn của sản phẩm có ghi phù hợp với ' + skin + '.'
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
  const sorted = [...rows].sort((a, b) => a.price / a.volumeMl - b.price / b.volumeMl).slice(0, 3)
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
