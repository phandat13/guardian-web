import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api, money, qs, readList } from '../api/client'
import { useApp } from '../context/AppContext'
import CodeScanner from './CodeScanner'
import Icon from './Icon'
import ProductArt from './ProductArt'
import StockBadge from './StockBadge'

const EXAMPLES = ['kem chống nắng da dầu dưới 400k', 'sữa rửa mặt trị mụn', 'serum cấp ẩm', 'tẩy trang da nhạy cảm']

/** Ô tìm kiếm trên header: gợi ý sản phẩm khi gõ + hiển thị bộ lọc hiểu được từ câu gõ. */
export default function SearchBox() {
  const { storeId, recordSearch } = useApp()
  const nav = useNavigate()
  const location = useLocation()
  const [scanner, setScanner] = useState(false)
  const closeScanner = useCallback(() => setScanner(false), [])
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [suggestion, setSuggestion] = useState(null)
  const [active, setActive] = useState(-1)
  const wrap = useRef(null)

  useEffect(() => { setOpen(false); setActive(-1) }, [location])

  const query = qs({ q: q.trim(), storeId })
  const data = suggestion?.query === query ? suggestion.data : null
  useEffect(() => {
    if (q.trim().length < 2) return
    let alive = true
    const t = setTimeout(() => {
      api('/api/products/suggest' + query)
        .then((data) => alive && setSuggestion({ query, data }))
        .catch(() => alive && setSuggestion(null))
    }, 200)
    return () => { alive = false; clearTimeout(t) }
  }, [q, query])

  useEffect(() => {
    const close = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  function go(text) {
    setOpen(false)
    recordSearch(text)
    nav('/search' + qs({ q: text }))
  }
  function openProduct(id) { setOpen(false); recordSearch(q); nav('/products/' + id) }

  function onKey(e) {
    if (!open) return
    const n = data?.items.length || 0
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, n - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)) }
    if (e.key === 'Escape') { setOpen(false); setActive(-1) }
    if (e.key === 'Enter' && active >= 0 && data?.items[active]) { e.preventDefault(); openProduct(data.items[active].id) }
  }

  const recent = readList('gdn_q')

  return (
    <>
    <form ref={wrap} className="searchbox" onSubmit={(e) => { e.preventDefault(); go(q) }}>
      <button className="searchbtn" aria-label="Tìm kiếm"><Icon name="search" /></button>
      <input aria-label="Tìm sản phẩm" autoComplete="off" value={q} placeholder="Tìm sản phẩm, thương hiệu…"
        role="combobox" aria-expanded={open}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1) }}
        onFocus={() => setOpen(true)} onKeyDown={onKey} />

      <button type="button" className="scan-trigger" aria-label="Quét QR hoặc mã vạch"
        onClick={() => { setOpen(false); setScanner(true) }}><Icon name="scan" size={22} /></button>

      {open && (
        <div className="suggest" role="listbox">
          {!data && (
            <div className="sg-sec">
              {recent.length > 0 && <><small>Tìm gần đây</small>{recent.map((x) => <button type="button" key={x} className="tagbtn" onClick={() => go(x)}>{x}</button>)}</>}
              <small>Thử gõ tự nhiên</small>
              {EXAMPLES.map((x) => <button type="button" key={x} className="tagbtn" onClick={() => { setQ(x); go(x) }}>{x}</button>)}
            </div>
          )}
          {data?.interpreted?.length > 0 && (
            <button type="button" className="sg-understood" onClick={() => go(q)}>
              <Icon name="sparkle" size={14} /> Tìm theo: {data.interpreted.map((i) => <em key={i.type + i.code}>{i.label}</em>)}
              <b>{data.total} kết quả</b>
            </button>
          )}
          {data?.items.map((p, i) => (
            <button type="button" key={p.id} className={'sg-item ' + (i === active ? 'on' : '')}
              onMouseEnter={() => setActive(i)} onClick={() => openProduct(p.id)}>
              <span className="thumb"><ProductArt p={p} /></span>
              <span className="sg-txt"><small>{p.brand}</small><b>{p.name} {p.volumeLabel}</b></span>
              <span className="sg-right"><b className="price">{money(p.price)}</b><StockBadge stock={p.stock} /></span>
            </button>
          ))}
          {data && data.total === 0 && <p className="sg-empty">Không thấy sản phẩm phù hợp. Nhấn Enter để xem gợi ý nới bộ lọc.</p>}
          {data && data.total > data.items.length && (
            <button type="button" className="sg-all" onClick={() => go(q)}>Xem tất cả {data.total} kết quả</button>
          )}
        </div>
      )}
    </form>
    {scanner && <CodeScanner onClose={closeScanner} onProduct={(id) => { closeScanner(); openProduct(id) }} />}
    </>
  )
}
