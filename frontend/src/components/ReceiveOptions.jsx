import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'

/** Chọn "Nhận tại cửa hàng" hoặc "Giao tận nơi" + trạng thái đủ hàng của cả giỏ. */
export default function ReceiveOptions({ from }) {
  const { cart, setDelivery } = useApp()
  const nav = useNavigate()
  if (!cart) return null
  const pickup = cart.deliveryMode === 'PICKUP'
  return (
    <div>
      <div className="chips">
        <button className={'chip ' + (pickup ? 'picked' : '')} onClick={() => setDelivery('PICKUP')}>Nhận tại cửa hàng</button>
        <button className={'chip ' + (!pickup ? 'picked' : '')} onClick={() => setDelivery('DELIVERY')}>Giao tận nơi</button>
      </div>
      {pickup ? (
        <>
          <p>
            <b>{cart.store?.name}</b> · {cart.storeCanFulfill ? 'Có đủ giỏ' : 'Chưa đủ số lượng'}
          </p>
          <button className="textbtn" onClick={() => nav('/stores?from=' + from)}>Đổi cửa hàng</button>
        </>
      ) : (
        <p>Giao tiêu chuẩn · 19.000đ · Dự kiến 2–3 ngày.</p>
      )}
    </div>
  )
}
