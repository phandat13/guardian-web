import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { qs } from '../api/client'
import { useApp } from '../context/AppContext'
import Icon from './Icon'

/**
 * Mega menu "Chăm sóc da mặt": chọn Sản phẩm · Loại da · Mối quan tâm rồi bấm "Xem sản phẩm".
 * sheet = bản điện thoại: thẻ thu gọn được, mỗi nhóm chọn một mục.
 */
export default function MegaMenu({ onClose, sheet = false }) {
  const { meta } = useApp()
  const nav = useNavigate()
  const [sel, setSel] = useState({ category: [], skin: [], concern: [] })
  const face = meta.departments.find((d) => d.code === 'FACE')

  const toggle = (group, code) =>
    setSel((s) => ({ ...s, [group]: s[group].includes(code) ? s[group].filter((x) => x !== code) : sheet ? [code] : [...s[group], code] }))

  const columns = [
    ['category', 'Sản phẩm', 'tube', face.categories],
    ['skin', 'Loại da', 'face', meta.skinTypes.map((s) => ({ code: s.code, name: 'Da ' + s.name.toLowerCase() }))],
    ['concern', 'Mối quan tâm về da', 'drop', meta.concerns],
  ]
  const chosen = columns.flatMap(([group, , , options]) =>
    options.filter((o) => sel[group].includes(o.code)).map((o) => ({ group, ...o })))

  function view() {
    onClose()
    nav('/c/' + face.slug + qs(sel))
  }

  if (sheet) {
    return (
      <div className="guide-sheet" role="dialog" aria-modal="true" aria-label={face.name}>
        <header>
          <button className="iconbtn" aria-label="Quay lại" onClick={onClose}><Icon name="left" /></button>
          <b>{face.name}</b>
        </header>
        <div className="guide-body">
          {columns.slice(1).map(([group, title, , options]) => (
            <details key={group} className="guide-card" open>
              <summary>{title}</summary>
              {options.map((o) => {
                const on = sel[group].includes(o.code)
                return (
                  <button key={o.code} className={'mega-opt radio' + (on ? ' on' : '')} aria-pressed={on} onClick={() => toggle(group, o.code)}>
                    <i /> {o.name}
                  </button>
                )
              })}
            </details>
          ))}
        </div>
        <button className="btn orange block big" onClick={view}>Xem sản phẩm</button>
      </div>
    )
  }

  return (
    <div className="mega">
      <div className="wrap">
        <div className="mega-cols">
          {columns.map(([group, title, icon, options]) => (
            <section key={group}>
              <h4><span className="mega-ico"><Icon name={icon} size={24} /></span> {title}</h4>
              {options.map((o) => {
                const on = sel[group].includes(o.code)
                return (
                  <button key={o.code} className={'mega-opt' + (on ? ' on' : '')} aria-pressed={on} onClick={() => toggle(group, o.code)}>
                    {o.name} {on && <Icon name="check" size={16} />}
                  </button>
                )
              })}
            </section>
          ))}
        </div>
        <div className="mega-foot">
          <b>Đang chọn:</b>
          {chosen.length === 0 && <span className="muted">Chưa chọn mục nào</span>}
          {chosen.map((c) => (
            <button key={c.group + c.code} className="chip outline" onClick={() => toggle(c.group, c.code)}>
              {c.name} <Icon name="x" size={12} />
            </button>
          ))}
          <button className="btn orange mega-go" onClick={view}>Xem sản phẩm</button>
        </div>
      </div>
    </div>
  )
}
