import { useState } from 'react'
import { money } from '../api/client'
import { useApp } from '../context/AppContext'

/**
 * Bộ lọc thông minh: mỗi lựa chọn hiện số sản phẩm sẽ có nếu chọn (facet từ backend),
 * lựa chọn dẫn tới 0 kết quả bị làm mờ, nhiều nhóm lọc kết hợp được.
 *
 * filters = { q, skin[], concern[], category[], brand[], minPrice, maxPrice, inStockOnly, concernMode, sort }
 * Tất cả nằm trên URL -> mở sản phẩm rồi Back vẫn giữ bộ lọc, chia sẻ link được.
 */
export const EMPTY = { q: '', skin: [], concern: [], category: [], brand: [], stockStore: [], minPrice: '', maxPrice: '', inStockOnly: false, concernMode: 'any', sort: '' }

export function filtersFromParams(params) {
  const list = (k) => params.getAll(k).flatMap((x) => x.split(',')).filter(Boolean)
  return {
    q: params.get('q') || '',
    skin: list('skin'), concern: list('concern'), category: list('category'), brand: list('brand'), stockStore: list('stockStore'),
    minPrice: params.get('minPrice') || '', maxPrice: params.get('maxPrice') || '',
    inStockOnly: params.get('inStockOnly') === 'true',
    concernMode: params.get('concernMode') || 'any',
    sort: params.get('sort') || '',
  }
}

/** Bỏ các giá trị mặc định cho URL gọn. */
export function filtersToQuery(f) {
  return { ...f, concernMode: f.concernMode === 'all' ? 'all' : '', inStockOnly: f.inStockOnly || '' }
}

export function activeCount(f) {
  return f.skin.length + f.concern.length + f.category.length + f.brand.length + f.stockStore.length
    + (f.minPrice || f.maxPrice ? 1 : 0) + (f.inStockOnly ? 1 : 0)
}

/** "Quận 3, TP.HCM" -> "TP.HCM"; cửa hàng mẫu cũ không ghi thành phố -> TP.HCM */
const cityOf = (area) => (area.includes(',') ? area.split(',').pop().trim() : 'TP.HCM')

