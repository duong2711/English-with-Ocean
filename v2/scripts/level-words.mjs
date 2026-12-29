// Introductory practice sets written for this preview, grouped by approximate level.
const sets = [
  [
    'A1',
    'Ở nhà',
    `kitchen|ˈkɪtʃɪn|nhà bếp|Dad is in the kitchen.|Bố đang ở trong bếp.
window|ˈwɪndəʊ|cửa sổ|Please open the window.|Làm ơn mở cửa sổ.
breakfast|ˈbrekfəst|bữa sáng|We have breakfast at seven.|Cả nhà ăn sáng lúc bảy giờ.
garden|ˈɡɑːdən|khu vườn|The cat is in the garden.|Con mèo đang ở ngoài vườn.
quiet|ˈkwaɪət|yên tĩnh|Our street is quiet at night.|Phố mình yên tĩnh vào ban đêm.
clean|kliːn|dọn dẹp|I clean my room every Sunday.|Tôi dọn phòng vào mỗi Chủ nhật.`,
  ],
  [
    'A2',
    'Đi lại',
    `ticket|ˈtɪkɪt|vé|I bought a ticket to Hue.|Tôi đã mua vé đi Huế.
journey|ˈdʒɜːni|hành trình|The journey took two hours.|Hành trình kéo dài hai tiếng.
arrive|əˈraɪv|đến nơi|We will arrive before lunch.|Chúng ta sẽ đến trước bữa trưa.
station|ˈsteɪʃən|nhà ga|Meet me at the station.|Gặp tôi ở nhà ga nhé.
platform|ˈplætfɔːm|sân ga|The train leaves from platform three.|Tàu khởi hành từ sân ga số ba.
luggage|ˈlʌɡɪdʒ|hành lý|My luggage is quite heavy.|Hành lý của tôi khá nặng.`,
  ],
  [
    'B1',
    'Học tập',
    `improve|ɪmˈpruːv|cải thiện|I read aloud to improve my English.|Tôi đọc thành tiếng để cải thiện tiếng Anh.
progress|ˈprəʊɡres|sự tiến bộ|You have made real progress this week.|Tuần này em đã thực sự tiến bộ.
challenge|ˈtʃælɪndʒ|thử thách|Speaking in public is a challenge for me.|Nói trước đám đông là một thử thách với tôi.
achieve|əˈtʃiːv|đạt được|Practice helps you achieve your goals.|Luyện tập giúp bạn đạt được mục tiêu.
advice|ədˈvaɪs|lời khuyên|My teacher gave me useful advice.|Thầy giáo đã cho tôi lời khuyên hữu ích.
prepare|prɪˈpeə|chuẩn bị|We have a week to prepare for the exam.|Chúng tôi có một tuần để chuẩn bị cho kỳ thi.`,
  ],
  [
    'B2',
    'Công việc',
    `deadline|ˈdedlaɪn|hạn chót|We met the deadline despite the delay.|Chúng tôi vẫn kịp hạn chót dù có chậm trễ.
negotiate|nɪˈɡəʊʃieɪt|thương lượng|We need to negotiate a better price.|Chúng ta cần thương lượng để có giá tốt hơn.
priority|praɪˈɒrəti|điều ưu tiên|Safety is our top priority.|An toàn là ưu tiên hàng đầu của chúng tôi.
efficient|ɪˈfɪʃənt|hiệu quả|The new system is more efficient.|Hệ thống mới hiệu quả hơn.
feedback|ˈfiːdbæk|phản hồi|The team asked for honest feedback.|Nhóm đã đề nghị nhận phản hồi thẳng thắn.
proposal|prəˈpəʊzəl|đề xuất|The board approved our proposal.|Hội đồng đã thông qua đề xuất của chúng tôi.`,
  ],
  [
    'C1',
    'Phân tích',
    `underlying|ˌʌndəˈlaɪɪŋ|tiềm ẩn|The report exposed an underlying problem.|Báo cáo đã chỉ ra một vấn đề tiềm ẩn.
compelling|kəmˈpelɪŋ|thuyết phục|She made a compelling case for reform.|Cô ấy đưa ra lập luận thuyết phục ủng hộ cải cách.
ambiguous|æmˈbɪɡjuəs|mơ hồ|The last sentence is ambiguous.|Câu cuối có nghĩa mơ hồ.
assumption|əˈsʌmpʃən|giả định|The results challenge that assumption.|Kết quả đặt ra nghi vấn về giả định đó.
convey|kənˈveɪ|truyền tải|The graph helps convey the main idea.|Biểu đồ giúp truyền tải ý chính.
insight|ˈɪnsaɪt|sự hiểu biết sâu sắc|The interviews offer insight into student needs.|Các cuộc phỏng vấn giúp hiểu sâu hơn về nhu cầu học viên.`,
  ],
  [
    'C2',
    'Sắc thái diễn đạt',
    `nuance|ˈnjuːɑːns|sắc thái|The translation loses a subtle nuance.|Bản dịch làm mất một sắc thái tinh tế.
meticulous|məˈtɪkjələs|tỉ mỉ|The editor kept meticulous records.|Biên tập viên lưu hồ sơ rất tỉ mỉ.
equivocal|ɪˈkwɪvəkəl|nước đôi|His response was deliberately equivocal.|Anh ấy cố ý trả lời nước đôi.
succinct|səkˈsɪŋkt|ngắn gọn súc tích|Her summary was remarkably succinct.|Phần tóm tắt của cô ấy rất súc tích.
implausible|ɪmˈplɔːzəbəl|khó tin|His explanation sounded implausible.|Lời giải thích của anh ấy nghe thật khó tin.
tenuous|ˈtenjuəs|mong manh|The link between the events is tenuous.|Mối liên hệ giữa các sự kiện rất mong manh.`,
  ],
]
export const levels = sets.map(([id, subtitle, rows]) => ({
  id,
  title: id + ' · ' + subtitle,
  subtitle,
  frames: [],
  words: rows.split('\n').map((row) => {
    const [en, ipa, vi, ex, tr] = row.split('|')
    return { en, ipa: '/' + ipa + '/', vi, ex, tr, key: en, sentence: ex }
  }),
}))
