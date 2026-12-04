import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, qs, readList } from '../api/client'
import Icon from '../components/Icon'
import { ProductGrid } from '../components/ProductCard'
import { useApp } from '../context/AppContext'
import Cover from '../components/Cover'
import { ARTICLES } from '../data/articles'
import { photoBg } from '../data/photos'

const SLIDES = [
  { tag: 'GUARDIAN AWARDS 2026', title: 'Săn deal đẹp cuối năm', sub: 'Ưu đãi đến 40% · FREESHIP đơn từ 0đ', to: '/guardian-awards', theme: 'a', photo: 'hero1' },
  { tag: 'MUA LÀ CÓ QUÀ', title: "d'Alba White Truffle", sub: 'Tặng mặt nạ & kem chống nắng mini', to: '/products/114', theme: 'b', photo: 'hero2' },
  { tag: 'AI BEAUTY ADVISOR', title: 'Chưa biết chọn gì?', sub: 'Trả lời 7 câu hỏi, nhận tối đa 3 gợi ý', to: '/advice', theme: 'c', photo: 'hero3' },
]

const QUICK = [
  ['sparkle', 'Guardian Awards', '/guardian-awards'], ['gift', 'Mua 1 tặng 1', '/mua-1-tang-1'], ['box', 'Combo giá tốt', '/combo'],
  ['gift', 'Mua là có quà', '/qua-tang'], ['refresh', 'Mix & Match', '/routine'], ['phone', 'Độc quyền app', '/doc-quyen'],
  ['user', 'Hội Cam', '/hoi-cam'], ['bolt', 'Hàng mới về', '/hang-moi-ve'], ['tag', 'Độc quyền Guardian', '/doc-quyen'],
  ['bag', 'Du lịch gọn nhẹ', '/du-lich'], ['ticket', 'Cổng voucher', '/voucher'], ['truck', 'Tra cứu đơn hàng', '/account/orders'],
]

const NEEDS = [
  ['Trị mụn', '/c/cham-soc-da-mat?concern=ACNE_PRONE'], ['Mờ thâm', '/c/cham-soc-da-mat?concern=POST_ACNE_MARK'],
  ['Cấp ẩm', '/c/cham-soc-da-mat?concern=TIGHT_DRY'], ['Chống nắng', '/c/cham-soc-da-mat?category=SUNSCREEN'],
  ['Chống lão hóa', '/c/cham-soc-da-mat?concern=AGING'], ['Làm sạch sâu', '/c/cham-soc-da-mat?category=MAKEUP_REMOVER&category=CLEANSER'],
  ['Chăm sóc tóc', '/c/cham-soc-toc'], ['Quà cho bé', '/c/me-va-be'],
]

const TABS = [
  ['Mua là có quà', { gift: true }], ['Giảm sâu', { sort: 'discount' }],
  ['Độc quyền Guardian', { exclusive: true }], ['Hàng mới về', { collection: 'NEW' }],
]

function useProducts(params) {
  const key = qs(params)
  const [data, setData] = useState(null)
  useEffect(() => {
    let alive = true
    api('/api/products' + key).then((r) => alive && setData(r)).catch(() => alive && setData({ items: [] }))
    return () => { alive = false }
  }, [key])
  return data
}

function Carousel() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => setI((i + 1) % SLIDES.length), 5000)
    return () => clearTimeout(t)
  }, [i])
  const s = SLIDES[i]
  return (
    <div className="hero">
      <Link to={s.to} className={'slide ' + s.theme} style={photoBg(s.photo, s.theme === 'b' ? 'rgba(120,76,32,.92), rgba(120,76,32,.25)' : s.theme === 'c' ? 'rgba(200,67,27,.92), rgba(200,67,27,.25)' : undefined)}>
        <span>{s.tag}</span><h1>{s.title}</h1><p>{s.sub}</p><em>Khám phá ngay</em>
      </Link>
      <button className="arrow l" aria-label="Banner trước" onClick={() => setI((i + SLIDES.length - 1) % SLIDES.length)}><Icon name="left" /></button>
      <button className="arrow r" aria-label="Banner sau" onClick={() => setI((i + 1) % SLIDES.length)}><Icon name="right" /></button>
      <div className="dots">{SLIDES.map((x, k) => <button key={x.theme} aria-label={'Banner ' + (k + 1)} className={k === i ? 'on' : ''} onClick={() => setI(k)} />)}</div>
    </div>
  )
}

