import { gradeSkill } from './skills.mjs'
import { gradeGrammar } from './grammar.mjs'
import { exercises } from '../shared/catalog.mjs'
const key = {
  'phien-am': [1, 'Seat /siːt/ có âm /iː/ dài. Sit /sɪt/ có âm /ɪ/ ngắn.'],
  'tu-vung': [2, 'Make progress là tiến bộ. Ví dụ, “I’m making progress in English.”'],
  'ngu-phap': [0, '“Mai” là ngôi thứ ba số ít. Ở thì hiện tại đơn, go chuyển thành goes.'],
  'luyen-nghe': [1, '“A quarter to nine” là chín giờ kém mười lăm, tức 8:45.'],
  'luyen-doc': [1, '“It began to rain” nghĩa là trời bắt đầu mưa.'],
  'giai-tri': [0, '“Hang on” ở đây nghĩa là chờ một chút.'],
  'luyen-noi': [1, '“Yes, please” là cách lịch sự để nhận lời mời.'],
  'luyen-viet': [
    'she likes playing tennis',
    'She likes playing tennis. Sau likes có thể dùng động từ thêm -ing.',
  ],
  'kiem-tra': [1, '“Last Sunday” chỉ thời điểm đã qua. Quá khứ của go là went.'],
  'mat-goc': [1, 'Chủ ngữ I đi cùng am ở hiện tại đơn.'],
  'thi-thcs': [2, 'Trong câu phủ định, any có thể đứng trước danh từ đếm được số nhiều.'],
  'thi-thpt': [0, '“If I were you” dùng để đưa ra lời khuyên.'],
  'di-lam': [0, 'Postpone a meeting là hoãn cuộc họp.'],
  ielts: [1, 'Growth chỉ sự tăng trưởng. Fluctuation là sự dao động.'],
}
export function grade(id, answer) {
  if (typeof id !== 'string' || id.length > 60 || typeof answer !== 'string' || answer.length > 160)
    return null
  const value = answer.trim().replace(/\s+/g, ' ').replace(/\.$/, '').trim().toLowerCase()
  if (!value) return null
  if (id.startsWith('skill-')) return gradeSkill(id, answer)
  if (!Object.hasOwn(key, id)) return gradeGrammar(id, answer)
  const [expected, note] = key[id]
  const [, options] = exercises[id]
  if (options.length && !options.includes(answer)) return null
  return { correct: options.length ? options[expected] === answer : value === expected, note }
}
