import { lessons } from '../shared/skills.mjs'
import { normalizeRecall as norm } from '../shared/recall.mjs'
const keys = {
  l1: [1, 'Half past three là 3 giờ 30. Lớp tan lúc 3 giờ.'],
  l2: [0, 'Mai hẹn Tom ở thư viện, “at the library”.'],
  l3: [['notebook'], 'Cụm từ đầy đủ là “your blue notebook”.'],
  l4: [1, '“Up to five” nghĩa là tối đa 5 món.'],
  l5: [2, 'Khách vào lúc 11 giờ. Mốc 10 giờ dành cho người mang đồ đến.'],
  l6: [1, 'Người không mang đồ vẫn có thể giúp phân loại quần áo.'],
  l7: [2, '“From Tuesday to Thursday” cho biết thứ Năm là lịch mới.'],
  l8: [['noon', 'midday'], '“By noon” nghĩa là chậm nhất vào buổi trưa.'],
  l9: [0, '“So she can check the charts” là mục đích của việc gửi sớm.'],
  r1: [1, 'Weekly là trạng từ chỉ tần suất, tương ứng với every Friday.'],
  r2: [0, '“Near the school gate” nghĩa là gần cổng trường.'],
  r3: [2, 'Các bạn dùng tiền mua hạt giống, “buy seeds”.'],
  r4: [1, '“One” ở câu đầu thay cho a drill, nghĩa là máy khoan.'],
  r5: [0, 'Khoản này được trả lại khi dụng cụ còn nguyên vẹn.'],
  r6: [2, 'Mượn khi cần giúp người ở căn hộ nhỏ tiết kiệm chỗ cất đồ.'],
  r7: [0, 'Tám ngày đáp ứng điều kiện báo trước ít nhất bảy ngày.'],
  r8: [
    1,
    'Email là thông báo bằng văn bản trước giờ bắt đầu. Sam được dùng khoản đã đóng cho buổi sau.',
  ],
  r9: [2, '“Non-attendance without notice” nghĩa là vắng mặt mà không thông báo.'],
  w1: [
    ['I usually walk to school', 'Usually, I walk to school', 'I usually go to school on foot'],
    'Đặt usually trước động từ thường.',
  ],
  w2: [
    ['She is reading a book', "She's reading a book"],
    'Hiện tại tiếp diễn dùng is + động từ thêm -ing.',
  ],
  w3: [
    [
      'We visited our grandmother yesterday',
      'Yesterday, we visited our grandmother',
      'Yesterday we visited our grandmother',
      'We visited grandma yesterday',
      'We visited our grandma yesterday',
    ],
    'Yesterday báo hiệu quá khứ đơn.',
  ],
  w4: [
    [
      'Could you help me',
      'Could you please help me',
      'Could you help me, please',
      'Could you help me please',
    ],
    'Sau could dùng động từ nguyên mẫu.',
  ],
}
const all = Object.values(lessons)
  .flat()
  .flatMap((l) => l.questions || [])
export function gradeSkill(id, answer) {
  const q = all.find((q) => q.id === id)
  if (!q || !norm(answer)) return null
  const [key, note] = keys[id.slice(6)]
  if (q.choices.length && !q.choices.includes(answer)) return null
  const expected = Array.isArray(key) ? key : [q.choices[key]]
  const clean = (s) => norm(s).replace(/\?$/, '').trim()
  const correct = expected.some((v) => clean(v) === clean(answer))
  return { correct, note: (!correct ? 'Đáp án mẫu — ' + expected[0] + '. ' : '') + note }
}
