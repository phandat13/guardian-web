# Ảnh sản phẩm thật

Thả ảnh vào thư mục này, đặt tên theo **SKU** của sản phẩm (xem SKU ở trang sản phẩm hoặc cột `products.sku`):

    3033628.jpg      ảnh chính
    3033628-2.jpg    ảnh phụ thứ 2 (thumbnail ở trang sản phẩm)
    3033628-3.jpg    ảnh phụ thứ 3

Nhận .jpg, .jpeg, .png, .webp. Chạy lại `npm run dev` hoặc `npm run build` là ảnh tự hiện,
không cần sửa code hay database. Khi thiếu ảnh đúng sản phẩm, web dùng ảnh chụp minh họa theo nhóm và có nhãn “Ảnh minh họa”. Trang chi tiết chỉ hiện nút đổi ảnh khi có thêm góc chụp.

Chỉ dùng ảnh nhóm tự chụp hoặc ảnh có quyền sử dụng (ví dụ ảnh hãng cấp cho đối tác, ảnh stock có giấy phép).
Ảnh nên vuông, nền sáng, khoảng 800 × 800 px.

Xem nguồn và giấy phép của các ảnh đi kèm trong [trang nguồn ảnh](../../../public/nguon-anh.html).
