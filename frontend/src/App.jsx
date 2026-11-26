import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Filters from './pages/Filters'
import Search from './pages/Search'
import Product from './pages/Product'
import Stores from './pages/Stores'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Order from './pages/Order'
import Advice from './pages/Advice'
import Routine from './pages/Routine'
import Refill from './pages/Refill'
import Account from './pages/Account'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/filters" element={<Filters />} />
        <Route path="/search" element={<Search />} />
        <Route path="/products/:id" element={<Product />} />
        <Route path="/stores" element={<Stores />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/orders/:code" element={<Order />} />
        <Route path="/advice" element={<Advice />} />
        <Route path="/routine" element={<Routine />} />
        <Route path="/refill" element={<Refill />} />
        <Route path="/account" element={<Account />} />
        <Route path="*" element={<div className="box"><h2>Không tìm thấy trang</h2></div>} />
      </Route>
    </Routes>
  )
}
