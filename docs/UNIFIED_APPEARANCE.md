# Hợp nhất tùy chỉnh giao diện (PR #174 + #176)

## Phạm vi và mặc định

Nút **Tùy chỉnh giao diện** (menu tài khoản) chỉ xuất hiện ở hai giao diện tối:
**Cyber Night** và **Galaxy Explorer**. Mỗi tài khoản có một bản ghi độc lập trên
**thiết bị/trình duyệt này** cho từng giao diện. Không thêm API, polling, RPC,
bảng dữ liệu hay truy vấn Supabase.

| Thanh trượt | Mặc định |
|---|---:|
| Độ tương phản (tách thẻ/nền) | 65% |
| Độ sáng nền | 45% |
| Độ rực màu | 70% |

Khung xem trước đổi màu trực tiếp; nút **Khôi phục mặc định** đưa ba thanh về
giá trị trên. Các thanh chỉnh role nền/thẻ/thẻ nổi/đường viền, không dùng bộ lọc
(`filter`) nên ảnh, video và mascot giữ nguyên màu. Khi bộ ba đúng mặc định,
không còn lớp màu tùy chỉnh. Trường `text` trong bản ghi v2 được giữ để tương
thích nhưng không còn thanh điều khiển và không được áp dụng.

## Đọc dữ liệu cũ và điều kiện ghi

- Khóa mới: `ldd-appearance:v2:<UID đã encode>:<theme>`. JSON chứa
  `version:2`, `text`, `separation`, `brightness`, `saturation`,
  `legacyText` (pending/resolved). Giá trị phải là số hữu hạn và được
  giới hạn 0–100.
- Đọc ưu tiên bản ghi v2 hợp lệ. Nếu chưa có, chỉ đọc bộ ba
  `ldd-theme-custom:<UID>:<theme>` của chính tài khoản đang sử dụng và
  đúng theme tối. Không tự ghi khi đọc/migrate.
- `ldd-theme-contrast-v1` là mức chữ chung không biết chủ sở hữu.
  Nếu >0, người dùng chọn rõ ràng **Áp dụng một lần** hoặc **Không áp dụng**
  cho từng tài khoản/theme. Tự chỉnh chữ hoặc đặt lại cũng kết thúc lời mời
  nhập cũ của theme đó. Không tự áp dụng hoặc lan sang theme/tài khoản khác.
- Nguồn nhận dạng là phiên auth có user ID đang dùng. Nếu quyền đọc
  storage bị chặn, có thể dùng UID từ sự kiện auth boot đã xác nhận.
  Không dùng biệt danh/email làm định danh. Khi không xác định được chủ
  sở hữu, không cho sửa.
- Chỉ ghi khi dialog vẫn mở, tài khoản/theme vẫn khớp và không ở màn hình
  đăng xuất/chuyển tài khoản hoặc chế độ xem như học viên (banner/cờ phiên).
  Kiểm tra lại ngay trước mỗi lần ghi. Đọc giá trị mới nhất trước khi
  cập nhật một thanh. `storage` event nạp lại đúng bản ghi hiện hành.
- Nếu ghi thất bại, dùng bản tạm trong bộ nhớ, phạm vi UID/theme; thông báo
  rõ thay đổi không được lưu. Xóa cache tạm khi logout/chuyển tài khoản.
- Đặt lại chỉ ghi một bản ghi v2 mặc định của theme hiện tại. Không xóa
  bản ghi của account/theme khác, không tự nhập lại mức cũ sau reset.

## Hoàn tác

Revert commit của tính năng (hoặc PR) qua GitHub, chạy stamp asset nếu cần.
Hai namespace cũ không sửa/xóa nên code cũ vẫn đọc được dữ liệu cũ. Các
bản ghi v2 vẫn nằm trên thiết bị nhưng phiên bản cũ bỏ qua chúng; thay đổi
sau nâng cấp không tự ghi ngược sang bản cũ vì sẽ làm rò mức chữ giữa tài khoản.
Reapply PR để đọc lại tùy chọn v2. Không xóa toàn bộ localStorage.

## Kiểm tra

- `node --test tests/theme-appearance.test.cjs tests/effects-control.test.cjs tests/theme-system-regression.test.cjs tests/web-skin-contract.test.cjs`
- `node scripts/stamp-assets.cjs --check`
- `node tests/theme-appearance-browser.cjs` (Playwright + Chromium; dữ liệu
  nhận dạng giả lập, tất cả URL ngoài fixture bị chặn). Được đưa vào browser
  smoke CI hiện có, không tạo thêm lịch chạy. Kiểm tra hai tài khoản, sáu
  theme, hai tab, reset/reload, so khớp màu thực với mẫu, view-as-student,
  quota storage, viewport mobile và không có lỗi JS.
