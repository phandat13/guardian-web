import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api, money, qs } from '../api/client'
import { useApp } from '../context/AppContext'
import FilterPanel, { EMPTY, activeCount, filtersFromParams, filtersToQuery } from '../components/FilterPanel'
import ProductCard from '../components/ProductCard'

const SORTS = [
  ['', 'Phù hợp nhất'],
  ['price_asc', 'Giá thấp → cao'],
  ['price_desc', 'Giá cao → thấp'],
  ['price_per_ml', 'Giá/ml tiết kiệm nhất'],
]

export default function Search() {
  const { storeId, store, meta } = useApp()
  const nav = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const filters = filtersFromParams(params)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [drawer, setDrawer] = useState(false)
  // Bộ lọc tự hiểu từ câu gõ (hiện banner "Đã hiểu…")
  const [understood, setUnderstood] = useState(location.state?.understood || null)

  const key = params.toString()
  useEffect(() => {
    let alive = true
    setLoading(true)
    const smart = params.get('smart') !== 'false'
    api('/api/products' + qs({ ...filtersToQuery(filters), storeId, smart: smart ? '' : 'false' }))
      .then((r) => {
        if (!alive) return
        // Câu gõ được hiểu thành bộ lọc -> đưa thành bộ lọc thật trên URL, chỉ giữ phần từ khóa còn lại
        if (smart && filters.q && r.interpreted?.length) {
          const next = { ...filters, q: r.keywords }
          r.interpreted.forEach((it) => {
            if (it.type === 'skin' && !next.skin.includes(it.code)) next.skin = [...next.skin, it.code]
            if (it.type === 'concern' && !next.concern.includes(it.code)) next.concern = [...next.concern, it.code]
            if (it.type === 'category' && !next.category.includes(it.code)) next.category = [...next.category, it.code]
            if (it.type === 'minPrice' && !next.minPrice) next.minPrice = it.code
            if (it.type === 'maxPrice' && !next.maxPrice) next.maxPrice = it.code
          })
          setUnderstood({ original: filters.q, labels: r.interpreted.map((i) => i.label) })
          setParams(qs(filtersToQuery(next)).slice(1), { replace: true })
          return
        }
        setResult(r)
      })
      .finally(() => alive && setLoading(false))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, storeId])

  const apply = (f) => setParams(qs(filtersToQuery(f)).slice(1))
  const facets = result?.facets
  const nameOf = (list, code) => list?.find((x) => x.code === code)?.name || code
  const names = { skin: facets?.skinTypes || meta?.skinTypes, concern: facets?.concerns || meta?.concerns, category: facets?.categories || meta?.categories }

  // Chip đang lọc (bấm để bỏ từng cái)
  const chips = [
    filters.q && { label: `“${filters.q}”`, remove: { ...filters, q: '' } },
    ...filters.category.map((c) => ({ label: nameOf(names.category, c), remove: { ...filters, category: filters.category.filter((x) => x !== c) } })),
    ...filters.skin.map((c) => ({ label: 'Da ' + nameOf(names.skin, c).toLowerCase(), remove: { ...filters, skin: filters.skin.filter((x) => x !== c) } })),
    ...filters.concern.map((c) => ({ label: nameOf(names.concern, c), remove: { ...filters, concern: filters.concern.filter((x) => x !== c), concernMode: filters.concern.length <= 2 ? 'any' : filters.concernMode } })),
    ...filters.brand.map((b) => ({ label: b, remove: { ...filters, brand: filters.brand.filter((x) => x !== b) } })),
    (filters.minPrice || filters.maxPrice) && {
      label: `${filters.minPrice ? money(+filters.minPrice) : '0đ'} – ${filters.maxPrice ? money(+filters.maxPrice) : '∞'}`,
      remove: { ...filters, minPrice: '', maxPrice: '' },
    },
    filters.inStockOnly && { label: 'Còn ở ' + (store?.name || 'cửa hàng'), remove: { ...filters, inStockOnly: false } },
    ...filters.stockStore.map((id) => ({
      label: 'Còn ở ' + (meta?.stores.find((s) => String(s.id) === id)?.name || 'cửa hàng ' + id),
      remove: { ...filters, stockStore: filters.stockStore.filter((x) => x !== id) },
    })),
  ].filter(Boolean)

  function relax(group) {
    const f = { ...filters }
    if (group === 'concernMode') f.concernMode = 'any'
    else if (group === 'price') { f.minPrice = ''; f.maxPrice = '' }
    else if (group === 'stock') { f.inStockOnly = false; f.stockStore = [] }
    else if (group === 'q') f.q = ''
    else f[group] = []
    if (group === 'concern') f.concernMode = 'any'
    setUnderstood(null)
    apply(f)
  }

  const n = activeCount(filters)
  const title = filters.q ? `Kết quả cho “${filters.q}”` : understood ? `Kết quả cho “${understood.original}”` : 'Tìm sản phẩm chăm da'

  return (
    <>
      <div className="crumb">Chăm sóc da / Tìm kiếm</div>
      <h1 className="title">{title}</h1>

      {understood && (
        <div className="understood">
          <span className="spark">✦</span>
          <span>Đã hiểu “<b>{understood.original}</b>” thành bộ lọc: {understood.labels.map((l) => <em key={l}>{l}</em>)}</span>
          <button className="textbtn" onClick={() => { setUnderstood(null); setParams(qs({ q: understood.original, smart: 'false' }).slice(1)) }}>
            Tìm đúng nguyên văn
          </button>
          <button className="x" aria-label="Ẩn" onClick={() => setUnderstood(null)}>×</button>
        </div>
      )}

      <div className="layout">
        <aside className={'box filters-aside ' + (drawer ? 'open' : '')}>
          <div className="aside-head">
            <h2>Bộ lọc</h2>
            {n > 0 && <button className="textbtn" onClick={() => apply({ ...EMPTY, q: filters.q, sort: filters.sort })}>Xóa tất cả</button>}
            <button className="x mobileonly" aria-label="Đóng bộ lọc" onClick={() => setDrawer(false)}>×</button>
          </div>
          <FilterPanel filters={filters} facets={facets} onChange={(f) => { setUnderstood(null); apply(f) }} />
          <button className="primary wide mobileonly" onClick={() => setDrawer(false)}>Xem {result?.total ?? 0} sản phẩm</button>
        </aside>

        <section>
          <div className="resulthead">
            <b>{loading && !result ? 'Đang tìm…' : `${result?.total ?? 0} sản phẩm`}</b>
            <div className="row">
              <button className="secondary mobileonly" onClick={() => setDrawer(true)}>Bộ lọc{n ? ` (${n})` : ''}</button>
              <select className="entry sortsel" value={filters.sort} aria-label="Sắp xếp"
                onChange={(e) => apply({ ...filters, sort: e.target.value })}>
                {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </div>

          {chips.length > 0 && (
            <div className="activebar">
              {chips.map((c) => (
                <button key={c.label} className="activechip" onClick={() => { setUnderstood(null); apply(c.remove) }}>
                  {c.label}<span aria-hidden>×</span>
                </button>
              ))}
              {chips.length > 1 && <button className="textbtn" onClick={() => apply({ ...EMPTY, sort: filters.sort })}>Xóa tất cả</button>}
            </div>
          )}

          {result?.suggestions?.length > 0 && (
            <div className="relax">
              <b>{result.total === 0 ? 'Chưa có sản phẩm khớp tất cả tiêu chí.' : 'Ít kết quả.'}</b> Thử nới bộ lọc:
              <div className="chips">
                {result.suggestions.map((s) => (
                  <button key={s.group} className="chip" onClick={() => relax(s.group)}>{s.label} → <b>{s.count}</b> sản phẩm</button>
                ))}
              </div>
            </div>
          )}

          <div className={'grid ' + (loading ? 'fading' : '')} style={{ marginTop: 12 }}>
            {result?.items.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>

          {result && result.total === 0 && !result.suggestions?.length && (
            <div className="box">
              <h2>Chưa có món trùng khớp</h2>
              <p>Thử từ khóa khác, ví dụ “sữa rửa mặt da dầu”, “kem chống nắng dưới 300k”, hoặc hỏi trợ lý tư vấn.</p>
              <div className="ctas">
                <button className="secondary" onClick={() => apply(EMPTY)}>Xem toàn bộ</button>
                <button className="textbtn" onClick={() => nav('/advice')}>Hỏi trợ lý</button>
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
