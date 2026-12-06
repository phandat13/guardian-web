# Guardian Web (Prototype) – Click & Collect · Trợ lý tư vấn · Nhắc mua lại

Web mô phỏng đề xuất "Location – Website & App" của nhóm RMk Group 7 (Retail Marketing – Guardian).
Giao diện phỏng theo bố cục guardian.com.vn và các mockup trong tài liệu đề xuất; đây **không phải website chính thức**.
Danh mục, ảnh và giá tham khảo lấy theo Guardian Việt Nam ngày 04/12/2026. Tồn kho, giá Hội Cam, quà tặng, địa chỉ cửa hàng, OTP và thanh toán là **dữ liệu mô phỏng**.

| Phần | Công nghệ | Cổng |
|---|---|---|
| Backend | Java 17 · Spring Boot 3.3 · Spring Data JPA · Flyway | 8080 |
| Frontend | React 18 · Vite 5 · React Router 6 | 5173 |
| Database | MySQL 8.0 (Docker) + Adminer | 3307 / 8081 |

## Chạy nhanh (dev)

```bash
# 1. Database
docker compose up -d mysql adminer

# 2. Backend (mở terminal mới)
cd backend
mvn spring-boot:run          # Flyway tự tạo bảng + nạp dữ liệu mẫu

# 3. Frontend (mở terminal mới)
cd frontend
npm ci
npm run dev                  # http://localhost:5173
```

Sau khi pull hoặc đổi nhánh có thay đổi `frontend/package-lock.json`, dừng Vite
bằng `Ctrl+C`, chạy lại `npm ci` trong thư mục `frontend`, rồi chạy `npm run dev`.
Nếu Vite báo `Failed to resolve import "qrcode"`, bước này sẽ cài lại các thư viện
đúng theo lockfile, gồm cả thư viện QR, mã vạch và quét mã. Trên Windows, chạy các
lệnh trong PowerShell hoặc terminal của IDE.

Chạy toàn bộ bằng Docker (không cần cài Java/Node):

```bash
docker compose --profile full up -d --build
# FE: http://localhost:5173 · API: http://localhost:8080/api/meta · Adminer: http://localhost:8081
```

Adminer: System `MySQL`, Server `mysql`, User `guardian`, Password `guardian123`, Database `guardian`.

## Cấu trúc

```
guardian-web/
├── docker-compose.yml
├── backend/
│   ├── pom.xml, Dockerfile
│   └── src/main/
│       ├── resources/application.yml
│       ├── resources/db/migration/V1 … V7__verified_guardian_catalog.sql
│       └── java/com/guardian/web/
│           ├── catalog/   sản phẩm, ngành hàng, bộ lọc, đánh giá, quà tặng, cửa hàng, tồn kho
│           ├── cart/      giỏ hàng khách vãng lai, voucher Hội Cam, cửa hàng đủ hàng
│           ├── order/     đặt hàng, Click & Collect, trạng thái đơn, mã nhận
│           ├── auth/      OTP giả lập, token, @CurrentCustomer
│           ├── advisor/   trợ lý tư vấn rule-based + so sánh A/B
│           ├── refill/    ước tính & lịch nhắc mua lại (@Scheduled)
│           ├── common/    lỗi, tiện ích
│           └── config/    CORS, argument resolver
└── frontend/
    ├── vite.config.js (proxy /api -> 8080), Dockerfile, nginx.conf
    └── src/
        ├── api/client.js, context/AppContext.jsx
        ├── components/  Header, MegaMenu, Footer, ProductCard, StoreModal, AdvisorChat, ...
        └── pages/       Home, Listing, Brands, Product, Stores, Cart, Checkout,
                         Order, Advice, Refill, Account
```

## API chính

