import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import AccountNav from '../components/AccountNav'
import Crumbs from '../components/Crumbs'
import Icon from '../components/Icon'
import { useApp } from '../context/AppContext'

const PROFILE_PATH = '/api/skin-profile'
const storeDate = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
})
const displayDate = (date) => storeDate.format(new Date(date))

export default function SkinProfile() {
  const { customer, requireLogin } = useApp()

  return (
    <div className="wrap">
      <Crumbs items={[['Tài khoản', '/account'], ['Hồ sơ da']]} />
      <div className="account">
        <AccountNav />
        <div>
          <h1 className="page-title">Hồ sơ da của bạn</h1>
          {customer ? <ProfileContent key={customer.id} /> : (
            <section className="card skin-intro">
              <span className="skin-symbol"><Icon name="face" size={30} /></span>
              <h2>Kết quả soi da tại Guardian</h2>
              <p>Đăng nhập Hội Cam để nhận kết quả soi da từ cửa hàng và chọn cách dùng hồ sơ cho gợi ý sản phẩm.</p>
              <button className="btn orange" onClick={() => requireLogin()}>Đăng nhập Hội Cam</button>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

function ProfileContent() {
  const { meta, storeId, skinProfile: profile, skinProfileView, refreshSkinProfile, toast } = useApp()
  const [demoStoreId, setDemoStoreId] = useState(storeId || meta.stores[0]?.id || '')
  const [pairing, setPairing] = useState(null)
  const [action, setAction] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const sourceStore = meta.stores.find((store) => store.id === profile?.storeId)
  const skin = meta.skinTypes.find((type) => type.code === profile?.skinType)
  const concerns = meta.concerns.filter((concern) => profile?.concerns.includes(concern.code))

  useEffect(() => {
    if (!pairing) return
    let checking = false
    let active = true
    const timer = setInterval(async () => {
      if (Date.parse(pairing.expiresAt) <= Date.now()) {
        setPairing(null)
        toast('Mã liên kết đã hết hạn. Bạn có thể tạo mã mới.')
        return
      }
      if (checking) return
      checking = true
      try {
        const data = await refreshSkinProfile()
        if (active && data?.profile && !data.profile.demo && data.profile.measuredAt !== pairing.previousMeasurement) {
          setPairing(null)
          toast('Đã nhận kết quả soi da từ cửa hàng')
        }
      } catch {
        // Luồng tự kiểm tra sẽ thử lại trong thời gian mã còn hiệu lực.
      } finally { checking = false }
    }, 4000)
    return () => { active = false; clearInterval(timer) }
  }, [pairing, refreshSkinProfile, toast])

  async function run(name, callback) {
    setAction(name)
    try {
      await callback()
    } catch (e) { toast(e.message) } finally { setAction('') }
  }

  function startPairing() {
    return run('pair', async () => {
      const result = await api(PROFILE_PATH + '/pairing', { method: 'POST' })
      setPairing({ ...result, previousMeasurement: profile?.measuredAt })
      try {
        const { default: QRCode } = await import('qrcode')
        const qr = await QRCode.toDataURL(result.code, { width: 132 })
        setPairing((current) => current?.code === result.code ? { ...current, qr } : current)
      } catch {
        // Mã dạng văn bản vẫn có thể dùng khi không tạo được ảnh QR.
      }
    })
  }

  function demo(e) {
    e.preventDefault()
    return run('demo', async () => {
      await api(PROFILE_PATH + '/demo', { method: 'POST', body: { storeId: Number(demoStoreId) } })
      await refreshSkinProfile()
      toast('Đã lưu kết quả soi da mẫu')
    })
  }

  function personalize(enabled) {
    return run('toggle', async () => {
      try {
        await api(PROFILE_PATH + '/personalization', { method: 'PATCH', body: { enabled, measuredAt: profile.measuredAt } })
      } catch (e) {
        if (e.code === 'SKIN_PROFILE_CHANGED') await refreshSkinProfile()
        throw e
      }
      await refreshSkinProfile()
      toast(enabled ? 'Đã bật gợi ý theo hồ sơ da' : 'Đã tắt gợi ý theo hồ sơ da')
    })
  }

  function remove() {
    return run('delete', async () => {
      await api(PROFILE_PATH, { method: 'DELETE' })
      setConfirmDelete(false)
      setPairing(null)
      await refreshSkinProfile()
      toast('Đã xóa hồ sơ da')
    })
  }

  if (!skinProfileView) return <p className="loading">Đang tải hồ sơ da…</p>
  if (skinProfileView.error) return (
    <div className="card">
      <p className="err" role="alert">{skinProfileView.error}</p>
      <button className="btn ghost" onClick={() => run('retry', refreshSkinProfile)} disabled={!!action}>Tải lại hồ sơ</button>
    </div>
  )

  return (
    <>
      {profile ? (
        <section className="card skin-report">
          <div className="skin-report-head">
            <span className="skin-symbol"><Icon name="face" size={30} /></span>
            <div>
              <small>{profile.demo ? 'Kết quả soi da mẫu' : 'Kết quả soi da tại cửa hàng'}</small>
              <h2>Da {skin?.name.toLowerCase()}</h2>
              <p>{sourceStore && <>Guardian {sourceStore.name} · </>}{displayDate(profile.measuredAt)}</p>
            </div>
          </div>
          <div className="skin-metrics">
            <Measurement label="Độ ẩm" icon="drop" value={profile.hydration} />
            <Measurement label="Độ dầu" icon="sparkle" value={profile.oiliness} />
          </div>
          <h3>Mối quan tâm từ lần soi da</h3>
          {concerns.length ? <div className="chiprow">
            {concerns.map((concern) => <span key={concern.code} className="chip soft">{concern.name}</span>)}
          </div> : <p className="muted">Chưa ghi nhận mối quan tâm.</p>}
          <p className="tiny">Các chỉ số dùng để tham khảo khi chọn mỹ phẩm.</p>
        </section>
      ) : (
        <section className="card skin-intro">
          <span className="skin-symbol"><Icon name="face" size={30} /></span>
          <h2>Chưa có kết quả soi da</h2>
          <p>Khi soi da tại Guardian, đưa mã liên kết cho nhân viên để nhận kết quả vào tài khoản Hội Cam.</p>
        </section>
      )}

      {profile && (
        <section className="card skin-preferences">
          <div>
            <h3>Gợi ý theo hồ sơ da</h3>
            <p>Khi bật, trang chủ dùng loại da và mối quan tâm để chọn sản phẩm. Trợ lý AI có thể gửi hai thông tin này tới nhà cung cấp AI để cá nhân hóa tư vấn.</p>
          </div>
          <label className="skin-switch">
            <input type="checkbox" checked={profile.personalizationEnabled} disabled={!!action}
              aria-label="Dùng hồ sơ da cho trang chủ và trợ lý AI" onChange={(e) => personalize(e.target.checked)} />
            <span>{profile.personalizationEnabled ? 'Đang bật' : 'Đang tắt'}</span>
          </label>
          {profile.personalizationEnabled && <Link to="/#goi-y-ho-so-da" className="textbtn">Xem gợi ý trên trang chủ</Link>}
        </section>
      )}

      <section className="card skin-linking">
        <h3><Icon name="scan" /> Liên kết lần soi tại cửa hàng</h3>
        {skinProfileView.data.scannerAvailable ? (
          <>
            {pairing && <div className="skin-code">
              <span>Mã dùng một lần · Hết hạn lúc {displayDate(pairing.expiresAt)}</span>
              {pairing.qr && <img src={pairing.qr} width="132" height="132" alt="Mã QR liên kết kết quả soi da" />}
              <code>{pairing.code}</code>
              <button className="textbtn" onClick={async () => {
                try { await navigator.clipboard.writeText(pairing.code); toast('Đã sao chép mã') }
                catch { toast('Bạn có thể chọn và sao chép mã hiển thị.') }
              }}>Sao chép mã</button>
            </div>}
            <button className="btn ghost" disabled={!!action} onClick={startPairing}>{pairing ? 'Tạo mã mới' : 'Tạo mã liên kết'}</button>
          </>
        ) : <p className="muted">Máy soi da chưa được kết nối với website này.</p>}
        {skinProfileView.data.demoAvailable && !profile && (
          <form onSubmit={demo} className="skin-demo">
            <label className="field"><span>Cửa hàng mô phỏng</span>
              <select value={demoStoreId} onChange={(e) => setDemoStoreId(e.target.value)}>
                {meta.stores.map((store) => <option key={store.id} value={store.id}>Guardian {store.name}</option>)}
              </select>
            </label>
            <button className="btn orange" disabled={!!action || !demoStoreId}>{action === 'demo' ? 'Đang lưu…' : 'Thử kết quả soi da mẫu'}</button>
          </form>
        )}
      </section>

      {profile && <section className="card skin-delete">
        {confirmDelete ? (
          <>
            <p>Xóa kết quả soi da và tắt gợi ý theo hồ sơ này?</p>
            <div className="chiprow">
              <button className="btn red" disabled={!!action} onClick={remove}>Xác nhận xóa</button>
              <button className="btn ghost" disabled={!!action} onClick={() => setConfirmDelete(false)}>Giữ hồ sơ</button>
            </div>
          </>
        ) : <button className="textbtn" disabled={!!action} onClick={() => setConfirmDelete(true)}>Xóa hồ sơ da</button>}
      </section>}
    </>
  )
}

function Measurement({ label, icon, value }) {
  return (
    <div>
      <span><Icon name={icon} size={17} /> {label}</span>
      <b>{value}<small> / 100</small></b>
      <meter min={0} max={100} value={value} aria-label={label} />
    </div>
  )
}
