# Điều hướng màn hình hẹp

| Nhóm | Màn hình từ 768 px | Màn hình dưới 768 px | Vai trò |
| --- | --- | --- | --- |
| Trang chủ | Trang chủ | Trang chủ | Đã đăng nhập |
| Nền tảng | Nền tảng | Nền tảng | Đã đăng nhập |
| Kỹ năng | Luyện kỹ năng | Kỹ năng | Đã đăng nhập |
| Kiểm tra | Kiểm tra | Kiểm tra | Theo quyền hiện có |
| Lộ trình | Lộ trình | Thêm → Lộ trình → chọn đích | Theo quyền hiện có |
| Giải trí | Giải trí | Thêm → Giải trí | Theo quyền hiện có |
| Cửa hàng | Cửa hàng | Thêm → Cửa hàng | Theo quyền hiện có |
| Tài khoản, tra từ | Thanh đầu trang | Thanh đầu trang | Theo quyền hiện có |

Các đích con của Lộ trình giữ nguyên. Mở Thêm rồi chọn đích cụ thể bằng hai lần chạm. Các mục Nền tảng và Kỹ năng cũng mở danh sách đích bằng hai lần chạm. Nút mới gọi nút gốc để giữ lịch sử và xử lý quyền hiện có.

Thanh dưới dành vùng an toàn cho thiết bị có notch. Khi bàn phím làm giảm chiều cao vùng nhìn, thanh dưới ẩn để nhường chỗ cho ô nhập. Sự kiện fullscreen của trình duyệt ẩn thanh dưới. Các trình phát toàn màn hình tự dựng có thể gọi `LDDMobileNavigation.setHidden(true)` khi mở và `setHidden(false)` khi đóng.

## Kiểm tra

Chạy `node --check ldd-mobile-navigation.js`. Với Playwright và Chromium đã cài, chạy `node test-mobile-nav.cjs` để kiểm tra điều hướng giả lập tại 320, 390 và 768 px. Có thể đặt CHROMIUM_PATH để chọn trình duyệt. Bài thử dùng HTML thanh điều hướng thật và mô phỏng bộ chuyển tab, chưa bao phủ phiên đăng nhập, bài thi, bàn phím iOS hoặc trình phát phim thực tế.

Kiểm tra thủ công trên thiết bị tại 320–430 px, gồm chuyển tab, quay lại/đi tới, mở menu tài khoản và tra từ, thao tác bàn phím, xoay máy trong bài thi, nộp bài và mở/đóng phim toàn màn hình. Tại 768 px kiểm tra thanh điều hướng rộng. Xác nhận đồng hồ bài thi không bị che và tiêu điểm luôn nhìn thấy.
