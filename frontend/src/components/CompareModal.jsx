import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, money } from '../api/client'
import { useApp } from '../context/AppContext'
import Icon from './Icon'
import ProductArt from './ProductArt'

/** So sánh 2 sản phẩm. Mở bằng setCompare([idA, idB]). */
export default function CompareModal() {
  const { compare, setCompare, quickAdd } = useApp()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    setData(null); setError(null)
    if (!compare) return
    api('/api/advisor/compare', { method: 'POST', body: { productA: compare[0], productB: compare[1] } })
      .then(setData).catch((e) => setError(e.message))
  }, [compare])

  if (!compare) return null
  return (
    <div className="modalbg" onClick={() => setCompare(null)}>
      <div className="modal compare-modal" role="dialog" aria-modal="true" aria-label="So sánh sản phẩm" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>So sánh sản phẩm</h2>
          <button className="iconbtn" aria-label="Đóng" onClick={() => setCompare(null)}><Icon name="x" /></button>
        </header>
        {error && <p className="err">{error}</p>}
        {!data && !error && <p className="loading">Đang so sánh…</p>}
        {data && (
          <>
            <table className="cmp">
              <thead>
                <tr>
                  <th />
                  {[data.a, data.b].map((p) => (
                    <th key={p.id}>
                      <span className="thumb lg"><ProductArt p={p} /></span>
                      <Link to={'/products/' + p.id} onClick={() => setCompare(null)}>{p.brand} {p.name}</Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.criterion}>
                    <th>{r.criterion}</th>
                    <td className={r.better === 'A' ? 'win' : ''}>{r.a}</td>
                    <td className={r.better === 'B' ? 'win' : ''}>{r.b}</td>
                  </tr>
                ))}
                <tr>
                  <th />
                  {[data.a, data.b].map((p) => (
                    <td key={p.id}><b className="price">{money(p.price)}</b>
                      <button className="btn orange block" onClick={() => quickAdd(p)}>Thêm vào giỏ</button></td>
                  ))}
                </tr>
              </tbody>
            </table>
            <p className="note">{data.verdict}</p>
          </>
        )}
      </div>
    </div>
  )
}
