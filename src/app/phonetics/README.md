# Main application runtime source

Thư mục này chứa ordered source fragments dùng để tái tạo file `/scriptphonetics.js`.

## Cách hoạt động

Runtime gốc sử dụng chung scope khởi tạo. Vì vậy, các fragment được nối nguyên văn theo thứ tự; chúng không phải ES modules, không thêm thành `<script>` riêng và không được tải độc lập.

Thứ tự có thẩm quyền nằm trong `scripts/build-source-bundles.cjs`. Không đổi thứ tự nếu chưa kiểm tra dependency.

## Các phần

| Part | Phạm vi |
|---|---|
| 00 | Khởi tạo, phát âm và ghi âm |
| 01 | Tài khoản, bảo mật và công cụ giáo viên |
| 02 | Điều hướng, dashboard và lịch học |
| 03 | Tin tức, ngữ pháp và trò chơi lô tô |
| 04 | Giải trí, lồng tiếng và podcast |
| 05 | Nội dung học sinh tiểu học |
| 06 | Nội dung THCS/THPT và liên từ |
| 07 | Hướng dẫn và điều hướng lộ trình |
| 08 | Soạn đề, quản lý và chấm bài kiểm tra |
| 09 | IELTS Listening và Reading tests |
| 10 | Phòng luyện kỹ năng: Listening |
| 11 | Phòng luyện kỹ năng: Writing và Reading |
| 12 | Phòng luyện kỹ năng: Speaking |

Sửa fragment tại đây, sau đó chạy `node scripts/build-source-bundles.cjs --write`. Dùng `--check` để xác nhận bundle khớp chính xác với source.
