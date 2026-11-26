/**
 * Chọn phương thức thanh toán dạng thẻ.
 * Backend chỉ có 3 giá trị: PAY_AT_STORE | COD | ONLINE_MOCK.
 * Các ví / cổng online (MoMo, ZaloPay, VNPay, thẻ) đều là giả lập -> gửi ONLINE_MOCK, FE nhớ kênh đã chọn để hiển thị.
 */
const OFFLINE = {
  PICKUP: {
    value: 'PAY_AT_STORE', title: 'Trả tại quầy khi nhận', sub: 'Tiền mặt, thẻ hoặc quét QR ngay tại cửa hàng',
    tags: ['Không cần trả trước'], icon: 'store',
  },
  DELIVERY: {
    value: 'COD', title: 'Thanh toán khi nhận hàng (COD)', sub: 'Trả tiền mặt cho nhân viên giao hàng',
    tags: ['Kiểm tra hàng trước khi trả'], icon: 'cash',
  },
}

const ONLINE = [
  { channel: 'MOMO', title: 'Ví MoMo', sub: 'Quét mã hoặc mở app MoMo', color: '#a50064' },
  { channel: 'ZALOPAY', title: 'ZaloPay', sub: 'Thanh toán qua Zalo', color: '#0068ff' },
  { channel: 'VNPAY', title: 'VNPAY-QR', sub: 'Quét QR bằng app ngân hàng', color: '#005baa' },
  { channel: 'CARD', title: 'Thẻ ATM / Visa / Mastercard', sub: 'Nhập thông tin thẻ an toàn', color: '#3b4a42' },
]

function Icon({ name, color }) {
  const s = { width: 36, height: 36, viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': true }
  if (name === 'store') return (
    <svg {...s}><rect x="5" y="14" width="26" height="16" rx="3" stroke="currentColor" strokeWidth="1.8" /><path d="M4 14l3-7h22l3 7" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><rect x="15" y="20" width="6" height="10" rx="1" stroke="currentColor" strokeWidth="1.8" /></svg>
  )
  if (name === 'cash') return (
    <svg {...s}><rect x="4" y="10" width="28" height="16" rx="3" stroke="currentColor" strokeWidth="1.8" /><circle cx="18" cy="18" r="4" stroke="currentColor" strokeWidth="1.8" /></svg>
  )
  if (name === 'online') return (
    <svg {...s}><rect x="10" y="4" width="16" height="28" rx="3" stroke="currentColor" strokeWidth="1.8" /><path d="M14 13h8M14 18h8M14 23h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
  )
  return (
    <svg {...s}><rect x="3" y="3" width="30" height="30" rx="9" fill={color} /><text x="18" y="22.5" textAnchor="middle" fontSize={name.length > 3 ? 8.5 : 11} fontWeight="700" fill="#fff" fontFamily="Arial">{name}</text></svg>
  )
}

const LOGO = { MOMO: 'MoMo', ZALOPAY: 'Zalo', VNPAY: 'VNP', CARD: 'Thẻ' }

export default function PaymentPicker({ mode, value, channel, onChange, total }) {
  const off = OFFLINE[mode]
  const isOnline = value === 'ONLINE_MOCK'

  return (
    <div className="paygrid" role="radiogroup" aria-label="Phương thức thanh toán">
      <button type="button" role="radio" aria-checked={value === off.value}
        className={'paycard ' + (value === off.value ? 'sel' : '')} onClick={() => onChange(off.value, null)}>
        <span className="payicon"><Icon name={off.icon} /></span>
        <span className="paytxt"><b>{off.title}</b><small>{off.sub}</small>
          <span className="paytags">{off.tags.map((t) => <em key={t}>{t}</em>)}</span></span>
        <span className="radiodot" />
      </button>

      <div className={'paycard group ' + (isOnline ? 'sel' : '')}>
        <button type="button" role="radio" aria-checked={isOnline} className="grouphead"
          onClick={() => onChange('ONLINE_MOCK', channel || 'MOMO')}>
          <span className="payicon"><Icon name="online" /></span>
          <span className="paytxt"><b>Thanh toán online</b><small>Ví điện tử, QR ngân hàng hoặc thẻ · Giả lập, không trừ tiền thật</small>
            <span className="paytags"><em>Đơn được xác nhận ngay</em></span></span>
          <span className="radiodot" />
        </button>
        {isOnline && (
          <div className="wallets">
            {ONLINE.map((o) => (
              <button type="button" key={o.channel} className={'wallet ' + (channel === o.channel ? 'sel' : '')}
                aria-pressed={channel === o.channel} onClick={() => onChange('ONLINE_MOCK', o.channel)}>
                <Icon name={LOGO[o.channel]} color={o.color} />
                <span><b>{o.title}</b><small>{o.sub}</small></span>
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
        🔒 Guardian không yêu cầu chuyển khoản qua điện thoại.
      </p>
    </div>
  )
}

export const channelLabel = (c) => ONLINE.find((o) => o.channel === c)?.title
