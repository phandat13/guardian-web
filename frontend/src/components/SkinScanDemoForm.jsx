import { useState } from 'react'
import { SCAN_FEATURES, SCAN_METRICS, SCAN_REGIONS } from '../data/skinScan'
import { useApp } from '../context/AppContext'

const defaultObservations = [
  { feature: 'CLOSED_COMEDONES', region: 'FOREHEAD' },
  { feature: 'PIGMENT_SPOTS', region: 'LEFT_CHEEK' },
]

export default function SkinScanDemoForm({ profile, pending, disabled, onSave }) {
  const { meta, storeId, toast } = useApp()
  const [location, setLocation] = useState(profile?.storeId || storeId || meta.stores[0]?.id || '')
  const [skinType, setSkinType] = useState(profile?.skinType || 'DRY')
  const [concerns, setConcerns] = useState(profile?.concerns || ['TIGHT_DRY', 'UNEVEN_TONE'])
  const [scores, setScores] = useState(() => {
    const existing = { hydration: profile?.hydration, oiliness: profile?.oiliness, ...profile?.report?.scores }
    return Object.fromEntries(SCAN_METRICS.map(([key, , , initial]) => [key, existing[key] ?? initial]))
  })
  const [photo, setPhoto] = useState(null)
  const [reading, setReading] = useState(false)
  const [observations, setObservations] = useState(profile?.report?.observations || defaultObservations)
  const [feature, setFeature] = useState('CLOSED_COMEDONES')
  const [region, setRegion] = useState('FOREHEAD')
  const locked = disabled || reading

  async function readPhoto(event) {
    const file = event.target.files[0]
    const field = event.target
    setPhoto(null)
    if (!file) return
    setReading(true)
    try {
      const image = await createImageBitmap(file)
      try {
        const scale = Math.min(1, 1000 / Math.max(image.width, image.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.width * scale))
        canvas.height = Math.max(1, Math.round(image.height * scale))
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
        setPhoto(canvas.toDataURL('image/jpeg', 0.85).split(',')[1])
      } finally { image.close() }
    } catch {
      field.value = ''
      toast('Không đọc được ảnh. Bạn có thể chọn ảnh JPEG hoặc PNG.')
    } finally { setReading(false) }
  }

  function submit(event) {
    event.preventDefault()
    const { hydration, oiliness, ...extra } = scores
    onSave({ storeId: Number(location), skinType, concerns, hydration, oiliness, scores: extra, observations, photoBase64: photo || undefined })
  }

  return (
    <details className="skin-demo-options" open={profile ? undefined : true}>
      <summary>Cửa hàng mô phỏng</summary>
      <form onSubmit={submit}>
        <p>Điều chỉnh chỉ số và ghi nhận trước khi lưu kết quả mẫu.</p>
        <div className="skin-demo-fields">
          <label className="field"><span>Cửa hàng</span><select aria-label="Cửa hàng" value={location} onChange={(e) => setLocation(e.target.value)} disabled={locked}>
            {meta.stores.map((store) => <option key={store.id} value={store.id}>Guardian {store.name}</option>)}
          </select></label>
          <label className="field"><span>Loại da</span><select aria-label="Loại da" value={skinType} onChange={(e) => setSkinType(e.target.value)} disabled={locked}>
            {meta.skinTypes.map(({ code, name }) => <option key={code} value={code}>Da {name.toLowerCase()}</option>)}
          </select></label>
        </div>
        <fieldset disabled={locked}>
          <legend>Chỉ số mô phỏng (0–100)</legend>
          <div className="skin-demo-fields">
            {SCAN_METRICS.map(([key, label]) => (
              <label className="field" key={key}><span>{label}</span>
                <input type="number" required min="0" max="100" value={scores[key]} onChange={(e) => {
                  const value = e.target.value === '' ? '' : e.target.valueAsNumber
                  setScores((previous) => ({ ...previous, [key]: value }))
                }} />
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset disabled={locked}>
          <legend>Mối quan tâm về da</legend>
          <div className="chiprow">
            {meta.concerns.map(({ code, name }) => <label className="chip skin-check" key={code}>
              <input type="checkbox" checked={concerns.includes(code)} disabled={concerns.length >= 8 && !concerns.includes(code)}
                onChange={() => setConcerns((previous) => previous.includes(code) ? previous.filter((item) => item !== code) : [...previous, code])} />
              {name}
            </label>)}
          </div>
        </fieldset>
        <fieldset disabled={locked}>
          <legend>Ghi nhận mô phỏng</legend>
          <div className="skin-demo-fields">
            <label className="field"><span>Đặc điểm</span><select aria-label="Đặc điểm" value={feature} onChange={(e) => setFeature(e.target.value)}>
              {Object.entries(SCAN_FEATURES).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
            </select></label>
            <label className="field"><span>Vị trí</span><select aria-label="Vị trí" value={region} onChange={(e) => setRegion(e.target.value)}>
              {Object.entries(SCAN_REGIONS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
            </select></label>
          </div>
          <button type="button" className="btn ghost small" disabled={observations.length >= 12 ||
            observations.some((item) => item.feature === feature && item.region === region)}
            onClick={() => setObservations((previous) => [...previous, { feature, region }])}>Thêm ghi nhận</button>
          <ul className="skin-demo-observations">
            {observations.map((item, i) => <li key={i}>
              <span>{SCAN_FEATURES[item.feature]} · {SCAN_REGIONS[item.region]}</span>
              <button type="button" className="textbtn" aria-label={'Xóa ' + SCAN_FEATURES[item.feature] + ' tại ' + SCAN_REGIONS[item.region]}
                onClick={() => setObservations((previous) => previous.filter((_, index) => index !== i))}>Xóa</button>
            </li>)}
          </ul>
        </fieldset>
        <label className="field"><span>Ảnh khuôn mặt (tùy chọn)</span>
          <input type="file" accept="image/jpeg,image/png" disabled={locked} onChange={readPhoto} />
          <small>{profile?.report?.captures.some((capture) => capture.hasPhoto)
            ? 'Để trống để giữ ảnh bạn đã thêm.'
            : 'Nếu bỏ trống, hồ sơ sẽ hiển thị ảnh minh họa.'}</small>
        </label>
        <button className="btn orange" disabled={locked || !location}>{pending ? 'Đang lưu…' : 'Lưu kết quả soi da mẫu'}</button>
      </form>
    </details>
  )
}
