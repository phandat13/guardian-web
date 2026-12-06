import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { qs } from '../api/client'
import { useApp } from '../context/AppContext'
import AdvisorChat from './AdvisorChat'
import Icon from './Icon'

/** Khung chat nổi góc phải dưới (máy tính); trên điện thoại chuyển sang trang /advice. */
export default function AdvisorWidget() {
  const { meta, advisor, openAdvisor, closeAdvisor, customer, advisorProfileKey } = useApp()
  const { pathname } = useLocation()
  const nav = useNavigate()
  const fullPath = '/advice' + qs({ product: advisor.product?.id, intent: advisor.intent })
  useEffect(() => {
    if (!advisor.open) return
    const mobile = window.matchMedia('(max-width: 820px)')
    if (mobile.matches) {
      closeAdvisor()
      nav(fullPath)
      return
    }
    const closeOnMobile = (e) => { if (e.matches) closeAdvisor() }
    mobile.addEventListener('change', closeOnMobile)
    return () => mobile.removeEventListener('change', closeOnMobile)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [advisor.open, fullPath])
  if (!meta || pathname === '/advice') return null
  return (
    <>
      {!advisor.open && (
        <button className="ai-fab" aria-label="Trợ lý AI Guardian" onClick={() => openAdvisor()}>
          <Icon name="sparkle" /> <span>Trợ lý AI Guardian</span>
        </button>
      )}
      {/* Giữ cuộc trò chuyện khi đóng/mở; đổi sản phẩm thì bắt đầu lại */}
      <section className="ai-panel" hidden={!advisor.open} aria-label="Trợ lý AI Guardian">
        <header>
          <span><Icon name="sparkle" /> <b>Trợ lý AI Guardian</b></span>
          <button aria-label="Mở toàn trang" onClick={() => { closeAdvisor(); nav(fullPath) }}>⤢</button>
          <button aria-label="Đóng" onClick={closeAdvisor}><Icon name="x" /></button>
        </header>
        <AdvisorChat key={JSON.stringify([customer?.id, advisorProfileKey, advisor.product?.id, advisor.intent])} context={advisor.product} intent={advisor.intent} />
      </section>
    </>
  )
}
