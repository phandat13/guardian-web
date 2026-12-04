import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import AdvisorChat from '../components/AdvisorChat'
import Crumbs from '../components/Crumbs'
import Icon from '../components/Icon'
import { useApp } from '../context/AppContext'

/** Trang trợ lý AI. Trên điện thoại là màn chat toàn màn hình (như app), có nút quay lại. */
export default function Advice() {
  const { store, setStorePicker, customer, advisorProfileKey } = useApp()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const productId = params.get('product') // mở từ trang sản phẩm
  const [product, setProduct] = useState(null)
  const [productError, setProductError] = useState(false)

  useEffect(() => {
    let alive = true
    setProduct(null)
    setProductError(false)
    if (productId) api('/api/products/' + encodeURIComponent(productId))
      .then((d) => { if (alive) setProduct(d.product) })
      .catch(() => { if (alive) setProductError(true) })
    return () => { alive = false }
  }, [productId])

  const back = () => (window.history.length > 1 ? nav(-1) : nav('/'))
  const ready = !productId || product || productError

  return (
    <div className="wrap">
      <Crumbs items={[['AI Beauty Advisor']]} />
      <div className="advice-page">
        <section className="card chat-card">
          <header className="chat-title">
            <button className="only-mobile chat-back" aria-label="Quay lại" onClick={back}><Icon name="left" /></button>
            <Icon name="sparkle" />
            <span className="chat-head"><b>Trợ lý AI Guardian</b>{product && <small className="chat-ctx">Đang xem: {product.brand} {product.name}</small>}</span>
            <button className="only-mobile chat-store" aria-label="Chọn cửa hàng" title={store?.name || 'Chọn cửa hàng'}
              onClick={() => setStorePicker({})}><Icon name="pin" size={22} /></button>
          </header>
          {!ready && <p className="loading">Đang tải sản phẩm…</p>}
          {ready && <AdvisorChat key={JSON.stringify([customer?.id, advisorProfileKey, params.toString(), product?.id])} context={product} category={params.get('category')} intent={params.get('intent')} />}
        </section>
        <aside>
          <div className="card">
            <h3>Trợ lý làm gì?</h3>
            <ul>
              <li>Đối chiếu loại da, vấn đề da, nhu cầu và ngân sách với nhãn sản phẩm đã kiểm duyệt.</li>
              <li>Gợi ý tối đa 3 sản phẩm, kèm lý do, lưu ý, giá và tồn kho.</li>
              <li>Không đưa ra tuyên bố điều trị. Thiếu dữ liệu thì nói rõ.</li>
              <li>Bạn có thể hỏi dược sĩ tại cửa hàng khi cần tư vấn trực tiếp.</li>
            </ul>
          </div>
          <div className="card">
            <h3>Cửa hàng đang xem tồn kho</h3>
            <p>{store ? 'Guardian ' + store.name : 'Bạn chưa chọn cửa hàng.'}</p>
            <button className="btn ghost" onClick={() => setStorePicker({})}>{store ? 'Đổi cửa hàng' : 'Chọn cửa hàng'}</button>
          </div>
        </aside>
      </div>
    </div>
  )
}
