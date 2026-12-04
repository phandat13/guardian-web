import { NavLink } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import Icon from './Icon'

export default function AccountNav() {
  const { customer, logout } = useApp()
  const links = [
    ['/account', 'user', 'Thông tin tài khoản'], ['/account/orders', 'box', 'Đơn hàng của tôi'], ['/voucher', 'ticket', 'Voucher của tôi'],
    ['/routine', 'list', 'Routine của tôi'], ['/refill', 'clock', 'Nhắc mua lại'], ['/stores', 'pin', 'Cửa hàng của tôi'],
  ]
  return (
    <aside className="account-nav">
      <p><Icon name="user" /> {customer ? customer.fullName || customer.phone || customer.email : 'Khách vãng lai'}</p>
      {links.map(([to, icon, label]) => <NavLink key={to} to={to} end><Icon name={icon} /> {label}</NavLink>)}
      {customer && <button onClick={logout}><Icon name="logout" /> Đăng xuất</button>}
    </aside>
  )
}
