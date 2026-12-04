import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import Icon from './Icon'
import ProductArt from './ProductArt'
import { Price } from './Price'
import StoreList from './StoreList'

/** Hộp "Chọn cửa hàng nhận". Mở bằng setStorePicker({ product, onPick }). */
export default function StoreModal() {
  const { storePicker, setStorePicker } = useApp()

  useEffect(() => {
    if (!storePicker) return
    const esc = (e) => e.key === 'Escape' && setStorePicker(null)
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [storePicker, setStorePicker])

  const product = storePicker?.product
  const body = useMemo(() => product && (
    <div className="modal-product">
      <span className="thumb lg"><ProductArt p={product} /></span>
      <div><small>{product.brand}</small><b>{product.name} {product.volumeLabel}</b><Price p={product} /></div>
    </div>
  ), [product])

  if (!storePicker) return null
  return (
    <div className="modalbg" onClick={() => setStorePicker(null)}>
      <div className="modal store-modal" role="dialog" aria-modal="true" aria-label="Chọn cửa hàng nhận" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>Chọn cửa hàng nhận</h2>
          <button className="iconbtn" aria-label="Đóng" onClick={() => setStorePicker(null)}><Icon name="x" /></button>
        </header>
        {body}
        <StoreList product={product} onPicked={(s) => { storePicker.onPick?.(s); setStorePicker(null) }} />
      </div>
    </div>
  )
}
