import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, qs } from '../api/client'
import { useApp } from '../context/AppContext'
import ProductCard from '../components/ProductCard'

export default function Home() {
  const { meta, storeId } = useApp()
  const nav = useNavigate()
  const [items, setItems] = useState([])

  useEffect(() => {
    api('/api/products' + qs({ category: 'CLEANSER', storeId })).then((r) => setItems(r.items.slice(0, 3)))
  }, [storeId])

  return (
    <>
      <section className="hero">
        <div className="herotxt">
          <div className="eyebrow">Chăm sóc da mặt</div>
          <h1>Tìm món hợp da.<br />Nhận ở gần nhà.</h1>
          <p>Chọn theo làn da và ngân sách, rồi xem cửa hàng nào còn đúng món bạn cần.</p>
          <div className="ctas">
            <button className="primary" onClick={() => nav('/filters')}>Chọn theo làn da →</button>
            <button className="secondary" onClick={() => nav('/stores?from=home')}>Xem điểm nhận</button>
          </div>
        </div>
        <div className="photo"><img alt="Chai Cetaphil Gentle Skin Cleanser" src="/images/cetaphil-gentle.jpg" /></div>
      </section>

      <div className="cap"><h2>Bạn muốn chăm sóc điều gì?</h2></div>
      <div className="chips">
        {meta?.concerns.map((c) => (
          <button key={c.code} className="chip" onClick={() => nav('/search?concern=' + c.code)}>{c.name}</button>
        ))}
      </div>

      <div className="cap">
        <h2>Sản phẩm làm sạch</h2>
        <button className="textbtn" onClick={() => nav('/search?category=CLEANSER')}>Xem tất cả →</button>
      </div>
      <div className="grid">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>

      <div className="cap"><h2>Chưa biết chọn gì?</h2></div>
      <div className="box">
        <p>Trợ lý Guardian hỏi 3 câu về làn da, nhu cầu và ngân sách, rồi gợi ý tối đa 3 sản phẩm kèm lý do.</p>
        <button className="secondary" onClick={() => nav('/advice')}>Thử tư vấn chọn sản phẩm</button>
      </div>
    </>
  )
}
