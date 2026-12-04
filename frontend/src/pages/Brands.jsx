import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, qs } from '../api/client'
import Crumbs from '../components/Crumbs'

export default function Brands() {
  const [brands, setBrands] = useState(null)
  useEffect(() => { api('/api/products?limit=1').then((r) => setBrands([...r.facets.brands].sort((a, b) => a.name.localeCompare(b.name)))) }, [])
  return (
    <div className="wrap">
      <Crumbs items={[['Tất cả thương hiệu']]} />
      <h1 className="page-title">Tất Cả Thương Hiệu</h1>
      {!brands ? <p className="loading">Đang tải…</p> : (
        <div className="brandgrid">{brands.map((b) => <Link key={b.code} to={'/search' + qs({ brand: b.code })}>{b.name}<small>{b.count} sản phẩm</small></Link>)}</div>
      )}
    </div>
  )
}
