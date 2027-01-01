// Tab identifiers belong to the existing LDD site. No account identifiers here.
export const sections = [
  ['phien-am', 'Phiên âm', 'Luyện IPA', 'Nghe từng âm,\nđọc thật chuẩn.', 'sky', 'mic'],
  ['tu-vung', 'Từ vựng', 'Ôn tập', 'Học từ mới,\nôn lại từ cũ.', 'lilac', 'cards'],
  ['ngu-phap', 'Ngữ pháp', 'Cấu trúc', 'Nắm quy tắc,\nđặt câu đúng.', 'peach', 'check'],
  ['luyen-nghe', 'Nghe', 'Nghe hiểu', 'Nghe hội thoại,\nnắm ý chính.', 'sand', 'audio'],
  ['luyen-doc', 'Đọc', 'Đọc hiểu', 'Đọc tin ngắn,\ntìm ý chính.', 'mint', 'book'],
  ['giai-tri', 'Giải trí', 'Học qua phim', 'Xem phim, học\ncâu giao tiếp.', 'rose', 'film'],
  ['lo-trinh', 'Lộ trình', 'Theo mục tiêu', 'Chọn lộ trình\nphù hợp với bạn.', 'sky', 'map'],
].map(([id, title, badge, desc, color, art]) => ({ id, title, badge, desc, color, art }))
export const extras = [
  ['luyen-noi', 'Luyện nói', 'mic', 'rose'],
  ['luyen-viet', 'Luyện viết', 'check', 'lilac'],
  ['kiem-tra', 'Kiểm tra', 'check', 'sky'],
  ['lich-hoc', 'Lịch học', 'cards', 'mint'],
  ['cua-hang', 'Cửa hàng', 'gift', 'sand'],
  ['huong-dan', 'Hướng dẫn', 'book', 'peach'],
].map(([id, title, art, color]) => ({ id, title, art, color }))
export const tracks = [
  ['mat-goc', 'Mất gốc'],
  ['thi-thcs', 'THCS'],
  ['thi-thpt', 'THPT'],
  ['di-lam', 'Đi làm'],
  ['ielts', 'IELTS'],
]
export const start = { id: 'home', title: 'Trang chủ', art: 'house', color: 'sand' }
export const nav = [start, ...sections, ...extras]
export const allowed = new Set(
  [...sections, ...extras]
    .map((s) => s.id)
    .filter((id) => id !== 'lo-trinh')
    .concat(tracks.map((t) => t[0])),
)
export const exercises = {
  'phien-am': ['Từ nào có nguyên âm /iː/?', ['sit', 'seat', 'set']],
  'tu-vung': ['“Make progress” có nghĩa là gì?', ['Đưa ra lời hứa', 'Lập kế hoạch', 'Tiến bộ']],
  'ngu-phap': ['Mai ___ to school by bus every day.', ['goes', 'go', 'going']],
  'luyen-nghe': [
    'Nghe và chọn giờ tàu khởi hành.',
    ['8:15', '8:45', '9:15'],
    'Our train leaves at a quarter to nine.',
  ],
  'luyen-doc': [
    '“It began to rain, so Jo borrowed an umbrella.” Vì sao Jo mượn ô?',
    ['Trời nắng', 'Trời mưa', 'Trời lạnh'],
  ],
  'giai-tri': [
    'Trong phim, một người nói “Hang on a second!”. Họ muốn bạn làm gì?',
    ['Đợi một chút', 'Đi nhanh lên', 'Cúp máy'],
  ],
  'luyen-noi': [
    'Chọn lời đáp tự nhiên cho “Would you like some tea?” rồi đọc to cả câu.',
    ['Yes, I am.', 'Yes, please.', 'Yes, it is.'],
  ],
  'luyen-viet': ['Viết lại thành câu hoàn chỉnh.\nplaying / likes / she / tennis', []],
  'kiem-tra': ['We ___ to the beach last Sunday.', ['go', 'went', 'have gone']],
  'mat-goc': ['I ___ a student.', ['is', 'am', 'are']],
  'thi-thcs': ['There aren’t ___ eggs left.', ['some', 'much', 'any']],
  'thi-thpt': ['If I ___ you, I would talk to her.', ['were', 'am', 'will be']],
  'di-lam': ['Could we ___ the meeting until Friday?', ['postpone', 'receive', 'arrive']],
  ielts: ['Which word means “a steady increase”?', ['fluctuation', 'growth', 'decline']],
}
export const daily = ['phien-am', 'tu-vung', 'ngu-phap', 'kiem-tra']
export function dayKey(now = new Date()) {
  // Vietnam has no daylight saving time.
  return new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10)
}