| Method | Endpoint | Ghi chú |
|---|---|---|
| GET | `/api/meta` | loại da, vấn đề da, danh mục, ngành hàng, cửa hàng, ngân sách, phí giao |
| GET | `/api/products?q=&department=&skin=&concern=&concernMode=any\|all&category=&brand=&volume=&discount=&minRating=&minPrice=&maxPrice=&exclusive=&gift=&storeId=&inStockOnly=&sort=relevance\|popular\|newest\|discount\|price_asc\|price_desc\|price_per_ml\|name` | tìm + lọc thông minh: hiểu câu tự nhiên, trả `facets`, `interpreted`, `suggestions` |
| GET | `/api/products/suggest?q=&storeId=` | gợi ý khi gõ ở ô tìm kiếm |
| GET | `/api/products/recommended?viewed=&q=&storeId=&limit=` | “Lựa chọn cho bạn” |
| GET | `/api/products/{id}?storeId=` | chi tiết: phân loại, lợi ích, quà tặng, mua cùng, thông số, liên quan |
| GET | `/api/products/barcode/{barcode}` | quét mã vạch → trang sản phẩm |
| GET | `/api/products/{id}/availability?lat=&lng=` | 3 mức tồn ở từng cửa hàng, gần nhất trước |
| GET/POST | `/api/products/{id}/reviews?rating=` | xem / viết đánh giá (viết cần đăng nhập) |
| GET | `/api/stores` | cửa hàng kèm tỉnh, quận, tọa độ |
| GET | `/api/products?collection=AWARDS\|COMBO\|MEMBER\|NEW\|TRAVEL` | bộ sưu tập ở trang chủ (Guardian Awards, Combo, Hội Cam, Hàng mới về, Du lịch) |
| GET | `/api/vouchers` | cổng voucher: mã đang chạy |
| POST | `/api/carts` · GET `/api/carts/{id}` | tạo / xem giỏ |
| POST/PATCH/DELETE | `/api/carts/{id}/items[/{productId}]` | thêm / sửa SL / xóa |
| PUT | `/api/carts/{id}/delivery` | `{mode: PICKUP|DELIVERY, storeId}` |
| DELETE | `/api/carts/{id}/store` | bỏ chọn cửa hàng nhận |
| POST | `/api/carts/{id}/items/bulk` | thêm nhiều sản phẩm (“mua cùng nhau”) |
| PUT/DELETE | `/api/carts/{id}/voucher` | áp / bỏ mã `HOICAM33`, `KHOEDEP40/70/100` |
| GET | `/api/carts/{id}/stores?lat=&lng=` | cửa hàng nào đủ hàng cho cả giỏ |
| POST | `/api/orders` | đặt hàng không cần đăng nhập |
| GET | `/api/orders/{code}?phone=` | tra cứu đơn |
| POST | `/api/orders/{code}/advance` · `/cancel` | demo nhân viên chuyển trạng thái / hủy |
| POST | `/api/orders/{code}/shortage` | demo: hết hàng trong lúc soạn |
| POST | `/api/orders/{code}/resolve?phone=` | khách chọn `CHANGE_STORE` / `REPLACE_ITEM` / `DELIVERY` |
| GET | `/api/orders/me` | đơn của thành viên |
| POST | `/api/auth/otp/request` · `/api/auth/otp/verify` | OTP giả lập qua SMS / Zalo / email (trả `devCode`) |
| POST | `/api/advisor/recommend` · `/api/advisor/compare` | trợ lý tư vấn |
| POST | `/api/advisor/chat` | trợ lý AI dạng agent: `{message, history≤12, productId?, storeId?}` → `{answer, products, suggestions, source, providerStatus}` |
| POST | `/api/refill/estimate` | ước tính ngày mua lại |
| GET/POST/PATCH/DELETE | `/api/refill/reminders[/{id}]` | lịch nhắc (cần đăng nhập) |

## Lưu ý

