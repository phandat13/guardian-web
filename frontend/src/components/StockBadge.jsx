export default function StockBadge({ stock }) {
  if (!stock) return null
  return <span className={'stock ' + stock.level}>{stock.label}</span>
}
