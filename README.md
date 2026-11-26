# Guardian Web – Click & Collect · Trợ lý tư vấn · Routine · Nhắc mua lại

Web mô phỏng đề xuất "Location – Website & App" của nhóm RMk Group 7 (Retail Marketing – Guardian).
Dữ liệu giá, tồn kho, mã vạch, OTP và thanh toán đều là **dữ liệu mẫu / giả lập**.

| Phần | Công nghệ | Cổng |
|---|---|---|
| Backend | Java 17 · Spring Boot 3.3 · Spring Data JPA · Flyway | 8080 |
| Frontend | React 18 · Vite 5 · React Router 6 | 5173 |
| Database | MySQL 8.0 (Docker) + Adminer | 3306 / 8081 |

## Chạy nhanh (dev)

```bash
# 1. Database
docker compose up -d mysql adminer

# 2. Backend (mở terminal mới)
cd backend
mvn spring-boot:run          # Flyway tự tạo bảng + nạp dữ liệu mẫu

# 3. Frontend (mở terminal mới)
cd frontend
npm install
npm run dev                  # http://localhost:5173
```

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
│       ├── resources/db/migration/V1__init_schema.sql, V2__seed_data.sql
│       └── java/com/guardian/web/
│           ├── catalog/   sản phẩm, bộ lọc loại da/vấn đề da, cửa hàng, tồn kho
│           ├── cart/      giỏ hàng khách vãng lai, voucher Hội Cam, cửa hàng đủ hàng
│           ├── order/     đặt hàng, Click & Collect, trạng thái đơn, mã nhận
│           ├── auth/      OTP giả lập, token, @CurrentCustomer
│           ├── advisor/   trợ lý tư vấn rule-based + so sánh A/B
│           ├── routine/   routine sáng/tối
│           ├── refill/    ước tính & lịch nhắc mua lại (@Scheduled)
│           ├── common/    lỗi, tiện ích
│           └── config/    CORS, argument resolver
└── frontend/
    ├── vite.config.js (proxy /api -> 8080), Dockerfile, nginx.conf
    └── src/
        ├── api/client.js, context/AppContext.jsx, routineDraft.js
        ├── components/  Layout, ProductCard, FilterPanel, LoginModal, ...
        └── pages/       Home, Filters, Search, Product, Stores, Cart, Checkout,
                         Order, Advice, Routine, Refill, Account
```

## API chính

| Method | Endpoint | Ghi chú |
|---|---|---|
| GET | `/api/meta` | loại da, vấn đề da, danh mục, cửa hàng, ngân sách |
| GET | `/api/products?q=&skin=&concern=&concernMode=any\|all&category=&brand=&minPrice=&maxPrice=&storeId=&inStockOnly=&sort=relevance\|price_asc\|price_desc\|price_per_ml` | tìm + lọc thông minh: hiểu câu tự nhiên (“kem chống nắng da dầu dưới 400k”), trả `facets` (số sản phẩm cho từng lựa chọn), `interpreted`, `suggestions` khi ít kết quả |
| GET | `/api/products/suggest?q=&storeId=` | gợi ý khi gõ ở ô tìm kiếm (5 sản phẩm + bộ lọc hiểu được) |
| GET | `/api/products/{id}?storeId=` | chi tiết + tồn tại cửa hàng đã chọn |
| GET | `/api/products/barcode/{barcode}` | quét mã vạch → trang sản phẩm |
| GET | `/api/products/{id}/availability` | 3 mức tồn ở từng cửa hàng |
| POST | `/api/carts` · GET `/api/carts/{id}` | tạo / xem giỏ |
| POST/PATCH/DELETE | `/api/carts/{id}/items[/{productId}]` | thêm / sửa SL / xóa |
| PUT | `/api/carts/{id}/delivery` | `{mode: PICKUP|DELIVERY, storeId}` |
| PUT/DELETE | `/api/carts/{id}/voucher` | áp / bỏ mã `HOICAM33` |
| GET | `/api/carts/{id}/stores` | cửa hàng nào đủ hàng cho cả giỏ |
| POST | `/api/orders` | đặt hàng không cần đăng nhập |
| GET | `/api/orders/{code}?phone=` | tra cứu đơn |
| POST | `/api/orders/{code}/advance` · `/cancel` | demo nhân viên chuyển trạng thái / hủy |
| GET | `/api/orders/me` | đơn của thành viên |
| POST | `/api/auth/otp/request` · `/api/auth/otp/verify` | OTP giả lập (trả `devCode`) |
| POST | `/api/advisor/recommend` · `/api/advisor/compare` | trợ lý tư vấn |
| GET/PUT | `/api/routine` | routine sáng/tối |
| POST | `/api/refill/estimate` | ước tính ngày mua lại |
| GET/POST/PATCH/DELETE | `/api/refill/reminders[/{id}]` | lịch nhắc (cần đăng nhập) |

## Lưu ý

- `app.otp.dev-mode=true` trả mã OTP trong response để demo. Không dùng khi chạy thật.
- `POST /api/orders/{code}/advance` mở cho mọi người để demo; bản thật cần trang quản trị và phân quyền nhân viên.
- Muốn reset dữ liệu: `docker compose down -v` rồi chạy lại (Flyway nạp lại V1, V2).