- `app.otp.dev-mode=true` trả mã OTP trong response để demo. Không dùng khi chạy thật.
- `app.demo-mode=true` mở `advance` / `shortage` cho mọi người để demo; bản thật cần trang quản trị và phân quyền nhân viên.
- `app.shipping-fee=0` theo chương trình freeship; đổi lại nếu cần.
- Ưu đãi quà tặng mẫu trong V4 chạy từ 25/11/2026 đến 27/12/2026; sau ngày này hãy sửa ngày trong bảng `promotions`.
- Khi bật `GUARDIAN_DEMO_MODE`, một số trang sản phẩm hiển thị bình luận và điểm sao mẫu. Các bình luận này có nhãn **Đánh giá mẫu**. Người dùng đăng nhập vẫn có thể gửi đánh giá riêng.
- Nút “Xem giao diện app” ở dải trên cùng mở web trong khung điện thoại 393px (iframe, dùng chung giỏ hàng và đăng nhập); trên màn hình hẹp có thanh điều hướng dưới đáy.
- **Ảnh sản phẩm** lấy từ danh mục Guardian và lưu trong `frontend/public/images/catalog`. Mỗi trang chi tiết có liên kết đến ảnh và thông tin nguồn. Xem [nguồn ảnh](frontend/public/nguon-anh.html).
- **Ảnh banner** dùng ảnh chụp Pexels và Unsplash. Xem [hướng dẫn thay ảnh](frontend/src/assets/banners/README.md).
- `V7__verified_guardian_catalog.sql` đưa 431 SKU đã đối chiếu vào 17 nhóm, tắt toàn bộ 230 SKU hư cấu từ V5 và những mục cũ chưa đối chiếu đúng phiên bản. Mục đã gỡ vẫn giữ ID cho lịch sử đơn hàng. Flyway tự nâng cấp từ V6, giữ các tệp migration cũ để bảo toàn checksum.
- **Kịch bản demo** có thể bắt đầu với Cetaphil Gentle Skin Cleanser 125 ml, d’Alba First Spray Serum 100 ml hoặc Anessa Perfect UV 20/60 ml. Thử AI theo loại da, chọn các mức giá hoặc dùng nút “Xem theo ngân sách linh hoạt” khi một khoảng giá chưa có hàng. Thử lọc tồn kho và nhận hàng tại Bến Thành (tồn kho demo).
- Muốn reset dữ liệu: `docker compose down -v` rồi chạy lại (Flyway nạp lại V1–V7).


## Trợ lý AI

