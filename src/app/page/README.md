# Main page source

Thư mục này chứa ordered HTML fragments dùng để tái tạo file `/index.html`.

Các mảnh không phải trang HTML độc lập. Chúng được ghép nguyên văn theo thứ tự để bảo toàn DOM tree, ID, class, data attributes, form controls và vị trí các script/style references.

| Part | Phạm vi |
|---|---|
| 00 | Document shell, navigation and account |
| 01 | Core tabs and entertainment |
| 02 | Skill Lab |
| 03 | Learning paths |
| 04 | THPT pages |
| 05 | THCS pages |
| 06 | Footer, modals and script loader |

Danh sách và thứ tự build có thẩm quyền nằm trong `scripts/build-source-bundles.cjs`.

Sửa fragment tại đây, chạy `node scripts/build-source-bundles.cjs --write`, sau đó `node scripts/build-source-bundles.cjs --check`. Không chuyển script/style tags hoặc đổi thứ tự các fragments nếu chưa đánh giá dependency.
