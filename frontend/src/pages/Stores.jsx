import { useNavigate } from 'react-router-dom'
import Crumbs from '../components/Crumbs'
import StoreList from '../components/StoreList'

export default function Stores() {
  const nav = useNavigate()
  return (
    <div className="wrap">
      <Crumbs items={[['Hệ thống cửa hàng']]} />
      <h1 className="page-title">Hệ Thống Cửa Hàng</h1>
      <div className="card"><StoreList onPicked={() => nav(-1)} /></div>
    </div>
  )
}
