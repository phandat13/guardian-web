import { useEffect, useState } from 'react'
import { money } from '../api/client'
import Icon from './Icon'
import { channelLabel } from './PaymentPicker'

export default function MockPayment({ channel, total, busy, onConfirm, onBack }) {
  const [code, setCode] = useState('')
  const [qr, setQr] = useState(null)
  const [error, setError] = useState('')
  const wallet = channel !== 'CARD'

  useEffect(() => {
    if (!wallet) return
    let alive = true
    import('qrcode').then(({ default: QRCode }) =>
      QRCode.toDataURL(`GUARDIAN-DEMO:${channel}:${total}`, { width: 176 })
    ).then((data) => { if (alive) setQr(data) }).catch(() => {})
    return () => { alive = false }
  }, [wallet, channel, total])

  function confirm(e) {
    e.preventDefault()
    setError('')
    if (code !== '123456') {
      setError('Mã xác nhận chưa đúng. Bạn có thể thử lại.')
      return
    }
    onConfirm(code)
  }

  return (
    <form className="card payment-demo" onSubmit={confirm}>
      <div className="row-between"><h3>{channelLabel(channel)}</h3><Icon name={wallet ? 'scan' : 'shield'} size={24} /></div>
      <p className="status-pill">Cổng thanh toán mô phỏng</p>
      <p>Số tiền xác nhận <b className="price">{money(total)}</b></p>
      {wallet && qr && <img src={qr} alt="QR giao dịch mô phỏng Guardian" width="176" height="176" />}
      <p className="small">Dùng mã mẫu <b>123456</b> để xác nhận. Giao dịch không trừ tiền thật.</p>
      <label className="field">Mã xác nhận
        <input required inputMode="numeric" maxLength={6} autoComplete="off" value={code}
          onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setError('') }} />
      </label>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn orange block big" disabled={busy || code.length !== 6}>{busy ? 'Đang xác nhận…' : 'Xác nhận và đặt hàng'}</button>
      <div className="chiprow">
        <button type="button" className="textbtn" disabled={busy} onClick={() => setCode('123456')}>Điền mã mẫu</button>
        <button type="button" className="textbtn" disabled={busy} onClick={() => { setCode(''); setError('Giao dịch mô phỏng thất bại. Bạn có thể thử lại hoặc đổi phương thức.') }}>Thử giao dịch thất bại</button>
        <button type="button" className="textbtn" disabled={busy} onClick={onBack}>Đổi phương thức</button>
      </div>
    </form>
  )
}
