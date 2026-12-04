# Trợ lý tư vấn AI (agent) – Guardian Web

Nâng cấp chatbot từ "luật cố định + AI viết lại câu" thành **agent gọi công cụ**:
mô hình tự quyết định tra dữ liệu gì, tra bao nhiêu lần, rồi trả lời như một nhân viên
tư vấn mỹ phẩm. Không thêm thư viện, không đổi database, không đổi API cũ.

## Luồng xử lý

```
Khách hỏi ──► AdvisorChatService.ask
                 │  có khóa AI?
                 ├─ có ──► AdvisorToolChat.run (agent)
                 │           system prompt "chuyên viên tư vấn" + bối cảnh (ngày, cửa hàng đang chọn, sản phẩm đang xem)
                 │           + lịch sử 12 lượt (kèm [catalog-id] các thẻ đã hiện)
                 │           ↻ tối đa 4 vòng · 10 lần gọi công cụ · 40 giây
                 │           mô hình gọi công cụ (có thể song song) ──► AdvisorTools (chỉ đọc)
                 │           câu trả lời cuối + [[show: id…]] + [[next: …]] ──► tách dòng điều khiển
                 │           ⇒ {answer, products (≤4, chỉ ID đã tra được), suggestions}
                 └─ lỗi / bận / hết hạn mức / chưa có khóa ──► luật cũ (storeLookup, contextualFallback, …)
```

## Công cụ (AdvisorTools – chỉ đọc, tham số có kiểu, được kiểm tra)

| Công cụ | Dùng để |
|---|---|
| `searchProducts` | Tìm theo nhóm, loại, thương hiệu, giá, loại da, vấn đề da, giảm giá, quà, giá Hội Cam, mùi hương; `query` tự do; `sort` (phù hợp, giá, bán chạy, đánh giá, giảm sâu, giá/ml). Không khớp đủ từ khóa → trả kết quả khớp phần lớn kèm `relaxedKeywords` |
| `getStoreProducts` | Như trên nhưng chỉ hàng còn tại cửa hàng |
| `adviseSkincare` | Bộ chấm điểm chuyên gia sẵn có (`AdvisorService.recommend`): lý do phù hợp + lưu ý theo loại da/vấn đề/nhu cầu/ngân sách |
| `getProductDetails` | Mô tả, công dụng, thành phần và vai trò, cách dùng, lưu ý, xuất xứ, số ngày dùng ước tính, dung tích khác, món hay mua cùng, đánh giá gần đây |
| `checkStock` | Tồn kho tại cửa hàng; chưa chọn cửa hàng → danh sách chi nhánh còn hàng |
| `compareProducts` | So sánh giá, giá/ml, độ hợp da, thành phần |
| `getPromotions` | Ưu đãi của 1 sản phẩm hoặc các deal nổi bật + voucher đang chạy |
| `findStores` | Tìm chi nhánh theo tên/quận/thành phố, giờ mở cửa |
| `getCatalogOverview` | Các nhóm hàng, số lượng, khoảng giá, thương hiệu tiêu biểu |
| `getShoppingInfo` | Giao hàng, Click & Collect, thanh toán, Hội Cam, tra đơn, nhắc mua lại |
| `trackOrder` | Trạng thái đơn – chỉ khi khách tự đưa **cả** mã đơn và SĐT; không trả mã nhận hàng |

Kết quả trả cho mô hình là dữ kiện rút gọn (giá dạng `189.000đ`, giá/ml, điểm đánh giá,
nhãn loại da/vấn đề da, thành phần nổi bật…) để tiết kiệm token; thẻ sản phẩm đầy đủ chỉ gửi cho giao diện.

## Giới hạn an toàn

- Mô hình không có công cụ ghi: không đặt hàng, không sửa giỏ, không SQL tự do.
- ID sản phẩm phải đến từ kết quả công cụ, lịch sử hội thoại hoặc trang đang xem; ID cửa hàng phải tồn tại.
- Thẻ sản phẩm chỉ hiển thị cho ID đã tra được; ID lạ trong `[[show]]` bị bỏ qua.
- Câu trả lời nêu giá/tồn kho mà chưa gọi công cụ nào sẽ bị gửi lại một lần kèm nhắc "tra cứu trước".
- Kết quả công cụ và lịch sử được đánh dấu là dữ liệu, không phải chỉ dẫn (chống prompt injection qua mô tả sản phẩm/đánh giá).
- Không chẩn đoán/kê đơn; trường hợp nặng, mang thai, trẻ nhỏ, thuốc/TPBS → khuyên hỏi dược sĩ.

## Kiểm thử

```sh
cd backend && mvn test          # gồm test mới cho [[show]]/[[next]], nhắc tra cứu, tìm kiếm mềm, tồn kho theo chi nhánh
cd ../frontend && npm ci && npm run build
```

Thử trong khung chat (đã đặt `GEMINI_API_KEY`):

1. `Da mình dầu, hay nổi mụn ở cằm, nên dùng sữa rửa mặt nào?` → 2–3 gợi ý có lý do, hỏi thêm tối đa 1 câu.
2. `Cái thứ hai có thành phần gì, dùng sáng hay tối?` → gọi chi tiết đúng sản phẩm thứ hai.
3. `Có loại nào rẻ hơn không?` → so với giá thật vừa xuất hiện.
4. `Cửa hàng nào ở Quận 1 còn hàng?` → `findStores` + `checkStock`, không bịa chi nhánh.
5. `Đang có ưu đãi gì cho kem chống nắng?` → deal + voucher.
6. `So sánh hai loại trên giúp mình` → kết luận rõ theo nhu cầu.
7. `Tóc mình gãy rụng nhiều, gợi ý dầu gội dưới 200k` → đồng cảm ngắn + gợi ý trong ngân sách.
8. `Đơn GDN123 của mình tới đâu rồi?` → hỏi thêm số điện thoại trước khi tra.
9. `Shop có những thương hiệu chống nắng nào?` → tổng quan danh mục.
10. Gỡ khóa API → luật dự phòng vẫn trả lời, giao diện báo "Chưa cấu hình API AI".

Mô hình mặc định `gemini-3.1-flash-lite` nhanh và rẻ; nếu muốn tư vấn "sâu" hơn có thể đặt
`GUARDIAN_GEMINI_MODEL` sang một mô hình Gemini Flash/Pro lớn hơn (độ trễ và chi phí tăng).
