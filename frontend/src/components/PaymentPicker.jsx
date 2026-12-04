/**
 * Chọn phương thức thanh toán dạng thẻ.
 * Backend chỉ có 3 giá trị: PAY_AT_STORE | COD | ONLINE_MOCK.
 * Các ví / cổng online (MoMo, ZaloPay, VNPay, thẻ) đều là giả lập -> gửi ONLINE_MOCK, FE nhớ kênh đã chọn để hiển thị.
 */
const OFFLINE = {
  PICKUP: {
    value: 'PAY_AT_STORE', title: 'Trả tại quầy khi nhận', sub: 'Tiền mặt, thẻ hoặc quét QR ngay tại cửa hàng',
    tags: ['Không cần trả trước'], icon: 'store', color: '#e36f0e',
  },
  DELIVERY: {
    value: 'COD', title: 'Thanh toán khi nhận hàng (COD)', sub: 'Trả tiền mặt cho nhân viên giao hàng',
    tags: ['Kiểm tra hàng trước khi trả'], icon: 'cash', color: '#1f9d55',
  },
}

const ONLINE = [
  { channel: 'MOMO', title: 'Ví MoMo', sub: 'Quét mã hoặc mở app MoMo', color: '#a50064', glyph: 'wallet' },
  { channel: 'ZALOPAY', title: 'ZaloPay', sub: 'Thanh toán qua ví ZaloPay', color: '#0068ff', glyph: 'wallet' },
  { channel: 'VNPAY', title: 'VNPAY-QR', sub: 'Quét QR bằng app ngân hàng', color: '#d71f2b', glyph: 'qr' },
  { channel: 'CARD', title: 'Thẻ ATM / Visa / Mastercard', sub: 'Mô phỏng, không nhập số thẻ', color: '#1f2a44', glyph: 'card' },
]

/** Biểu tượng dạng ô bo góc, nền nhạt cùng màu nét. */
const GLYPH = {
  store: <><path d="M7 13l2.2-6h13.6L25 13z" /><path d="M8.5 16v9h15v-9M14 25v-5h4v5" /></>,
  cash: <><rect x="5" y="9" width="22" height="14" rx="2.5" /><circle cx="16" cy="16" r="3.2" /><path d="M9 13v.01M23 19v.01" /></>,
  online: <><rect x="10" y="4" width="12" height="24" rx="3" /><path d="M13.5 9h2v2h-2zM16.5 12h2v2h-2zM13.5 15h2v2h-2zM16.5 9h2" /><path d="M15 24.5h2" /></>,
  wallet: <><path d="M7 11.5V10a3 3 0 013-3h12v4.5" /><rect x="6" y="11.5" width="20.5" height="13" rx="3" /><path d="M26.5 15.5h-4a2 2 0 000 4h4" /></>,
  qr: <><rect x="6" y="6" width="8" height="8" rx="1.5" /><rect x="18" y="6" width="8" height="8" rx="1.5" /><rect x="6" y="18" width="8" height="8" rx="1.5" /><path d="M18 18h3v3M24 18h2M18 24h2v2M23 23h3v3" /></>,
  card: <><rect x="4.5" y="8" width="23" height="16" rx="3" /><path d="M4.5 13h23M8.5 19.5h5" /></>,
}

function Tile({ glyph, color, size = 44 }) {
  return (
    <svg className="paytile" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill={color} opacity=".12" />
      <g fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{GLYPH[glyph]}</g>
    </svg>
  )
}

export default function PaymentPicker({ mode, value, channel, onChange, total }) {
  const off = OFFLINE[mode]
  const isOnline = value === 'ONLINE_MOCK'

  return (
    <div className="paygrid" role="radiogroup" aria-label="Phương thức thanh toán">
      <button type="button" role="radio" aria-checked={value === off.value}
        className={'paycard ' + (value === off.value ? 'sel' : '')} onClick={() => onChange(off.value, null)}>
        <Tile glyph={off.icon} color={off.color} />
        <span className="paytxt"><b>{off.title}</b><small>{off.sub}</small>
          <span className="paytags">{off.tags.map((t) => <em key={t}>{t}</em>)}</span></span>
        <span className="radiodot" />
      </button>

      <div className={'paycard group ' + (isOnline ? 'sel' : '')}>
        <button type="button" role="radio" aria-checked={isOnline} className="grouphead"
          onClick={() => onChange('ONLINE_MOCK', channel || 'MOMO')}>
          <Tile glyph="online" color="#0b63ce" />
          <span className="paytxt"><b>Thanh toán online</b><small>Ví điện tử, QR ngân hàng hoặc thẻ · Giả lập, không trừ tiền thật</small>
            <span className="paytags"><em>Đơn được xác nhận ngay</em></span></span>
          <span className="radiodot" />
        </button>
        {isOnline && (
          <div className="wallets">
            {ONLINE.map((o) => (
              <button type="button" key={o.channel} className={'wallet ' + (channel === o.channel ? 'sel' : '')}
                aria-pressed={channel === o.channel} onClick={() => onChange('ONLINE_MOCK', o.channel)}>
                <Tile glyph={o.glyph} color={o.color} size={38} />
                <span><b>{o.title}</b><small>{o.sub}</small></span>
                {channel === o.channel && <i className="wallet-check" aria-hidden="true">✓</i>}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="paynote">
        {isOnline
          ? <>Bấm xác nhận để thanh toán <b>{total}</b> qua {ONLINE.find((o) => o.channel === channel)?.title} (mô phỏng). </>
          : mode === 'PICKUP'
            ? <>Bạn chỉ trả tiền khi đến quầy nhận hàng. </>
            : <>Chuẩn bị <b>{total}</b> khi nhận hàng. </>}
        Guardian không yêu cầu chuyển khoản qua điện thoại.
      </p>
    </div>
  )
}

export const channelLabel = (c) => ONLINE.find((o) => o.channel === c)?.title
