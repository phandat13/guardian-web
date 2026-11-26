import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, qs } from '../api/client'
import { useApp } from '../context/AppContext'
import FilterPanel, { EMPTY, activeCount, filtersToQuery } from '../components/FilterPanel'

/** Màn lọc riêng (dùng nhiều trên điện thoại): số kết quả cập nhật ngay theo từng lựa chọn. */
export default function Filters() {
  const { storeId } = useApp()
  const nav = useNavigate()
  const [filters, setFilters] = useState(EMPTY)
  const [result, setResult] = useState(null)

  useEffect(() => {
    api('/api/products' + qs({ ...filtersToQuery(filters), storeId, limit: 1 })).then(setResult)
  }, [filters, storeId])

  return (
    <>
      <div className="crumb">Chăm sóc da / Bộ lọc</div>
      <h1 className="title">Làn da của bạn</h1>
      <div className="pair">
        <div className="box">
          <div className="aside-head">
            <h2>Chọn tiêu chí</h2>
            {activeCount(filters) > 0 && <button className="textbtn" onClick={() => setFilters(EMPTY)}>Xóa tất cả</button>}
          </div>
          <FilterPanel filters={filters} facets={result?.facets} onChange={setFilters} />
          <div className="rule" />
          <div className="bottomaction">
            <button className="primary wide" disabled={result?.total === 0} onClick={() => nav('/search' + qs(filtersToQuery(filters)))}>
              {result ? (result.total ? `Xem ${result.total} sản phẩm →` : 'Không có sản phẩm khớp') : 'Đang đếm…'}
            </button>
          </div>
        </div>
        <div>
          <div className="box">
            <h2>Gõ như đang nói chuyện</h2>
            <p>Ô tìm kiếm hiểu câu tự nhiên và tự chuyển thành bộ lọc, ví dụ:</p>
            <div className="chips">
              {['kem chống nắng da dầu dưới 400k', 'sữa rửa mặt trị mụn', 'serum mờ thâm 300k-600k', 'dưỡng ẩm da nhạy cảm'].map((q) => (
                <button key={q} className="chip" onClick={() => nav('/search' + qs({ q }))}>{q}</button>
              ))}
            </div>
          </div>
          <div className="box">
            <h2>Chưa biết chọn gì?</h2>
            <p>So sánh những lựa chọn trong ngân sách bằng ba câu hỏi ngắn.</p>
            <button className="secondary" onClick={() => nav('/advice')}>Thử tư vấn chọn sản phẩm</button>
          </div>
        </div>
      </div>
    </>
  )
}
