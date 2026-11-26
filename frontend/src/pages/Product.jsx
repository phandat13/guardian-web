import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, money, qs } from '../api/client'
import { useApp } from '../context/AppContext'
import ProductArt from '../components/ProductArt'
import ProductCard from '../components/ProductCard'

export default function Product() {
  const { id } = useParams()
  const { storeId, store, addToCart, toast } = useApp()
  const nav = useNavigate()
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    setD(null)
    api(`/api/products/${id}` + qs({ storeId })).then(setD).catch((e) => setError(e.message))
  }, [id, storeId])

  if (error) return <div className="box"><p>{error}</p></div>
  if (!d) return <p className="loading">Đang tải…</p>
  const p = d.product
  const inStock = p.stock?.available

  async function add() {
    try {
      await addToCart(p.id, 1)
      toast('Đã thêm vào giỏ')
      nav('/cart')
    } catch (e) { toast(e.message) }
  }

  return (
    <>
      <div className="crumb">Chăm sóc da / {p.brand} / {p.volumeLabel}</div>
      <div className="pair">
        <div className="pdp"><ProductArt p={p} /></div>
        <section className="box">
          <span className="eyebrow">{p.brand}</span>
          <h1 className="title" style={{ fontSize: 38 }}>{p.name}</h1>
          <p>{p.productType} · {p.volumeLabel} · <span className="small">SKU {p.sku}</span></p>
          <span className="price">{money(p.price)}</span> <span className="small">Giá mua online</span>
          <p className="chips">
            {p.skinTypes.map((s) => <span key={s.code} className="tag">Da {s.name.toLowerCase()}</span>)}
            {p.concerns.map((c) => <span key={c.code} className="tag">{c.name}</span>)}
          </p>
          <div className="rule" />
          {/* Tồn kho theo ĐÚNG SKU + cửa hàng đã chọn, đặt ngay cạnh nút mua */}
          <b>Nhận tại {store?.name}</b>{' '}
          {p.stock && <span className={'stock ' + p.stock.level}>{p.stock.label}</span>}
          <p>{inStock
            ? 'Có hàng · Chờ thông báo sẵn sàng trước khi ghé.'
            : 'Tạm hết tại điểm này. Bạn có thể đổi điểm nhận hoặc giao tận nơi.'}</p>
          <button className="textbtn" onClick={() => nav(`/stores?from=product&productId=${p.id}`)}>
            Kiểm tra cửa hàng khác
          </button>
          <div className="rule" />
          <div className="bottomaction"><button className="primary" onClick={add}>Thêm vào giỏ →</button></div>
        </section>
      </div>

      <div className="pair" style={{ marginTop: 19 }}>
        <div>
          <div className="box"><h3>Công dụng</h3><p>{d.description}</p></div>
          <div className="box"><h3>Thành phần nổi bật</h3><p>{d.keyIngredients}</p></div>
          <div className="box"><h3>Hướng dẫn sử dụng</h3><p>{d.usageGuide}</p>
            <p className="small">Gợi ý nhịp dùng: {d.defaultDoseMl} ml/lần · {d.defaultTimesPerDay} lần/ngày.{' '}
              <button className="textbtn" onClick={() => nav('/refill?productId=' + p.id)}>Ước tính ngày mua lại</button></p>
          </div>
        </div>
        <div className="box">
          <h3>Phù hợp với</h3>
          <ul className="list-plain">
            <li>Loại da: {p.skinTypes.map((s) => s.name).join(', ')}</li>
            <li>Vấn đề da: {p.concerns.map((c) => c.name).join(', ')}</li>
          </ul>
          <p className="small">Thông tin theo nhãn sản phẩm (dữ liệu mẫu). Kích ứng nặng hoặc dị ứng: hỏi dược sĩ tại cửa hàng.</p>
          <button className="secondary" onClick={() => nav('/advice')}>Hỏi trợ lý: có hợp da tôi không?</button>
        </div>
      </div>

      {d.related.length > 0 && (
        <>
          <div className="cap"><h2>Sản phẩm cùng nhóm</h2></div>
          <div className="grid">{d.related.map((r) => <ProductCard key={r.id} p={r} />)}</div>
        </>
      )}
    </>
  )
}
