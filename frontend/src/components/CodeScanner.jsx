import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { api, qs } from '../api/client'
import { useApp } from '../context/AppContext'
import Icon from './Icon'

function productCode(text) {
  const value = text.trim()
  try {
    const url = new URL(value)
    if (url.origin === window.location.origin && /^\/products\/\d+$/.test(url.pathname)) return { path: url.pathname, id: true }
    return { path: '/api/products/barcode/' + encodeURIComponent(url.searchParams.get('barcode') || url.searchParams.get('gtin') || '') }
  } catch {
    return { path: '/api/products/barcode/' + encodeURIComponent(value) }
  }
}

export default function CodeScanner({ onClose, onProduct }) {
  const { storeId } = useApp()
  const [manual, setManual] = useState('')
  const [error, setError] = useState('')
  const [camera, setCamera] = useState(false)
  const [busy, setBusy] = useState(false)
  const video = useRef(null)
  const resolving = useRef(false)
  const active = useRef(true)

  useEffect(() => {
    active.current = true
    const close = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', close)
    return () => { active.current = false; document.removeEventListener('keydown', close) }
  }, [onClose])

  async function lookup(raw) {
    if (!raw.trim() || resolving.current) return
    const { path, id } = productCode(raw)
    if (path.endsWith('/')) { setError('Mã QR chưa chứa mã sản phẩm Guardian.'); return }
    resolving.current = true
    setBusy(true)
    setError('')
    try {
      const result = await api((id ? '/api' + path : path) + qs({ storeId }))
      if (active.current) onProduct(result.product.id)
    } catch (e) {
      if (active.current) setError(e.message)
    } finally {
      resolving.current = false
      if (active.current) setBusy(false)
    }
  }

  useEffect(() => {
    if (!camera) return
    let running = true
    let controls
    import('@zxing/browser').then(async ({ BrowserMultiFormatReader }) => {
      if (!running) return
      const reader = new BrowserMultiFormatReader()
      controls = await reader.decodeFromConstraints({ audio: false, video: { facingMode: { ideal: 'environment' } } },
        video.current, (result, _error, current) => {
          if (!running || !result) return
          current.stop()
          setCamera(false)
          lookup(result.getText())
        })
      if (!running) controls.stop()
    }).catch(() => {
      if (running) { setCamera(false); setError('Chưa mở được camera. Bạn có thể chọn ảnh hoặc nhập mã.') }
    })
    return () => { running = false; controls?.stop() }
  }, [camera, storeId])

  async function readPhoto(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    const url = URL.createObjectURL(file)
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser')
      const result = await new BrowserMultiFormatReader().decodeFromImageUrl(url)
      if (active.current) await lookup(result.getText())
    } catch {
      if (active.current) setError('Chưa đọc được mã trong ảnh. Thử ảnh rõ nét hơn hoặc nhập mã.')
    } finally { URL.revokeObjectURL(url) }
  }

  return createPortal(
    <div className="modalbg" onClick={onClose}>
      <div className="modal scan-modal" role="dialog" aria-modal="true" aria-labelledby="scan-title" onClick={(e) => e.stopPropagation()}>
        <header><h2 id="scan-title">Quét QR hoặc mã vạch</h2>
          <button type="button" className="iconbtn" aria-label="Đóng" onClick={onClose}><Icon name="x" /></button>
        </header>
        <p>Đưa mã trên bao bì vào khung hoặc chọn ảnh có mã sản phẩm.</p>
        {camera && <video ref={video} autoPlay muted playsInline />}
        <div className="chiprow">
          <button className="btn ghost" onClick={() => { setError(''); setCamera(!camera) }}>{camera ? 'Tắt camera' : 'Mở camera'}</button>
          <label className="btn ghost scan-file">Chọn ảnh<input aria-label="Chọn ảnh có mã sản phẩm" type="file" accept="image/*" onChange={readPhoto} /></label>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); lookup(manual) }}>
          <label className="field">Mã sản phẩm hoặc mã vạch<input inputMode="text" maxLength={220} value={manual} onChange={(e) => setManual(e.target.value)} /></label>
          <button className="btn orange block" disabled={busy || !manual.trim()}>{busy ? 'Đang tra cứu…' : 'Tìm sản phẩm'}</button>
        </form>
        {error && <p className="err" role="alert">{error}</p>}
      </div>
    </div>,
    document.body,
  )
}
