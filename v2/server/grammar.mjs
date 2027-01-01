import { lessons } from '../shared/grammar.mjs'
const answers = {
  present: [
    [1, 'My sister tương đương she, nên walk thêm -s.'],
    [0, 'Your friends là số nhiều, dùng Do.'],
    [2, 'Sau doesn’t dùng động từ nguyên mẫu drink.'],
  ],
  now: [
    [0, 'Look! báo hiệu một việc đang diễn ra. The dog đi với is swimming.'],
    [2, 'Chủ ngữ I đi với am.'],
    [1, 'Đảo are lên trước they để đặt câu hỏi.'],
  ],
  past: [
    [2, 'Yesterday chỉ thời gian đã qua. Quá khứ của buy là bought.'],
    [0, 'Did đã mang dấu hiệu quá khứ, nên stay giữ nguyên.'],
    [1, 'Quá khứ của is với chủ ngữ it là was.'],
  ],
  future: [
    [1, 'Will rain là lời dự đoán về ngày mai.'],
    [2, 'Sau I’ll dùng call ở dạng nguyên mẫu.'],
    [0, 'Won’t là dạng rút gọn của will not.'],
  ],
  compare: [
    [1, 'Big gấp đôi phụ âm cuối trước khi thêm -er.'],
    [0, 'Tính từ dài interesting đi cùng more để so sánh hơn.'],
    [2, 'Better là dạng so sánh hơn bất quy tắc của good.'],
  ],
  condition: [
    [0, 'Trong mệnh đề if, she đi với leaves ở hiện tại đơn.'],
    [1, 'Mệnh đề if dùng hiện tại đơn, I đi với have.'],
    [2, 'Mệnh đề kết quả dùng will arrive.'],
  ],
  passive: [
    [1, 'Rice là danh từ không đếm được, đi với is.'],
    [0, 'Quá khứ phân từ của speak là spoken.'],
    [2, 'Rooms là số nhiều nên dùng are cleaned.'],
  ],
  time: [
    [2, 'Dùng on với các thứ trong tuần.'],
    [0, 'Dùng at với giờ cụ thể.'],
    [1, 'Dùng in với tháng.'],
  ],
}
const bank = new Map(
  lessons.flatMap((l) =>
    l.questions.map((q, i) => [q.id, { choices: q.choices, result: answers[l.id][i] }]),
  ),
)
export function gradeGrammar(id, answer) {
  const q = bank.get(id)
  if (!q || !q.choices.includes(answer)) return null
  const [index, note] = q.result
  return { correct: q.choices[index] === answer, note }
}
