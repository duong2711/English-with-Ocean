// Short, independent lessons. Answer keys for objective questions stay in server/.
const question = (id, prompt, choices = []) => ({ id: 'skill-' + id, prompt, choices })
export const lessons = {
  'luyen-nghe': [
    {
      title: 'Hẹn sau giờ học',
      hint: 'Nghe giờ và địa điểm',
      art: 'audio',
      body: 'Hi Tom, it’s Mai. Our class finishes at three today. Let’s meet at the library at half past three. Bring your blue notebook. I have an extra pen for you.',
      questions: [
        question('l1', 'What time will they meet?', [
          'Three o’clock',
          'Three thirty',
          'Four thirty',
        ]),
        question('l2', 'Where will they meet?', ['At the library', 'In class', 'At a café']),
        question('l3', 'Điền một từ còn thiếu. “Bring your blue ___.”'),
      ],
    },
    {
      title: 'Một cuối tuần xanh',
      hint: 'Nghe bản tin ngắn A2',
      art: 'book',
      body: 'This Saturday, our neighbourhood is holding a clothes swap at the town hall. Bring up to five clean items before ten in the morning. The doors open to shoppers at eleven. There is no entry fee. If you have nothing to swap, you can still help by sorting the clothes.',
      questions: [
        question('l4', 'How many items can you bring at most?', ['Three', 'Five', 'Ten']),
        question('l5', 'When can shoppers come in?', ['Before ten', 'At ten', 'At eleven']),
        question('l6', 'What can a visitor do without any clothes to swap?', [
          'Sell tickets',
          'Sort clothes',
          'Collect an entry fee',
        ]),
      ],
    },
    {
      title: 'Dời lịch họp',
      hint: 'Ghi chú cuộc gọi công việc B1–B2',
      art: 'map',
      body: 'Hi Sam. The client has moved the product review from Tuesday to Thursday. We’ll still meet at nine, but online this time. Please email the revised figures to Priya by noon on Wednesday so she can check the charts before the call. I’ll send everyone a link this afternoon.',
      questions: [
        question('l7', 'On which day will the review take place?', [
          'Tuesday',
          'Wednesday',
          'Thursday',
        ]),
        question('l8', 'Complete the note with one word. “Send the figures by ___ on Wednesday.”'),
        question('l9', 'Why does Priya need the figures early?', [
          'To check the charts',
          'To change the meeting link',
          'To book a room',
        ]),
      ],
    },
  ],
  'luyen-doc': [
    {
      title: 'Chợ nhỏ ở trường',
      hint: 'Từ loại và thông tin cụ thể',
      art: 'cards',
      body: 'Every Friday, Minh and his classmates sell vegetables from their school garden. Their small market opens at 3 p.m. near the school gate. They use the money to buy seeds. Last week, all the tomatoes sold out in ten minutes.',
      questions: [
        question('r1', 'The students sell vegetables ___.', ['week', 'weekly', 'weeks']),
        question('r2', 'Where is the market?', [
          'At the school gate',
          'In the classroom',
          'Behind the library',
        ]),
        question('r3', 'What do they buy with the money?', ['Tomatoes', 'Lunch', 'Seeds']),
      ],
    },
    {
      title: 'Một thư viện đặc biệt',
      hint: 'Suy nghĩa từ ngữ cảnh',
      art: 'book',
      body: 'When Linh needed a drill to put up a shelf, she borrowed one from the local library. Alongside books, the library now lends tools and kitchen equipment. Members pay a small deposit, which they get back when they return each item in good condition. The service is especially popular with people who live in small flats.',
      questions: [
        question('r4', 'What did Linh borrow?', ['A shelf', 'A drill', 'A cookbook']),
        question('r5', 'What does “deposit” mean here?', [
          'Tiền đặt cọc',
          'Phí thuê hằng tháng',
          'Khoản quyên góp',
        ]),
        question('r6', 'Why might residents of small flats like the service?', [
          'They never have to return tools',
          'It gives them free meals',
          'They can save storage space',
        ]),
      ],
    },
    {
      title: 'Đọc điều khoản đổi lịch',
      hint: 'Áp dụng quy định vào tình huống',
      art: 'check',
      body: 'Workshop bookings may be transferred to another participant at no charge up to 24 hours before the event. Customers who cancel at least seven days in advance receive a full refund. Later cancellations are eligible for credit towards a future workshop, provided that the organiser receives written notice before the workshop begins. No credit is offered for non-attendance without notice.',
      questions: [
        question('r7', 'A customer cancels eight days early. What do they receive?', [
          'A full refund',
          'Half the fee',
          'Credit only',
        ]),
        question(
          'r8',
          'Sam emails a cancellation three hours before the workshop. What is available?',
          ['A free transfer', 'Credit towards a future workshop', 'A cash refund'],
        ),
        question('r9', 'Who gets no credit?', [
          'Someone cancelling by email',
          'Someone cancelling two days early',
          'Someone absent without notice',
        ]),
      ],
    },
  ],
  'luyen-noi': [
    {
      title: 'Làm quen',
      hint: 'Hỏi đáp về bản thân',
      art: 'mic',
      turns: [
        [
          'What do you do after school?',
          'I usually play badminton with my friends.',
          'Mình thường chơi cầu lông với bạn.',
        ],
        [
          'Where do you play?',
          'We play in the park near my house.',
          'Chúng mình chơi ở công viên gần nhà.',
        ],
        ['How often do you play?', 'We play twice a week.', 'Chúng mình chơi hai lần một tuần.'],
      ],
    },
    {
      title: 'Gọi món tại quán',
      hint: 'Phản xạ theo tình huống',
      art: 'house',
      turns: [
        [
          'What can I get you?',
          'Could I have a cup of tea, please?',
          'Cho tôi một tách trà được không?',
        ],
        ['Would you like any milk?', 'Just a little milk, please.', 'Cho tôi một chút sữa thôi.'],
        ['Is that for here or to go?', 'I would like to take it to go.', 'Tôi muốn mang đi.'],
      ],
    },
    {
      title: 'Thuyết trình ngắn',
      hint: 'Shadowing theo cụm ý',
      art: 'audio',
      turns: [
        [
          'Mở đầu · Nhấn mạnh hai từ cuối.',
          'Today I want to talk about food waste.',
          'Hôm nay tôi muốn nói về lãng phí thực phẩm.',
        ],
        [
          'Nêu vấn đề · Ngắt nhẹ sau “week”.',
          'Every week, we throw away food we could have eaten.',
          'Mỗi tuần, chúng ta bỏ đi thức ăn đáng lẽ vẫn dùng được.',
        ],
        [
          'Kết luận · Nhấn vào hành động.',
          'We can start by planning our meals in advance.',
          'Chúng ta có thể bắt đầu bằng việc lên kế hoạch trước cho các bữa ăn.',
        ],
      ],
    },
  ],
  'luyen-viet': [
    {
      title: 'Dịch câu theo từ khóa',
      hint: '4 câu Việt – Anh',
      art: 'cards',
      body: 'Viết câu tiếng Anh theo nghĩa và các từ gợi ý. Bạn có thể bỏ dấu chấm cuối câu. Bản thử so với các cách viết mẫu.',
      questions: [
        question('w1', 'Tôi thường đi bộ đến trường. · I / usually / walk / school'),
        question('w2', 'Cô ấy đang đọc sách. · she / read / a book'),
        question('w3', 'Chúng tôi đã đến thăm bà hôm qua. · we / visit / grandmother / yesterday'),
        question('w4', 'Bạn có thể giúp tôi không? · could / you / help / me'),
      ],
    },
    {
      title: 'Email xin đổi lịch',
      hint: 'Email công việc · 60–90 từ',
      art: 'check',
      min: 60,
      prompt:
        'You have a meeting with Alex on Friday, but you cannot attend. Write an email to explain why, suggest a new time and ask Alex to confirm.',
      checks: [
        'Tôi đã chào Alex và nêu lý do viết thư.',
        'Tôi đã giải thích vì sao không thể đến.',
        'Tôi đã đề xuất thời gian khác và xin xác nhận.',
        'Tôi đã dùng lời kết phù hợp.',
      ],
      sample:
        'Hi Alex,\n\nI’m sorry, but I can’t make our meeting on Friday. I need to attend a training session that afternoon. Would you be free next Monday at 10 a.m. instead? I can also meet on Tuesday morning if that works better for you. Please let me know which day you prefer so I can update the calendar.\n\nBest wishes,\nMai',
    },
    {
      title: 'IELTS Writing Task 2',
      hint: 'Bài nghị luận · tối thiểu 250 từ',
      art: 'book',
      min: 250,
      prompt:
        'Some people believe schools should give students more time for practical skills such as cooking and managing money. Others think academic subjects should remain the priority. Discuss both views and give your own opinion.',
      checks: [
        'Tôi đã diễn đạt lại vấn đề và nêu quan điểm.',
        'Tôi đã giải thích cả hai phía bằng lý do và ví dụ.',
        'Mỗi đoạn có một ý chính và liên kết rõ ràng.',
        'Kết luận nhất quán với quan điểm ở mở bài.',
      ],
      sample:
        'Mở bài — Nêu hai quan điểm và chọn lập trường.\n\nThân bài 1 — Giải thích lợi ích của kỹ năng thực tế qua ví dụ lập ngân sách cá nhân.\n\nThân bài 2 — Giải thích vai trò của môn học nền tảng. Có thể lồng việc tính lãi vào giờ Toán.\n\nKết bài — Khẳng định cách phân bổ thời gian bạn cho là hợp lý.',
    },
  ],
}
export function countWords(text) {
  return (text.match(/[a-zA-Z]+(?:[’'-][a-zA-Z]+)*|\d+(?:[.:]\d+)*/g) || []).length
}
