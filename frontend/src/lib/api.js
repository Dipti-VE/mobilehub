// Thin wrapper around fetch for the Flask API.
const TOKEN_KEY = 'mh_admin_token'

export const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '' : 'https://mobilehub-3ffn.onrender.com')

export const formatImageUrl = (url) => {
  if (!url) return ''
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  return `${API_BASE}${url}`
}

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY))

async function request(path, { method = 'GET', body, auth = false, raw = false } = {}) {
  const headers = {}
  if (auth && getToken()) headers.Authorization = `Bearer ${getToken()}`
  let payload = body
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`
  const res = await fetch(url, { method, headers, body: payload })
  if (res.status === 401 && auth) {
    setToken(null)
    if (!location.pathname.startsWith('/admin/login')) location.href = '/admin/login'
  }
  if (raw) {
    if (!res.ok) throw new Error('Request failed')
    return res
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data
}

export const api = {
  settings: () => request('/api/settings'),
  products: () => request('/api/products'),
  product: (slug) => request(`/api/products/${encodeURIComponent(slug)}`),
  placeOrder: (order) => request('/api/orders', { method: 'POST', body: order }),

  login: (username, password) => request('/api/admin/login', { method: 'POST', body: { username, password } }),
  logout: () => request('/api/admin/logout', { method: 'POST', auth: true }),
  changeCredentials: (body) => request('/api/admin/credentials', { method: 'PUT', body, auth: true }),
  stats: () => request('/api/admin/stats', { auth: true }),
  allProducts: () => request('/api/products?all=1'),
  createProduct: (p) => request('/api/admin/products', { method: 'POST', body: p, auth: true }),
  updateProduct: (id, p) => request(`/api/admin/products/${id}`, { method: 'PUT', body: p, auth: true }),
  deleteProduct: (id) => request(`/api/admin/products/${id}`, { method: 'DELETE', auth: true }),
  saveSettings: (body) => request('/api/admin/settings', { method: 'PUT', body, auth: true }),
  orders: () => request('/api/admin/orders', { auth: true }),
  updateOrder: (id, status) => request(`/api/admin/orders/${id}`, { method: 'PUT', body: { status }, auth: true }),
  deleteOrder: (id) => request(`/api/admin/orders/${id}`, { method: 'DELETE', auth: true }),
  upload: (files) => {
    const fd = new FormData()
    ;[...files].forEach((f) => fd.append('files', f))
    return request('/api/admin/upload', { method: 'POST', body: fd, auth: true })
  },
  backup: () => request('/api/admin/backup', { auth: true, raw: true }),
  exportJson: () => request('/api/admin/export.json', { auth: true, raw: true }),
  restore: (file) => {
    const fd = new FormData()
    fd.append('file', file)
    return request('/api/admin/restore', { method: 'POST', body: fd, auth: true })
  },
}
