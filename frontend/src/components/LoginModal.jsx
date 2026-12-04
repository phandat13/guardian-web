import { useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import { useApp } from '../context/AppContext'

const BENEFITS = [
  ['%', 'Giá & voucher thành viên', 'Áp mã Hội Cam ngay trên web, không cần tải app'],
  ['⏰', 'Nhắc mua lại đúng lúc', 'Theo dung tích và nhịp dùng của bạn'],
  ['▣', 'Theo dõi đơn hàng', 'Mã nhận hàng và trạng thái ở một chỗ'],
]

/**
 * Đăng nhập / đăng ký Hội Cam bằng OTP qua SMS, Zalo hoặc email (đều giả lập).
 * Bước 1: số điện thoại / email · Bước 2: 6 ô OTP, đếm ngược 60s, gửi lại, đổi số.
 * Lỗi OTP không làm mất giỏ: khách có thể đóng hộp và mua tiếp với giá thường.
 */
export default function LoginModal() {
  const { loginOpen, setLoginOpen, onLoggedIn, cart } = useApp()
  const [method, setMethod] = useState('SMS') // SMS | ZALO | EMAIL
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [name, setName] = useState('')
  const [needsName, setNeedsName] = useState(false)
  const [sent, setSent] = useState(null)
  const [left, setLeft] = useState(0)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const boxes = useRef([])

  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(t)
  }, [left])

  useEffect(() => {
    if (!loginOpen) { setName(''); setNeedsName(false); setSent(null); setDigits(['', '', '', '', '', '']); setError(null) }
  }, [loginOpen])

  useEffect(() => { if (sent) setTimeout(() => boxes.current[0]?.focus(), 50) }, [sent])

  if (!loginOpen) return null
  const code = digits.join('')
  const byEmail = method === 'EMAIL'
  const phoneOk = /^0\d{9}$/.test(phone)
  const ok = byEmail ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) : phoneOk
  const contact = byEmail ? { email } : { phone }

  async function request() {
    setError(null); setBusy(true)
    try {
      const r = await api('/api/auth/otp/request', { method: 'POST', body: { ...contact, channel: method } })
      setName(''); setNeedsName(false); setSent(r); setLeft(r.resendInSeconds); setDigits(['', '', '', '', '', ''])
    } catch (e) {
      setError(e.fields?.phone || e.fields?.email || e.message)
    } finally { setBusy(false) }
  }

  async function verify(c = code) {
    setError(null); setBusy(true)
    try {
      const r = await api('/api/auth/otp/verify', { method: 'POST', body: { ...contact, code: c, cartId: cart?.id, fullName: name.trim() || undefined } })
      await onLoggedIn(r)
    } catch (e) {
      if (e.code === 'NAME_REQUIRED') {
        setNeedsName(true)
        return
      }
      if (['OTP_USED', 'OTP_EXPIRED'].includes(e.code)) setNeedsName(false)
      setError(e.fields?.fullName || e.fields?.code || e.message)
      setDigits(['', '', '', '', '', ''])
      boxes.current[0]?.focus()
    } finally { setBusy(false) }
  }

  function typeDigit(i, v) {
    const clean = v.replace(/\D/g, '')
    if (clean.length > 1) return paste(clean) // dán cả mã
    const next = [...digits]
    next[i] = clean
    setDigits(next)
    if (clean && i < 5) boxes.current[i + 1]?.focus()
    if (next.join('').length === 6) verify(next.join(''))
  }

  function paste(text) {
    const d = text.replace(/\D/g, '').slice(0, 6).split('')
    const next = [...d, ...Array(6 - d.length).fill('')]
    setDigits(next)
    boxes.current[Math.min(d.length, 5)]?.focus()
    if (d.length === 6) verify(d.join(''))
  }

  function keyDown(i, e) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) boxes.current[i - 1]?.focus()
    if (e.key === 'ArrowLeft' && i > 0) boxes.current[i - 1]?.focus()
    if (e.key === 'ArrowRight' && i < 5) boxes.current[i + 1]?.focus()
  }

  const step = sent ? 2 : 1
  const masked = byEmail ? email : phone.length === 10 ? `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}` : phone
  const via = { SMS: 'SMS', ZALO: 'Zalo', EMAIL: 'email' }[method]

  return (
    <div className="modalbg" onClick={() => setLoginOpen(false)}>
      <div className="login" role="dialog" aria-modal="true" aria-labelledby="login-title" onClick={(e) => e.stopPropagation()}>
        <aside className="login-side">
          <span className="login-badge">HỘI CAM</span>
          <h2 id="login-title">Thành viên Guardian</h2>
          <p>Đăng nhập hoặc đăng ký bằng số điện thoại, Zalo hoặc email. Không bắt buộc tải app.</p>
          <ul className="benefits">
            {BENEFITS.map(([icon, title, sub]) => (
              <li key={title}><span className="bicon">{icon}</span><span><b>{title}</b><small>{sub}</small></span></li>
            ))}
          </ul>
        </aside>

        <section className="login-main">
          <button className="login-close" aria-label="Đóng" onClick={() => setLoginOpen(false)}>×</button>
          <ol className="steps">
            <li className={step === 1 ? 'on' : 'done'}><span>{step > 1 ? '✓' : '1'}</span>{byEmail ? 'Email' : 'Số điện thoại'}</li>
            <li className={step === 2 ? 'on' : ''}><span>2</span>Mã xác thực</li>
          </ol>

          {step === 1 ? (
            <form onSubmit={(e) => { e.preventDefault(); if (ok) request() }}>
              <h3>Đăng nhập / Đăng ký</h3>
              <div className="methods" role="tablist" aria-label="Cách nhận mã">
                {[['SMS', 'SMS'], ['ZALO', 'Zalo'], ['EMAIL', 'Email']].map(([m, label]) => (
                  <button type="button" key={m} role="tab" aria-selected={method === m} className={method === m ? 'on' : ''}
                    onClick={() => { setMethod(m); setError(null) }}>{label}</button>
                ))}
              </div>
              <p className="small">Chúng tôi gửi mã 6 số qua {via} để xác thực (mô phỏng). Tài khoản mới được đăng ký thành viên Hội Cam.</p>
              <div className={'phonefield ' + (error ? 'bad' : '')}>
                {byEmail ? (
                  <input type="email" autoFocus value={email} maxLength={254} placeholder="ban@vidu.com" aria-label="Email"
                    onChange={(e) => setEmail(e.target.value.trim())} />
                ) : (
                  <>
                    <span className="prefix">VN +84</span>
                    <input autoFocus inputMode="numeric" maxLength={10} value={phone} placeholder="09xx xxx xxx"
                      aria-label="Số điện thoại" onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} />
                  </>
                )}
              </div>
              {error && <p className="err">{error}</p>}
              <button className="btn orange block" disabled={busy || !ok}>{busy ? 'Đang gửi…' : 'Gửi mã OTP'}</button>
              <p className="tiny">Bằng việc tiếp tục, bạn đồng ý với điều khoản Hội Cam và chính sách bảo mật (bản mẫu).</p>
            </form>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); if (!busy && code.length === 6 && (!needsName || name.trim())) verify() }}>
              <h3>Nhập mã xác thực</h3>
              <p className="small">Mã đã gửi qua {via} tới <b>{masked}</b> · <button type="button" className="textbtn" onClick={() => { setNeedsName(false); setName(''); setSent(null); setError(null) }}>Đổi</button></p>
              {needsName && <p className="note">Đã xác thực mã. Nhập họ tên để hoàn tất đăng ký Hội Cam.</p>}
              {!needsName && sent.devCode && (
                <div className="devcode">Chế độ giả lập – mã OTP của bạn: <b>{sent.devCode}</b>{' '}
                  <button type="button" className="textbtn" onClick={() => paste(sent.devCode)}>Điền tự động</button>
                </div>
              )}
              {!needsName && <div className="otp" onPaste={(e) => { e.preventDefault(); paste(e.clipboardData.getData('text')) }}>
                {digits.map((d, i) => (
                  <input key={i} ref={(el) => (boxes.current[i] = el)} inputMode="numeric" maxLength={1} value={d}
                    aria-label={`Số thứ ${i + 1}`} className={error ? 'bad' : d ? 'filled' : ''}
                    onChange={(e) => typeDigit(i, e.target.value)} onKeyDown={(e) => keyDown(i, e)} />
                ))}
              </div>}
              {needsName && (
                <label className="field">Họ và tên
                  <input autoFocus required maxLength={100} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
                </label>
              )}
              {error && <p className="err">{error}</p>}
              <button className="btn orange block" disabled={busy || code.length !== 6 || (needsName && !name.trim())}>
                {busy ? 'Đang xác thực…' : needsName ? 'Hoàn tất đăng ký' : 'Xác nhận'}
              </button>
              <div className="resend">
                {left > 0
                  ? <span>Gửi lại mã sau <b>{left}s</b></span>
                  : <button type="button" className="textbtn" disabled={busy} onClick={request}>Gửi lại mã</button>}
                <span className="muted"> · Cần hỗ trợ? Chat 1800 xxxx (mẫu)</span>
              </div>
            </form>
          )}

          <div className="rule" />
          <button className="textbtn" onClick={() => setLoginOpen(false)}>Để sau – tiếp tục mua với giá thường</button>
          <p className="tiny">Giỏ hàng của bạn được giữ nguyên dù đăng nhập thành công hay không.</p>
        </section>
      </div>
    </div>
  )
}
