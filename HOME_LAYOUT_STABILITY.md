# Kiểm tra độ ổn định Trang chủ

Hai vùng có cơ chế riêng. Khám phá giải trí đổi mỗi 5,5 giây. Gợi ý học tập đổi tự động mỗi 15 giây khi đủ điều kiện và có nút đổi thủ công.

## Cách đo

Trên bản thử đã đăng nhập, mở DevTools, nạp nội dung ldd-home-layout-audit.js vào Console rồi chạy

    LDDHomeLayoutAudit.start({ duration: 70000, next: '#ldd-home-live-panel' })

Giữ nguyên cuộn trong ít nhất 10 lần đổi giải trí. Kiểm tra riêng đổi thủ công qua tin, podcast và IPA. Chọn selector next trỏ đúng khối ngay bên dưới ở bố cục đang thử. Chạy LDDHomeLayoutAudit.stop() để lấy bảng và báo cáo JSON. Tọa độ tính theo CSS px của tài liệu. Bỏ các dòng scrollChanged khi đánh giá mục tiêu 1 px. Nhãn nguyên nhân là ước lượng theo thời điểm. CLS trong phiên đo dùng cửa sổ phiên 1 giây/5 giây và bỏ các dịch chuyển sau nhập liệu gần đây. Đây là CLS của trang trong phiên đo.

Thử ảnh ngang, dọc, lỗi tải và tiêu đề dài ở 320, 390, 768 px cùng cỡ chữ 200%. Kiểm tra trường hợp không có tin, nút mở đúng nội dung, tiêu điểm và chế độ giảm chuyển động. Chụp màn hình trước và sau tại cùng vị trí cuộn.

## Phạm vi và giới hạn

Các hàng đo kích thước được ẩn khỏi cây truy cập và không tải ảnh. Dữ liệu mới đến lần đầu có thể thay đổi kích thước vùng. Khung ảnh dành sẵn theo tỷ lệ. Tiêu đề xuống dòng. Mô tả phụ ở khám phá giới hạn hai dòng và có thể mở nội dung qua thẻ. Bản sửa chưa được xác nhận bằng số đo trình duyệt hoặc ảnh chụp trên thiết bị thật.
