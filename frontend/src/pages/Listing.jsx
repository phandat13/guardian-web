import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api, money, qs } from '../api/client'
import Crumbs from '../components/Crumbs'
import Icon from '../components/Icon'
import MegaMenu from '../components/MegaMenu'
import { ProductGrid } from '../components/ProductCard'
import { useApp } from '../context/AppContext'

const SORTS = [
  ['popular', 'Phổ biến nhất'], ['relevance', 'Phù hợp nhất'], ['newest', 'Hàng mới về'], ['discount', 'Giảm giá nhiều'],
  ['price_asc', 'Giá thấp đến cao'], ['price_desc', 'Giá cao đến thấp'], ['price_per_ml', 'Giá / ml thấp nhất'],
]
const MULTI = ['skin', 'concern', 'category', 'brand', 'volume', 'discount']
const PAGE = 20
const COLLECTION_NAME = { AWARDS: 'Guardian Awards', COMBO: 'Combo giá tốt', MEMBER: 'Giá Hội Cam', NEW: 'Hàng mới về', TRAVEL: 'Du lịch gọn nhẹ' }

/** Trang danh sách: ngành hàng, tìm kiếm, độc quyền, quà tặng. Bộ lọc nằm hết trên URL. */
export default function Listing({ preset }) {
  const { title: presetTitle, intro, ...presetQuery } = preset || {}
  const { slug } = useParams()
  const { meta, storeId, openAdvisor } = useApp()
  const [params, setParams] = useSearchParams()
  const [response, setResponse] = useState(null)
  const [error, setError] = useState(null)
  const [shown, setShown] = useState(PAGE)
  const [drawer, setDrawer] = useState(false)
  const [guide, setGuide] = useState(false)

  const department = meta.departments.find((d) => d.slug === slug)
  const q = params.get('q') || ''
  const sel = Object.fromEntries(MULTI.map((k) => [k, params.getAll(k)]))
  const minPrice = params.get('minPrice')
  const maxPrice = params.get('maxPrice')
  const minRating = params.get('minRating')
  const concernMode = params.get('concernMode')
  const showSkin = !slug || department?.code === 'FACE'
  const currentStore = storeId ? String(storeId) : null
  // Giữ điều kiện của liên kết cũ cho đến khi người dùng đổi bộ lọc cửa hàng.
  const legacyStore = params.get('inStore') === '1' ? currentStore : null
  const stockStore = params.getAll('stockStore')
  const activeStores = new Set(stockStore)
  if (legacyStore) activeStores.add(legacyStore)
  const displayStoreId = storeId ?? (stockStore.length === 1 ? stockStore[0] : null)
  const sort = params.get('sort') || (q ? 'relevance' : 'popular')
  // Từ trang bộ sưu tập bấm "Xem thêm" một ngành hàng: giữ phạm vi bộ sưu tập
  const collection = params.get('collection')
  const giftOnly = params.get('gift') === 'true'
  const exclusiveOnly = params.get('exclusive') === 'true'
  const [featured, setFeatured] = useState(null)

  const scope = qs({ q, department: slug, storeId: displayStoreId, ...presetQuery })
  const query = qs({
    q, ...sel, skin: showSkin ? sel.skin : [], concern: showSkin ? sel.concern : [], concernMode, minPrice, maxPrice, minRating, sort, department: slug,
    storeId: displayStoreId, stockStore, inStockOnly: !!currentStore, collection, gift: giftOnly || undefined, exclusive: exclusiveOnly || undefined, ...presetQuery,
  })
  const data = response?.scope === scope ? response.data : null
  const pending = !error && response?.query !== query

  useEffect(() => {
    let alive = true
    setError(null); setShown(PAGE)
    api('/api/products' + query).then((data) => alive && setResponse({ data, scope, query })).catch((e) => {
      if (!alive) return
      setResponse(null)
      setError(e.message)
    })
    return () => { alive = false }
  }, [query, scope])

  // "Nổi bật trong ngành hàng": 5 sản phẩm bán chạy nhất, chỉ hiện khi chưa lọc
  const plain = !!slug && [...params.keys()].length === 0
  useEffect(() => {
    if (!plain) { setFeatured(null); return }
    let alive = true
    api('/api/products' + qs({ department: slug, sort: 'popular', limit: 5, storeId, inStockOnly: !!storeId })).then((r) => alive && setFeatured(r.items)).catch(() => {})
    return () => { alive = false }
  }, [plain, slug, storeId])

  function update(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([k, v]) => {
      next.delete(k)
      if (Array.isArray(v)) v.forEach((x) => next.append(k, x))
      else if (v !== null && v !== undefined && v !== '') next.set(k, v)
    })
    setParams(next, { replace: true })
  }
  const toggle = (key, code) => update({ [key]: sel[key].includes(code) ? sel[key].filter((x) => x !== code) : [...sel[key], code] })
  function toggleStore(id) {
    const next = new Set(activeStores)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    update({ stockStore: [...next], inStore: null })
  }

  const title = slug ? department?.name : presetTitle ? presetTitle : preset?.exclusive ? 'Độc Quyền Guardian' : preset?.gift ? 'Mua Là Có Quà'
    : q ? `Kết quả cho “${q}”` : 'Tất cả sản phẩm'

  const f = data?.facets
  const storeOptions = f?.stores.map((s) => {
    const code = String(s.id)
    return { ...s, code, selected: activeStores.has(code) }
  }).sort((a, b) => Number(b.code === currentStore) - Number(a.code === currentStore))
  const nameOf = (list, code) => list?.find((x) => x.code === code)?.name || code
  const chips = [
    ...MULTI.filter((k) => showSkin || !['skin', 'concern'].includes(k)).flatMap((k) => sel[k].map((code) => ({
      key: k + code,
      label: k === 'skin' ? 'Da ' + nameOf(meta.skinTypes, code).toLowerCase() : k === 'concern' ? nameOf(meta.concerns, code)
        : k === 'category' ? nameOf(meta.categories, code) : k === 'volume' ? nameOf(f?.volumes, code) : k === 'discount' ? nameOf(f?.discounts, code) : code,
      clear: () => toggle(k, code),
    }))),
    ...(minPrice || maxPrice ? [{ key: 'price', label: `${money(Number(minPrice || 0))} – ${maxPrice ? money(Number(maxPrice)) : 'trở lên'}`, clear: () => update({ minPrice: null, maxPrice: null }) }] : []),
    ...(minRating ? [{ key: 'rating', label: `Từ ${minRating} sao`, clear: () => update({ minRating: null }) }] : []),
    ...(collection ? [{ key: 'col', label: 'Mục: ' + (COLLECTION_NAME[collection] || collection), clear: () => update({ collection: null }) }] : []),
    ...(giftOnly ? [{ key: 'gift', label: 'Mua là có quà', clear: () => update({ gift: null }) }] : []),
    ...(exclusiveOnly ? [{ key: 'excl', label: 'Độc quyền Guardian', clear: () => update({ exclusive: null }) }] : []),
    ...[...activeStores].map((id) => ({
      key: 'stockStore' + id,
      label: 'Còn hàng tại ' + (meta.stores.find((s) => String(s.id) === id)?.name || id),
      clear: () => toggleStore(id),
    })),
  ]
  const clearAll = () => setParams(Object.fromEntries([...params].filter(([key]) => ['q', 'all'].includes(key))), { replace: true })
  useEffect(() => {
    if (!drawer) return
    const mobile = window.matchMedia('(max-width: 820px)')
    if (!mobile.matches) {
      setDrawer(false)
      return
    }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const close = (e) => { if (e.key === 'Escape') setDrawer(false) }
    const closeOnDesktop = (e) => { if (!e.matches) setDrawer(false) }
    window.addEventListener('keydown', close)
    mobile.addEventListener('change', closeOnDesktop)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', close)
      mobile.removeEventListener('change', closeOnDesktop)
    }
  }, [drawer])

  // Tab ngang theo nhóm sản phẩm của ngành hàng
  const tabs = department && department.categories.length > 1 ? department.categories : []
  const oneCategory = sel.category.length === 1 ? sel.category[0] : null
  if (slug && !department) return <div className="wrap empty"><h2>Không tìm thấy danh mục</h2></div>


  return (
    <div className="wrap listing">
      <Crumbs items={[[title]]} />
      <div className="listing-head">
        <h1>{title} {data && <small>({data.total} sản phẩm)</small>}</h1>
        {department && (
          <button className="btn ghost" onClick={() => openAdvisor()}><Icon name="sparkle" size={16} /> Hỏi AI Beauty Advisor</button>
        )}
      </div>

      {intro}

      {plain && featured?.length > 0 && (
        <section className="block featured">
          <header><h2><Icon name="sparkle" /> Nổi bật trong {department?.name}</h2><small>Bán chạy nhất</small></header>
          <ProductGrid items={featured} badge={(p, i) => (i < 3 ? 'TOP ' + (i + 1) : null)} />
        </section>
      )}

      {tabs.length > 0 && (
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={!sel.category.length} className={!sel.category.length ? 'on' : ''} onClick={() => update({ category: [] })}>Tất cả</button>
          {tabs.map((c) => (
            <button key={c.code} role="tab" aria-selected={oneCategory === c.code} className={oneCategory === c.code ? 'on' : ''}
              onClick={() => update({ category: [c.code] })}>{c.name}</button>
          ))}
        </div>
      )}

      {department?.code === 'FACE' && (
        <button className="btn ghost block only-mobile guide-open" onClick={() => setGuide(true)}>
          <Icon name="face" size={18} /> Chọn theo loại da và mối quan tâm
        </button>
      )}
      {guide && <MegaMenu sheet onClose={() => setGuide(false)} />}

      {data?.interpreted.length > 0 && (
        <p className="understood"><Icon name="sparkle" size={14} /> Mình hiểu bạn đang tìm: {data.interpreted.map((i) => <em key={i.type + i.code}>{i.label}</em>)}</p>
      )}

      {chips.length > 0 && (
        <div className="chiprow">
          {chips.map((c) => <button key={c.key} className="chip outline" onClick={c.clear}>{c.label} <Icon name="x" size={12} /></button>)}
          <button className="textbtn" onClick={clearAll}>Xóa tất cả</button>
        </div>
      )}

      <div className="listing-body">
        <aside className={'filters' + (drawer ? ' open' : '')}>
          <div className="filters-head"><b><Icon name="filter" size={16} /> Bộ lọc</b>
            <button className="iconbtn only-mobile" aria-label="Đóng bộ lọc" onClick={() => setDrawer(false)}><Icon name="x" /></button></div>
          {f && (
            <>
              <Group title={slug ? "Nhóm sản phẩm" : "Danh mục sản phẩm"} options={f.categories} onToggle={(c) => toggle('category', c)} />
              <Group title="Thương hiệu" search options={f.brands} onToggle={(c) => toggle('brand', c)} />
              <PriceGroup lo={f.minPrice} hi={f.maxPrice} min={minPrice} max={maxPrice} onApply={(a, b) => update({ minPrice: a, maxPrice: b })} />
              <Section title="Đánh giá">
                {[5, 4, 3, 2, 1].map((r) => (
                  <label key={r} className="opt-line">
                    <input type="radio" name="rating" checked={minRating === String(r)} onChange={() => update({ minRating: r })} />
                    <span className="stars">{[1, 2, 3, 4, 5].map((i) => <Icon key={i} name="star" size={13} fill="currentColor" className={i <= r ? 'on' : ''} />)}</span> trở lên
                  </label>
                ))}
              </Section>
              <Group title="Mức giảm giá" options={f.discounts} onToggle={(c) => toggle('discount', c)} />
              {showSkin && <>
                <Group title="Mối quan tâm về da" options={f.concerns} onToggle={(c) => toggle('concern', c)} />
                {sel.concern.length > 1 && <label className="opt-line"><input type="checkbox" checked={concernMode === 'all'}
                  onChange={(e) => update({ concernMode: e.target.checked ? 'all' : null })} /> Khớp tất cả mối quan tâm</label>}
                <Group title="Loại da" options={f.skinTypes} onToggle={(c) => toggle('skin', c)} />
              </>}
              <Group title="Dung tích" options={f.volumes} onToggle={(c) => toggle('volume', c)} />
              {!preset?.gift && !preset?.exclusive && <Section title="Ưu đãi và bộ sản phẩm">
                {!preset?.collection && <label className="opt-line"><input type="checkbox" checked={collection === 'COMBO'}
                  onChange={(e) => update({ collection: e.target.checked ? 'COMBO' : null })} /> Combo & bộ sản phẩm</label>}
                <label className="opt-line"><input type="checkbox" checked={giftOnly}
                  onChange={(e) => update({ gift: e.target.checked ? 'true' : null })} /> Mua là có quà</label>
                <label className="opt-line"><input type="checkbox" checked={exclusiveOnly}
                  onChange={(e) => update({ exclusive: e.target.checked ? 'true' : null })} /> Độc quyền Guardian</label>
              </Section>}
              <Group title="Còn hàng tại cửa hàng" options={storeOptions} onToggle={toggleStore} />
            </>
          )}
          {drawer && (
            <div className="filters-actions only-mobile">
              <button className="btn ghost" onClick={clearAll}>Đặt lại</button>
              <button className="btn orange" onClick={() => setDrawer(false)}>
                {data ? `Xem ${data.total} sản phẩm` : 'Xem kết quả'}
              </button>
            </div>
          )}
        </aside>

        <section className="results" aria-busy={pending}>
          <div className="results-head">
            <b>{data ? `${data.total} sản phẩm` : 'Sản phẩm phù hợp'}</b>
            <button className="btn ghost only-mobile" onClick={() => setDrawer(true)}><Icon name="filter" size={16} /> Lọc</button>
            <label>Xếp theo:{' '}
              <select value={sort} onChange={(e) => update({ sort: e.target.value })}>
                {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          </div>
          {error && <p className="err">{error}</p>}
          {!data && !error && <p className="loading">Đang tải…</p>}
          {data && data.total === 0 && (
            <div className="empty card">
              <h3>Chưa có sản phẩm khớp bộ lọc</h3>
              {data.suggestions.map((s) => (
                <p key={s.group}>{s.label} → {s.count} sản phẩm</p>
              ))}
              {chips.length > 0
                ? <button className="btn orange" onClick={clearAll}>Xóa bộ lọc</button>
                : <Link to="/search" className="btn orange">Xem tất cả sản phẩm</Link>}{' '}
              <Link to="/advice" className="btn ghost">Hỏi AI Beauty Advisor</Link>
            </div>
          )}
          {data && <ProductGrid items={data.items.slice(0, shown)} cols={4} />}
          {data && data.items.length > shown && (
            <button className="btn ghost more-btn" onClick={() => setShown(shown + PAGE)}>Xem thêm {data.items.length - shown} sản phẩm</button>
          )}
        </section>
      </div>
    </div>
  )
}

