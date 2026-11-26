import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, money, qs } from '../api/client'
import { useApp } from '../context/AppContext'
import StockBadge from './StockBadge'

const EXAMPLES = ['kem chống nắng da dầu dưới 400k', 'sữa rửa mặt trị mụn', 'serum mờ thâm', 'cetaphil 125ml']

/** Ô tìm kiếm trên header: gợi ý sản phẩm khi gõ + hiển thị bộ lọc hiểu được từ câu gõ. */
export default function SearchBox() {
  const { storeId } = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [data, setData] = useState(null)
  const [active, setActive] = useState(-1)
  const wrap = useRef(null)

  useEffect(() => {
    if (q.trim().length < 2) { setData(null); return }
    const t = setTimeout(() => {
      api('/api/products/suggest' + qs({ q, storeId })).then(setData).catch(() => setData(null))
    }, 200) // chờ người dùng gõ xong một nhịp
    return () => clearTimeout(t)
  }, [q, storeId])

  useEffect(() => {
    const close = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  function go(text) {
    setOpen(false)
    nav('/search' + qs({ q: text }))
  }

  function onKey(e) {
    const n = data?.items.length || 0
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, n - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)) }
    if (e.key === 'Escape') setOpen(false)
    if (e.key === 'Enter' && active >= 0 && data?.items[active]) {
      e.preventDefault(); setOpen(false); nav('/products/' + data.items[active].id)
    }
  }

  return (
    <form ref={wrap} className="searchbox" onSubmit={(e) => { e.preventDefault(); go(q) }}>
      <input name="q" aria-label="Tìm sản phẩm" autoComplete="off" value={q}
        placeholder="Tìm sản phẩm, thương hiệu hoặc nhu cầu da" role="combobox" aria-expanded={open}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1) }}
        onFocus={() => setOpen(true)} onKeyDown={onKey} />
      <button aria-label="Tìm kiếm">Tìm ↗</button>

      {open && (
        <div className="suggest" role="listbox">
          {!data && (
            <div className="sg-sec">
              <small>Thử gõ tự nhiên</small>
              {EXAMPLES.map((x) => <button type="button" key={x} className="sg-ex" onClick={() => { setQ(x); go(x) }}>{x}</button>)}
            </div>
          )}
          {data?.interpreted?.length > 0 && (
            <button type="button" className="sg-understood" onClick={() => go(q)}>
              <span className="spark">✦</span> Tìm theo: {data.interpreted.map((i) => <em key={i.type + i.code}>{i.label}</em>)}
              {data.keywords && <> + “{data.keywords}”</>} <b>· {data.total} kết quả</b>
            </button>
          )}
          {data?.items.map((p, i) => (
            <button type="button" key={p.id} className={'sg-item ' + (i === active ? 'on' : '')}
              onMouseEnter={() => setActive(i)} onClick={() => { setOpen(false); nav('/products/' + p.id) }}>
              <span className="sg-thumb" style={{ background: p.tint }}>{p.imageUrl ? <img alt="" src={p.imageUrl} /> : p.brand.slice(0, 2)}</span>
              <span className="sg-txt"><small>{p.brand}</small><b>{p.name}</b><small>{p.productType} · {p.volumeLabel}</small></span>
              <span className="sg-right"><b>{money(p.price)}</b><StockBadge stock={p.stock} /></span>
            </button>
          ))}
          {data && data.total === 0 && <p className="sg-empty">Không thấy sản phẩm phù hợp. Nhấn Enter để xem gợi ý nới bộ lọc.</p>}
          {data && data.total > data.items.length && (
            <button type="button" className="sg-all" onClick={() => go(q)}>Xem tất cả {data.total} kết quả →</button>
          )}
        </div>
      )}
    </form>
  )
}
