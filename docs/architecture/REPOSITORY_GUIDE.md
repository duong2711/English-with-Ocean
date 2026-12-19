# Repository Guide

## 1. Luồng chạy tổng thể

```text
Browser
  |
  v
index.html (GitHub Pages entrypoint)
  |
  +--> CSS bundles and feature stylesheets
  |
  +--> JavaScript feature modules (ldd-*.js)
  |
  +--> scriptphonetics.js (main application runtime)
  |
  v
Supabase
  +--> Auth / user sessions
  +--> Postgres tables, views, RPC and RLS policies
  +--> Storage
  +--> Edge Functions
```

`index.html` là entrypoint thực tế. Các script và stylesheet được nạp qua đường dẫn cụ thể trong HTML. Thứ tự này có thể ảnh hưởng đến biến global, hàm callback, event listener và phần khởi tạo; không tự ý sắp xếp lại theo alphabet.

## 2. Nhóm chức năng frontend

| Nhóm | Các file thường liên quan |
|---|---|
| HTML shell and navigation | `src/app/page/parts/` |
| Main runtime / phonetics | `scriptphonetics.js`, `stylephonetics.css`, `ldd-local-pronunciation.js`, `ldd-pronunciation-fix.js` |
| Auth / account / device | `ldd-account-boundary.js`, `ldd-auth-session-guard.js`, `ldd-account-ui-guard.js`, `ldd-device-approval-admin.js`, `ldd-teacher-accounts.js`, `ldd-logout-reset.js` |
| Home / dashboard / progress | `ldd-lucian-home.js`, `ldd-home-blue-preview.js`, `ldd-ui-today.js`, `ldd-fast-progress.js`, `ldd-leaderboard-identity-sync.js` |
| Vocabulary / pronunciation | `ldd-dictionary-speed.js`, `ldd-vocab-dedup.js`, `ldd-thcs-vocab-reset.js`, `ldd-whisper-admin.js`, `grade*-data.js` |
| Tests / assessment | `ldd-exam-navigation.js`, `ldd-exam-matching.js`, `ldd-test-skills.js`, `ldd-test-annotations.js`, `ldd-grade7-book-tests*.js` |
| Listening / writing curriculum | `ldd-listening-curriculum.js`, `ldd-thcs-listening-bank.js`, `ldd-thcs-writing*.js`, `ldd-thpt-writing-data.js` |
| Film / entertainment / podcast | `ldd-entertainment*.js`, `ldd-film-cloze.js`, `ldd-film-timing.js`, `ldd-news-content.js` |
| Shop / gamification | `ldd-shop.js`, `ldd-student-grade.js`, `ldd-vocab-race*.js`, `ldd-vocab-shooter.js`, `ldd-word-cloud*.js` |
| Skins / visual system | `ldd-web-skins.css`, `ldd-skin-universal.css`, `ldd-responsive-foundation.css`, `ldd-ui-*.css`, `background-skins/` |
| External integrations | `ldd-facebook-*.js`, `ldd-zalo-*.js`, `supabase/functions/` |

Đây là bản đồ điều hướng, không khẳng định mỗi tính năng chỉ nằm trong một file. Một số tính năng chia sẻ UI helper và state trong runtime chính.

## 3. Backend và dữ liệu

- `supabase/functions/`: Edge Functions. Giữ credentials và thao tác đặc quyền ở phía server.
- `supabase/migrations/`: database migrations được quản lý bằng Git.
- Các file `.sql` ở thư mục gốc: script setup, migration hoặc maintenance bổ sung. Đọc nội dung và tài liệu liên quan trước khi áp dụng lên database đang chạy.
- `topics-data.js`, `grade*-data.js` và các file `*-data.js`: dữ liệu được frontend tiêu thụ; không coi chúng là build output có thể xóa.
- `assets/` và `background-skins/`: tài nguyên tĩnh được tham chiếu bằng URL. Giữ nguyên path trừ khi đã kiểm tra mọi nơi sử dụng.

## 4. Quality gates

Repository có test cho authentication/security, ranh giới dữ liệu học viên, bài kiểm tra, từ vựng, cửa hàng, phim, podcast, writing/listening và giao diện.

Chạy local:

```bash
node scripts/build-source-bundles.cjs --check
node scripts/ldd-site-health-check.cjs --local
node --test tests/*.test.cjs
```

Workflow `ldd-site-health` còn chạy local asset check, regression tests và browser smoke. Xem log của branch đề xuất trước khi merge.
