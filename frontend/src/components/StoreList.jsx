import { useEffect, useState } from 'react'
import { api, locate, mapUrl } from '../api/client'
import { useApp } from '../context/AppContext'
import Icon from './Icon'
import StockBadge from './StockBadge'

const fold = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replaceAll('đ', 'd')

function haversine(a, s) {
  if (!a || !s.latitude) return null
  const rad = (d) => (d * Math.PI) / 180
  const h = Math.sin(rad(s.latitude - a.lat) / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(s.latitude)) * Math.sin(rad(s.longitude - a.lng) / 2) ** 2
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(h)) * 10) / 10
}

/** Danh sách cửa hàng: lọc tỉnh/quận, tìm theo tên, định vị; có sản phẩm thì hiện tình trạng hàng. */
export default function StoreList({ product, onPicked }) {
  const { meta, storeId, setStoreId, clearStore, toast } = useApp()
  const [city, setCity] = useState('')
  const [district, setDistrict] = useState('')
  const [q, setQ] = useState('')
  const [pos, setPos] = useState(null)
  const [selecting, setSelecting] = useState(false)
  const [stock, setStock] = useState({})

  useEffect(() => {
    if (!product) return
    let alive = true
    api(`/api/products/${product.id}/availability`).then((list) => {
      if (alive) setStock(Object.fromEntries(list.map((s) => [s.storeId, s])))
    }).catch((e) => { if (alive) toast(e.message) })
    return () => { alive = false }
  }, [product?.id, toast])

  const stores = meta.stores
  const cities = [...new Set(stores.map((s) => s.city))]
  const districts = [...new Set(stores.filter((s) => !city || s.city === city).map((s) => s.district))].sort()

  const rows = stores
    .filter((s) => (!city || s.city === city) && (!district || s.district === district))
    .filter((s) => !q || fold(s.name + ' ' + s.address).includes(fold(q)))
    .map((s) => ({ ...s, distanceKm: haversine(pos, s), stock: product ? stock[s.id] : null }))
    .sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9))

  async function useMyLocation() {
    try { setPos(await locate()); setCity(''); setDistrict('') } catch (e) { toast(e.message) }
  }

  async function unpick(s) {
    try { await clearStore(); toast('Đã bỏ chọn cửa hàng ' + s.name) } catch (e) { toast(e.message) }
  }

  async function pick(s) {
    setSelecting(true)
    try {
      await setStoreId(s.id, product ? 'PICKUP' : undefined)
      toast('Đã chọn cửa hàng ' + s.name)
      onPicked?.(s)
    } catch (e) { toast(e.message) } finally { setSelecting(false) }
  }

  return (
    <div className="storelist">
      <div className="store-filters">
        <select aria-label="Tỉnh / Thành phố" value={city} onChange={(e) => { setCity(e.target.value); setDistrict('') }}>
          <option value="">Tất cả tỉnh / thành</option>
          {cities.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Quận / Huyện" value={district} onChange={(e) => setDistrict(e.target.value)}>
          <option value="">Tất cả quận / huyện</option>
          {districts.map((d) => <option key={d}>{d}</option>)}
        </select>
        <input aria-label="Tìm theo tên hoặc địa chỉ" placeholder="Tìm theo tên cửa hàng hoặc địa chỉ" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn ghost" onClick={useMyLocation}><Icon name="pin" size={16} /> Dùng vị trí của tôi</button>
      </div>

      <ul className="stores">
        {rows.map((s) => {
          const out = s.stock && !s.stock.available
          return (
            <li key={s.id} className={s.id === storeId ? 'sel' : ''}>
              <span className="store-ico"><Icon name="store" size={22} /></span>
              <div className="store-info">
                <b>Guardian {s.name}</b>
                <span>{s.address}</span>
                <small>Mở cửa {s.openHours}{s.distanceKm !== null && <> · cách bạn {s.distanceKm} km</>}</small>
                <a href={mapUrl(s)} target="_blank" rel="noreferrer">Xem bản đồ</a>
              </div>
              <div className="store-act">
                <StockBadge stock={s.stock} />
                {s.stock && <small>{s.stock.quantity} sản phẩm</small>}
                {s.id === storeId ? (
                  <>
                    <span className="picked"><Icon name="check" size={14} /> Đang chọn</span>
                    <button type="button" className="btn ghost small" onClick={() => unpick(s)}>Bỏ chọn</button>
                  </>
                ) : (
                  <button type="button" className="btn orange" disabled={out || selecting || (!!product && !s.stock)} onClick={() => pick(s)}>
                    {out ? 'Không có sẵn' : 'Chọn cửa hàng này'}
                  </button>
                )}
              </div>
            </li>
          )
        })}
        {rows.length === 0 && <li className="muted">Không có cửa hàng phù hợp bộ lọc.</li>}
      </ul>
      <p className="tiny">Tồn kho và địa chỉ là dữ liệu mẫu. Khoảng cách tính theo đường chim bay.</p>
    </div>
  )
}
