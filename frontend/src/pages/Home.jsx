import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, qs, readList } from '../api/client'
import Icon from '../components/Icon'
import { ProductGrid } from '../components/ProductCard'
import { useApp } from '../context/AppContext'
import Cover from '../components/Cover'
import { ARTICLES } from '../data/articles'
import { photo } from '../data/photos'

const SLIDES = [
  { tag: 'Guardian Awards 2026', title: 'Mùa săn deal đẹp', description: 'Khám phá sản phẩm bán chạy và ưu đãi chăm sóc sắc đẹp cuối năm.', to: '/guardian-awards', photo: 'hero1', action: 'Xem sản phẩm nổi bật' },
  { tag: 'Mua là có quà', title: 'Mua sắm, nhận quà', description: 'Xem sản phẩm có quà tặng kèm và điều kiện áp dụng.', to: '/qua-tang', photo: 'hero2', action: 'Xem quà tặng' },
  { tag: 'AI Beauty Advisor', title: 'Tìm sản phẩm hợp với bạn', description: 'Nhận tối đa 3 gợi ý theo loại da, nhu cầu và ngân sách.', to: '/advice', photo: 'hero3', action: 'Bắt đầu tư vấn' },
]

const QUICK = [
  ['sparkle', 'Guardian Awards', '/guardian-awards'], ['gift', 'Mua là có quà', '/qua-tang'], ['box', 'Combo giá tốt', '/combo'],
  ['user', 'Hội Cam', '/hoi-cam'], ['bolt', 'Hàng mới về', '/hang-moi-ve'],
  ['tag', 'Độc quyền Guardian', '/doc-quyen'], ['bag', 'Du lịch gọn nhẹ', '/du-lich'],
  ['ticket', 'Cổng voucher', '/voucher'], ['truck', 'Tra cứu đơn hàng', '/account/orders'],
]

const NEEDS = [
  ['Da dễ nổi mụn', '/c/cham-soc-da-mat?concern=ACNE_PRONE'], ['Mờ thâm', '/c/cham-soc-da-mat?concern=POST_ACNE_MARK'],
  ['Cấp ẩm', '/c/cham-soc-da-mat?concern=TIGHT_DRY'], ['Chống nắng', '/c/cham-soc-da-mat?category=SUNSCREEN'],
  ['Chống lão hóa', '/c/cham-soc-da-mat?concern=AGING'], ['Làm sạch sâu', '/c/cham-soc-da-mat?category=MAKEUP_REMOVER&category=CLEANSER'],
  ['Chăm sóc tóc', '/c/cham-soc-toc'], ['Mẹ và bé', '/c/me-va-be'],
]

const DEALS = { sort: 'discount', discount: ['10-20', '20-30', 'gt30'] }
const DEALS_URL = '/search' + qs(DEALS)
const TABS = [
  ['Mua là có quà', { gift: true }, '/qua-tang'],
  ['Giảm sâu', DEALS, DEALS_URL],
  ['Độc quyền Guardian', { exclusive: true }, '/doc-quyen'],
  ['Hàng mới về', { collection: 'NEW' }, '/hang-moi-ve'],
]

function useProducts(params) {
  const key = qs(params)
  const [result, setResult] = useState(null)
  useEffect(() => {
    let alive = true
    api('/api/products' + key)
      .then((data) => alive && setResult({ key, data }))
      .catch((e) => alive && setResult({ key, error: e.message }))
    return () => { alive = false }
  }, [key])
  return result?.key === key ? result : null
}

function HomeProducts({ result }) {
  if (!result) return <p className="loading">Đang tải sản phẩm…</p>
  if (result.error) return <p className="err" role="status">{result.error}</p>
  if (!result.data.items.length) return <p className="empty">Hiện chưa có sản phẩm trong mục này.</p>
  return <ProductGrid items={result.data.items} />
}

