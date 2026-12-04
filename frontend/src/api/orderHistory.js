import { readList } from './client'

export function readGuestOrders() {
  const orders = readList('gdn_guest_orders')
  try {
    const last = JSON.parse(localStorage.getItem('gdn_last_order') || 'null')
    if (last?.code && last.phone && !orders.some(({ code }) => code === last.code)) orders.push(last)
  } catch { /* old storage may be malformed */ }
  return orders
}

export function rememberOrder(order, phone, customer) {
  if (customer) return
  const entry = { code: order.code, phone, createdAt: order.createdAt, total: order.total }
  localStorage.setItem('gdn_guest_orders', JSON.stringify([entry, ...readGuestOrders().filter(({ code }) => code !== order.code)].slice(0, 30)))
}
