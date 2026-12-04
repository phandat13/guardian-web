import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { api, money, qs } from '../api/client'
import Crumbs from '../components/Crumbs'
import Icon from '../components/Icon'
import { ProductGrid } from '../components/ProductCard'
import { useApp } from '../context/AppContext'
import { photoBg } from '../data/photos'
import Listing from './Listing'

const OVERLAY = { a: 'rgba(232,112,12,.93), rgba(232,112,12,.3)', b: 'rgba(120,76,32,.93), rgba(120,76,32,.3)', c: 'rgba(200,67,27,.93), rgba(200,67,27,.3)', d: 'rgba(29,122,140,.93), rgba(29,122,140,.3)' }

function Banner({ tag, title, text, theme = 'a', photo, children }) {
  return (
    <div className={'collection-banner ' + theme} style={photoBg(photo, OVERLAY[theme])}>
      <div><small>{tag}</small><h2>{title}</h2><p>{text}</p></div>
      {children}
    </div>
  )
}

/**
 * Trang bộ sưu tập: banner -> "Nổi bật nhất" -> mỗi ngành hàng một hàng sản phẩm nổi bật.
 * Thêm ?all=1 để xem danh sách đầy đủ có bộ lọc.
 */
function CollectionPage({ query, title, banner, topLabel, topSort = 'popular', topBadge, rowSort = 'popular', rowNote }) {
  const { meta, storeId } = useApp()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const [top, setTop] = useState(null)
  const [rows, setRows] = useState(null)
  const key = qs(query) + storeId

  useEffect(() => {
    let alive = true
    setTop(null); setRows(null)
    api('/api/products' + qs({ ...query, sort: topSort, limit: 5, storeId })).then((r) => alive && setTop(r))
    Promise.all(meta.departments.map((d) =>
      api('/api/products' + qs({ ...query, department: d.slug, sort: rowSort, limit: 5, storeId }))
        .then((r) => ({ d, r })).catch(() => ({ d, r: { total: 0, items: [] } }))))
      .then((list) => alive && setRows(list.filter((x) => x.r.total > 0)))
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  if (params.get('all')) return <Listing preset={{ ...query, title, intro: banner }} />

  return (
    <div className="wrap">
      <Crumbs items={[[title]]} />
      {banner}
      <section className="block featured">
        <header>
          <h2><Icon name="sparkle" /> {topLabel}</h2>
          {top && <small>{top.total} sản phẩm trong mục</small>}
          <Link to={pathname + '?all=1'} className="more">Xem tất cả</Link>
        </header>
        {top ? <ProductGrid items={top.items} badge={topBadge} /> : <p className="loading">Đang tải…</p>}
      </section>
      {rows?.map(({ d, r }) => (
        <section key={d.code} className="block">
          <header>
            <h2>{d.name}</h2>
            <small>{rowNote ? rowNote(r) : `${r.total} sản phẩm`}</small>
            <Link to={`/c/${d.slug}` + qs(listingParams(query))} className="more">Xem thêm</Link>
          </header>
          <ProductGrid items={r.items} />
        </section>
      ))}
      {rows && rows.length === 0 && <p className="empty">Chưa có sản phẩm trong mục này.</p>}
      <div className="center"><Link to={pathname + '?all=1'} className="btn ghost pill"><Icon name="filter" size={16} /> Xem tất cả và lọc chi tiết</Link></div>
    </div>
  )
}

// Tham số mà trang ngành hàng (/c/...) hiểu được
const listingParams = (q) => {
  const { collection, gift, exclusive } = q
  return { collection, gift, exclusive }
}

const rank = (p, i) => (i < 3 ? `TOP ${i + 1}` : null)

export const Awards = () => (
  <CollectionPage query={{ collection: 'AWARDS' }} title="Guardian Awards 2026" topLabel="Quán quân bán chạy" topBadge={rank}
    rowNote={() => 'Top 3 mỗi nhóm sản phẩm'}
    banner={<Banner photo="awards" tag="GUARDIAN AWARDS 2026" title="Top sản phẩm được yêu thích" text="3 sản phẩm bán chạy nhất của từng nhóm, xếp theo lượt mua (dữ liệu mẫu)." />} />
)

export const Combo = () => (
  <CollectionPage query={{ collection: 'COMBO' }} title="Combo giá tốt" topLabel="Combo giảm sâu nhất" topSort="discount"
    topBadge={(p) => (p.discountPercent ? `-${p.discountPercent}%` : null)}
    banner={<Banner photo="combo" tag="COMBO & BỘ QUÀ" title="Mua theo bộ, tiết kiệm hơn" text="Bộ quà tặng, set nhiều món và combo routine." theme="b" />} />
)

export const NewArrivals = () => (
  <CollectionPage query={{ collection: 'NEW' }} title="Hàng mới về" topLabel="Vừa lên kệ" topSort="newest" rowSort="newest" topBadge={() => 'MỚI'}
    banner={<Banner photo="newArrivals" tag="HÀNG MỚI VỀ" title="Vừa lên kệ" text="Những sản phẩm mới nhất tại Guardian (dữ liệu mẫu)." theme="c" />} />
)

export const Travel = () => (
  <CollectionPage query={{ collection: 'TRAVEL' }} title="Du lịch gọn nhẹ" topLabel="Cỡ mini bán chạy" topBadge={(p) => p.volumeLabel}
    banner={(
      <Banner photo="travel" tag="DU LỊCH GỌN NHẸ" title="Cỡ mini cho mọi chuyến đi" text="Chai, tuýp đến 50 ml và bản mini. Kiểm tra quy định chất lỏng của hãng bay trước khi bay." theme="d">
        <Link to="/cam-nang/mang-gi-khi-di-du-lich" className="btn pill">Đọc: Mang gì khi đi du lịch</Link>
      </Banner>
    )} />
)

export const BuyOneGetOne = () => (
  <CollectionPage query={{ gift: true }} title="Mua 1 tặng 1 & quà kèm" topLabel="Quà tặng hấp dẫn nhất" topBadge={() => 'CÓ QUÀ'}
    banner={<Banner photo="gift" tag="MUA LÀ CÓ QUÀ" title="Quà tặng kèm khi mua" text="Quà áp dụng theo từng sản phẩm, số lượng có hạn. Xem chi tiết quà ở trang sản phẩm." theme="b" />} />
)

export const Exclusive = () => (
  <CollectionPage query={{ exclusive: true }} title="Độc Quyền Guardian" topLabel="Độc quyền nổi bật" topBadge={() => 'ĐỘC QUYỀN'}
    banner={<Banner photo="exclusive" tag="ĐỘC QUYỀN GUARDIAN" title="Chỉ có tại Guardian" text="Sản phẩm phân phối độc quyền và thương hiệu riêng Guardian (dữ liệu mẫu)." theme="c" />} />
)

function MemberIntro() {
  const { customer, requireLogin, cart } = useApp()
  return (
    <Banner photo="member" tag="HỘI CAM" title={customer ? 'Bạn đang là thành viên Hội Cam' : 'Tham gia Hội Cam – miễn phí'}
      text="Giá riêng cho thành viên ở các sản phẩm dưới đây, mã HOICAM33 giảm 33K cho đơn từ 299K, lưu routine và nhắc mua lại." theme="a">
      <div className="chiprow">
        {customer
          ? <>{cart?.memberSaving > 0 && <span className="chip">Giỏ hiện tiết kiệm {money(cart.memberSaving)}</span>}<Link to="/account" className="btn pill">Tài khoản của tôi</Link></>
          : <button className="btn pill" onClick={() => requireLogin()}><Icon name="user" size={16} /> Đăng nhập / Đăng ký</button>}
        <Link to="/voucher" className="btn pill ghost">Xem voucher</Link>
      </div>
    </Banner>
  )
}

export const Member = () => (
  <CollectionPage query={{ collection: 'MEMBER' }} title="Ưu đãi Hội Cam" topLabel="Giá thành viên tốt nhất" topSort="discount"
    topBadge={(p) => (p.memberPrice ? 'HỘI CAM ' + money(p.memberPrice) : null)} banner={<MemberIntro />} />
)
