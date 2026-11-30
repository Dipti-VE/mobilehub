import { createContext, useContext, useEffect, useMemo, useState } from 'react'

// The basket lives in the browser's localStorage, so it survives page reloads.
const CART_KEY = 'mh_cart'
const CartContext = createContext(null)

const lineKey = (i) => `${i.product_id}|${i.colour || ''}|${i.storage || ''}`

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || [] } catch { return [] }
  })

  useEffect(() => { localStorage.setItem(CART_KEY, JSON.stringify(items)) }, [items])

  const value = useMemo(() => {
    const add = (item) =>
      setItems((prev) => {
        const key = lineKey(item)
        const found = prev.find((i) => lineKey(i) === key)
        if (found) return prev.map((i) => (lineKey(i) === key ? { ...i, quantity: i.quantity + item.quantity } : i))
        return [...prev, item]
      })
    const setQty = (key, qty) =>
      setItems((prev) => prev.map((i) => (lineKey(i) === key ? { ...i, quantity: Math.max(1, qty) } : i)))
    const remove = (key) => setItems((prev) => prev.filter((i) => lineKey(i) !== key))
    const clear = () => setItems([])
    const replaceAll = (next) => setItems(next)
    const count = items.reduce((n, i) => n + i.quantity, 0)
    const subtotal = items.reduce((n, i) => n + i.unit_price * i.quantity, 0)
    return { items, add, setQty, remove, clear, replaceAll, count, subtotal, lineKey }
  }, [items])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export const useCart = () => useContext(CartContext)
