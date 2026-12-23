# LDD English

LDD English là nền tảng tự học tiếng Anh với các khu vực học tập, kiểm tra, từ vựng, phát âm, giải trí, tài khoản học viên/giáo viên và công cụ quản trị.

Tài liệu này là điểm bắt đầu cho người phát triển, người tiếp nhận bàn giao và các công cụ AI làm việc với repository.

## Bắt đầu nhanh

Frontend là website tĩnh. Điểm vào production là `index.html`; các đường dẫn tài nguyên ở thư mục gốc hiện được website sử dụng trực tiếp. Backend và dữ liệu dùng Supabase, gồm Edge Functions và database migrations.

Chạy website local:

```bash
python3 -m http.server 4173
```

Mở `http://localhost:4173/`, sau đó chạy:

```bash
node scripts/build-source-bundles.cjs --check
node scripts/ldd-site-health-check.cjs --local
node --test tests/*.test.cjs
```

GitHub Actions còn chạy browser smoke bằng Playwright trên Chromium, Firefox và WebKit.

## Bản đồ repository

| Đường dẫn | Vai trò |
|---|---|
| `index.html` | HTML entrypoint được GitHub Pages phục vụ |
| `src/app/page/parts/` | Các phần HTML nguồn theo thứ tự, dùng để tạo lại `index.html` |
| `ldd-*.js`, `ldd-*.css` | Các module frontend theo tính năng; thứ tự nạp nằm trong entrypoint |
| `scriptphonetics.js` | Bundle JavaScript runtime lớn hiện đang được website nạp |
| `src/app/phonetics/parts/` | Source fragments dùng để tạo lại `scriptphonetics.js` |
| `stylephonetics.css` | Bundle CSS toàn cục hiện đang được website nạp |
| `src/styles/phonetics/parts/` | Source fragments dùng để tạo lại `stylephonetics.css` |
| `topics-data.js`, `grade*-data.js`, các file `*-data.js` | Dữ liệu học tập theo chủ đề hoặc khối lớp |
| `assets/`, `background-skins/` | Hình ảnh, audio/media và tài nguyên giao diện |
| `supabase/functions/` | Supabase Edge Functions |
| `supabase/migrations/`, các file `.sql` | Database schema, migrations, policies và cấu hình tính năng |
| `tests/` | Regression/contract tests và browser interaction tests |
| `scripts/` | Công cụ kiểm tra site, browser smoke và build |
| `.github/workflows/` | CI, health checks và các tác vụ tự động |

Xem [Repository Guide](docs/architecture/REPOSITORY_GUIDE.md) để hiểu nhóm chức năng và luồng chạy.

## Quy tắc chỉnh sửa các bundle lớn

Không sửa trực tiếp `index.html`, `scriptphonetics.js` hoặc `stylephonetics.css` nếu thay đổi thuộc các phần đã được tách nguồn.

- Sửa HTML trong `src/app/page/parts/`.
- Sửa JavaScript trong `src/app/phonetics/parts/`.
- Sửa CSS trong `src/styles/phonetics/parts/`.
- Giữ nguyên thứ tự các phần trong `scripts/build-source-bundles.cjs`.
- Chạy `node scripts/build-source-bundles.cjs --write` để tái tạo ba bundle production.
- Chạy `node scripts/build-source-bundles.cjs --check` để xác nhận bundle khớp chính xác với source.

Các bundle ở thư mục gốc vẫn giữ nguyên tên và vị trí để website không phải đổi URL, thứ tự nạp hay cơ chế triển khai. HTML fragments không phải các trang HTML độc lập; JS fragments không phải các script độc lập; CSS fragments không được nạp riêng.

## Nguyên tắc refactor an toàn

1. Ưu tiên thay đổi cấu trúc; không đồng thời sửa giao diện, nội dung, nghiệp vụ hoặc dữ liệu.
2. Không đổi tên biến/hàm, selector DOM, ID, class, event, storage key, RPC, bảng Supabase, policy hoặc API trong một đợt sắp xếp file.
3. Không xóa code chỉ vì trông có vẻ trùng lặp hoặc không được sử dụng; cần kiểm tra tham chiếu trước.
4. Một thay đổi chỉ được xem là an toàn sau khi chạy integrity check, regression tests và browser smoke.
5. Làm việc trên branch riêng và review diff trước khi merge vào `main`.

Xem [Refactoring Guide](docs/architecture/REFACTORING_GUIDE.md) để biết quy trình chi tiết.