function Section({ title, children }) {
  const [open, setOpen] = useState(true)
  return (
    <section className="fgroup">
      <button className="fgroup-head" aria-expanded={open} onClick={() => setOpen(!open)}>{title}<Icon name={open ? 'up' : 'down'} size={16} /></button>
      {open && <div>{children}</div>}
    </section>
  )
}

function Group({ title, options, onToggle, search }) {
  const [term, setTerm] = useState('')
  const [all, setAll] = useState(false)
  let list = options.filter((o) => o.count > 0 || o.selected)
  if (term) list = list.filter((o) => o.name.toLowerCase().includes(term.toLowerCase()))
  if (!list.length && !term) return null
  const visible = all || term ? list : list.slice(0, 6)
  return (
    <Section title={title}>
      {search && <input className="fsearch" placeholder="Tìm thương hiệu" aria-label="Tìm thương hiệu" value={term} onChange={(e) => setTerm(e.target.value)} />}
      {visible.map((o) => (
        <label key={o.code} className="opt-line">
          <input type="checkbox" checked={o.selected} onChange={() => onToggle(o.code)} />
          <span>{o.name}</span><small>({o.count})</small>
        </label>
      ))}
      {!term && list.length > 6 && <button className="textbtn" onClick={() => setAll(!all)}>{all ? 'Thu gọn' : `Xem thêm (${list.length - 6})`}</button>}
    </Section>
  )
}

