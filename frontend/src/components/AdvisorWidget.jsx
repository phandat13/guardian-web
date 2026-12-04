import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import AdvisorChat from './AdvisorChat'
import Icon from './Icon'

/** Màn hình hẹp (điện thoại / khung xem app) thì trợ lý mở thành trang riêng. */
export const isNarrow = () => window.matchMedia('(max-width: 820px)').matches

/** Khung chat nổi góc phải dưới (máy tính); trên điện thoại chuyển sang trang /advice. */
export default function AdvisorWidget() {
  const { meta, advisor, openAdvisor, closeAdvisor, customer, advisorProfileKey } = useApp()
  const { pathname } = useLocation()
  const nav = useNavigate()
  useEffect(() => {
    if (!advisor.open || !isNarrow()) return
    closeAdvisor()
    nav('/advice' + (advisor.product ? '?product=' + advisor.product.id : ''))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advisor.open, advisor.product])
  if (!meta || pathname === '/advice') return null
  return (
    <>
      {!advisor.open && (
        <button className="ai-fab" onClick={() => openAdvisor()}>
          <Icon name="sparkle" /> <span>Trợ lý AI Guardian</span>
        </button>
      )}
      {/* Giữ cuộc trò chuyện khi đóng/mở; đổi sản phẩm thì bắt đầu lại */}
      <section className="ai-panel" hidden={!advisor.open} aria-label="Trợ lý AI Guardian">
        <header>
          <span><Icon name="sparkle" /> <b>Trợ lý AI Guardian</b></span>
          <button aria-label="Mở toàn trang" onClick={() => { closeAdvisor(); nav('/advice') }}>⤢</button>
          <button aria-label="Đóng" onClick={closeAdvisor}><Icon name="x" /></button>
        </header>
        <AdvisorChat key={JSON.stringify([customer?.id, advisorProfileKey, advisor.product?.id])} context={advisor.product} />
      </section>
    </>
  )
}
