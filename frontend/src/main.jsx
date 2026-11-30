import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import './index.css'
import Layout from './components/Layout'
import { CartProvider } from './lib/CartContext'
import { SiteProvider } from './lib/SiteContext'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Home from './pages/Home'
import Mobiles from './pages/Mobiles'
import OrderConfirmation from './pages/OrderConfirmation'
import PaymentInfo from './pages/PaymentInfo'
import ProductDetails from './pages/ProductDetails'
import AdminLayout from './pages/admin/AdminLayout'
import Backup from './pages/admin/Backup'
import Dashboard from './pages/admin/Dashboard'
import Login from './pages/admin/Login'
import Orders from './pages/admin/Orders'
import ProductForm from './pages/admin/ProductForm'
import Products from './pages/admin/Products'
import Settings from './pages/admin/Settings'

function ScrollToTop() {
  const { pathname } = useLocation()
  // Braces matter: an effect must return nothing or a cleanup function.
  // Newer Chrome returns a Promise from scrollTo(), which React would try to call.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function NotFound() {
  return <div className="py-24 text-center text-slate-500">Page not found.</div>
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <SiteProvider>
        <CartProvider>
          <ScrollToTop />
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="mobiles" element={<Mobiles />} />
              <Route path="product/:slug" element={<ProductDetails />} />
              <Route path="cart" element={<Cart />} />
              <Route path="checkout" element={<Checkout />} />
              <Route path="order/:id" element={<OrderConfirmation />} />
              <Route path="payment-info" element={<PaymentInfo />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="admin/login" element={<Login />} />
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="products" element={<Products />} />
              <Route path="products/new" element={<ProductForm key="new" />} />
              <Route path="products/:id" element={<ProductForm />} />
              <Route path="orders" element={<Orders />} />
              <Route path="settings" element={<Settings />} />
              <Route path="backup" element={<Backup />} />
            </Route>
          </Routes>
        </CartProvider>
      </SiteProvider>
    </BrowserRouter>
  </StrictMode>,
)
