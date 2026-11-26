import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api, getToken, setToken } from '../api/client'

const AppContext = createContext(null)
export const useApp = () => useContext(AppContext)

const CART_KEY = 'gdn_cart'
const STORE_KEY = 'gdn_store'

export function AppProvider({ children }) {
  const [meta, setMeta] = useState(null)
  const [cart, setCart] = useState(null)
  const [customer, setCustomer] = useState(null)
  const [storeId, setStoreIdState] = useState(() => Number(localStorage.getItem(STORE_KEY)) || 1)
  const [loginOpen, setLoginOpen] = useState(false)
  const [toastMsg, setToastMsg] = useState(null)
  const afterLogin = useRef(null)
  const [bootError, setBootError] = useState(null)
  const booted = useRef(false)

  const toast = useCallback((msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 2600)
  }, [])

  // ---- Khởi động: meta + giỏ + tài khoản ----
  useEffect(() => {
    if (booted.current) return // React StrictMode chạy effect 2 lần khi dev -> tránh tạo 2 giỏ
    booted.current = true
    ;(async () => {
      try {
        setMeta(await api('/api/meta'))
        await loadCart()
        if (getToken()) {
          try {
            setCustomer(await api('/api/auth/me'))
          } catch {
            setToken(null)
          }
        }
      } catch (e) {
        setBootError(e.message)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function loadCart() {
    const id = localStorage.getItem(CART_KEY)
    if (id) {
      try {
        setCart(await api('/api/carts/' + id))
        return
      } catch {
        /* giỏ cũ không còn -> tạo mới */
      }
    }
    const created = await api('/api/carts', { method: 'POST' })
    localStorage.setItem(CART_KEY, created.id)
    // đồng bộ cửa hàng đang chọn vào giỏ mới
    const synced = await api(`/api/carts/${created.id}/delivery`, {
      method: 'PUT',
      body: { mode: created.deliveryMode, storeId: Number(localStorage.getItem(STORE_KEY)) || created.store?.id },
    })
    setCart(synced)
  }

  const cartId = cart?.id
  const cartCall = useCallback(
    async (path, opts) => {
      const updated = await api(`/api/carts/${cartId}${path}`, opts)
      setCart(updated)
      return updated
    },
    [cartId]
  )

  const refreshCart = () => cartCall('')
  const addToCart = (productId, quantity = 1) => cartCall('/items', { method: 'POST', body: { productId, quantity } })
  const updateQty = (productId, quantity) => cartCall(`/items/${productId}`, { method: 'PATCH', body: { quantity } })
  const setDelivery = (mode, sid = storeId) => cartCall('/delivery', { method: 'PUT', body: { mode, storeId: sid } })
  const applyVoucher = (code) => cartCall('/voucher', { method: 'PUT', body: { code } })
  const removeVoucher = () => cartCall('/voucher', { method: 'DELETE' })

  /** Đổi cửa hàng đang chọn: lưu lại + cập nhật vào giỏ. */
  async function setStoreId(id) {
    setStoreIdState(id)
    localStorage.setItem(STORE_KEY, String(id))
    if (cart) await setDelivery(cart.deliveryMode, id)
  }

  /** Mở hộp đăng nhập OTP; callback chạy sau khi đăng nhập thành công. */
  function requireLogin(callback) {
    if (customer) return callback?.(customer)
    afterLogin.current = callback || null
    setLoginOpen(true)
  }

  async function onLoggedIn(result) {
    setToken(result.token)
    setCustomer(result.customer)
    setLoginOpen(false)
    await refreshCart() // giỏ đã được gắn vào tài khoản -> có quyền dùng ưu đãi Hội Cam
    toast('Đã đăng nhập Hội Cam')
    const cb = afterLogin.current
    afterLogin.current = null
    if (cb) await cb(result.customer)
  }

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST' })
    } catch {
      /* bỏ qua */
    }
    setToken(null)
    setCustomer(null)
    await refreshCart()
  }

  const store = meta?.stores.find((s) => s.id === storeId)

  const value = {
    meta, bootError, cart, customer, storeId, store, toastMsg,
    loginOpen, setLoginOpen,
    toast, refreshCart, addToCart, updateQty, setDelivery, applyVoucher, removeVoucher,
    setStoreId, requireLogin, onLoggedIn, logout,
  }
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
