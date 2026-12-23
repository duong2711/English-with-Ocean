# Main stylesheet source

Thư mục này chứa ordered CSS fragments dùng để tái tạo file `/stylephonetics.css`.

Các phần được nối nguyên văn theo thứ tự ban đầu để bảo toàn cascade, selector specificity, media query và các override ở cuối file. Không nạp fragment riêng lẻ từ HTML.

Danh sách và thứ tự build nằm trong `scripts/build-source-bundles.cjs`.

| Part | Phạm vi |
|---|---|
| 00 | Nền tảng, điều hướng và lộ trình |
| 01 | Tài khoản và xác thực |
| 02 | Phiên âm, ghi âm và audio |
| 03 | Ngữ pháp và tin tức |
| 04 | Trò chơi và từ vựng |
| 05 | Phim và kiểm tra |
| 06 | Luyện kỹ năng và viết |
| 07 | Liên từ và hồ sơ |
| 08 | Responsive overrides và các chỉnh sửa cuối |

Sau khi sửa, chạy `node scripts/build-source-bundles.cjs --write`, rồi `node scripts/build-source-bundles.cjs --check`.