/** Đếm ngược đến hết ngày (giờ máy khách). */
function Countdown() {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const end = new Date(now); end.setHours(24, 0, 0, 0)
  const s = Math.max(0, Math.floor((end - now) / 1000))
  return (
    <span className="countdown">
      {[Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((v, i) => <b key={i}>{String(v).padStart(2, '0')}</b>)}
    </span>
  )
}

export default function Home() {
  const { meta, storeId, store, setStorePicker, openAdvisor, customer } = useApp()
  const [tab, setTab] = useState(0)
  const [reco, setReco] = useState(null)
  const flash = useProducts({ sort: 'discount', limit: 5, storeId })
  const tabbed = useProducts({ ...TABS[tab][1], limit: 10, storeId })
  const best = useProducts({ sort: 'popular', limit: 10, storeId })
  const all = useProducts({ limit: 1 })

  useEffect(() => {
    api('/api/products/recommended' + qs({ viewed: readList('gdn_viewed'), q: readList('gdn_q').slice(0, 3).join(' '), storeId, limit: 5 }))
      .then(setReco).catch(() => setReco(null))
  }, [storeId, customer])

  const brands = all?.facets.brands.slice().sort((a, b) => b.count - a.count).slice(0, 12) || []
  const face = meta.departments.find((d) => d.code === 'FACE')

  return (
    <div className="wrap home">
      <div className="hero-row">
        <Carousel />
        <div className="side-banners">
          <Link to="/voucher" className="side a photo" style={photoBg('voucher', 'rgba(255,227,199,.96), rgba(255,227,199,.55)', 700)}><b>Voucher đến 100K</b><span>Cho đơn từ 699K</span></Link>
          <Link to="/stores" className="side b photo" style={photoBg('pickup', 'rgba(229,244,234,.96), rgba(229,244,234,.5)', 700)}><b>Nhận tại cửa hàng</b><span>Giữ hàng, trả tại quầy</span></Link>
        </div>
      </div>

      <div className="quickgrid">
        {QUICK.map(([icon, label, to]) => (
          <Link key={label} to={to}><span><Icon name={icon} size={24} /></span>{label}</Link>
        ))}
      </div>

      <div className="shortcut-row">
        <button className="shortcut ai" onClick={() => openAdvisor()}>
          <Icon name="sparkle" size={28} />
          <span><b>AI Beauty Advisor</b><small>Gợi ý theo loại da, nhu cầu và ngân sách</small></span>
          <em>Bắt đầu</em>
        </button>
        <button className="shortcut" onClick={() => setStorePicker({})}>
          <Icon name="store" size={28} />
          <span><b>{store ? 'Guardian ' + store.name : 'Chọn cửa hàng của bạn'}</b><small>{store ? store.address : 'Xem hàng còn tại cửa hàng trước khi đến'}</small></span>
          <em>{store ? 'Đổi' : 'Chọn'}</em>
        </button>
      </div>

      <section className="flash">
        <header>
          <h2><Icon name="bolt" fill="currentColor" /> Duy Nhất <i>FLASH SALE</i></h2>
          <Countdown />
          <Link to="/search?sort=discount" className="seeall">Xem tất cả</Link>
        </header>
        {flash && <ProductGrid items={flash.items} />}
      </section>

      <section className="block">
        <div className="tabs center" role="tablist">
          {TABS.map(([label], i) => <button key={label} role="tab" aria-selected={tab === i} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{label}</button>)}
        </div>
        {tabbed ? <ProductGrid items={tabbed.items} /> : <p className="loading">Đang tải…</p>}
      </section>

      <section className="block" id="lua-chon">
        <header><h2>{reco?.personalized ? 'Gợi ý dành cho bạn' : 'Lựa chọn cho bạn'}</h2>
          <small>{reco?.personalized ? 'Dựa trên sản phẩm bạn đã xem, tìm kiếm và mua' : 'Xem vài sản phẩm để nhận gợi ý riêng'}</small></header>
        {reco && <ProductGrid items={reco.items} />}
      </section>

      <section className="block skinshop">
        <header><h2>Mua theo loại da</h2></header>
        <div className="tiles five">
          {meta.skinTypes.map((s) => (
            <Link key={s.code} to={`/c/${face.slug}?skin=${s.code}`} className="tile"><span><Icon name="face" size={28} /></span>Da {s.name.toLowerCase()}</Link>
          ))}
        </div>
        <header><h2>Mua theo vấn đề da</h2></header>
        <div className="chiprow">
          {meta.concerns.map((c) => <Link key={c.code} to={`/c/${face.slug}?concern=${c.code}`} className="chip soft"><Icon name="drop" size={14} /> {c.name}</Link>)}
        </div>
      </section>

      <section className="block">
        <header><h2>Sản phẩm bán chạy</h2><Link to="/search?sort=popular" className="more">Xem tất cả</Link></header>
        {best && <ProductGrid items={best.items} />}
      </section>

      <section className="block">
        <header><h2>Tìm theo nhu cầu</h2></header>
        <div className="tiles four">
          {NEEDS.map(([label, to]) => <Link key={label} to={to} className="tile row"><span><Icon name="sparkle" /></span>{label}</Link>)}
        </div>
      </section>

      <section className="block">
        <header><h2>Danh mục quan tâm</h2></header>
        <div className="tiles seven">
          {meta.departments.map((d, i) => (
            <Link key={d.code} to={'/c/' + d.slug} className="tile"><span><Icon name={['face', 'sparkle', 'drop', 'shield', 'tube', 'heart', 'user'][i]} size={28} /></span>{d.name}</Link>
          ))}
        </div>
      </section>

      <section className="block">
        <header><h2>Thương hiệu nổi bật</h2><Link to="/thuong-hieu" className="more">Xem tất cả</Link></header>
        <div className="brandgrid">{brands.map((b) => <Link key={b.code} to={'/search' + qs({ brand: b.code })}>{b.name}</Link>)}</div>
      </section>

      <section className="block" id="cam-nang">
        <header><h2>Tin tức & Cẩm nang làm đẹp</h2><Link to="/cam-nang" className="more">Xem tất cả</Link></header>
        <div className="articles">
          {ARTICLES.slice(0, 3).map((a) => (
            <Link key={a.slug} to={'/cam-nang/' + a.slug}><Cover a={a} /><small className="art-meta">{a.topic} · {a.minutes} phút đọc</small><b>{a.title}</b><p>{a.summary}</p></Link>
          ))}
        </div>
      </section>
    </div>
  )
}
