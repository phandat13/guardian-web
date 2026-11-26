import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'

/**
 * Chọn điểm nhận.
 *  - from=product: hiện mức tồn của 1 sản phẩm tại từng cửa hàng
 *  - còn lại: hiện cửa hàng nào đủ hàng cho cả giỏ
 */
export default function Stores() {
  const { meta, cart, storeId, setStoreId } = useApp()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const from = params.get('from') || 'home'
  const productId = params.get('productId')
  const [rows, setRows] = useState(null)
  const [picked, setPicked] = useState(storeId)
  const [keyword, setKeyword] = useState('')

  useEffect(() => {
    if (productId) {
      api(`/api/products/${productId}/availability`).then((list) =>
        setRows(list.map((s) => ({ id: s.storeId, name: s.storeName, area: s.area, ok: s.available, label: s.label, level: s.level }))))
    } else if (cart && cart.items.length) {
      api(`/api/carts/${cart.id}/stores`).then((list) =>
        setRows(list.map((f) => ({ id: f.store.id, name: f.store.name, area: f.store.area, ok: f.canFulfill,
          label: f.canFulfill ? 'Có thể nhận' : 'Thiếu: ' + f.missingItems.join(', '), level: f.canFulfill ? 'IN_STOCK' : 'OUT_OF_STOCK' }))))
    } else if (meta) {
      setRows(meta.stores.map((s) => ({ id: s.id, name: s.name, area: s.area, ok: true, label: s.openHours })))
    }
  }, [productId, cart, meta])

  async function use() {
    await setStoreId(picked)
    if (from === 'product' && productId) nav('/products/' + productId)
    else if (from === 'cart' || from === 'checkout') nav('/' + from)
    else nav(-1)
  }

  const shown = rows?.filter((r) => (r.name + ' ' + r.area).toLowerCase().includes(keyword.toLowerCase()))

  return (
    <>
      <div className="crumb">Nhận tại cửa hàng / TP.HCM</div>
      <h1 className="title">Chọn điểm nhận</h1>
      <div className="pair">
        <div className="box vertical">
          <input className="entry" placeholder="Tìm theo tên cửa hàng hoặc khu vực" value={keyword}
            onChange={(e) => setKeyword(e.target.value)} />
          {shown?.map((r) => (
            <label key={r.id} className="location">
              <span>
                <b>{r.name}</b><br />
                <small>{r.area} · </small>
                {r.level ? <span className={'stock ' + r.level}>{r.label}</span> : <small>{r.label}</small>}
              </span>
              <input type="radio" name="branch" checked={picked === r.id} onChange={() => setPicked(r.id)} />
            </label>
          ))}
          <button className="primary" onClick={use}>Dùng điểm này</button>
        </div>
        <div className="box">
          <h2>Trước khi đến</h2>
          <p>Cửa hàng xác nhận sau khi kiểm tra đủ hàng. Mã nhận chỉ xuất hiện khi nhân viên đã soạn xong.</p>
          <small>Trạng thái hiển thị 3 mức (Còn hàng / Còn ít / Hết hàng), không phải số lượng chính xác. Cửa hàng và tồn kho là dữ liệu mẫu.</small>
        </div>
      </div>
    </>
  )
}