function StoreList({ stores, q, selected, current, onChange, onPickup }) {
  const k = q.toLowerCase()
  const shown = stores.filter((s) => (s.name + ' ' + s.area).toLowerCase().includes(k))
  const groups = {}
  shown.forEach((s) => { (groups[cityOf(s.area)] ||= []).push(s) })
  const ids = (list) => list.map((s) => String(s.id))
  const toggle = (id) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  const toggleCity = (list) => {
    const all = ids(list).every((id) => selected.includes(id))
    onChange(all ? selected.filter((x) => !ids(list).includes(x)) : [...new Set([...selected, ...ids(list)])])
  }
  if (!shown.length) return <p className="small muted">Không có cửa hàng phù hợp.</p>
  return (
    <div className="storelist">
      {Object.entries(groups).map(([city, list]) => (
        <div key={city} className="citygroup">
          <div className="cityhead">
            <b>{city}</b><span className="muted small"> · {list.length} cửa hàng</span>
            <button type="button" className="textbtn" onClick={() => toggleCity(list)}>
              {ids(list).every((id) => selected.includes(id)) ? 'Bỏ chọn' : 'Chọn cả ' + city}
            </button>
          </div>
          {list.map((s) => {
            const id = String(s.id), on = selected.includes(id)
            return (
              <div key={id} className={'storerow ' + (on ? 'on' : '') + (!on && s.count === 0 ? ' dead' : '')}>
                <label>
                  <input type="checkbox" checked={on} disabled={!on && s.count === 0} onChange={() => toggle(id)} />
                  <span><b>{s.name}</b>{s.id === current && <em className="here">Điểm nhận</em>}<small>{s.area}</small></span>
                </label>
                <span className="cnt">{s.count}</span>
                {s.id !== current && <button type="button" className="pickup" title="Đặt làm điểm nhận" onClick={() => onPickup(s)}>⌖</button>}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function Section({ title, children, defaultOpen = true, badge }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="fsec">
      <button type="button" className="fsec-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{title}{badge ? <em>{badge}</em> : null}</span><i>{open ? '−' : '+'}</i>
      </button>
      {open && <div className="fsec-body">{children}</div>}
    </div>
  )
}

function Chips({ values, selected, onToggle }) {
  return (
    <div className="chips">
      {values.map((v) => {
        const on = selected.includes(v.code)
        const dead = !on && v.count === 0
        return (
          <button type="button" key={v.code} disabled={dead} aria-pressed={on}
            className={'chip fchip ' + (on ? 'picked' : '') + (dead ? ' dead' : '')} onClick={() => onToggle(v.code)}>
            {v.name}<span className="cnt">{v.count}</span>
          </button>
        )
      })}
    </div>
  )
}

export default function FilterPanel({ filters, facets, onChange }) {
  const { store, setStoreId, toast } = useApp()
  const [storeQ, setStoreQ] = useState('')
  const [brandQ, setBrandQ] = useState('')
  const [showAllBrands, setShowAllBrands] = useState(false)
  const [price, setPrice] = useState({ min: '', max: '' })
  if (!facets) return <p className="muted small">Đang tải bộ lọc…</p>

  const toggle = (group, code) => {
    const cur = filters[group]
    onChange({ ...filters, [group]: cur.includes(code) ? cur.filter((c) => c !== code) : [...cur, code] })
  }

  const brands = facets.brands.filter((b) => b.name.toLowerCase().includes(brandQ.toLowerCase()))
  const shownBrands = showAllBrands || brandQ ? brands : brands.slice(0, 8)

  function pickRange(r) {
    if (r.selected) return onChange({ ...filters, minPrice: '', maxPrice: '' })
    const [lo, hi] = r.code.split('-')
    onChange({ ...filters, minPrice: lo === '0' ? '' : lo, maxPrice: hi })
  }

  function applyCustom(e) {
    e.preventDefault()
    const k = (v) => (v === '' ? '' : String(Math.round(Number(v) * 1000)))
    onChange({ ...filters, minPrice: k(price.min), maxPrice: k(price.max) })
  }

  return (
    <div className="fpanel">
      <Section title="Cửa hàng còn hàng" badge={(filters.stockStore.length + (filters.inStockOnly ? 1 : 0)) || null}>
        {store && (
          <label className={'stocktoggle ' + (filters.inStockOnly ? 'on' : '')}>
            <span><b>Còn tại điểm nhận của bạn: {store.name}</b><small>{facets.inStockCount} sản phẩm có sẵn để nhận</small></span>
            <input type="checkbox" role="switch" checked={filters.inStockOnly}
              onChange={(e) => onChange({ ...filters, inStockOnly: e.target.checked })} />
            <i className="switch" />
          </label>
        )}
        <p className="small">Hoặc chọn một hay nhiều cửa hàng khác – hiện sản phẩm còn ở <b>ít nhất một</b> cửa hàng đã chọn.</p>
        {facets.stores?.length > 6 && (
          <input className="entry" placeholder="Tìm cửa hàng, quận, thành phố" value={storeQ} onChange={(e) => setStoreQ(e.target.value)} />
        )}
        <StoreList stores={facets.stores || []} q={storeQ} selected={filters.stockStore} current={store?.id}
          onChange={(ids) => onChange({ ...filters, stockStore: ids })}
          onPickup={async (st) => { await setStoreId(st.id); toast('Đã đặt ' + st.name + ' làm điểm nhận') }} />
      </Section>

      <Section title="Danh mục" badge={filters.category.length || null}>
        <Chips values={facets.categories} selected={filters.category} onToggle={(c) => toggle('category', c)} />
      </Section>

      <Section title="Loại da" badge={filters.skin.length || null}>
        <Chips values={facets.skinTypes} selected={filters.skin} onToggle={(c) => toggle('skin', c)} />
      </Section>

      <Section title="Vấn đề muốn cải thiện" badge={filters.concern.length || null}>
        <Chips values={facets.concerns} selected={filters.concern} onToggle={(c) => toggle('concern', c)} />
        {filters.concern.length > 1 && (
          <div className="segmented" role="radiogroup" aria-label="Cách khớp vấn đề da">
            {[['any', 'Khớp bất kỳ'], ['all', 'Khớp tất cả']].map(([v, l]) => (
              <button type="button" key={v} role="radio" aria-checked={filters.concernMode === v}
                className={filters.concernMode === v ? 'on' : ''} onClick={() => onChange({ ...filters, concernMode: v })}>{l}</button>
            ))}
          </div>
        )}
      </Section>

      <Section title="Khoảng giá" badge={filters.minPrice || filters.maxPrice ? 1 : null}>
        <div className="pricelist">
          {facets.priceRanges.map((r) => (
            <button type="button" key={r.code} disabled={!r.selected && r.count === 0}
              className={'pricerow ' + (r.selected ? 'on' : '')} onClick={() => pickRange(r)}>
              <i className="radiomark" />{r.name}<span className="cnt">{r.count}</span>
            </button>
          ))}
        </div>
        <form className="pricecustom" onSubmit={applyCustom}>
          <input inputMode="numeric" placeholder="Từ …k" value={price.min} onChange={(e) => setPrice({ ...price, min: e.target.value.replace(/\D/g, '') })} />
          <span>–</span>
          <input inputMode="numeric" placeholder="Đến …k" value={price.max} onChange={(e) => setPrice({ ...price, max: e.target.value.replace(/\D/g, '') })} />
          <button className="secondary">Áp dụng</button>
        </form>
        {(filters.minPrice || filters.maxPrice) && (
          <p className="small">Đang lọc: {filters.minPrice ? money(Number(filters.minPrice)) : '0đ'} – {filters.maxPrice ? money(Number(filters.maxPrice)) : 'không giới hạn'}</p>
        )}
      </Section>

      <Section title="Thương hiệu" badge={filters.brand.length || null} defaultOpen={filters.brand.length > 0}>
        <input className="entry" placeholder="Tìm thương hiệu" value={brandQ} onChange={(e) => setBrandQ(e.target.value)} />
        <div className="brandlist">
          {shownBrands.map((b) => (
            <label key={b.code} className={'brandrow ' + (!b.selected && b.count === 0 ? 'dead' : '')}>
              <input type="checkbox" checked={b.selected} disabled={!b.selected && b.count === 0} onChange={() => toggle('brand', b.code)} />
              <span>{b.name}</span><span className="cnt">{b.count}</span>
            </label>
          ))}
          {!brandQ && brands.length > 8 && (
            <button type="button" className="textbtn" onClick={() => setShowAllBrands(!showAllBrands)}>
              {showAllBrands ? 'Thu gọn' : `Xem thêm ${brands.length - 8} thương hiệu`}
            </button>
          )}
        </div>
      </Section>
    </div>
  )
}
