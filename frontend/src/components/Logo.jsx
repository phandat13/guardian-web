import { Link } from 'react-router-dom'

/** Chữ "guardian" dựng bằng CSS (không dùng file logo chính thức). */
export default function Logo() {
  return <Link to="/" className="logo" aria-label="Trang chủ">guardian</Link>
}
