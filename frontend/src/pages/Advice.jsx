import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api, qs } from '../api/client'
import AdvisorChat from '../components/AdvisorChat'
import Crumbs from '../components/Crumbs'
import Icon from '../components/Icon'
import { useApp } from '../context/AppContext'

/** Trang trợ lý AI. Trên điện thoại là màn chat toàn màn hình (như app), có nút quay lại. */
export default function Advice() {
  const { store, storeId, setStorePicker } = useApp()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const period = params.get('period') // đến từ màn Routine
  const productId = params.get('product') // mở từ trang sản phẩm
  const [product, setProduct] = useState(null)

  useEffect(() => {
    setProduct(null)
    if (productId) api('/api/products/' + productId + qs({ storeId })).then((d) => setProduct(d.product)).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId])

  const back = () => (window.history.length > 1 ? nav(-1) : nav('/'))
  const ready = !productId || product

  return (
    <div className="wrap">
      <Crumbs items={[['AI Beauty Advisor']]} />
      <div className="advice-page">
        <section className="card chat-card">
          <header className="chat-title">
            <button className="only-mobile chat-back" aria-label="Quay lại" onClick={back}><Icon name="left" /></button>
            <Icon name="sparkle" />
            <span className="chat-head"><b>Trợ lý AI Guardian</b>{product && <small className="chat-ctx">Đang xem: {product.brand} {product.name}</small>}</span>
          </header>
          {ready && <AdvisorChat key={params.toString() + (product?.id || '')} context={product} routine={period} category={params.get('category')} />}
        </section>
        <aside>
          <div className="card">
            <h3>Trợ lý làm gì?</h3>
            <ul>
              <li>Đối chiếu loại da, vấn đề da, nhu cầu và ngân sách với nhãn sản phẩm đã kiểm duyệt.</li>
              <li>Gợi ý tối đa 3 sản phẩm, kèm lý do, lưu ý, giá và tồn kho.</li>
              <li>Không đưa ra tuyên bố điều trị. Thiếu dữ liệu thì nói rõ.</li>
              <li>Câu hỏi vượt phạm vi được chuyển cho dược sĩ.</li>
            </ul>
          </div>
          <div className="card">
            <h3>Cửa hàng đang xem tồn kho</h3>
            <p>{store ? 'Guardian ' + store.name : 'Bạn chưa chọn cửa hàng.'}</p>
            <button className="btn ghost" onClick={() => setStorePicker({})}>{store ? 'Đổi cửa hàng' : 'Chọn cửa hàng'}</button>
          </div>
          {period && <p className="note">Đang chọn sản phẩm cho routine buổi <b>{period === 'MORNING' ? 'sáng' : 'tối'}</b>.</p>}
        </aside>
      </div>
    </div>
  )
}
