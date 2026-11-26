/** Ảnh sản phẩm; nếu chưa có ảnh thì hiện tên thương hiệu trên nền màu (giống mockup). */
export default function ProductArt({ p }) {
  return (
    <div className="art" style={{ '--tint': p.tint || '#edf1e9' }}>
      {p.imageUrl ? <img alt={p.name} src={p.imageUrl} /> : <span className="brandtype">{p.brand}</span>}
      <span className="volume">{p.volumeLabel}</span>
    </div>
  )
}