Chọn **Gemini** bằng cách tạo file `.env` ở thư mục gốc của repo và thêm dòng
sau với khóa của bạn từ [Google AI Studio](https://aistudio.google.com/app/apikey).

```dotenv
GEMINI_API_KEY=your_gemini_key
```

Điền giá trị thật, không thêm dấu nháy. Backend đọc biến này khi chạy bằng
Maven và Docker Compose nhận nó từ cùng file. Khởi động lại backend sau khi
thay khóa. Nếu chạy full stack Docker, chạy `docker compose --profile full up -d --build backend frontend`
để áp dụng mã và biến môi trường mới. Có thể chọn mô hình bằng
`GUARDIAN_GEMINI_MODEL` (mặc định `gemini-3.1-flash-lite`).

Nếu dùng OpenAI, đặt `OPENAI_API_KEY` thay cho `GEMINI_API_KEY`. Nếu dùng
máy chủ Chat Completions khác, đặt `GUARDIAN_AI_API_KEY`, `GUARDIAN_AI_BASE_URL`
và `GUARDIAN_AI_MODEL` theo nhà cung cấp. Backend ưu tiên Gemini khi có
`GEMINI_API_KEY`. Khóa được lưu ở backend và file `.env` được Git bỏ qua.

Khi đã cấu hình khóa, trợ lý chạy như một **nhân viên tư vấn AI (agent)**: mô hình
tự hiểu câu hỏi, tự gọi 11 công cụ chỉ đọc để tra sản phẩm, chi tiết/thành phần/đánh giá,
tồn kho theo chi nhánh, cửa hàng, ưu đãi + voucher, tổng quan danh mục, chính sách
mua hàng và trạng thái đơn, rồi trả lời tự nhiên kèm thẻ sản phẩm và câu hỏi gợi ý
tiếp theo. Các luật cố định cũ chỉ còn là phương án dự phòng khi thiếu khóa hoặc API
lỗi. Chi tiết thiết kế, giới hạn an toàn và kịch bản kiểm thử: [AI_CONSULTANT.md](AI_CONSULTANT.md).
Giao diện hiển thị thông báo khi thiếu khóa hoặc khi API gặp lỗi.

## Demo mua hàng và mã

- Thanh toán online: chọn kênh, tiếp tục đến cổng mô phỏng, rồi dùng mã mẫu
  `123456` để xác nhận. Bước thanh toán có nút thử giao dịch thất bại.
- Tồn kho Click & Collect lấy từ cùng dữ liệu trên trang sản phẩm, giỏ và
  thanh toán. Cửa hàng giữ hàng khi đơn được đặt thành công.
- Trên điện thoại hoặc trong chế độ **Xem giao diện app**, có thể thử quét mã sản phẩm `8809563068753`.
  Mục **Mã QR sản phẩm** trong **Thông số** có mã theo SKU. Camera cần HTTPS hoặc localhost.
- Thẻ Hội Cam hiển thị mã vạch Code 128 theo ID tài khoản của bản mẫu.

## Hồ sơ da và máy soi tại cửa hàng

- Đăng nhập Hội Cam, vào **Tài khoản → Hồ sơ da** và chọn **Tạo mã liên kết**. Máy soi hoặc cổng trung gian tại quầy đọc mã QR của khách và gửi kết quả. Mã có hiệu lực 10 phút và chỉ sử dụng được một lần.
- Cấu hình `GUARDIAN_SKIN_SCANNER_KEY` trên backend và hệ thống tại quầy. Tích hợp gửi `POST /api/skin-profile/scans` qua HTTPS với header `X-Guardian-Scanner-Key` và dữ liệu sau. Lấy mã loại da, mã mối quan tâm và ID cửa hàng từ `GET /api/meta`. Hai chỉ số dùng thang từ 0 đến 100.

```json
{
  "pairingCode": "f3487daa-67ec-4c36-9d5d-67e0e2a6310b",
  "storeId": 1,
  "skinType": "DRY",
  "concerns": ["TIGHT_DRY"],
  "hydration": 36,
  "oiliness": 28
}
```

- Máy soi có thể gửi thêm đối tượng `report`. `scores` chứa bốn chỉ số tùy chọn `pores`, `elasticity`, `sensitivity`, `redness` theo thang 0–100. Mỗi mục trong `captures` có `region` (ví dụ `FACE`, `FOREHEAD`, `LEFT_CHEEK`, `NOSE`, `MOLE`, `SCALP`), `lighting` (`STANDARD`, `POLARIZED`, `UV`), `contact` (`CONTACT` hoặc `NON_CONTACT`) và `photoBase64` tùy chọn. Ảnh JPEG hoặc PNG tối đa 2400 × 2400 px và 1.400.000 ký tự Base64, mỗi lần soi tối đa 6 ảnh. `observations` nhận danh sách ghi nhận có `feature` (ví dụ `CLOSED_COMEDONES`, `PIGMENT_SPOTS`, `MOLE_FOLLOW_UP`), `region` và `note` tùy chọn.
- Ảnh đã lưu tải qua `GET /api/skin-profile/photos/{index}?measuredAt=...` cho tài khoản sở hữu kết quả. Dùng vị trí trong `report.captures` bắt đầu từ 0 và giá trị `measuredAt` do API hồ sơ trả về.
- Khi bật `GUARDIAN_DEMO_MODE`, mục **Cửa hàng mô phỏng** cho phép nhập chỉ số, thêm ghi nhận và chọn ảnh khuôn mặt trước khi lưu. Nếu bỏ trống ảnh trong lần tạo hồ sơ mẫu, giao diện dùng ảnh minh họa. Mỗi kết quả mới cần được khách bật cá nhân hóa. Trang chủ dùng loại da và mối quan tâm để lọc sản phẩm. Khi cấu hình nhà cung cấp AI, chatbot dùng hai trường này trong ngữ cảnh tư vấn. Khách có thể tắt cá nhân hóa hoặc xóa hồ sơ từ tài khoản.
- Trang sản phẩm hiển thị **Thường mua cùng nhau** từ ba đơn đã hoàn tất có cùng cặp SKU trở lên. Khi chưa đủ dữ liệu, **Gợi ý mua kèm** lấy từ các cặp đã chọn hoặc từ bước chăm sóc bổ trợ. [Shopify](https://shopify.dev/docs/storefronts/themes/product-merchandising/recommendations/complementary-products), [Baymard](https://baymard.com/research-articles/product-page-suggestions)
