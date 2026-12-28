# Nhóm 2 · Vòng đời theo dõi giao diện

Bảng ghi các vị trí khởi tạo trong các mô-đun thuộc nhóm 2. Một mô-đun có thể tạo nhiều bộ theo dõi theo số tab, hoặc không tạo nếu màn hình tương ứng chưa xuất hiện. Các bộ theo dõi gắn với phần tử cố định tồn tại trong phiên trang, kể cả khi người dùng chuyển tab.

| Mô-đun và nhiệm vụ | Phạm vi | Thời điểm xử lý và vòng đời |
|---|---|---|
| UI upgrade · icon tài khoản | Con trực tiếp của account-menu | Chỉ bổ sung icon cho dòng mới |
| UI upgrade · công cụ giáo viên | Con trực tiếp của body và menu, style của inside | Lọc nút nguồn, gắn lại khi thay menu hoặc inside. Kiểm tra phiên khi đổi storage, đổi trạng thái hiển thị và mỗi 2 giây |
| UI upgrade · nạp ứng dụng | style và class của inside | Ngắt khi ứng dụng hiện lần đầu |
| UI upgrade · nạp từng tab | class của mỗi panel đã đăng ký | Chỉ nạp khi đã vào ứng dụng và panel được chọn |
| UI upgrade · căn thanh lộ trình | Từng thanh và class của tab chính | Hai bộ theo dõi dùng chung lịch căn thanh |
| UI upgrade · điều hướng cấp cha | class của panel và con trực tiếp của thanh điều hướng | Gom yêu cầu cập nhật trạng thái chọn |
| UI upgrade · liên kết Zalo | Văn bản và nhánh con vùng đăng nhập | Chỉ xử lý văn bản thay đổi và phần mới thêm |
| UI upgrade · danh sách kiểm tra | Nội dung, văn bản và class trong ctest-list-container | Duyệt một lần khi gắn, sau đó gom các dòng bị tác động và bỏ dòng đã tháo. Không theo dõi thuộc tính trạng thái do chính nó ghi |
| UI upgrade · tiêu đề lộ trình | Nhánh con body khi thiếu tab | Ngắt khi đủ các tab cần thiết |
| UI upgrade · tin ngắn | Hai bộ theo dõi cây thẻ tin và một bộ theo dõi nội dung bài | Giữ các luồng trang trí thẻ, lọc nguồn và cập nhật thông tin bài |
| Home phonetics · khởi tạo và phiên | Cây body khi thiếu tab phiên âm, style và class của vùng tài khoản | Ngắt bộ chờ khi có tab, giữ bộ theo dõi phiên |
| Home phonetics · số trên thẻ | Bốn nguồn từ vựng, tin ngắn, bài riêng, bài từ vựng | Một lần đọc cho mỗi nhóm thay đổi trước khi ghi. Cập nhật trong cùng lượt thông báo của trình duyệt |
| Today · trạng thái và gợi ý | Vùng tài khoản, con trực tiếp của lưới trò chơi, danh sách từ, nút Podcast giai đoạn 2 | Giữ đồng bộ phiên, gợi ý, bộ lọc và hoàn thành. Giữ kiểm tra chữ ký dữ liệu trước khi dựng nhiệm vụ |
| Shop · giao diện và tài khoản | Thuộc tính skin trên body, con của inside, class của tab, vùng tài khoản và thanh xem thay học viên | Theo dõi đúng thuộc tính liên quan và gắn thêm tab mới |
| Mascot Oci · chờ thẻ và khởi tạo | Vùng chứa thẻ cần mở hoặc body khi chưa gắn được Oci | Ngắt khi mở được thẻ hoặc sau 10 giây. Bộ chờ khởi tạo riêng ngắt khi gắn được Oci |
| Fast progress · giai đoạn và tiến độ | Nút giai đoạn 2 và văn bản tiến độ | Giữ kiểm tra mở khóa và ghi hoàn thành. Gắn lại nút khi đổi phần tử |
| Fast progress · hiển thị | Tab Từ vựng, dự phòng body nếu chưa có tab | Lọc hai lưới, hai thẻ thư mục và nút giai đoạn 2. Giữ lịch vẽ 20 ms. Không ghi lại class cùng giá trị |
| Motion · tương tác và chuyển cảnh | Nhánh thêm mới và thay đổi class hoặc aria-hidden trong body | Loại nhánh đã tháo và nhánh con trùng, đo các nhánh cùng lượt trước khi ghi. Giữ luồng chuyển panel |
| Selective VFX · thẻ đi vào màn hình | Nhánh thêm mới trong body, IntersectionObserver trên thẻ | Quét ban đầu một lần. Ngừng theo dõi giao cắt khi thẻ hiện. Không khởi tạo nếu đang giảm chuyển động |

## Kiểm tra lại

Chạy `node tests/dom-lifecycle-browser.cjs` với Playwright và Chromium. Có thể đặt biến `CHROMIUM_PATH` để chọn trình duyệt. Chạy cùng tệp với đối số là đường dẫn đến thư mục mã gốc để đo trước sửa. Thử nghiệm dùng DOM cục bộ, dữ liệu phiên giả và mô phỏng API Motion. Không cần đăng nhập thật.

Phép đo lặp 100 đợt thay đổi trên 101 dòng, bốn nguồn số đếm và một vùng ngoài menu. So sánh số lần gọi, số lần ghi và thời gian CPU của luồng chính trên cùng máy. Mức giảm chỉ đại diện cho tình huống này. Kiểm tra riêng số lần vẽ sau khi thẻ Podcast xuất hiện trong 300 ms.
