import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api, getToken, pushList, readList, setToken } from '../api/client'

const AppContext = createContext(null)
export const useApp = () => useContext(AppContext)

const CART_KEY = 'gdn_cart'
const STORE_KEY = 'gdn_store'

export function AppProvider({ children }) {
  const [meta, setMeta] = useState(null)
  const [cart, setCart] = useState(null)
  const [customer, setCustomer] = useState(null)
  const [skinProfileState, setSkinProfileState] = useState(null)
  const profileRequest = useRef(0)
  const customerId = customer?.id
  // null = khách chưa chọn cửa hàng -> chưa hiển thị tình trạng nhận tại cửa hàng
  const [storeId, setStoreIdState] = useState(() => Number(localStorage.getItem(STORE_KEY)) || null)
  const [storePicker, setStorePicker] = useState(null) // { product?, onPick? }
  const [advisor, setAdvisor] = useState({ open: false, product: null })
  const [compare, setCompare] = useState(null) // [idA, idB]
  const [wishlist, setWishlist] = useState(() => readList('gdn_wish'))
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

  const refreshSkinProfile = useCallback(async () => {
    if (!customerId) return null
    const request = ++profileRequest.current
    try {
      const data = await api('/api/skin-profile')
      if (request === profileRequest.current) setSkinProfileState({ customerId, data })
      return data
    } catch (e) {
      if (request === profileRequest.current) setSkinProfileState({ customerId, error: e.message })
      throw e
    }
  }, [customerId])

  useEffect(() => {
    if (customerId) refreshSkinProfile().catch(() => {})
    return () => { profileRequest.current++ }
  }, [customerId, refreshSkinProfile])

  const skinProfileView = skinProfileState?.customerId === customerId ? skinProfileState : null
  const skinProfile = skinProfileView?.data?.profile
  const advisorProfileKey = skinProfile?.personalizationEnabled ? skinProfile.measuredAt : 'general'

  async function loadCart() {
    const id = localStorage.getItem(CART_KEY)
    if (id) {
      try {
        const existing = await api('/api/carts/' + id)
        const sid = existing.store?.id || null
        setStoreIdState(sid)
        if (sid) localStorage.setItem(STORE_KEY, String(sid))
        else localStorage.removeItem(STORE_KEY)
        setCart(existing)
        return
      } catch {
        /* giỏ cũ không còn -> tạo mới */
      }
    }
    setCart(await createCart())
  }

  async function createCart() {
    const created = await api('/api/carts', { method: 'POST' })
    localStorage.setItem(CART_KEY, created.id)
    // đồng bộ cửa hàng đang chọn vào giỏ mới
    const chosen = Number(localStorage.getItem(STORE_KEY))
    return chosen
      ? await api(`/api/carts/${created.id}/delivery`, { method: 'PUT', body: { mode: created.deliveryMode, storeId: chosen } })
      : created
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
  const addToCart = (productId, quantity = 1, deliveryMode) => cartCall('/items', { method: 'POST', body: { productId, quantity, deliveryMode } })
  const updateQty = (productId, quantity) => cartCall(`/items/${productId}`, { method: 'PATCH', body: { quantity } })
  const setDelivery = (mode, sid = storeId) => cartCall('/delivery', { method: 'PUT', body: { mode, storeId: sid } })
  const applyVoucher = (code) => cartCall('/voucher', { method: 'PUT', body: { code } })
  const removeVoucher = () => cartCall('/voucher', { method: 'DELETE' })
  const addMany = (productIds) => cartCall('/items/bulk', { method: 'POST', body: { productIds } })

  /** Thêm vào giỏ kèm thông báo, dùng cho các nút "Thêm vào giỏ". */
  async function quickAdd(product, quantity = 1) {
    try {
      await addToCart(product.id, quantity)
      toast('Đã thêm "' + product.name + '" vào giỏ')
      return true
    } catch (e) {
      toast(e.message)
      return false
    }
  }

  const recordView = useCallback((id) => pushList('gdn_viewed', id), [])
  const recordSearch = useCallback((q) => q && pushList('gdn_q', q.trim(), 5), [])

  function toggleWish(id) {
    setWishlist((cur) => {
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
      localStorage.setItem('gdn_wish', JSON.stringify(next))
      return next
    })
  }

  const openAdvisor = (product = null, intent = null) => setAdvisor({ open: true, product, intent })
  const closeAdvisor = () => setAdvisor((a) => ({ ...a, open: false }))

  /** Đổi cửa hàng đang chọn: lưu lại + cập nhật vào giỏ. */
  async function setStoreId(id, mode = cart?.deliveryMode) {
    if (!id) return clearStore()
    if (cart) await setDelivery(mode, id)
    setStoreIdState(id)
    localStorage.setItem(STORE_KEY, String(id))
  }

  /** Bỏ chọn cửa hàng nhận: không lọc tồn kho theo cửa hàng nữa, giỏ quay về "chưa chọn". */
  async function clearStore() {
    if (cart) await cartCall('/store', { method: 'DELETE' })
    setStoreIdState(null)
    localStorage.removeItem(STORE_KEY)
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
    if (cartId) await refreshCart().catch((error) => toast(error.message))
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
    setSkinProfileState(null)
    setCustomer(null)
    // Giỏ cũ gắn với tài khoản (giá Hội Cam) -> chuyển các món sang giỏ khách mới, tính lại giá thường
    const items = cart?.items || []
    localStorage.removeItem(CART_KEY)
    let guestCart = null
    try {
      guestCart = await createCart()
      for (const item of items) {
        guestCart = await api(`/api/carts/${guestCart.id}/items`, {
          method: 'POST', body: { productId: item.productId, quantity: item.quantity },
        })
      }
      toast('Đã đăng xuất')
    } catch (e) {
      toast('Đã đăng xuất. Có lỗi khi chuyển giỏ hàng: ' + e.message)
    } finally {
      setCart(guestCart)
    }
  }

  const store = meta?.stores.find((s) => s.id === storeId)

  const value = {
    meta, bootError, cart, customer, storeId, store, toastMsg,
    loginOpen, setLoginOpen, skinProfile, skinProfileView, refreshSkinProfile, advisorProfileKey,
    toast, refreshCart, addToCart, addMany, quickAdd, recordView, recordSearch,
    storePicker, setStorePicker, advisor, openAdvisor, closeAdvisor, compare, setCompare, wishlist, toggleWish, updateQty, setDelivery, applyVoucher, removeVoucher,
    setStoreId, clearStore, requireLogin, onLoggedIn, logout, setCustomer,
  }
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
