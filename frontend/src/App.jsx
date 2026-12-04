import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Account from './pages/Account'
import { Awards, Combo, Exclusive, Member, NewArrivals, Travel } from './pages/Collections'
import { GuideArticle, GuideList } from './pages/Guide'
import Orders from './pages/Orders'
import Vouchers from './pages/Vouchers'
import Advice from './pages/Advice'
import Brands from './pages/Brands'
import Cart from './pages/Cart'
import Categories from './pages/Categories'
import Notifications from './pages/Notifications'
import Checkout from './pages/Checkout'
import Home from './pages/Home'
import Listing from './pages/Listing'
import Order from './pages/Order'
import Product from './pages/Product'
import Refill from './pages/Refill'
import Stores from './pages/Stores'
import SkinProfile from './pages/SkinProfile'

export default function App() {
  return (
    <Routes>
      {/* Trang thanh toán dùng header rút gọn (chỉ logo) */}
      <Route path="/checkout" element={<Checkout />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/c/:slug" element={<Listing />} />
        <Route path="/danh-muc" element={<Categories />} />
        <Route path="/thong-bao" element={<Notifications />} />
        <Route path="/search" element={<Listing />} />
        <Route path="/doc-quyen" element={<Exclusive />} />
        <Route path="/qua-tang" element={<Listing preset={{ gift: true }} />} />
        <Route path="/thuong-hieu" element={<Brands />} />
        <Route path="/filters" element={<Navigate to="/search" replace />} />
        <Route path="/products/:id" element={<Product />} />
        <Route path="/stores" element={<Stores />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/orders/:code" element={<Order />} />
        <Route path="/advice" element={<Advice />} />
        <Route path="/refill" element={<Refill />} />
        <Route path="/account" element={<Account />} />
        <Route path="/account/skin-profile" element={<SkinProfile />} />
        <Route path="/account/orders" element={<Orders />} />
        <Route path="/voucher" element={<Vouchers />} />
        <Route path="/guardian-awards" element={<Awards />} />
        <Route path="/combo" element={<Combo />} />
        <Route path="/hang-moi-ve" element={<NewArrivals />} />
        <Route path="/du-lich" element={<Travel />} />
        <Route path="/mua-1-tang-1" element={<Navigate to="/qua-tang" replace />} />
        <Route path="/hoi-cam" element={<Member />} />
        <Route path="/cam-nang" element={<GuideList />} />
        <Route path="/cam-nang/:slug" element={<GuideArticle />} />
        <Route path="*" element={<div className="wrap empty"><h2>Không tìm thấy trang</h2></div>} />
      </Route>
    </Routes>
  )
}
