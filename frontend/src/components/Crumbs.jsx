import { Link } from 'react-router-dom'
import Icon from './Icon'

export default function Crumbs({ items }) {
  return (
    <nav className="crumbs" aria-label="Đường dẫn">
      <Link to="/">Trang chủ</Link>
      {items.map(([label, to]) => (
        <span key={label}><Icon name="right" size={12} />{to ? <Link to={to}>{label}</Link> : <em>{label}</em>}</span>
      ))}
    </nav>
  )
}
