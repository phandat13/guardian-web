import Crumbs from '../components/Crumbs'
import StoreList from '../components/StoreList'

export default function Stores() {
  return (
    <div className="wrap">
      <Crumbs items={[['Hệ thống cửa hàng']]} />
      <h1 className="page-title">Hệ Thống Cửa Hàng</h1>
      <div className="card"><StoreList /></div>
    </div>
  )
}
