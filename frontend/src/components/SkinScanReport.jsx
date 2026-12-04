import { useEffect, useState } from 'react'
import { api, qs } from '../api/client'
import { SCAN_CONTACT, SCAN_FEATURES, SCAN_LIGHTS, SCAN_METRICS, SCAN_REGIONS } from '../data/skinScan'
import Icon from './Icon'

const DEMO_FACE = '/images/skin-scan-demo.webp'

export default function SkinScanReport({ profile, sourceStore, skin, concerns, date }) {
  const captures = profile.report?.captures || []
  const observations = profile.report?.observations || []
  const measurements = { hydration: profile.hydration, oiliness: profile.oiliness, ...profile.report?.scores }
  const faceIndex = captures.findIndex((capture) => capture.region === 'FACE' && capture.hasPhoto)
  const picturedIndex = captures.findIndex((capture) => capture.hasPhoto)
  const [selected, setSelected] = useState(faceIndex >= 0 ? faceIndex : Math.max(0, picturedIndex))
  const capture = captures[selected]
  const showsDemo = profile.demo && (capture?.region ?? 'FACE') === 'FACE' && !capture?.hasPhoto

  return (
    <section className="card skin-report" aria-label="Kết quả soi da">
      <div className="skin-portrait">
        <ScanPhoto key={selected} capture={capture} index={selected} measuredAt={profile.measuredAt} showsDemo={showsDemo} />
        <div className="skin-portrait-caption">
          <span>{profile.demo ? 'Lần soi da mô phỏng' : 'Lần soi tại cửa hàng'}</span>
          <strong>{capture ? SCAN_REGIONS[capture.region] : 'Ảnh soi da'}</strong>
          {showsDemo && <small>Ảnh khuôn mặt minh họa</small>}
        </div>
      </div>

      <div className="skin-report-data">
        <header className="skin-report-head">
          <div>
            <small>{profile.demo ? 'Kết quả mô phỏng' : 'Kết quả tại Guardian'}</small>
            <h2>{skin ? 'Da ' + skin.name.toLowerCase() : 'Kết quả soi da'}</h2>
            <p>{sourceStore && <>Guardian {sourceStore.name} · </>}{date}</p>
          </div>
        </header>

        <section className="skin-report-section">
          <h3>Ảnh soi da và vùng chụp</h3>
          {captures.length ? (
            <>
              <div className="chiprow" role="group" aria-label="Chọn vùng chụp">
                {captures.map((item, index) => (
                  <button type="button" key={index} className={'chip' + (index === selected ? ' on' : '')}
                    aria-pressed={index === selected} title={SCAN_LIGHTS[item.lighting]}
                    onClick={() => setSelected(index)}>{SCAN_REGIONS[item.region]}{captures.some((other, i) =>
                      i !== index && other.region === item.region) ? ' · ' + SCAN_LIGHTS[item.lighting] : ''}</button>
                ))}
              </div>
              <dl className="skin-capture-facts">
                <div><dt>Ánh sáng</dt><dd>{SCAN_LIGHTS[capture.lighting]}</dd></div>
                <div><dt>Kiểu chụp</dt><dd>{SCAN_CONTACT[capture.contact]}</dd></div>
              </dl>
            </>
          ) : <p className="muted">Lần soi này chưa có thông tin vùng chụp.</p>}
        </section>

        <section className="skin-report-section">
          <h3>Chỉ số bề mặt và chăm sóc da</h3>
          <div className="skin-metrics">
            {SCAN_METRICS.map(([key, label, icon]) => <Measurement key={key} label={label} icon={icon} value={measurements[key]} />)}
          </div>
          {concerns.length > 0 && <div className="chiprow skin-concerns">
            {concerns.map((concern) => <span key={concern.code} className="chip soft">{concern.name}</span>)}
          </div>}
        </section>

        <section className="skin-report-section">
          <h3>Đặc điểm tổn thương và sắc tố</h3>
          {observations.length ? <ul className="skin-observations">
            {observations.map(({ feature, region, note }, i) => (
              <li key={i}>
                <div><b>{SCAN_FEATURES[feature]}</b><span>{SCAN_REGIONS[region]}</span></div>
                {note && <p>{note}</p>}
              </li>
            ))}
          </ul> : <p className="muted">Lần soi này chưa có ghi nhận cho mục này.</p>}
          <p className="tiny">Các chỉ số và ghi nhận dùng để tham khảo khi chăm sóc da.</p>
        </section>
      </div>
    </section>
  )
}

function ScanPhoto({ capture, index, measuredAt, showsDemo }) {
  const [photo, setPhoto] = useState(null)
  const [failed, setFailed] = useState(false)
  const hasPhoto = capture?.hasPhoto
  useEffect(() => {
    if (!hasPhoto) return
    const controller = new AbortController()
    let objectUrl
    api('/api/skin-profile/photos/' + index + qs({ measuredAt }), { responseType: 'blob', signal: controller.signal })
      .then((blob) => {
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(blob)
        setPhoto(objectUrl)
      })
      .catch((error) => { if (error.name !== 'AbortError') setFailed(true) })
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [index, measuredAt, hasPhoto])

  const source = showsDemo ? DEMO_FACE : photo
  return (
    <div className="skin-portrait-image">
      {source ? <img src={source} alt={showsDemo ? 'Khuôn mặt minh họa cho lần soi da mô phỏng' : 'Ảnh soi da vùng ' + SCAN_REGIONS[capture.region].toLowerCase()} /> : (
        <div className="skin-portrait-empty">
          <Icon name="scan" size={38} />
          <p>{failed ? 'Không tải được ảnh soi da.' : hasPhoto ? 'Đang tải ảnh soi da…' : 'Chưa lưu ảnh cho vùng này.'}</p>
        </div>
      )}
    </div>
  )
}

function Measurement({ label, icon, value }) {
  return (
    <div>
      <span><Icon name={icon} size={16} /> {label}</span>
      {value == null ? <small className="muted">Chưa đo</small> :
        <><b>{value}<small> / 100</small></b><meter min={0} max={100} value={value} aria-label={label} /></>}
    </div>
  )
}