function PriceGroup({ lo, hi, min, max, onApply }) {
  const ceil = Math.max(1000, Math.ceil(hi / 1000) * 1000)
  const floor = Math.floor(lo / 1000) * 1000
  const [range, setRange] = useState([floor, ceil])
  useEffect(() => { setRange([Number(min) || floor, Number(max) || ceil]) }, [min, max, floor, ceil])
  const [a, b] = range
  const pct = (v) => ((v - floor) / (ceil - floor || 1)) * 100
  const apply = () => onApply(a > floor ? a : null, b < ceil ? b : null)
  return (
    <Section title="Khoảng giá">
      <div className="range">
        <div className="track"><i style={{ left: pct(a) + '%', right: 100 - pct(b) + '%' }} /></div>
        <input type="range" aria-label="Giá thấp nhất" min={floor} max={ceil} step={1000} value={a}
          onChange={(e) => setRange([Math.min(Number(e.target.value), b), b])} onMouseUp={apply} onTouchEnd={apply} onKeyUp={apply} />
        <input type="range" aria-label="Giá cao nhất" min={floor} max={ceil} step={1000} value={b}
          onChange={(e) => setRange([a, Math.max(Number(e.target.value), a)])} onMouseUp={apply} onTouchEnd={apply} onKeyUp={apply} />
      </div>
      <div className="range-labels"><span>{money(a)}</span><span>{money(b)}</span></div>
    </Section>
  )
}
