# Tiến độ bài nghe THCS — 09/11/2026

Toàn bộ lớp 6, 7, 8, 9 (Global Success) sử dụng một định dạng thống nhất cho phần Luyện nghe.

| Lớp | Unit | Bài/Unit | Tổng bài | Tổng câu hỏi |
| --- | --- | --- | --- | --- |
| 6 | 1–12 | 3 | 36 | 108 |
| 7 | 1–12 | 3 | 36 | 108 |
| 8 | 1–12 | 3 | 36 | 108 |
| 9 | 1–12 | 3 | 36 | 108 |
| **Tổng** | | | **144** | **432** |

## Định dạng câu hỏi của mỗi bài

1. **True / False**: một nhận định dựa trên nội dung bản ghi, chọn True hoặc False; thứ tự nút luôn cố định. Trên toàn ngân hàng, 72 câu True và 72 câu False.
2. **Câu hỏi trắc nghiệm đáp án ngắn**: 4 phương án A–D, từng phương án tối đa **5 từ**.
3. **Câu hỏi trắc nghiệm đáp án dài**: 4 phương án A–D, từng phương án **trên 5 từ**, hiển thị một cột cho dễ đọc.

Mỗi Unit giữ đủ 3 phần **Getting Started / Communication / Skills 2**. Các câu hỏi ngắn và dài dựa trên những thông tin nghe được, thay thế dạng điền từ vào chỗ trống trước đây. Các phương án A–D được đảo theo lượt làm, đồng thời ánh xạ lại đáp án đúng.

## Âm thanh và lưu điểm

- Giữ nguyên 144 MP3 gốc trong bucket Backblaze B2 `lddenglish`, prefix `listening/loigiaihay/`. Website phân phối các file này qua Cloudflare CDN tại `https://cdn.lddenglish.page/listening/loigiaihay/`; không đổi tên file, đường dẫn object hoặc mã âm thanh.
- Ngân hàng trên web: `ldd-thcs-listening-bank.js`.
- Mã phiên bản: `2026-11-09-thcs-144-tf-short-long`.
- Tệp đối chiếu audio, URL và checksum: `THCS_LISTENING_MANIFEST.json`.
- Bản chấm của các câu hỏi cũ không được dùng lại cho bộ câu hỏi mới; học viên làm lại để lấy điểm mới. Nội dung Mất gốc được giữ riêng.
- Không cho nộp bài khi còn câu bỏ trống. Điểm lớp được tổng hợp khi đã nộp đủ 36 bài.
- Giao diện hỗ trợ chọn Unit và hiển thị nhãn dạng câu hỏi; đáp án dài được đặt theo một cột để đọc rõ trên điện thoại.
- Bộ câu hỏi được biên soạn dựa trên nội dung và ngữ cảnh thể hiện ở ngân hàng nguồn. Việc nghe đối chiếu từng MP3 trên trình duyệt vẫn là bước QA riêng nếu cần kiểm tra sát nghĩa từng lời thoại.

## Kiểm tra dữ liệu

- 144/144 bài có đúng ba dạng theo thứ tự True/False → ngắn → dài.
- 144/144 câu ngắn và 144/144 câu dài đáp ứng giới hạn số từ ở cả 4 lựa chọn.
- 432/432 câu có đáp án hợp lệ. Không còn bài yêu cầu chọn từ để điền vào dấu gạch trống.
- 144/144 URL MP3 và số lượng bản ghi vẫn giữ nguyên.
