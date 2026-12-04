import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, qs } from '../api/client'
import Cover from '../components/Cover'
import Crumbs from '../components/Crumbs'
import Icon from '../components/Icon'
import { ProductGrid } from '../components/ProductCard'
import { useApp } from '../context/AppContext'
import { ARTICLES } from '../data/articles'

/** Danh sách bài cẩm nang. */
export function GuideList() {
  const topics = ['Tất cả', ...new Set(ARTICLES.map((a) => a.topic))]
  const [topic, setTopic] = useState('Tất cả')
  const list = ARTICLES.filter((a) => topic === 'Tất cả' || a.topic === topic)
  return (
    <div className="wrap">
      <Crumbs items={[['Cẩm nang làm đẹp']]} />
      <h1 className="page-title">Cẩm nang làm đẹp</h1>
      <div className="chiprow">{topics.map((t) => <button key={t} className={'chip' + (t === topic ? ' on' : '')} onClick={() => setTopic(t)}>{t}</button>)}</div>
      <div className="articles">
        {list.map((a) => (
          <Link key={a.slug} to={'/cam-nang/' + a.slug}>
            <Cover a={a} />
            <small className="art-meta">{a.topic} · {a.minutes} phút đọc</small>
            <b>{a.title}</b><p>{a.summary}</p>
          </Link>
        ))}
      </div>
      <p className="tiny">Bài viết mẫu cho bản prototype, mang tính tham khảo chung, không thay thế tư vấn của dược sĩ hoặc bác sĩ.</p>
    </div>
  )
}

/** Một bài cẩm nang + sản phẩm liên quan. */
export function GuideArticle() {
  const { slug } = useParams()
  const { storeId, openAdvisor } = useApp()
  const a = ARTICLES.find((x) => x.slug === slug)
  const [items, setItems] = useState(null)

  useEffect(() => {
    if (!a) return
    window.scrollTo(0, 0)
    setItems(null)
    api('/api/products' + qs({ ...a.related, storeId, limit: 5 })).then((r) => setItems(r.items)).catch(() => setItems([]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  if (!a) return <div className="wrap empty"><h2>Không tìm thấy bài viết</h2><Link to="/cam-nang" className="btn orange">Về Cẩm nang</Link></div>
  const others = ARTICLES.filter((x) => x.slug !== slug).slice(0, 3)

  return (
    <div className="wrap">
      <Crumbs items={[['Cẩm nang làm đẹp', '/cam-nang'], [a.title]]} />
      <div className="article-layout">
        <article className="article card">
          <Cover a={a} big />
          <small className="art-meta">{a.topic} · {a.minutes} phút đọc · Bài viết mẫu</small>
          <h1>{a.title}</h1>
          <p className="lead">{a.summary}</p>
          {a.sections.map((s) => (
            <section key={s.h}>
              <h2>{s.h}</h2>
              {s.p?.map((t) => <p key={t}>{t}</p>)}
              {s.list && <ul>{s.list.map((t) => <li key={t}>{t}</li>)}</ul>}
            </section>
          ))}
          <div className="benefit-box tip"><Icon name="sparkle" /> <span>{a.tip}</span></div>
          <div className="chiprow">
            <button className="btn orange" onClick={() => openAdvisor()}><Icon name="sparkle" size={16} /> Hỏi Trợ lý AI</button>
            <Link to={a.more} className="btn ghost">Xem sản phẩm phù hợp</Link>
          </div>
          <p className="tiny">Nội dung tham khảo chung, không thay thế tư vấn của dược sĩ hoặc bác sĩ da liễu.</p>
        </article>
        <aside>
          <div className="card">
            <h3>Bài viết khác</h3>
            {others.map((o) => <Link key={o.slug} to={'/cam-nang/' + o.slug} className="other-art"><span className={'dot ' + o.cover} />{o.title}</Link>)}
            <Link to="/cam-nang" className="textbtn">Tất cả bài viết</Link>
          </div>
        </aside>
      </div>
      <section className="block">
        <header><h2>Sản phẩm liên quan</h2><Link to={a.more} className="more">Xem tất cả</Link></header>
        {items ? <ProductGrid items={items} /> : <p className="loading">Đang tải…</p>}
      </section>
    </div>
  )
}
