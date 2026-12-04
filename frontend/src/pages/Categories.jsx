import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, qs } from '../api/client'
import Icon from '../components/Icon'
import ProductArt from '../components/ProductArt'
import { useApp } from '../context/AppContext'

export default function Categories() {
  const { meta } = useApp()
  const [department, setDepartment] = useState(meta.departments[0])
  const [items, setItems] = useState([])
  const base = '/c/' + department.slug

  useEffect(() => {
    let alive = true
    api('/api/products' + qs({ department: department.slug, sort: 'popular' })).then((r) => {
      if (alive) setItems(r.items)
    }).catch(() => { if (alive) setItems([]) })
    return () => { alive = false }
  }, [department.slug])

  return (
    <div className="wrap categories-page">
      <div className="listing-head">
        <h1>Danh mục</h1>
        <Link className="btn ghost small" to="/thuong-hieu">Thương hiệu</Link>
      </div>
      <Link to="/search" className="btn orange block">Xem tất cả sản phẩm</Link>
      <div className="category-browser card">
        <nav aria-label="Ngành hàng">
          {meta.departments.map((d) => (
            <button key={d.code} className={d.code === department.code ? 'on' : ''} aria-pressed={d.code === department.code}
              onClick={() => { if (d.code !== department.code) { setItems([]); setDepartment(d) } }}>{d.name}</button>
          ))}
        </nav>
        <section>
          <div className="row-between"><h2>{department.name}</h2><Link className="textbtn" to={base}>Xem tất cả</Link></div>
          <div className="subcategory-grid">
            {department.categories.map((c) => {
              const photo = items.find((p) => p.category === c.code)
              return (
                <Link key={c.code} to={base + qs({ category: c.code })}>
                  <span className="thumb lg">{photo ? <ProductArt p={photo} /> : <Icon name="bag" size={26} />}</span>
                  <b>{c.name}</b>
                </Link>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}
