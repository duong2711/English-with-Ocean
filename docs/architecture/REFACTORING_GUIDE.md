# Safe Refactoring Guide

## Mục tiêu

Làm source code dễ tìm, dễ đọc và dễ bàn giao mà không làm thay đổi hành vi website. Refactor cấu trúc không phải là dịp để sửa nghiệp vụ, giao diện hoặc database.

## Trình tự

1. Xác định entrypoint, file đang được nạp, thứ tự nạp và tham chiếu từ HTML/CSS/JS.
2. Đọc các test hiện có liên quan đến tính năng bị tác động.
3. Tạo branch riêng; không thao tác trực tiếp trên `main`.
4. Thay đổi một nhóm nhỏ tại một thời điểm.
5. So sánh output trước/sau. Với refactor thuần tách nguồn, output runtime phải giống hệt.
6. Chạy integrity check, site health check và regression tests.
7. Để GitHub Actions chạy browser smoke; xem lại log và diff trước khi merge.

## Quy tắc đối với file dùng chung

- Không đổi thứ tự script hoặc CSS trong `index.html`.
- Không chuyển code khỏi cùng một scope nếu nó đang dùng biến/hàm lexical chung.
- Không đổi global name, element ID, class selector, data attribute, event name, localStorage/sessionStorage key, RPC name, table/column hay API URL.
- Không xóa đoạn code chưa thấy được gọi. Một số tích hợp được gọi gián tiếp qua HTML, callback hoặc tên hàm global.
- Không di chuyển tài nguyên có URL công khai nếu chưa cập nhật mọi tham chiếu và cache/version strategy.

## Source fragments và browser bundle

`scriptphonetics.js` là runtime lớn dùng chung scope khởi tạo. Các file trong `src/app/phonetics/parts/` là **ordered source fragments**, không phải ES modules, không được nạp riêng bằng thẻ script.

Các file trong `src/styles/phonetics/parts/` là đoạn CSS theo đúng thứ tự cascade gốc.

Chỉ `scripts/build-source-bundles.cjs` quyết định thứ tự ghép:

```bash
# Sửa fragment trong src/
node scripts/build-source-bundles.cjs --write

# Kiểm tra bundle giống hệt source
node scripts/build-source-bundles.cjs --check

# Chạy asset check và regression tests
node scripts/ldd-site-health-check.cjs --local
node --test tests/*.test.cjs
```

Không thêm wrapper, import, export hoặc biến mới giữa các fragment nếu mục tiêu là giữ output nguyên trạng. Kiến trúc ES module thực sự cần một đợt refactor riêng cho scope, dependencies, global exposure và thứ tự khởi tạo.

## Điều kiện hoàn tất

- Bundle integrity pass.
- Local asset check pass.
- Regression tests pass, hoặc ghi rõ test thất bại từ trước.
- Browser smoke pass trên các engine workflow cấu hình.
- Pull request mô tả file thay đổi, phần không thay đổi và giới hạn còn lại.