function Carousel() {
  const [index, setIndex] = useState(0)
  const slide = SLIDES[index]
  const step = (direction) => setIndex((current) => (current + SLIDES.length + direction) % SLIDES.length)
  return (
    <section className={'hero ' + slide.photo} aria-label="Chương trình nổi bật">
      <img className="slide-image" src={photo(slide.photo, 1250)} alt="" fetchPriority={index === 0 ? 'high' : 'auto'} />
      <div className="slide">
        <span>{slide.tag}</span>
        <h1>{slide.title}</h1>
        <p>{slide.description}</p>
        <Link to={slide.to} className="btn orange pill">{slide.action}</Link>
      </div>
      <div className="hero-controls">
        <button aria-label="Banner trước" onClick={() => step(-1)}><Icon name="left" size={16} /></button>
        <div className="dots">{SLIDES.map((item, i) => (
          <button key={item.photo} aria-label={item.tag} aria-pressed={i === index} onClick={() => setIndex(i)} />
        ))}</div>
        <button aria-label="Banner sau" onClick={() => step(1)}><Icon name="right" size={16} /></button>
      </div>
    </section>
  )
}

export default function Home() {
  const { meta, storeId, store, setStorePicker, openAdvisor, customer, skinProfile } = useApp()
  const [tab, setTab] = useState(0)
  const [bestDepartment, setBestDepartment] = useState('')
  const [reco, setReco] = useState(null)
  const deals = useProducts({ ...DEALS, limit: 5, storeId })
  const tabbed = useProducts({ ...TABS[tab][1], limit: 5, storeId })
  const best = useProducts({ sort: 'popular', department: bestDepartment, limit: 5, storeId })
  const all = useProducts({ limit: 1 })

  useEffect(() => {
    let alive = true
    api('/api/products/recommended' + qs({ viewed: readList('gdn_viewed'), q: readList('gdn_q').slice(0, 3).join(' '), storeId, limit: 5 }))
      .then((data) => alive && setReco({ data })).catch((e) => alive && setReco({ error: e.message }))
    return () => { alive = false }
  }, [storeId, customer])

  const brands = all?.data?.facets.brands.slice().sort((a, b) => b.count - a.count).slice(0, 12) || []
  const face = meta.departments.find((d) => d.code === 'FACE')

  return (
    <div className="wrap home">
      <div className="hero-row">
        <Carousel />
        <div className="side-banners">
          <Link to="/voucher" className="side a">
            <span><b>Voucher đến 100K</b><small>Cho đơn từ 699K</small><em>Xem voucher</em></span>
            <i><Icon name="ticket" size={39} /></i>
          </Link>
          <Link to="/stores" className="side b">
            <span><b>Nhận tại cửa hàng</b><small>Kiểm tra hàng trước khi đặt</small><em>Tìm cửa hàng</em></span>
            <i><Icon name="store" size={39} /></i>
          </Link>
        </div>
      </div>

      <nav className="quickgrid" aria-label="Ưu đãi và tiện ích">
        {QUICK.map(([icon, label, to]) => (
          <Link key={label} to={to}><span><Icon name={icon} size={24} /></span>{label}</Link>
        ))}
      </nav>

      <div className="shortcut-row">
        <button className="shortcut ai" onClick={() => openAdvisor()}>
          <Icon name="sparkle" size={26} />
          <span><b>AI Beauty Advisor</b><small>Gợi ý theo loại da, nhu cầu và ngân sách</small></span>
          <em>Bắt đầu</em>
        </button>
        <button className="shortcut" onClick={() => setStorePicker({})}>
          <Icon name="store" size={26} />
          <span><b>{store ? 'Guardian ' + store.name : 'Chọn cửa hàng của bạn'}</b><small>{store ? store.address : 'Xem hàng còn tại cửa hàng trước khi đến'}</small></span>
          <em>{store ? 'Đổi' : 'Chọn'}</em>
        </button>
      </div>

      <SkinRecommendations key={JSON.stringify([customer?.id, skinProfile?.measuredAt, skinProfile?.personalizationEnabled, storeId])} />

      <section className="flash">
        <header>
          <h2><Icon name="bolt" fill="currentColor" /> Ưu đãi nổi bật</h2>
          <Link to={DEALS_URL} className="seeall">Xem tất cả</Link>
        </header>
        <HomeProducts result={deals} />
      </section>

      <section className="block">
        <header><h2>Mua sắm theo ưu đãi</h2><Link to={TABS[tab][2]} className="more">Xem tất cả</Link></header>
        <div className="tabs" role="group" aria-label="Loại ưu đãi">
          {TABS.map(([label], i) => <button key={label} aria-pressed={tab === i} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{label}</button>)}
        </div>
        <HomeProducts result={tabbed} />
      </section>

      <section className="block" id="lua-chon">
        <header><h2>{reco?.data?.personalized ? 'Gợi ý dành cho bạn' : 'Lựa chọn cho bạn'}</h2></header>
        <HomeProducts result={reco} />
      </section>

      <section className="block">
        <header><h2>Tìm theo nhu cầu</h2></header>
        <div className="tiles four">
          {NEEDS.map(([label, to]) => <Link key={label} to={to} className="tile row"><span><Icon name="sparkle" /></span>{label}</Link>)}
        </div>
      </section>

      {face && (
        <section className="block skinshop">
          <header><h2>Mua theo loại da</h2></header>
          <div className="tiles five">
            {meta.skinTypes.map((s) => (
              <Link key={s.code} to={'/c/' + face.slug + qs({ skin: s.code })} className="tile">
                <span><Icon name="face" size={28} /></span>Da {s.name.toLowerCase()}
              </Link>
            ))}
          </div>
          <header><h2>Mua theo vấn đề da</h2></header>
          <div className="chiprow">
            {meta.concerns.map((c) => <Link key={c.code} to={'/c/' + face.slug + qs({ concern: c.code })} className="chip soft"><Icon name="drop" size={14} /> {c.name}</Link>)}
          </div>
        </section>
      )}

      <section className="block">
        <header><h2>Danh mục quan tâm</h2></header>
        <div className="tiles seven">
          {meta.departments.map((d, i) => (
            <Link key={d.code} to={'/c/' + d.slug} className="tile"><span><Icon name={['face', 'sparkle', 'drop', 'shield', 'tube', 'heart', 'user'][i]} size={28} /></span>{d.name}</Link>
          ))}
        </div>
      </section>

      <section className="block">
        <header>
          <h2>Sản phẩm bán chạy</h2>
          <select aria-label="Ngành hàng bán chạy" value={bestDepartment} onChange={(e) => setBestDepartment(e.target.value)}>
            <option value="">Mọi ngành hàng</option>
            {meta.departments.map((d) => <option key={d.code} value={d.slug}>{d.name}</option>)}
          </select>
          <Link to={(bestDepartment ? '/c/' + bestDepartment : '/search') + '?sort=popular'} className="more">Xem tất cả</Link>
        </header>
        <HomeProducts result={best} />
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

function SkinRecommendations() {
  const { storeId, skinProfile, meta } = useApp()
  const [recommendations, setRecommendations] = useState(null)
  const enabled = !!skinProfile?.personalizationEnabled

  useEffect(() => {
    if (!enabled) return
    let alive = true
    api('/api/skin-profile/recommendations' + qs({ storeId }))
      .then((items) => { if (alive) setRecommendations({ items: items.slice(0, 5) }) })
      .catch((error) => { if (alive) setRecommendations({ error: error.message }) })
    return () => { alive = false }
  }, [enabled, storeId])

  const skin = meta.skinTypes.find((type) => type.code === skinProfile?.skinType)
  return (
    <section className="home-skin" id="goi-y-ho-so-da">
      <header>
        <span className="skin-symbol"><Icon name="face" size={26} /></span>
        <div>
          <h2>{enabled ? 'Gợi ý theo hồ sơ da' : 'Hồ sơ da của bạn'}</h2>
          <p>{enabled
            ? (skin ? 'Da ' + skin.name.toLowerCase() + ' · ' : '') + 'Gợi ý dựa trên nhãn sản phẩm' + (skinProfile.demo ? ' và kết quả soi da mẫu.' : '.')
            : skinProfile ? 'Bật cá nhân hóa để xem sản phẩm phù hợp với kết quả soi da.' : 'Liên kết kết quả soi da tại cửa hàng để nhận gợi ý sản phẩm.'}</p>
        </div>
        <Link className="btn ghost" to="/account/skin-profile">Xem hồ sơ da <Icon name="right" size={16} /></Link>
      </header>
      {enabled && (
        !recommendations ? <p className="loading">Đang tìm sản phẩm phù hợp…</p> :
          recommendations.error ? <p className="err" role="status">{recommendations.error}</p> :
          recommendations.items.length ? <ProductGrid items={recommendations.items.map((item) => item.product)} /> :
          <p className="muted">Chưa có sản phẩm khớp với hồ sơ da {storeId ? 'tại cửa hàng đã chọn.' : 'trong danh mục.'}</p>
      )}
    </section>
  )
}
