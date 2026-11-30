export const money = (value, symbol = '£') =>
  `${symbol}${Number(value || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''

// Unit price for a product once a storage option is chosen
export const priceFor = (product, storageLabel) => {
  const opt = (product.storage_options || []).find((o) => o.label === storageLabel)
  return Number(product.price) + Number(opt?.price_diff || 0)
}
