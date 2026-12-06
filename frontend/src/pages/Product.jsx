import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, fmtDate, money, qs, readList } from '../api/client'
import ComboShelf from '../components/ComboShelf'
import Crumbs from '../components/Crumbs'
import Icon from '../components/Icon'
import { Price, Stars } from '../components/Price'
import ProductArt, { photoOf } from '../components/ProductArt'
import ProductIntroduction from '../components/ProductIntroduction'
import { ProductGrid } from '../components/ProductCard'
import StockBadge from '../components/StockBadge'
import { useApp } from '../context/AppContext'

const TABS = [['intro', 'Giới thiệu'], ['benefit', 'Công dụng'], ['ingredient', 'Thành phần'], ['usage', 'Hướng dẫn sử dụng'], ['specs', 'Thông tin thêm'], ['reviews', 'Đánh giá']]
const shortDate = (iso) => iso.slice(8, 10) + '.' + iso.slice(5, 7)

export default function Product() {
  const { id } = useParams()
  const nav = useNavigate()
  const app = useApp()
  const { meta, storeId, store, customer, recordView, quickAdd, setStorePicker, openAdvisor, toast } = app
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [loadedStore, setLoadedStore] = useState(undefined)
  const [qty, setQty] = useState(1)
  const [view, setView] = useState(0)
  const [adding, setAdding] = useState(false)
  const [sticky, setSticky] = useState(false)
  const [activeTab, setActiveTab] = useState('intro')
  const buyRef = useRef(null)
  const tabsRef = useRef(null)
  const clickedTab = useRef(null)
  const loadedId = d?.product.id

  useEffect(() => {
    let alive = true
    setError(null)
    api('/api/products/' + id + qs({ storeId }))
      .then((r) => { if (alive) { setD(r); setLoadedStore(storeId); recordView(r.product.id) } })
      .catch((e) => alive && setError(e.message))
    return () => { alive = false }
  }, [id, storeId, customer, recordView])

  useEffect(() => { setQty(1) }, [id, storeId])
  useEffect(() => { clickedTab.current = null; setView(0); setActiveTab('intro'); setSticky(false) }, [id])

  useEffect(() => {
    const onScroll = () => setSticky(buyRef.current ? buyRef.current.getBoundingClientRect().bottom < 0 : false)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const tabs = tabsRef.current
    if (!tabs) return
    const sections = TABS.map(([key]) => [key, document.getElementById('tab-' + key)])
    const intro = sections[0][1]
    let frame = 0

    function update() {
      frame = 0
      if (clickedTab.current && Math.abs(window.scrollY - clickedTab.current.y) <= 12) return
      clickedTab.current = null
      const line = tabs.getBoundingClientRect().bottom + 22
      let current = 'intro'
      for (const [key, section] of sections) {
        if (!section) continue
        const bounds = section.getBoundingClientRect()
        // Desktop information is alongside the article. On mobile it has its own scroll position.
        if (key === 'specs' && bounds.left > intro.getBoundingClientRect().left + 16) continue
        if (bounds.top <= line) current = key
      }
      setActiveTab(current)
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    const observer = new ResizeObserver(schedule)
    for (const [, section] of sections) if (section) observer.observe(section)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    schedule()
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [loadedId])

  useEffect(() => {
    const tabs = tabsRef.current
    const active = tabs?.querySelector('[aria-current="location"]')
    if (!active) return
    const rail = tabs.getBoundingClientRect()
    const tab = active.getBoundingClientRect()
    if (tab.left < rail.left || tab.right > rail.right) {
      tabs.scrollBy({ left: tab.left - rail.left - (rail.width - tab.width) / 2 })
    }
  }, [activeTab, loadedId])

  if (error) return <div className="wrap empty"><h2>{error}</h2><Link to="/search" className="btn orange">Tìm sản phẩm khác</Link></div>
  if (!d || String(d.product.id) !== id) return <p className="loading">Đang tải…</p>

  const p = d.product
  const photos = [0, 1, 2].filter((v) => v === 0 || photoOf(p, v))
  const dept = meta.departments.find((x) => x.code === p.department)
  const wished = app.wishlist.includes(p.id)
  const stock = loadedStore === storeId ? p.stock : null
  const receiving = app.cart?.deliveryMode === 'PICKUP'
  const alreadyInCart = app.cart?.items.find((item) => item.productId === p.id)?.quantity || 0
  const limit = Math.max(0, Math.min(20, receiving && stock ? stock.quantity : 20) - alreadyInCart)
  const loadingStock = !!storeId && loadedStore !== storeId
  const out = receiving && stock?.quantity === 0
  const buyDisabled = limit < qty || loadingStock || adding || !app.cart
  const jump = (key) => {
    const section = document.getElementById('tab-' + key)
    if (!section) return
    if (section instanceof HTMLDetailsElement) section.open = true
    setActiveTab(key)
    section.scrollIntoView({ block: 'start', behavior: 'instant' })
    clickedTab.current = { y: window.scrollY }
  }

  async function buy(buyNow) {
    if (buyDisabled) return
    setAdding(true)
    try {
      if (await quickAdd(p, qty) && buyNow) nav('/checkout')
    } finally { setAdding(false) }
  }
  function compare() {
    const other = d.variants.find((v) => v.id !== p.id) || d.related[0]
    if (other) app.setCompare([p.id, other.id])
    else toast('Chưa có sản phẩm cùng nhóm để so sánh')
  }
  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast('Đã sao chép đường dẫn sản phẩm')
    } catch { toast(window.location.href) }
  }

  const pickStore = () => setStorePicker({ product: p })
  const title = [p.brand, p.name, p.volumeLabel].filter(Boolean).join(' ')
  const gallery = (
    <div className="gallery">
      <div className="main-art">
        <ProductArt p={p} view={view} />
        {d.promotions.length > 0 && <span className="promo-badge">QUÀ TẶNG · đến {shortDate(d.promotions[0].endsOn)}</span>}
      </div>
      {photos.length > 1 && (
        <div className="thumbs">
          {photos.map((v, i) => (
            <button key={v} className={view === v ? 'on' : ''} aria-label={'Ảnh ' + (i + 1)}
              aria-pressed={view === v} onClick={() => setView(v)}><ProductArt p={p} view={v} /></button>
          ))}
        </div>
      )}
      <div className="usp">
        <span><Icon name="truck" /> Freeship đơn từ 0đ</span>
        <span><Icon name="bolt" /> Giao siêu tốc 2H</span>
        <span><Icon name="ticket" /> Bạn mới nhận mã 10%</span>
      </div>
    </div>
  )

  const qtyBox = (
    <div className="qty">
      <button aria-label="Giảm số lượng" disabled={qty <= 1 || adding} onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
      <span>{qty}</span>
      <button aria-label="Tăng số lượng" disabled={qty >= limit || loadingStock || adding} onClick={() => setQty(Math.min(limit, qty + 1))}>+</button>
    </div>
  )

  return (
    <div className="wrap pdp">
      <Crumbs items={[[dept?.name || 'Sản phẩm', dept && '/c/' + dept.slug], [p.brand + ' ' + p.name]]} />

      <div className="pdp-top">
        {gallery}
        <div className="pdp-info">
          <Link className="pdp-brand" to={'/search' + qs({ brand: p.brand })}>{p.brand}</Link>
          <h1>{p.name} {p.volumeLabel}</h1>
          <div className="meta-line">
            <button className="textbtn" onClick={() => jump('reviews')}><Stars value={p.rating} count={p.ratingCount} /></button>
            <span>SKU {p.sku.replace(/^GDN-/, '')}</span>
          </div>
          <div className="price-line">
            <Price p={p} big />
            <div className="icon-acts">
              <button onClick={compare}>So sánh <Icon name="compare" /></button>
              <button aria-label="Yêu thích" aria-pressed={wished} className={wished ? 'on' : ''} onClick={() => app.toggleWish(p.id)}>
                <Icon name="heart" size={22} fill={wished ? 'currentColor' : 'none'} />
              </button>
              <button aria-label="Chia sẻ" onClick={share}><Icon name="share" size={22} /></button>
            </div>
          </div>
          {p.memberPrice && (
            <div className="member-box">
              <Icon name="user" /> <span>Giá Hội Cam <b>{money(p.memberPrice)}</b> – xác thực SĐT bằng OTP trên web, không cần tải app.</span>
              {!customer && <button className="textbtn" onClick={() => app.requireLogin()}>Đăng nhập</button>}
            </div>
          )}

          <dl className="product-facts">
            <div><dt>Nhóm sản phẩm</dt><dd>{p.productType}</dd></div>
            {p.volumeLabel && <div><dt>Quy cách</dt><dd>{p.volumeLabel}</dd></div>}
            {!!p.skinTypes.length && <div><dt>Loại da</dt><dd>{p.skinTypes.map((s) => s.name).join(', ')}</dd></div>}
          </dl>

          {d.variants.length > 1 && (
            <div className="variants">
              <p><b>Phân loại:</b> {p.name} {p.volumeLabel}</p>
              <div>
                {d.variants.map((v) => (
                  <Link key={v.id} to={'/products/' + v.id} replace className={v.id === p.id ? 'on' : ''} title={v.volumeLabel}>
                    <span className="thumb"><ProductArt p={v} /></span><small>{v.volumeLabel}</small>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <button className="ask-ai" onClick={() => openAdvisor(p, 'fit')}><Icon name="sparkle" /> Hỏi trợ lý AI: sản phẩm này có hợp da tôi không?</button>

          <div className="purchase" ref={buyRef}>
            <div className="buy">
              {qtyBox}
              <button className="btn pdp-store-btn" onClick={pickStore} disabled={adding}>
                <Icon name="pin" size={18} /> {store ? 'Đổi cửa hàng' : 'Chọn cửa hàng'}
              </button>
              <button className="btn pdp-cart-btn" disabled={buyDisabled} onClick={() => buy(false)}>
                <Icon name="cart" size={19} /> Thêm vào giỏ
              </button>
              <button className="btn pdp-buy-btn" disabled={buyDisabled} onClick={() => buy(true)}>
                <Icon name="bolt" size={17} /> Mua ngay
              </button>
            </div>
            <div className="store-status" aria-live="polite">
              {loadingStock ? 'Đang cập nhật tồn kho cửa hàng…' : store && stock ? (
                <><StockBadge stock={stock} /><span><b>{stock.quantity} sản phẩm</b> tại <b>Guardian {store.name}</b>
                  {alreadyInCart > 0 && <> · {alreadyInCart} trong giỏ</>}
                  {!receiving && <> · Giỏ đang chọn giao tận nơi</>}
                </span>
                  <button type="button" className="textbtn" disabled={adding} onClick={() => app.clearStore().catch((e) => toast(e.message))}>Bỏ chọn</button></>
              ) : <><Icon name="info" size={15} /> Kiểm tra hàng trước khi đến nhận tại quầy.</>}
              {limit < qty && !out && !loadingStock && <span>Chỉ có thể thêm tối đa {limit} sản phẩm.</span>}
            </div>
            {out && (
              <button className="btn ghost block" disabled={adding || !app.cart || alreadyInCart >= 20} onClick={async () => {
                setAdding(true)
                try { await app.addToCart(p.id, qty, 'DELIVERY'); nav('/cart') }
                catch (e) { toast(e.message) } finally { setAdding(false) }
              }}>Mua và giao tận nơi</button>
            )}
          </div>

          {d.promotions.map((g, i) => (
            <details key={g.id} className="gift" open={i < 2}>
              <summary>
                <Icon name="gift" /> <span>{g.title} | {shortDate(g.startsOn)} – {shortDate(g.endsOn)}
                  <small>Áp dụng {fmtDate(g.startsOn)} – {fmtDate(g.endsOn)}</small></span>
              </summary>
              <div className="gift-item">
                <span className="gift-art"><Icon name="gift" size={26} /></span>
                <div><b>{g.giftName}</b>
                  <p><b className="price">0đ</b> {g.giftValue > 0 && <s>{money(g.giftValue)}</s>} <span className="off">Quà tặng kèm</span></p>
                  <small>* Số lượng quà có hạn.</small></div>
              </div>
            </details>
          ))}

          <details className="voucher-box">
            <summary><Icon name="ticket" /> Voucher tiết kiệm <Icon name="down" size={15} /></summary>
            <ul>
              <li><b>Giảm 40K</b> đơn từ 399K <em>KHOEDEP40</em></li>
              <li><b>Giảm 70K</b> đơn từ 599K <em>KHOEDEP70</em></li>
              <li><b>Giảm 100K</b> đơn từ 699K <em>KHOEDEP100</em></li>
              <li><b>Giảm 33K</b> đơn từ 299K – riêng Hội Cam <em>HOICAM33</em></li>
            </ul>
            <small>Chọn mã tại giỏ hàng hoặc bước thanh toán. Ưu đãi minh họa.</small>
          </details>
        </div>
      </div>

      {!loadingStock && d.boughtTogether.length > 0 && (
        <BoughtTogether key={p.id + ':' + storeId} main={p} others={d.boughtTogether} source={d.pairingSource}
          busy={adding} setBusy={setAdding} onPickStore={pickStore} />
      )}

      <nav ref={tabsRef} className="tabs sticky-tabs" aria-label="Thông tin sản phẩm">
        {TABS.map(([key, label]) => <a key={key} href={'#tab-' + key} aria-current={activeTab === key ? 'location' : undefined}
          onClick={(event) => { event.preventDefault(); jump(key) }}>
          {label}{key === 'reviews' && p.ratingCount > 0 ? ` (${p.ratingCount})` : ''}
        </a>)}
      </nav>

      <div className="pdp-detail">
        <div className="detail-main">
          <ProductIntroduction product={p} title={title} description={d.description} />

          <section id="tab-benefit">
            <div className="benefit-box">
              <h3><Icon name="check" size={18} /> Công dụng nổi bật</h3>
              {d.benefits.length ? <ul>{d.benefits.map((b) => <li key={b}>{b}</li>)}</ul> :
                <p>Đang cập nhật thông tin công dụng cho sản phẩm này.</p>}
            </div>
            {(p.skinTypes.length > 0 || p.concerns.length > 0) && (
              <div className="detail-suit">
                <h3>Phù hợp với</h3>
                <dl className="suit">
                  {!!p.skinTypes.length && <><dt>Loại da</dt><dd>{p.skinTypes.map((skin) =>
                    <Link key={skin.code} to={'/c/cham-soc-da-mat?skin=' + skin.code} className="chip soft">Da {skin.name.toLowerCase()}</Link>)}</dd></>}
                  {!!p.concerns.length && <><dt>Mối quan tâm</dt><dd>{p.concerns.map((concern) =>
                    <Link key={concern.code} to={'/c/cham-soc-da-mat?concern=' + concern.code} className="chip soft">{concern.name}</Link>)}</dd></>}
                </dl>
              </div>
            )}
          </section>

          <details id="tab-ingredient" className="acc">
            <summary>Thành phần</summary>
            {d.ingredients.length ? (
              <>
                <table className="ing">
                  <thead><tr><th scope="col">Thành phần nổi bật</th><th scope="col">Vai trò</th></tr></thead>
                  <tbody>{d.ingredients.map((ingredient) => <tr key={ingredient.name}><td>{ingredient.name}</td><td>{ingredient.role || '—'}</td></tr>)}</tbody>
                </table>
                <p className="tiny">Xem bảng thành phần đầy đủ trên bao bì hoặc trang của hãng.</p>
              </>
            ) : <p>Xem bảng thành phần trên bao bì hoặc trang sản phẩm tại Guardian.</p>}
          </details>

          <details id="tab-usage" className="acc">
            <summary>Hướng dẫn sử dụng</summary>
            {d.usageGuide?.includes('\n') ? <ol>{d.usageGuide.split('\n').map((step) => <li key={step}>{step}</li>)}</ol> :
              <p>{d.usageGuide || 'Xem hướng dẫn trên bao bì sản phẩm.'}</p>}
            {d.storage && <p><b>Bảo quản</b> · {d.storage}</p>}
            {d.cautions && <p className="usage-note"><Icon name="info" size={17} /> <span>{d.cautions}</span></p>}
            {p.liquidVolume && p.category !== 'SUPPLEMENT' && (
              <Link className="textbtn" to={'/refill?productId=' + p.id}>Ước tính ngày cần mua lại</Link>
            )}
          </details>
        </div>

        <aside id="tab-specs" aria-label="Thông tin thêm">
          <h3>Thông tin thêm</h3>
          <table className="specs">
            <tbody>
              {[['Thương hiệu', p.brand], ['SKU Guardian', p.sku.replace(/^GDN-/, '')], ['Xuất xứ thương hiệu', d.origin], ['Nơi sản xuất', d.madeIn],
                ['Hạn sử dụng', d.shelfLife], ['Quy cách', p.volumeLabel], ['Phân loại', p.productType], ['Đặc tính', d.features],
                ['Mã vạch', d.barcode]].filter(([, value]) => value)
                .map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}
            </tbody>
          </table>
          {(d.sourceUrl || d.detailSourceUrl) && <div className="detail-sources">
            <h4>Nguồn tham khảo</h4>
            {d.detailSourceUrl && <a href={d.detailSourceUrl} target="_blank" rel="noreferrer">Trang chính thức của {p.brand} <Icon name="right" size={13} /></a>}
            {d.sourceUrl && <a href={d.sourceUrl} target="_blank" rel="noreferrer">Sản phẩm tại Guardian <Icon name="right" size={13} /></a>}
          </div>}
          <ProductQr key={p.sku} sku={p.sku} />
          <div className="assure">
            <p><Icon name="refresh" /> Đổi trả miễn phí 30 ngày</p>
            <p><Icon name="shield" /> Cam kết 100% chính hãng</p>
            <small>Chính sách minh họa.</small>
          </div>
        </aside>
      </div>

      <Reviews key={p.id} d={d} onChange={() => api('/api/products/' + id + qs({ storeId })).then(setD)} />

      <ComboShelf department={dept?.slug} excludeId={p.id} />

      {d.related.length > 0 && (
        <section className="block">
          <header><h2>SẢN PHẨM LIÊN QUAN</h2></header>
          <ProductGrid items={d.related.slice(0, 5)} />
        </section>
      )}
      <Recent currentId={p.id} />

      {sticky && (
        <div className="buybar">
          <div className="wrap">
            <span className="thumb"><ProductArt p={p} /></span>
            <div className="buybar-name"><b>{p.brand} {p.name} {p.volumeLabel}</b><Price p={p} /></div>
            {qtyBox}
            <button className="btn pdp-cart-btn" disabled={buyDisabled} onClick={() => buy(false)}><Icon name="cart" size={18} /> Thêm vào giỏ</button>
            <button className="btn pdp-buy-btn" disabled={buyDisabled} onClick={() => buy(true)}><Icon name="bolt" size={16} /> Mua ngay</button>
          </div>
        </div>
      )}
    </div>
  )
}

function ProductQr({ sku }) {
  const [qr, setQr] = useState(null)
  async function generate(e) {
    if (!e.currentTarget.open || qr?.sku === sku) return
    const { default: QRCode } = await import('qrcode')
    const data = await QRCode.toDataURL(sku, { width: 145 })
    setQr({ sku, data })
  }

  return (
    <details className="status-events product-qr" onToggle={generate}>
      <summary>Mã QR sản phẩm</summary>
      {qr?.sku === sku && <img src={qr.data} width="145" height="145" alt={`Mã QR sản phẩm ${sku}`} />}
      <small>Quét để tra cứu SKU {sku} trên Guardian Web.</small>
    </details>
  )
}

function BoughtTogether({ main, others, source, busy, setBusy, onPickStore }) {
  const { addMany, toast, cart, storeId } = useApp()
  const [excluded, setExcluded] = useState([])
  const items = [main, ...others]
  const price = (item) => cart?.member ? Math.min(item.memberPrice ?? item.price, item.price) : item.price
  const unavailable = (item) => {
    const inCart = cart?.items.find((row) => row.productId === item.id)?.quantity || 0
    if (inCart >= 20) return 'Đã đạt số lượng tối đa trong giỏ'
    if (cart?.deliveryMode === 'PICKUP' && storeId && (item.stock?.quantity ?? 0) <= inCart) {
      return inCart ? 'Cửa hàng chưa đủ hàng để thêm' : 'Hết hàng tại cửa hàng'
    }
    return ''
  }
  const chosen = items.filter((item) => !excluded.includes(item.id) && !unavailable(item))
  const total = chosen.reduce((sum, item) => sum + price(item), 0)

  async function add() {
    setBusy(true)
    try {
      await addMany(chosen.map((item) => item.id))
      toast(`Đã thêm ${chosen.length} sản phẩm vào giỏ`)
    } catch (e) { toast(e.message) } finally { setBusy(false) }
  }

  return (
    <section className="together" aria-labelledby="together-title">
      <header>
        <span className="together-icon"><Icon name="bag" size={21} /></span>
        <div>
          <h2 id="together-title">{source === 'ORDERS' ? 'Thường mua cùng nhau' : 'Gợi ý mua kèm'}</h2>
          <p>{source === 'ORDERS' ? 'Các sản phẩm đã xuất hiện cùng nhau trong đơn hàng hoàn tất.' :
            'Kết hợp sản phẩm cho các bước chăm sóc bổ trợ.'}</p>
        </div>
      </header>
      <div className="together-body">
        <div className="together-items">
          {items.map((item, index) => {
            const unavailableReason = unavailable(item)
            const name = [item.brand, item.name, item.volumeLabel].filter(Boolean).join(' ')
            return (
              <div className="together-item" key={item.id}>
                <input type="checkbox" aria-label={'Chọn ' + name} checked={!excluded.includes(item.id) && !unavailableReason}
                  disabled={!!unavailableReason || busy} onChange={() => setExcluded((ids) => ids.includes(item.id)
                    ? ids.filter((id) => id !== item.id) : [...ids, item.id])} />
                <Link to={'/products/' + item.id} className="thumb" aria-hidden="true" tabIndex={-1}><ProductArt p={item} /></Link>
                <div className="together-item-copy">
                  <small>{index === 0 ? 'Sản phẩm đang xem' : item.productType}</small>
                  <Link to={'/products/' + item.id}>{name}</Link>
                  <b className="price">{money(price(item))}</b>
                  {unavailableReason && <small className="err">{unavailableReason}</small>}
                </div>
              </div>
            )
          })}
        </div>
        <div className="together-total">
          <div aria-live="polite"><span>Tạm tính · {chosen.length} món</span><strong>{money(total)}</strong></div>
          <button className="btn pdp-buy-btn" disabled={!chosen.length || !cart || busy} onClick={add}>
            <Icon name="cart" size={18} /> Thêm các món đã chọn
          </button>
          {!storeId && <button type="button" className="textbtn" disabled={busy} onClick={onPickStore}>Kiểm tra hàng tại cửa hàng</button>}
        </div>
      </div>
    </section>
  )
}

function Reviews({ d, onChange }) {
  const { customer, requireLogin, toast } = useApp()
  const p = d.product
  const [filter, setFilter] = useState(null)
  const [list, setList] = useState([])
  const [form, setForm] = useState({ rating: 5, content: '' })

  useEffect(() => {
    const controller = new AbortController()
    api(`/api/products/${p.id}/reviews` + qs({ rating: filter }), { signal: controller.signal })
      .then((reviews) => { if (!controller.signal.aborted) setList(reviews) })
      .catch((error) => { if (error.name !== 'AbortError') setList([]) })
    return () => controller.abort()
  }, [p.id, filter])

  function submit(e) {
    e.preventDefault()
    requireLogin(async () => {
      try {
        await api(`/api/products/${p.id}/reviews`, { method: 'POST', body: form })
        setForm({ rating: 5, content: '' }); setFilter(null)
        setList(await api(`/api/products/${p.id}/reviews`))
        onChange()
        toast('Cảm ơn bạn đã đánh giá')
      } catch (err) { toast(err.message) }
    })
  }

  return (
    <section className="block reviews" id="tab-reviews">
      <header><h2>Đánh giá sản phẩm</h2></header>
      <div className="review-summary">
        <div className="score"><b>{p.ratingCount ? p.rating : '–'}</b><Stars value={p.rating} /><small>{p.ratingCount} đánh giá</small></div>
        <div className="review-filters">
          <button className={'chip' + (filter === null ? ' on' : '')} onClick={() => setFilter(null)}>Tất cả</button>
          {[5, 4, 3, 2, 1].map((n) => (
            <button key={n} className={'chip' + (filter === n ? ' on' : '')} onClick={() => setFilter(n)}>{n} sao ({d.ratingCounts[n - 1]})</button>
          ))}
        </div>
      </div>
      {list.some((review) => review.demo) && <p className="tiny">Danh sách và điểm sao có dùng dữ liệu đánh giá mẫu.</p>}
      {list.length === 0 && <p className="muted">Chưa có đánh giá{filter ? ` ${filter} sao` : ''}.</p>}
      {list.map((r) => (
        <article key={r.id} className="review">
          <b>{r.author}</b> <Stars value={r.rating} /> <small>{fmtDate(r.createdAt)}</small>{r.demo && <span className="review-demo">Đánh giá mẫu</span>}
          {r.content && <p>{r.content}</p>}
        </article>
      ))}
      <form className="review-form" onSubmit={submit}>
        <b>Viết đánh giá</b>
        <label>Số sao{' '}
          <select value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} sao</option>)}
          </select>
        </label>
        <textarea rows={3} maxLength={1000} placeholder="Chia sẻ cảm nhận của bạn" aria-label="Nội dung đánh giá"
          value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
        <button className="btn orange">{customer ? 'Gửi đánh giá' : 'Đăng nhập để gửi đánh giá'}</button>
      </form>
    </section>
  )
}

function Recent({ currentId }) {
  const { storeId } = useApp()
  const [items, setItems] = useState([])
  useEffect(() => {
    const ids = readList('gdn_viewed').filter((x) => x !== currentId).slice(0, 5)
    Promise.all(ids.map((i) => api('/api/products/' + i + qs({ storeId })).then((r) => r.product).catch(() => null)))
      .then((r) => setItems(r.filter(Boolean)))
  }, [currentId, storeId])
  if (!items.length) return null
  return (
    <section className="block">
      <header><h2>SẢN PHẨM ĐÃ XEM</h2></header>
      <ProductGrid items={items} />
    </section>
  )
}
