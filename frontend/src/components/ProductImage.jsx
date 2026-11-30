import { formatImageUrl } from '../lib/api'

// Shows the first uploaded image, or falls back to the product's emoji.
export default function ProductImage({ product, className = 'h-44', emojiSize = 'text-6xl', index = 0 }) {
  const src = product?.images?.[index]
  return (
    <div className={`flex items-center justify-center overflow-hidden rounded-xl bg-slate-100 ${className}`}>
      {src ? (
        <img src={formatImageUrl(src)} alt={product.name} className="h-full w-full object-contain p-3" />
      ) : (
        <span className={emojiSize}>{product?.emoji || '📱'}</span>
      )}
    </div>
  )
}
