import { photo } from '../data/photos'
import Icon from './Icon'

/** Ảnh bìa bài viết: ảnh thật nếu có, nền màu + biểu tượng nếu ảnh lỗi. */
export default function Cover({ a, big = false }) {
  const url = photo(a.photo, big ? 1200 : 600)
  return (
    <div className={'art-cover ' + a.cover + (big ? ' big' : '')}>
      <Icon name="book" size={big ? 48 : 34} />
      {url && <img src={url} alt="" loading="lazy" onError={(e) => { e.currentTarget.remove() }} />}
    </div>
  )
}
