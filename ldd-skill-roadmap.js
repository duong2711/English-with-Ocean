/* =============================================================
   LDD ENGLISH — INDEPENDENT SKILL ROADMAPS v1
   - Keeps all legacy learning activities and Supabase tables intact.
   - Adds five independent stages per skill.
   - Stores only UI preference/progress locally (zero extra egress).
   ============================================================= */
(function () {
    'use strict';

    const STORAGE_PREFIX = 'ldd_skill_roadmap_v1::';
    const SCORE_TO_COMPLETE = 80;

    const AUDIENCES = [
        { id: 'foundation', label: 'Mất gốc', start: 1 },
        { id: 'thcs', label: 'THCS', start: 2 },
        { id: 'exam10', label: 'Ôn thi vào 10', start: 3 },
        { id: 'thpt', label: 'THPT', start: 3 },
        { id: 'work', label: 'Đi làm', start: 3 },
        { id: 'ielts', label: 'IELTS', start: 4 }
    ];

    const SKILLS = {
        listening: {
            tabId: 'tab-luyen-nghe',
            gridId: 'ln-stage-folder-grid',
            icon: 'headphones',
            title: 'Luyện Nghe',
            english: 'Listening Lab',
            description: 'Hai lộ trình tách biệt: Mất gốc/người mới (nền tảng lớp 1–5) và THCS (lớp 6–9). Không dùng chung bài.',
            stages: []
        },
        speaking: {
            tabId: 'tab-luyen-noi',
            gridId: 'ls-stage-folder-grid',
            icon: 'microphone',
            title: 'Luyện Nói',
            english: 'Speaking Studio',
            description: 'Rèn phản xạ từng bước: trả lời câu ngắn, mở lời, shadowing, kể chuyện và trình bày quan điểm. Mỗi giai đoạn tận dụng hệ thống ghi âm hiện có.',
            stages: [
                {
                    title: 'Phản xạ hỏi – đáp',
                    description: 'Nghe câu hỏi quen thuộc, tạo câu trả lời ngắn và ghi âm nói lại.',
                    audiences: ['Mất gốc', 'THCS'],
                    clicks: ['ls-stage1-folder-card', 'ls-hoidap-card'],
                    backIds: ['ls1-back-btn']
                },
                {
                    title: 'Mở lời và duy trì hội thoại',
                    description: 'Chọn cách bắt chuyện phù hợp, phản hồi tự nhiên trong tình huống thường ngày.',
                    audiences: ['Mất gốc', 'THCS', 'Đi làm'],
                    clicks: ['ls-stage1-folder-card', 'ls-modau-card'],
                    backIds: ['ls2-back-btn']
                },
                {
                    title: 'Nhịp điệu và Shadowing',
                    description: 'Nghe – nhại lại theo tốc độ thật để cải thiện nối âm, trọng âm và ngữ điệu.',
                    audiences: ['THCS', 'THPT', 'IELTS'],
                    clicks: ['ls-stage2-folder-card', 'ls-shadow-card'],
                    backIds: ['lssh-back-btn']
                },
                {
                    title: 'Kể chuyện và trình bày',
                    description: 'Sắp xếp ý, dùng liên từ và kể lại một sự việc thành đoạn nói có mạch.',
                    audiences: ['Thi vào 10', 'THPT', 'Đi làm'],
                    clicks: ['ls-stage2-folder-card', 'ls-narrate-card'],
                    backIds: ['lsmt-back-btn']
                },
                {
                    title: 'Nêu quan điểm và tranh luận',
                    description: 'Chuẩn bị ý theo khung A.R.E.A, trình bày dài và bảo vệ quan điểm cá nhân.',
                    audiences: ['THPT', 'Đi làm', 'IELTS'],
                    clicks: ['ls-stage3-folder-card'],
                    backIds: ['ls-stage3-back-btn']
                }
            ]
        },
        reading: {
            tabId: 'tab-luyen-doc',
            gridId: 'rd-stage-folder-grid',
            icon: 'book',
            title: 'Luyện Đọc',
            english: 'Reading Path',
            description: 'Mỗi giai đoạn có bài đọc và câu hỏi chấm ngay trên thiết bị: từ câu ngắn đến suy luận, văn bản học thuật và tài liệu thực tế.',
            stages: [
                {
                    title: 'Từ và cấu trúc trong câu',
                    description: 'Nhận biết từ loại, cấu trúc cơ bản và ý nghĩa của câu ngắn.',
                    audiences: ['Mất gốc', 'THCS'],
                    custom: 'reading'
                },
                {
                    title: 'Đọc đoạn văn ngắn',
                    description: 'Tìm thông tin trực tiếp, nhân vật, thời gian, địa điểm và hành động chính.',
                    audiences: ['Mất gốc', 'THCS'],
                    custom: 'reading'
                },
                {
                    title: 'Ý chính và từ trong ngữ cảnh',
                    description: 'Tóm tắt nội dung, đoán nghĩa từ mới và phân biệt thông tin quan trọng.',
                    audiences: ['THCS', 'Thi vào 10', 'THPT'],
                    custom: 'reading'
                },
                {
                    title: 'Suy luận và phân tích',
                    description: 'Nhận ra thái độ, mục đích, quan hệ nguyên nhân – kết quả và hàm ý.',
                    audiences: ['Thi vào 10', 'THPT', 'IELTS'],
                    custom: 'reading'
                },
                {
                    title: 'Văn bản học thuật và thực tế',
                    description: 'Đọc bài dài, tài liệu công việc hoặc học thuật với câu hỏi tổng hợp.',
                    audiences: ['THPT', 'Đi làm', 'IELTS'],
                    custom: 'reading'
                }
            ]
        },
        writing: {
            tabId: 'tab-luyen-viet',
            gridId: 'wr-stage-folder-grid',
            icon: 'pen',
            title: 'Luyện Viết',
            english: 'Writing Workshop',
            description: 'Phát triển độc lập từ câu đúng, đoạn văn mạch lạc đến email, báo cáo dữ liệu và bài nghị luận học thuật.',
            stages: [
                {
                    title: 'Xây dựng câu đúng',
                    description: 'Viết câu hoàn chỉnh từ ý tiếng Việt và từ khóa bắt buộc, tránh dịch từng chữ.',
                    audiences: ['Mất gốc', 'THCS'],
                    clicks: ['wr1-folder-card'],
                    backIds: ['wr1-back-btn']
                },
                {
                    title: 'Liên kết câu thành đoạn',
                    description: 'Viết đoạn có câu chủ đề, ý hỗ trợ và từ nối; kiểm tra ngay bằng checklist.',
                    audiences: ['THCS', 'Thi vào 10', 'THPT'],
                    custom: 'writing'
                },
                {
                    title: 'Viết theo tình huống',
                    description: 'Viết email, lời nhắn và phản hồi đúng văn phong formal hoặc informal.',
                    audiences: ['THCS', 'THPT', 'Đi làm'],
                    clicks: ['wr2-folder-card'],
                    afterClick: '[data-wr2-sub="email"]',
                    backIds: ['wr2-back-btn']
                },
                {
                    title: 'Báo cáo và mô tả dữ liệu',
                    description: 'Chọn lọc số liệu, viết overview và mô tả xu hướng rõ ràng.',
                    audiences: ['THPT', 'Đi làm', 'IELTS'],
                    clicks: ['wr3-folder-card'],
                    afterClick: '[data-wr3-sub="t1"]',
                    backIds: ['wr3-back-btn']
                },
                {
                    title: 'Nghị luận và viết học thuật',
                    description: 'Lập luận theo bố cục, phát triển ý và hoàn thiện bài viết trong thời gian giới hạn.',
                    audiences: ['THPT', 'Đi làm', 'IELTS'],
                    clicks: ['wr3-folder-card'],
                    afterClick: '[data-wr3-sub="t2"]',
                    backIds: ['wr3-back-btn']
                }
            ]
        }
    };



    // Read listening data on demand: the curriculum and question bank are lazy-loaded
    // only after the learner opens the Listening tab.
    let listeningCurriculumLoadPromise = null;

    function getListeningCurriculum() {
        const curriculum = window.LDD_LISTENING_CURRICULUM;
        return curriculum && curriculum.tracks && typeof curriculum.tracks === 'object'
            ? curriculum
            : { tracks: {}, exercises: [] };
    }

    function isListeningCurriculumReady() {
        const current = getListeningCurriculum();
        const hasTracks = !!(current.tracks.foundation && current.tracks.thcs);
        const lazy = window.LDDLazy;
        const groupReady = !lazy || typeof lazy.isReady !== 'function' || lazy.isReady('luyen-nghe');
        return hasTracks && groupReady;
    }

    function ensureListeningCurriculumLoaded() {
        const current = getListeningCurriculum();
        if (isListeningCurriculumReady()) return Promise.resolve(current);
        if (!window.LDDLazy || typeof window.LDDLazy.load !== 'function') return Promise.resolve(current);

        if (!listeningCurriculumLoadPromise) {
            try {
                listeningCurriculumLoadPromise = Promise.resolve(window.LDDLazy.load('luyen-nghe'))
                    .then(() => getListeningCurriculum())
                    .catch(error => {
                        console.warn('[LDD Listening] curriculum load failed:', error);
                        return getListeningCurriculum();
                    })
                    .finally(() => { listeningCurriculumLoadPromise = null; });
            } catch (error) {
                console.warn('[LDD Listening] curriculum loader unavailable:', error);
                return Promise.resolve(getListeningCurriculum());
            }
        }
        return listeningCurriculumLoadPromise;
    }

    const PLACEMENT_TESTS = {
        listening: [],
        reading: [
            {
                stage: 1,
                type: 'choice',
                context: 'My sister walks to school every morning.',
                question: 'Which word tells us how often the action happens?',
                options: ['sister', 'walks', 'school', 'every morning'],
                answer: 3
            },
            {
                stage: 2,
                type: 'choice',
                context: 'The library is closed on Sundays. Students can return books through the box next to the main door.',
                question: 'What can students do on Sunday?',
                options: ['Borrow new books inside', 'Return books using the box', 'Meet the librarian', 'Use the reading room'],
                answer: 1
            },
            {
                stage: 3,
                type: 'choice',
                context: 'Linh used to check every new word while reading. Now she first reads the whole paragraph and tries to guess meaning from the surrounding sentences. She says she understands texts faster and remembers more vocabulary.',
                question: 'What change helped Linh read more effectively?',
                options: ['Reading only short texts', 'Looking up every word first', 'Using context before checking words', 'Memorising a dictionary'],
                answer: 2
            },
            {
                stage: 4,
                type: 'choice',
                context: 'The school introduced a phone-free study room. Students were not forced to use it, but the room quickly became popular, especially before exams. Many said they completed the same amount of work in less time there.',
                question: 'What can reasonably be inferred?',
                options: ['Students were punished for using phones', 'Fewer distractions may have improved concentration', 'The room was only for teachers', 'Exams became easier'],
                answer: 1
            },
            {
                stage: 5,
                type: 'choice',
                context: 'A policy can be popular in the short term yet create costs that appear much later. For that reason, evaluating public decisions only by their immediate effects may reward actions whose disadvantages are merely delayed.',
                question: 'Which statement best captures the author\'s argument?',
                options: ['Immediate effects are always the most important', 'Popular policies have no disadvantages', 'Long-term effects should be considered in evaluation', 'Public decisions should never change'],
                answer: 2
            }
        ],
        writing: [
            {
                stage: 1,
                type: 'choice',
                question: 'Choose the best complete sentence.',
                options: ['Because I was tired.', 'My brother play football every day.', 'I finished my homework before dinner.', 'Went to school at seven.'],
                answer: 2
            },
            {
                stage: 2,
                type: 'choice',
                context: 'I enjoy studying English. ___, I practise for fifteen minutes every evening.',
                question: 'Which connector fits best?',
                options: ['For example', 'However', 'Unless', 'Although'],
                answer: 0
            },
            {
                stage: 3,
                type: 'choice',
                question: 'Which sentence is most appropriate in a polite email to a teacher?',
                options: ['Send me the file now.', 'Hey, I want that document.', 'Could you please send me the document when you have time?', 'You forgot my document.'],
                answer: 2
            },
            {
                stage: 4,
                type: 'choice',
                context: '2019: 42% · 2020: 48% · 2021: 61% · 2022: 60%',
                question: 'Which sentence describes the data most accurately?',
                options: ['The figure fell every year.', 'The figure rose overall, with a slight fall at the end.', 'The figure stayed unchanged.', 'The figure doubled in 2020.'],
                answer: 1
            },
            {
                stage: 5,
                type: 'choice',
                question: 'Which is the strongest thesis sentence for an argumentative paragraph?',
                options: [
                    'Public transport is a topic that many people talk about.',
                    'There are buses in many cities.',
                    'Governments should invest more in reliable public transport because it can reduce congestion and widen access to jobs and education.',
                    'I like public transport sometimes.'
                ],
                answer: 2
            }
        ],
        speaking: [
            {
                stage: 1,
                type: 'speaking',
                question: 'Đọc câu này bằng tiếng Anh:',
                target: 'I go to school by bike every day.',
                display: 'I go to school by bike every day.',
                minWords: 7
            },
            {
                stage: 2,
                type: 'speaking',
                question: 'Trả lời bằng tiếng Anh: What do you usually do after school?',
                display: 'Nói ít nhất 1 câu hoàn chỉnh.',
                minWords: 5
            },
            {
                stage: 3,
                type: 'speaking',
                question: 'Describe one school activity you enjoy and say why.',
                display: 'Nói khoảng 2 câu.',
                minWords: 10
            },
            {
                stage: 4,
                type: 'speaking',
                question: 'Tell a short story about a problem you had and how you solved it.',
                display: 'Nói khoảng 3 câu có trình tự.',
                minWords: 18
            },
            {
                stage: 5,
                type: 'speaking',
                question: 'Do you think students should be allowed to use phones in class? Give your opinion and support it.',
                display: 'Nêu quan điểm + ít nhất 1 lý do.',
                minWords: 25
            }
        ]
    };

    const READING_TRACKS = {
        school: [
            {
                title: 'A school morning',
                passage: 'Minh gets up at six o’clock every school day. He eats breakfast with his family and rides his bike to school. His first lesson starts at seven fifteen. Minh likes English because he enjoys learning new words and speaking with his classmates.',
                questions: [
                    ['What time does Minh get up?', ['At 5:00', 'At 6:00', 'At 6:30', 'At 7:15'], 1],
                    ['How does he go to school?', ['By bus', 'On foot', 'By bike', 'By car'], 2],
                    ['The word “enjoys” is a…', ['noun', 'verb', 'adjective', 'adverb'], 1],
                    ['Why does Minh like English?', ['It starts early', 'He likes new words and speaking', 'His family studies it', 'He has no homework'], 1]
                ]
            },
            {
                title: 'The new reading club',
                passage: 'Lan joined her school’s reading club last month. The members meet in the library every Thursday afternoon. They read short stories, share their favourite parts, and recommend books to one another. Lan was quiet during her first meeting, but she now enjoys explaining why she likes a story.',
                questions: [
                    ['When does the club meet?', ['Monday morning', 'Thursday afternoon', 'Friday evening', 'Every weekend'], 1],
                    ['Where do the members meet?', ['In a classroom', 'At Lan’s home', 'In the library', 'In the school yard'], 2],
                    ['What changed about Lan?', ['She stopped reading', 'She became more willing to share', 'She left the club', 'She writes every story'], 1],
                    ['Which title best matches the passage?', ['A difficult exam', 'Lan’s reading club', 'A closed library', 'Thursday sports'], 1]
                ]
            },
            {
                title: 'Reducing plastic at school',
                passage: 'Students at Green Hill School noticed that hundreds of plastic cups were thrown away each week. They started bringing reusable bottles and placed water stations in two school buildings. After one month, the number of plastic cups in the rubbish bins fell sharply. The campaign also encouraged several nearby shops to offer discounts to customers who brought their own cups.',
                questions: [
                    ['What problem did students notice?', ['Too few shops', 'Too much plastic waste', 'Dirty water stations', 'Expensive bottles'], 1],
                    ['What does “reusable” most nearly mean?', ['Able to be used again', 'Easy to throw away', 'Made only at school', 'Full of water'], 0],
                    ['What happened after one month?', ['Plastic waste increased', 'The campaign ended', 'Fewer plastic cups were discarded', 'All shops closed'], 2],
                    ['What is the main idea?', ['Students reduced plastic through practical changes', 'Shops sold more plastic cups', 'The school built new classrooms', 'Customers stopped drinking water'], 0]
                ]
            },
            {
                title: 'Homework and independent learning',
                passage: 'Some students believe homework simply repeats what they have already done in class. However, well-designed homework can serve a different purpose. It gives learners time to apply a new idea without immediate help and to identify the parts they still find confusing. The amount of work matters: a focused twenty-minute task may produce better learning than an unfocused assignment that takes two hours. Therefore, schools should consider quality and purpose rather than quantity alone.',
                questions: [
                    ['What does useful homework help learners identify?', ['Their classmates’ scores', 'Parts they still do not understand', 'The longest assignment', 'The teacher’s schedule'], 1],
                    ['Why does the writer mention twenty minutes?', ['To show that shorter focused work can be effective', 'To ban longer lessons', 'To describe an exam', 'To compare two schools'], 0],
                    ['What is the writer’s attitude?', ['All homework is harmful', 'Homework quality matters more than volume', 'Students need two hours daily', 'Homework should repeat classwork'], 1],
                    ['“Therefore” introduces a…', ['contrast', 'conclusion', 'definition', 'question'], 1]
                ]
            },
            {
                title: 'Why cities need quiet green spaces',
                passage: 'Urban parks are often valued for their trees, sports areas and appearance, but their quieter role may be equally important. Researchers have found that brief contact with natural surroundings can reduce mental fatigue and help people recover their attention after demanding tasks. The benefit does not require a large forest; a small neighbourhood garden can also provide a useful pause from traffic and screens. Yet access is uneven. In many crowded districts, residents have fewer safe green areas within walking distance. City planners therefore need to treat small public gardens as essential infrastructure rather than decoration.',
                questions: [
                    ['What less obvious benefit of parks is emphasized?', ['Higher house prices', 'Recovery from mental fatigue', 'More parking space', 'Faster traffic'], 1],
                    ['What can be inferred about small gardens?', ['They are useless without sports areas', 'They can provide meaningful benefits', 'They must replace forests', 'They are only decorative'], 1],
                    ['What inequality does the writer identify?', ['Different access to nearby green space', 'Unequal screen sizes', 'Different tree colours', 'Unequal sports rules'], 0],
                    ['What is the writer’s main recommendation?', ['Remove neighbourhood gardens', 'Build only very large forests', 'Treat green space as necessary city infrastructure', 'Move residents away from cities'], 2]
                ]
            }
        ],
        exam: [
            {
                title: 'Learning a new language',
                passage: 'Learning a language requires regular practice. A student who studies for fifteen minutes every day often remembers more than someone who studies for several hours only once a week. Short, repeated practice helps the brain strengthen new connections and makes useful words easier to recall.',
                questions: [
                    ['What does the passage recommend?', ['One long session a week', 'Regular short practice', 'Learning without review', 'Avoiding new words'], 1],
                    ['The word “regular” is a…', ['noun', 'verb', 'adjective', 'adverb'], 2],
                    ['What becomes easier to recall?', ['Useful words', 'Long exams', 'School rules', 'Study hours'], 0],
                    ['Which statement is true?', ['Repetition can strengthen learning', 'Daily study always takes hours', 'The brain avoids connections', 'Weekly study is always best'], 0]
                ]
            },
            {
                title: 'A community book exchange',
                passage: 'A group of teenagers created a free book exchange in an unused bus shelter. Residents could take a book and leave another one in its place. At first, the group worried that the books might disappear. Instead, local people donated shelves, repaired damaged covers and visited the exchange regularly. The shelter soon became a small meeting point for the neighbourhood.',
                questions: [
                    ['Where was the exchange created?', ['In a bus shelter', 'Inside a school', 'At a bookshop', 'In a station office'], 0],
                    ['What did the teenagers initially worry about?', ['The shelves were too strong', 'The books might disappear', 'Nobody could read', 'The bus would stop'], 1],
                    ['How did residents respond?', ['They removed the books', 'They supported and used the exchange', 'They built a new bus', 'They closed the shelter'], 1],
                    ['What did the place eventually become?', ['A private library', 'A neighbourhood meeting point', 'A classroom', 'A repair shop'], 1]
                ]
            },
            {
                title: 'The value of productive mistakes',
                passage: 'Mistakes are often treated as evidence that learning has failed. In fact, an error can reveal the exact point at which a learner’s understanding breaks down. When students compare their first answer with a correct explanation, they are more likely to notice the missing rule and remember it. This benefit depends on receiving clear feedback; repeating an error without reflection does not automatically produce improvement.',
                questions: [
                    ['What can an error reveal?', ['A learner’s exact difficulty', 'The final exam date', 'A perfect method', 'The teacher’s opinion'], 0],
                    ['Why is comparison useful?', ['It hides the rule', 'It helps learners notice what was missing', 'It prevents all future errors', 'It removes feedback'], 1],
                    ['What does “This benefit” refer to?', ['Remembering through explained mistakes', 'Taking a final exam', 'Repeating every error', 'Avoiding comparison'], 0],
                    ['Which condition is necessary?', ['Clear feedback and reflection', 'More homework only', 'No correction', 'Faster guessing'], 0]
                ]
            },
            {
                title: 'Digital tools and concentration',
                passage: 'Digital tools can make information easier to find, yet constant notifications divide attention into short fragments. Each interruption may last only a few seconds, but returning to a demanding task requires additional mental effort. Turning off unnecessary alerts does not reject technology; it changes the environment so that technology serves the learner’s goal. The strongest strategy is often not greater self-control, but fewer avoidable interruptions.',
                questions: [
                    ['What is the main problem discussed?', ['Slow internet', 'Fragmented attention', 'Missing information', 'Old devices'], 1],
                    ['Why are short interruptions costly?', ['Devices become heavier', 'Returning to the task takes effort', 'Alerts delete information', 'Learners forget their passwords'], 1],
                    ['What does the author imply about self-control?', ['It is always sufficient', 'It can be supported by changing the environment', 'It should replace technology', 'It creates notifications'], 1],
                    ['What is the central recommendation?', ['Use more applications', 'Keep every alert on', 'Reduce avoidable interruptions', 'Stop studying digitally'], 2]
                ]
            },
            {
                title: 'Public transport and induced demand',
                passage: 'Adding road capacity appears to offer a direct solution to congestion. However, wider roads can encourage people to make trips they previously avoided or to move farther from their workplaces. Over time, the additional traffic may consume much of the new capacity, a pattern known as induced demand. This does not mean that roads should never be improved, but it suggests that expansion alone is unlikely to provide a lasting solution. Reliable public transport, safe walking routes and land-use planning must form part of the same strategy.',
                questions: [
                    ['What is “induced demand”?', ['Traffic created partly by added road capacity', 'Demand for safer footpaths only', 'A reduction in travel', 'A public transport discount'], 0],
                    ['Why may wider roads fail to solve congestion?', ['They always close workplaces', 'New traffic can fill the extra space', 'They prevent long trips', 'They reduce road capacity'], 1],
                    ['What qualification does the writer make?', ['Roads should never change', 'Road improvement can still have a role', 'Public transport is unnecessary', 'Land use cannot be planned'], 1],
                    ['What approach does the writer support?', ['Road expansion alone', 'A combined transport and planning strategy', 'Removing walking routes', 'Moving all workplaces'], 1]
                ]
            }
        ],
        work: [
            {
                title: 'A short workplace message',
                passage: 'Hi Mai, the client meeting has moved from 2 p.m. to 3:30 p.m. Please send me the revised slides before lunch so I can check the figures. Thanks, Nam.',
                questions: [
                    ['What changed?', ['The client', 'The meeting time', 'The lunch menu', 'The figures'], 1],
                    ['When are the slides needed?', ['Before lunch', 'At 2 p.m.', 'Tomorrow', 'After the meeting'], 0],
                    ['The word “revised” is closest to…', ['updated', 'deleted', 'printed', 'hidden'], 0],
                    ['Why does Nam need the slides?', ['To book lunch', 'To check the figures', 'To cancel the meeting', 'To meet Mai'], 1]
                ]
            },
            {
                title: 'Office access notice',
                passage: 'From Monday, employees entering the building after 7 p.m. must use the east entrance and scan their staff card. Visitors are not permitted after this time unless their host has registered them with reception before 5 p.m. The underground car park will remain open as usual.',
                questions: [
                    ['Which entrance must late employees use?', ['North', 'South', 'East', 'Main'], 2],
                    ['What must employees scan?', ['A visitor form', 'Their staff card', 'A parking ticket', 'A phone'], 1],
                    ['How can a late visitor enter?', ['By using the car park', 'If the host registers them in advance', 'By arriving without a host', 'Visitors cannot ever enter'], 1],
                    ['What remains unchanged?', ['Reception hours', 'The east entrance', 'The car park opening', 'Visitor rules'], 2]
                ]
            },
            {
                title: 'A project update',
                passage: 'The website redesign remains on schedule, although the testing phase will begin two days later than planned. The design team completed the new checkout screens early, giving the developers extra time to resolve a payment error. Because that issue affected only the test environment, the launch date has not changed. The project manager will review progress again on Friday.',
                questions: [
                    ['What will start later?', ['The launch', 'The design phase', 'The testing phase', 'The Friday review'], 2],
                    ['Why did developers receive extra time?', ['Testing was cancelled', 'Design work finished early', 'The client changed', 'The launch moved'], 1],
                    ['Why is the launch date unchanged?', ['The error affected only testing', 'The error was ignored', 'Payment is unnecessary', 'Friday was cancelled'], 0],
                    ['What is the main purpose of the passage?', ['To advertise a website', 'To summarize project status', 'To explain a new payment method', 'To recruit designers'], 1]
                ]
            },
            {
                title: 'A flexible-working proposal',
                passage: 'The proposal recommends allowing employees to work remotely for up to two days per week. Supporters argue that the policy could reduce commuting time and improve retention. Managers, however, are concerned that new staff may receive less informal guidance. The report therefore suggests pairing remote work with fixed team days and scheduled mentoring. Rather than presenting flexibility as an automatic benefit, it treats successful implementation as a management task.',
                questions: [
                    ['What benefit do supporters mention?', ['Longer commutes', 'Better retention', 'Fewer managers', 'No mentoring'], 1],
                    ['What concerns managers?', ['New staff may receive less informal help', 'The office is too large', 'Employees want fixed hours', 'Commuting is too short'], 0],
                    ['What compromise is proposed?', ['Fully remote work', 'Fixed team days and mentoring', 'No flexible work', 'Hiring fewer people'], 1],
                    ['What is the writer’s main point?', ['Flexibility needs active management', 'Remote work always succeeds', 'Mentoring is unnecessary', 'Retention cannot improve'], 0]
                ]
            },
            {
                title: 'Service agreement extract',
                passage: 'The Supplier shall deliver the monthly report within five business days after the end of each calendar month. The Client must notify the Supplier of any material error within ten business days of receipt. If no notice is received during that period, the report will be treated as accepted. Either party may terminate the agreement by giving thirty days’ written notice, but fees already due remain payable.',
                questions: [
                    ['Who must deliver the monthly report?', ['The Client', 'The Supplier', 'Either party', 'A third party'], 1],
                    ['How long does the Client have to report a material error?', ['Five calendar days', 'Ten business days', 'Thirty days', 'One month'], 1],
                    ['What happens if the Client sends no notice?', ['The agreement ends', 'The report is treated as accepted', 'All fees are cancelled', 'A new report is automatic'], 1],
                    ['What remains payable after termination?', ['Future optional services', 'Fees already due', 'No fees', 'Only delivery costs'], 1]
                ]
            }
        ]
    };

    const WRITING_TASKS = {
        foundation: {
            title: 'My daily routine',
            brief: 'Write one paragraph about your normal day. Begin with a topic sentence, add at least three activities, and finish with one concluding sentence.',
            prompts: ['usually', 'after that', 'because', 'finally'],
            keywords: ['day', 'morning', 'school', 'work', 'usually'],
            minWords: 45,
            minSentences: 4
        },
        thcs: {
            title: 'A school activity I enjoy',
            brief: 'Write one paragraph about a school subject, club or activity that you enjoy. Explain what it is, what you do and why it is useful or interesting.',
            prompts: ['first', 'also', 'because', 'for example', 'therefore'],
            keywords: ['school', 'club', 'subject', 'activity', 'student'],
            minWords: 60,
            minSentences: 5
        },
        exam10: {
            title: 'Benefits of learning English',
            brief: 'Write a paragraph explaining at least two benefits of learning English for teenagers. Include a clear topic sentence and a concluding sentence.',
            prompts: ['firstly', 'moreover', 'for example', 'as a result', 'in conclusion'],
            keywords: ['english', 'learn', 'student', 'communication', 'future'],
            minWords: 80,
            minSentences: 5
        },
        thpt: {
            title: 'Using social media responsibly',
            brief: 'Write a balanced paragraph about how high-school students can use social media responsibly. Give practical advice and explain why it matters.',
            prompts: ['although', 'however', 'for instance', 'therefore', 'overall'],
            keywords: ['social media', 'students', 'online', 'information', 'responsible'],
            minWords: 90,
            minSentences: 6
        },
        work: {
            title: 'A better way to work',
            brief: 'Write a professional paragraph proposing one practical improvement for your workplace. Explain the current problem, your solution and the expected benefit.',
            prompts: ['currently', 'however', 'I suggest', 'as a result', 'therefore'],
            keywords: ['work', 'team', 'company', 'employee', 'improve'],
            minWords: 100,
            minSentences: 6
        },
        ielts: {
            title: 'Public transport in modern cities',
            brief: 'Write one academic body paragraph explaining why governments should or should not invest more in public transport. Develop one main idea with a reason and an example.',
            prompts: ['one reason is that', 'furthermore', 'for example', 'consequently', 'therefore'],
            keywords: ['public transport', 'government', 'city', 'people', 'traffic'],
            minWords: 110,
            minSentences: 6
        }
    };

    let placementSkill = null;
    let placementIndex = 0;
    let placementAnswers = [];
    let placementModal = null;
    let placementRecognition = null;
    const hubs = {};
    const labs = {};

    function ready(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
        else fn();
    }

    function iconSvg(name) {
        const icons = {
            headphones: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14a2 2 0 0 1 2-2h1v7H6a2 2 0 0 1-2-2zM20 14a2 2 0 0 0-2-2h-1v7h1a2 2 0 0 0 2-2z"/></svg>',
            microphone: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="3" width="8" height="12" rx="4"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/></svg>',
            book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A3.5 3.5 0 0 1 7.5 2H11v17H7.5A3.5 3.5 0 0 0 4 22zM20 5.5A3.5 3.5 0 0 0 16.5 2H13v17h3.5A3.5 3.5 0 0 1 20 22z"/></svg>',
            pen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 20 4.2-1 10.7-10.7a2.1 2.1 0 0 0-3-3L5.2 16zM14.5 6.7l3 3M4 20h5"/></svg>',
            compass: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.1 4.9-4.9 2.1 2.1-4.9z"/></svg>',
            play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7z"/></svg>',
            check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>'
        };
        return icons[name] || icons.compass;
    }

    function readUserId() {
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i) || '';
                if (!/^sb-.+-auth-token$/.test(key)) continue;
                const value = JSON.parse(localStorage.getItem(key) || 'null');
                const token = value && (value.access_token ||
                    (value.currentSession && value.currentSession.access_token) ||
                    (Array.isArray(value) && value[0] && value[0].access_token));
                if (!token) continue;
                let part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
                while (part.length % 4) part += '=';
                const id = (JSON.parse(atob(part)) || {}).sub;
                if (id) return id;
            }
        } catch (error) {
            // Local progress can still use the anonymous fallback.
        }
        return 'device';
    }

    function defaultSkillState() {
        return { audience: 'thcs', recommended: 2, current: 0, completed: [], assessed: false, weakStages: [], assessmentScore: null };
    }

    function loadState() {
        const fallback = { skills: {} };
        try {
            const parsed = JSON.parse(localStorage.getItem(STORAGE_PREFIX + readUserId()) || 'null');
            if (parsed && parsed.skills) return parsed;
        } catch (error) {
            // Ignore corrupt or blocked storage.
        }
        return fallback;
    }

    let appState = loadState();

    function getSkillState(skill) {
        if (!appState.skills) appState.skills = {};
        if (!appState.skills[skill]) appState.skills[skill] = defaultSkillState();
        const state = appState.skills[skill];
        if (!AUDIENCES.some(item => item.id === state.audience)) state.audience = 'thcs';
        if (!Array.isArray(state.completed)) state.completed = [];
        state.completed = state.completed.map(Number).filter(n => n >= 1 && n <= 5);
        if (!Array.isArray(state.weakStages)) state.weakStages = [];
        state.weakStages = state.weakStages.map(Number).filter(n => n >= 1 && n <= 5);
        if (state.assessmentScore !== null && state.assessmentScore !== undefined) state.assessmentScore = Math.min(100, Math.max(0, Number(state.assessmentScore) || 0));
        state.recommended = Math.min(5, Math.max(1, Number(state.recommended) || 1));
        state.current = Math.min(5, Math.max(0, Number(state.current) || 0));
        return state;
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_PREFIX + readUserId(), JSON.stringify(appState));
        } catch (error) {
            // The roadmap remains usable even without persistence.
        }
    }

    function audienceLabel(id) {
        const item = AUDIENCES.find(audience => audience.id === id);
        return item ? item.label : 'THCS';
    }

    function audienceDefaultStage(id) {
        const item = AUDIENCES.find(audience => audience.id === id);
        return item ? item.start : 1;
    }

    function buildHub(skill) {
        const config = SKILLS[skill];
        const tab = document.getElementById(config.tabId);
        const nativeGrid = document.getElementById(config.gridId);
        if (!tab || !nativeGrid) return;

        tab.classList.add('ldd-roadmap-enabled');
        nativeGrid.classList.add('ldd-skill-native-grid');

        const hub = document.createElement('section');
        hub.className = 'ldd-skill-roadmap';
        hub.dataset.skill = skill;
        nativeGrid.parentNode.insertBefore(hub, nativeGrid);
        hubs[skill] = hub;
        renderHub(skill);
        bindLegacyBackButtons(skill);
    }

    function placementButtonHtml(state) {
        return '<button type="button" class="ldd-roadmap-btn ldd-skill-placement" data-roadmap-assess>' + iconSvg('compass') + '<span>' + (state.assessed ? 'Kiểm tra lại đầu vào' : 'Kiểm tra đầu vào') + '</span></button>';
    }

    // Original LDD mini-lessons. Additional practice only, separate from assessed progress.
    // Skill categories and levels: https://learnenglish.britishcouncil.org/free-resources
    const miniLessons = {
        foundation: [
            'My name is Kim. I live in Hue. On Sundays I visit my aunt.',
            'Kim lives in…', ['Hanoi','Hue','Da Nang'], 1,
            'Kim nói “I live in Hue”.',
            'Giới thiệu tên, nơi ở và một việc bạn làm vào Chủ nhật.',
            'Viết ba câu về một người bạn, dùng lives và một hoạt động cuối tuần.',
            'My friend An lives in Hue. She likes music. She plays the piano on Sundays.'
        ],
        thcs: [
            'Our class usually meets in the school garden on Friday. This week it will rain, so we will meet in the library on Thursday instead.',
            'Where and when will the class meet this week?', ['Garden, Friday','Library, Friday','Library, Thursday'], 2,
            '“Usually” chỉ lịch thường lệ. Sau “so” là địa điểm và ngày mới.',
            'Thông báo lịch mới cho bạn cùng lớp và giải thích nguyên nhân.',
            'Nhắn bạn về lịch cũ, lịch mới và lý do thay đổi trong 3 câu.',
            'We usually meet in the garden on Friday. Rain is expected this week. Please come to the library on Thursday instead.'
        ],
        exam10: [
            'Although the new bus route is longer, Lan gets to school earlier because she no longer has to change buses. She spends the extra ten minutes reviewing vocabulary.',
            'Why does Lan arrive earlier?', ['She takes a direct bus.','The route is shorter.','She leaves ten minutes earlier.'], 0,
            '“No longer has to change buses” nghĩa là không còn phải chuyển xe.',
            'So sánh hai tuyến xe. Dùng although và because để giải thích lựa chọn.',
            'Viết lại câu đầu với Despite, giữ nguyên ý và nguyên nhân.',
            'Despite the longer route, Lan gets to school earlier because she no longer needs to change buses.'
        ],
        thpt: [
            'Students who joined a voluntary reading club scored higher on a vocabulary test. However, most members had already been reading regularly before the club opened.',
            'Which conclusion is justified?', ['The club caused the improvement.','Prior reading habits may explain the gap.','All students improved.'], 1,
            'Thói quen đọc đã tồn tại trước khi có câu lạc bộ. Chưa thể suy ra quan hệ nhân quả.',
            'Trong 45 giây, giải thích kết quả và nêu một cách kiểm tra giả thuyết.',
            'Viết hai câu nêu kết quả và hạn chế, nối ý bằng However.',
            'Club members scored higher on the test. However, their earlier reading habits may account for this difference.'
        ],
        work: [
            'The client has moved the call from three to five. Please send the revised quote by four so I can check it before the call. The invoice can wait until tomorrow.',
            'What must be ready by four?', ['The invoice','The call notes','The revised quote'], 2,
            '“By four” là hạn gửi báo giá. Cuộc gọi bắt đầu lúc năm giờ.',
            'Xác nhận lại giờ họp, hạn báo giá và việc được phép để sang ngày mai.',
            'Soạn email ngắn xác nhận hai mốc giờ và hẹn gửi hóa đơn.',
            'Hi Jo, I’ll send the revised quote by four for your review before the five o’clock call. I’ll send the invoice tomorrow. Best, An'
        ],
        ielts: [
            'After a city introduced free weekend buses, passenger numbers rose by a third. Traffic counts, however, hardly changed. A survey suggested that most new passengers had previously walked or cycled.',
            'What best explains the stable traffic counts?', ['Few new riders switched from cars.','Fares increased.','The city added more roads.'], 0,
            'Phần lớn hành khách mới trước đó đi bộ hoặc đi xe đạp, nên số ô tô có thể ít thay đổi.',
            'Trong một phút, đánh giá chính sách, dẫn một số liệu và đề xuất thêm một chỉ số để đo hiệu quả.',
            'Viết đoạn tóm tắt 35–50 từ, tách số liệu quan sát được khỏi cách giải thích có thể có.',
            'Weekend bus use rose by a third after fares were removed, but traffic levels remained almost unchanged. One possible explanation is that most additional passengers had previously travelled on foot or by bicycle rather than by car.'
        ]
    };

    const extraUnits = {
        foundation: [
            ["Hỏi đường", "The café is next to the bank. My office is across from the café. I walk there every morning.", "What is next to the bank?", ["A school", "The café", "The office"], 1, "Next to chỉ vị trí ngay bên cạnh.", "Chỉ đường đến nơi làm việc bằng next to và across from.", "Tả vị trí hai địa điểm gần nhà bằng ba câu.", "There is a bank near my house. A shop is next to it. The park is across from the shop."],
            ["Mua hàng", "A bag of rice is six dollars. I have ten dollars. I buy the rice and keep the change.", "How much money is left?", ["Four dollars", "Six dollars", "Ten dollars"], 0, "Tiền thừa là mười trừ sáu, bằng bốn.", "Hỏi giá và xác nhận số tiền trả lại.", "Viết hai câu nêu giá và số tiền còn lại.", "The rice costs six dollars. I have four dollars left."],
            ["Hẹn giờ", "I finish work at five. I get home at six and have dinner at seven. Can you call me after dinner?", "When is a good time to call?", ["At five", "At six", "At eight"], 2, "After dinner là sau bữa tối lúc bảy giờ.", "Kể hai hoạt động buổi tối và đề xuất một giờ gọi.", "Nhắn một người bạn hẹn giờ gọi và nêu lý do.", "Can you call me at eight? I have dinner at seven."],
            ["Đổi kế hoạch", "I usually go to the park by bus. Today the park is closed, so I am reading a book at home.", "Why is the speaker at home?", ["The park is closed.", "The bus is late.", "It is raining."], 0, "Từ so nối nguyên nhân công viên đóng cửa với kết quả ở nhà.", "Kể thói quen và việc đang làm hôm nay.", "Viết hai câu phân biệt usually và today.", "I usually walk to school. Today I am taking the bus."]
        ],
        thcs: [
            ["Thói quen xanh", "Our school used to give out plastic cups at lunch. Now students bring their own bottles. The school has installed two water stations near the canteen.", "What do students bring now?", ["Lunch boxes", "Plastic cups", "Their own bottles"], 2, "Their own bottles là chai nước cá nhân.", "So sánh trước và sau thay đổi bằng used to và now.", "Viết thông báo ba câu khuyến khích mang chai cá nhân.", "Please bring a bottle to school. You can fill it near the canteen. This helps us use fewer plastic cups."],
            ["Kể chuyện", "On the way to the museum, Minh noticed that his ticket was missing. He checked his bag twice before his sister found it in the pocket of his jacket.", "Where was the ticket?", ["In his jacket", "In his bag", "At the museum"], 0, "Em gái tìm thấy vé trong túi áo khoác.", "Kể lại sự việc theo thứ tự bằng first, then, finally.", "Dùng quá khứ đơn kể một lần tìm lại đồ thất lạc.", "Yesterday I lost my key. I looked in my schoolbag. Finally, my brother found it under my chair."],
            ["Lời khuyên", "Mai wants to join the music club, but it meets at the same time as her swimming class. The swimming coach says she can train on Saturday instead.", "How could Mai do both activities?", ["Leave the music club", "Swim on Saturday", "Stop swimming"], 1, "Instead cho biết lịch bơi thay thế.", "Đề xuất giải pháp với could và giải thích lợi ích.", "Viết lời khuyên cho Mai, dùng should và because.", "You should ask to swim on Saturday because the times clash. Then you can join the music club too."],
            ["Dự án nhóm", "Each team will interview a local artist and make a poster. The interviews must be finished by Friday, but teams have another week to complete their posters.", "What must be done by Friday?", ["The posters", "The exhibition", "The interviews"], 2, "Another week là một tuần thêm dành cho áp phích.", "Phân chia hai nhiệm vụ và xác nhận thời hạn với bạn.", "Viết tin nhắn ba câu phân công hai việc cho nhóm.", "Can you interview the artist by Friday? I will collect the photos. We can finish our poster next week."]
        ],
        exam10: [
            ["Mệnh đề quan hệ", "The library has opened a quiet room for students who need to revise. Unlike the main hall, this room does not allow group discussions.", "Who is the room intended for?", ["Visitors attending talks", "Students studying alone", "Groups rehearsing plays"], 1, "Quiet room và lệnh cấm thảo luận gợi ý học cá nhân.", "Giới thiệu một nơi phù hợp để ôn thi và giải thích bằng who hoặc which.", "Gộp hai ý: The room is quiet. It opened yesterday. Dùng which.", "The room which opened yesterday is quiet."],
            ["Điều kiện", "The science fair will be held outdoors unless strong winds are forecast. In that case, visitors should go straight to the sports hall.", "When will the venue change?", ["When strong winds are forecast", "When visitors arrive early", "When it gets warmer"], 0, "Unless mang nghĩa trừ khi. Dự báo gió mạnh làm đổi địa điểm.", "Thông báo hai phương án tùy thời tiết.", "Dùng if và phủ định để viết lại câu đầu.", "If strong winds are not forecast, the science fair will be held outdoors."],
            ["Câu tường thuật", "On Monday, the teacher told us that the practice test had been moved to Wednesday. She also asked us to bring pencils instead of pens.", "Which statement is true?", ["The test was on Monday.", "We need pens.", "We should take pencils on Wednesday."], 2, "Monday là ngày thông báo, Wednesday là ngày thi.", "Kể lại hai lời dặn của giáo viên bằng told và asked.", "Tường thuật câu Please bring pencils, dùng asked us.", "The teacher asked us to bring pencils."],
            ["Suy luận", "When the results appeared, Phong quietly put his phone away. A minute later, he called his mother and asked whether they could celebrate that evening.", "What can we reasonably infer?", ["His phone was broken.", "He was pleased with the results.", "He had missed the exam."], 1, "Đề nghị ăn mừng là căn cứ cho suy luận, không cho biết điểm cụ thể.", "Bảo vệ suy luận bằng hai chi tiết và nêu một điều chưa biết.", "Viết hai câu với probably và because, tránh tự thêm số điểm.", "Phong was probably happy because he wanted to celebrate. We do not know his exact score."]
        ],
        thpt: [
            ["Đại từ quy chiếu", "Some schools lend tablets to pupils who lack computers at home. This initiative reduces one barrier to online learning, but it cannot guarantee a reliable internet connection.", "What does this initiative refer to?", ["Lending tablets", "Buying internet plans", "Teaching computer repair"], 0, "This initiative chỉ chương trình cho mượn máy tính bảng.", "Nêu một lợi ích và một giới hạn của chương trình.", "Viết lại hai ý thành một câu phức bắt đầu bằng Although.", "Although lending tablets improves access to devices, it does not guarantee reliable internet access."],
            ["Quan điểm tác giả", "A shorter school week may cut transport costs. Yet longer school days could leave younger pupils exhausted. A small trial would tell us more than another round of speculation.", "Which policy does the author favour?", ["Immediate adoption", "A limited experiment", "Permanent rejection"], 1, "A small trial thể hiện sự ủng hộ thử nghiệm giới hạn.", "Tóm tắt hai mặt của đề xuất và nêu lập trường cá nhân.", "Đưa ra khuyến nghị thận trọng bằng may và should.", "A shorter week may save money. Schools should test the timetable with one group before making a permanent change."],
            ["Dữ liệu và mẫu", "A survey found that nine in ten respondents wanted longer opening hours at the gym. The questionnaire was available only to people attending evening fitness classes.", "What limits the conclusion?", ["The questions were online.", "Nobody used the gym.", "The sample excluded other users."], 2, "Chỉ nhóm học buổi tối được hỏi, nên mẫu chưa bao quát người dùng.", "Giải thích một nguồn thiên lệch và cách giảm nó.", "Viết hai câu đánh giá mẫu và đề xuất cách lấy mẫu khác.", "The survey represents evening participants only. The gym could invite a random sample of members from all time slots."],
            ["Tổng hợp quan điểm", "One researcher argues that handwritten notes encourage students to summarise. Another points out that a laptop allows faster recording. Both agree that reviewing notes matters more than the device.", "What do both researchers value most?", ["Reviewing notes", "Writing faster", "Using paper"], 0, "Both agree đánh dấu luận điểm chung.", "So sánh hai cách ghi chép rồi nói cách bạn ôn lại.", "Tóm tắt hai quan điểm và điểm chung trong 30–45 từ.", "Handwriting may encourage learners to summarise ideas, whereas laptops can make recording information faster. Despite these differences, both researchers consider reviewing the material more important than choosing a particular device."]
        ],
        work: [
            ["Xác nhận đơn", "We ordered sixty blue folders, but the delivery contained sixteen. Please confirm when the remaining folders will arrive. We need the full order for training on Friday.", "How many folders are missing?", ["Sixteen", "Forty-four", "Sixty"], 1, "Sixty là 60, sixteen là 16. Còn thiếu 44.", "Gọi cho nhà cung cấp và xác nhận hai con số dễ nhầm.", "Soạn email nêu chênh lệch và yêu cầu ngày giao bù.", "We received sixteen of the sixty folders ordered. Could you confirm when the remaining forty-four will arrive? We need them for Friday’s training."],
            ["Bàn giao", "The client approved the layout but asked us to replace the cover photo. I have sent the new image to design. Please check the proof before it goes to print.", "What should the colleague do next?", ["Approve the budget", "Send another image", "Check the proof"], 2, "Check the proof là kiểm tra bản in thử.", "Bàn giao theo ba ý đã xong, đang xử lý, cần làm tiếp.", "Viết ghi chú bàn giao ba câu, có hành động cụ thể.", "The layout is approved. Design has the replacement photo. Please review the proof before printing."],
            ["Xử lý phàn nàn", "The guest reported that her room was noisy. We offered another room immediately, but she preferred to stay and requested a late checkout instead.", "What did the guest request?", ["A late checkout", "A room change", "A refund"], 0, "Phòng khác là đề nghị của khách sạn, khách muốn trả phòng muộn.", "Đóng vai lễ tân, xin lỗi và xác nhận yêu cầu mà chưa hứa khi chưa kiểm tra.", "Viết phản hồi lịch sự, nêu bước kiểm tra tiếp theo.", "I’m sorry about the noise. I understand you would prefer a late checkout. Let me check availability and get back to you shortly."],
            ["Thương lượng", "Our supplier can reduce the unit price if we order twice as many boxes. Storage space is limited, so the team will ask whether the shipment can be split over two months.", "Why ask for two deliveries?", ["To change suppliers", "To manage storage space", "To cancel the discount"], 1, "Limited storage là lý do muốn tách lô giao.", "Đàm phán giá và lịch giao hàng bằng câu điều kiện.", "Soạn đề xuất giữ giá ưu đãi và chia lô giao, kèm lý do.", "If we double the order, could you keep the discounted price and deliver in two batches? Our warehouse cannot hold the full shipment at once."]
        ],
        ielts: [
            ["Đọc biểu đồ", "In a sample of one hundred households, the proportion using solar panels increased from twelve per cent in 2018 to thirty per cent in 2023. The share using gas fell slightly over the same period.", "How much did the solar share rise in percentage points?", ["Twelve", "Eighteen", "Thirty"], 1, "Lấy 30 trừ 12 được 18 điểm phần trăm.", "Mô tả xu hướng chính và phân biệt phần trăm với điểm phần trăm.", "Viết tổng quan và một câu mô tả số liệu, không suy đoán nguyên nhân.", "Solar adoption rose substantially while gas use declined slightly. The proportion of households with solar panels climbed from twelve to thirty per cent, an increase of eighteen percentage points."],
            ["Phân biệt thông tin", "Participants in a coastal restoration project planted mangroves along three kilometres of shoreline. The report recorded seedling survival after one year but provided no figures on fish populations.", "The project increased local fish numbers. Is this supported?", ["True", "False", "Not given"], 2, "Không có dữ liệu về cá, nên chưa thể khẳng định hoặc phủ định.", "Nêu thông tin còn thiếu và cách thu thập bằng chứng.", "Viết hai câu phân biệt kết quả đã đo và kết quả chưa biết.", "The report documents the survival of seedlings after one year. Whether the project increased fish populations remains unclear because no relevant figures were reported."],
            ["Đánh giá lập luận", "A city proposes converting a disused railway into a cycle path. Supporters expect shorter commutes, while critics argue that the route would bypass the districts where most low-income workers live.", "What is the main objection?", ["Unequal access to the route", "Damage to active trains", "The cost of bicycles"], 0, "Bypass nghĩa là đi vòng qua, khiến một số khu vực khó tiếp cận.", "Trong 90 giây, phân tích lợi ích và đề xuất cách tăng khả năng tiếp cận.", "Viết một đoạn lập luận có phản biện và giải pháp cụ thể.", "The path could shorten journeys for people living nearby. However, its benefits may be unevenly distributed. Connecting it to residential districts through safe feeder routes would allow more workers to use it."],
            ["Tổng hợp bằng chứng", "A university introduced recorded lectures. Attendance fell in large introductory classes but remained stable in small seminars. Interviews indicated that students valued live discussion yet preferred to replay complex explanations at their own pace.", "Which conclusion best reflects the evidence?", ["Recordings reduce all attendance.", "The effect may depend on class format.", "Students dislike live teaching."], 1, "Hai loại lớp có xu hướng khác nhau, nên không thể khái quát cho mọi lớp.", "Trình bày kết quả, giới hạn suy luận và một khuyến nghị trong hai phút.", "Viết đoạn 45–65 từ, đối chiếu hai nhóm và thận trọng về quan hệ nhân quả.", "Following the introduction of recordings, attendance declined in large lectures but remained stable in seminars. Students appeared to value opportunities for discussion while appreciating the chance to review difficult material independently. These findings suggest that teaching format may matter, although they do not establish causation."]
        ]
    };

    function addMiniLesson(hub, skill, audience) {
        const box = document.createElement('details');
        box.className = 'ldd-mini';
        const summary = document.createElement('summary');
        summary.textContent = 'Luyện nhanh theo mục tiêu';
        const select = document.createElement('select');
        select.setAttribute('aria-label', 'Mục tiêu luyện nhanh');
        AUDIENCES.forEach(a => select.add(new Option(a.label, a.id)));
        select.value = miniLessons[audience] ? audience : 'foundation';
        const body = document.createElement('div');
        const unit = document.createElement('select');
        unit.setAttribute('aria-label','Bài luyện nhanh');
        const titles = { foundation:'Giới thiệu', thcs:'Đổi lịch', exam10:'Phương tiện',
            thpt:'Đọc hiểu số liệu', work:'Lịch họp', ielts:'Giao thông' };
        const resetUnits = () => {
            unit.replaceChildren();
            const labels=[titles[select.value], ...extraUnits[select.value].map(row=>row[0])];
            labels.forEach((label,i)=>unit.add(new Option((i+1)+'. '+label,String(i))));
            unit.value='0';
        };
        resetUnits();
        box.append(summary, select, unit, body);
        const render = () => {
            const [source, question, options, correct, why, speak, write, example] = unit.value === '0'
                ? miniLessons[select.value] : extraUnits[select.value][Number(unit.value)-1].slice(1);
            body.replaceChildren();
            const add = (tag, value, parent = body) => {
                const node = document.createElement(tag);
                if (tag === 'button') node.type = 'button';
                node.textContent = value;
                parent.append(node);
                return node;
            };
            if (skill === 'listening') {
                const play = add('button', 'Nghe đoạn văn');
                const msg = add('p', '');
                msg.setAttribute('role','status');
                play.onclick = () => {
                    const synth = window.speechSynthesis;
                    const voice = synth?.getVoices().find(v => v.localService && /^en[-_]/i.test(v.lang));
                    const fallback = 'Thiết bị chưa có giọng tiếng Anh khả dụng. Mở lời đọc để luyện bằng văn bản.';
                    if (!voice) { msg.textContent = fallback; return; }
                    const utterance = new SpeechSynthesisUtterance(source);
                    utterance.voice = voice;
                    utterance.lang = voice.lang;
                    utterance.rate = select.value === 'foundation' ? .8 : .95;
                    play.disabled = true;
                    msg.textContent = '';
                    utterance.onend = () => { play.disabled = false; };
                    utterance.onerror = () => { play.disabled = false; msg.textContent = fallback; };
                    synth.speak(utterance);
                };
                const transcript = add('details','');
                add('summary','Lời đọc',transcript);
                add('p',source,transcript).lang = 'en';
            } else add('p',source).lang = 'en';
            if (skill === 'listening' || skill === 'reading') {
                add('strong',question).lang = 'en';
                const choices = add('div','');
                const result = add('p','');
                result.setAttribute('role','status');
                options.forEach((option,i) => {
                    const choice = add('button', option, choices);
                    choice.lang = 'en';
                    choice.onclick = () => {
                        result.textContent = i === correct ? 'Chính xác. ' + why : 'Chưa đúng. Thử lại nhé.';
                    };
                });
            } else {
                add('strong',skill === 'speaking' ? speak : write);
                if (skill === 'writing') {
                    const draft = add('textarea','');
                    draft.rows = 4;
                    draft.setAttribute('aria-label','Bản nháp tiếng Anh');
                    draft.placeholder = 'Bản nháp chỉ giữ đến khi đổi bài hoặc rời trang.';
                }
                const review = add('details','');
                add('summary',skill === 'writing' ? 'Bài viết tham khảo' : 'Tự kiểm tra',review);
                add('p',skill === 'writing' ? example : 'Bạn đã nói đủ từng ý trong đề, dùng câu trọn nghĩa và ngắt nghỉ rõ chưa? Hãy nói lại một lần mà không nhìn đoạn mẫu.',review);
            }
            add('small','LDD English tự biên soạn · Không tính điểm');
            const strategy = add('details','');
            add('summary','Cách luyện và tài liệu tham khảo',strategy);
            add('p',skill==='listening' ? 'Nghe lần đầu để nắm ý chính. Lần hai chỉ ghi từ khóa, tên và số. So lại với lời đọc sau khi chọn đáp án.' :
                skill==='reading' ? 'Khoanh từ khóa trong câu hỏi, tìm câu dẫn chứng và giải thích vì sao hai phương án còn lại sai.' :
                skill==='speaking' ? 'Ghi ba từ khóa. Nói một lượt không nhìn bài rồi thử lại với một ví dụ của riêng bạn.' :
                'Viết nháp trước khi mở bài mẫu. So lại yêu cầu, trật tự ý, thì của động từ và cách nối câu.',strategy);
            const guide=add('a','OpenStax · College Success, 5.3 — Taking Notes',strategy);
            guide.href='https://openstax.org/books/college-success/pages/5-3-taking-notes';
            guide.target='_blank';
            guide.rel='noopener noreferrer';
        };
        select.onchange = () => { resetUnits(); render(); };
        unit.onchange = render;
        render();
        hub.querySelector('.ldd-listening-track-picker').after(box);
    }

    function renderHub(skill) {
        if (skill === 'listening') {
            renderListeningHub();
            return;
        }
        const config = SKILLS[skill];
        const state = getSkillState(skill);
        const hub = hubs[skill];
        if (!hub) return;

        const done = state.completed.length;
        hub.innerHTML =
            '<div class="ldd-skill-hero is-compact">' +
                '<div class="ldd-skill-identity">' +
                    '<span class="ldd-skill-icon">' + iconSvg(config.icon) + '</span>' +
                    '<div class="ldd-skill-copy">' +
                        '<span class="ldd-skill-eyebrow">' + config.english + '</span>' +
                        '<h2>' + config.title + '</h2>' +
                    '</div>' +
                '</div>' +
                '<div class="ldd-skill-header-actions">' + placementButtonHtml(state) +
                '<div class="ldd-skill-summary" aria-label="Tóm tắt tiến độ">' +
                    '<div class="ldd-skill-stat"><strong>' + done + '/5</strong><span>đã hoàn thành</span></div>' +
                '</div></div>' +
            '</div>' +

            '<section class="ldd-listening-track-picker">' +
                '<span class="ldd-control-label">Chọn mục tiêu học tập</span>' +
                '<div class="ldd-listening-track-options">' +
                    AUDIENCES.map(item => '<button type="button" class="ldd-listening-track-option' + (state.audience === item.id ? ' is-active' : '') + '" data-skill-audience="' + item.id + '" aria-pressed="' + (state.audience === item.id) + '"><strong>' + item.label + '</strong></button>').join('') +
                '</div>' +
            '</section>' +

            '<ol class="ldd-stage-list ldd-listening-stage-list">' +
                config.stages.map((stage, index) => stageCardHtml(skill, stage, index + 1, state)).join('') +
            '</ol>';

        if (skill === 'writing' && ['thcs','thpt'].includes(state.audience) && window.LDDTHCSWriting) {
            const list = hub.querySelector('.ldd-stage-list');
            const workshop = document.createElement('div');
            list.replaceWith(workshop);
            hub.querySelector('.ldd-skill-summary').hidden = true;
            hub.querySelector('[data-roadmap-assess]').hidden = true;
            window.LDDTHCSWriting.mount(workshop,state.audience);
        }

        addMiniLesson(hub, skill, state.audience);
        hub.querySelectorAll('[data-skill-audience]').forEach(button => {
            button.addEventListener('click', function () {
                state.audience = this.dataset.skillAudience;
                if (!state.assessed) state.recommended = audienceDefaultStage(state.audience);
                saveState();
                renderHub(skill);
            });
        });
        hub.querySelector('[data-roadmap-assess]').addEventListener('click', () => openPlacement(skill));
        hub.querySelectorAll('[data-open-stage]').forEach(button => {
            button.addEventListener('click', () => openStage(skill, Number(button.dataset.openStage)));
        });
    }

    function stageCardHtml(skill, stage, number, state) {
        const complete = state.completed.includes(number);
        const current = state.current === number;
        const recommended = state.recommended === number;
        const classes = ['ldd-stage-card'];
        if (complete) classes.push('is-complete');
        if (current) classes.push('is-current');
        if (recommended) classes.push('is-recommended');
        const badges = [];
        if (complete) badges.push('<span class="ldd-stage-badge is-done">Đã hoàn thành</span>');
        else if (current) badges.push('<span class="ldd-stage-badge">Đang học</span>');
        if (recommended && !complete) badges.push('<span class="ldd-stage-badge">Được đề xuất</span>');
        return '<li class="' + classes.join(' ') + '">' +
            '<span class="ldd-stage-number">' + (complete ? iconSvg('check') : number) + '</span>' +
            '<div class="ldd-stage-copy">' +
                '<div class="ldd-stage-topline"><span class="ldd-stage-kicker">Giai đoạn ' + number + '</span>' + badges.join('') + '</div>' +
                '<h3>' + stage.title + '</h3>' +
                '<p>' + stage.description + '</p>' +
                '<div class="ldd-stage-audiences">' + stage.audiences.map(label => '<span>' + label + '</span>').join('') + '</div>' +
            '</div>' +
            '<button type="button" class="ldd-stage-open" data-open-stage="' + number + '">' + (current ? 'Tiếp tục' : (complete ? 'Luyện lại' : 'Bắt đầu')) + ' →</button>' +
        '</li>';
    }

    function bindLegacyBackButtons(skill) {
        const ids = new Set();
        SKILLS[skill].stages.forEach(stage => (stage.backIds || []).forEach(id => ids.add(id)));
        ids.forEach(id => {
            const button = document.getElementById(id);
            if (!button || button.dataset.lddRoadmapBound === '1') return;
            button.dataset.lddRoadmapBound = '1';
            button.addEventListener('click', () => window.setTimeout(() => showHub(skill), 0));
        });
    }

    function hideSkillPanels(skill) {
        const config = SKILLS[skill];
        const tab = document.getElementById(config.tabId);
        if (!tab) return;
        tab.querySelectorAll('[id$="-panel"]').forEach(panel => {
            if (panel.id === 'speaking-grading-panel') return;
            panel.style.display = 'none';
        });
        if (labs[skill]) labs[skill].hidden = true;
    }

    function openStage(skill, stageNumber) {
        if (skill === 'listening') {
            const state = getSkillState('listening');
            const trackId = state.audience === 'thcs' ? 'thcs' : 'foundation';
            openListeningLab(trackId, stageNumber);
            return;
        }
        const config = SKILLS[skill];
        const stage = config.stages[stageNumber - 1];
        const hub = hubs[skill];
        if (!stage || !hub) return;

        const state = getSkillState(skill);
        state.current = stageNumber;
        saveState();
        hideSkillPanels(skill);
        hub.hidden = true;

        if (stage.custom === 'listening') {
            openListeningLab(stageNumber);
        } else if (stage.custom === 'reading') {
            openReadingLab(stageNumber);
        } else if (stage.custom === 'writing') {
            openWritingLab();
        } else {
            let opened = true;
            (stage.clicks || []).forEach(id => {
                const target = document.getElementById(id);
                if (target) target.click();
                else opened = false;
            });
            if (opened && stage.afterClick) {
                const target = document.querySelector(stage.afterClick);
                if (target) target.click();
            }
            if (!opened) {
                showHub(skill);
                toast('Chưa mở được bài học này. Vui lòng tải lại trang rồi thử lại.');
                return;
            }
        }

        const tab = document.getElementById(config.tabId);
        if (tab) tab.scrollIntoView({ behavior: 'smooth', block: 'start' });
        renderHub(skill);
    }

    function showHub(skill) {
        if (skill === 'listening') stopListeningPlayback(labs.listening);
        hideSkillPanels(skill);
        const hub = hubs[skill];
        if (!hub) return;
        hub.hidden = false;
        renderHub(skill);
        hub.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function markComplete(skill, stage, score) {
        if (Number(score) < SCORE_TO_COMPLETE) return;
        const state = getSkillState(skill);
        if (!state.completed.includes(stage)) state.completed.push(stage);
        state.completed.sort((a, b) => a - b);
        state.current = stage < 5 ? stage + 1 : stage;
        saveState();
        renderHub(skill);
    }

    function installResultBridge() {
        const resultMap = {
            'ln-result-box': ['listening', 1],
            'ln2-result-box': ['listening', 2],
            'ln3-result-box': ['listening', 3],
            'ln-stage2-result-box': ['listening', 4],
            'ln-stage3-result-box': ['listening', 5],
            'ls1-result-box': ['speaking', 1],
            'ls2-result-box': ['speaking', 2],
            'wr1-result-box': ['writing', 1]
        };

        Object.entries(resultMap).forEach(([id, info]) => {
            const element = document.getElementById(id);
            if (!element) return;
            new MutationObserver(function () {
                const match = String(element.textContent || '').match(/\((\d{1,3})%\)/);
                if (match) markComplete(info[0], info[1], Number(match[1]));
            }).observe(element, { childList: true, subtree: true, characterData: true });
        });

        window.addEventListener('ldd:skill-result', function (event) {
            const detail = event.detail || {};
            if (SKILLS[detail.skill]) markComplete(detail.skill, Number(detail.stage), Number(detail.score));
        });

        window.LDDSkillRoadmap = {
            reportResult: function (skill, stage, score) {
                if (SKILLS[skill]) markComplete(skill, Number(stage), Number(score));
            },
            show: showHub,
            refresh: function (skill) {
                if (SKILLS[skill] && hubs[skill] && !hubs[skill].hidden) renderHub(skill);
            }
        };
    }

    function buildPlacementModal() {
        placementModal = document.createElement('div');
        placementModal.className = 'ldd-placement-overlay';
        placementModal.hidden = true;
        placementModal.innerHTML = '<div class="ldd-placement-dialog" role="dialog" aria-modal="true" aria-labelledby="ldd-placement-title">' +
            '<div class="ldd-placement-head"><div><h3 id="ldd-placement-title">Kiểm tra đầu vào</h3></div><button type="button" class="ldd-placement-close" aria-label="Đóng">×</button></div>' +
            '<div class="ldd-placement-progress"><span></span></div>' +
            '<div class="ldd-placement-body"></div>' +
        '</div>';
        document.body.appendChild(placementModal);
        placementModal.querySelector('.ldd-placement-close').addEventListener('click', closePlacement);
        placementModal.addEventListener('click', event => {
            if (event.target === placementModal) closePlacement();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && placementModal && !placementModal.hidden) closePlacement();
        });
    }

    function openPlacement(skill) {
        placementSkill = skill;
        placementIndex = 0;
        placementAnswers = [];
        // Re-append on every opening so same-priority top-layer siblings cannot paint over it.
        document.body.appendChild(placementModal);
        placementModal.hidden = false;
        document.body.style.overflow = 'hidden';
        renderPlacementQuestion();
    }

    function closePlacement() {
        if (!placementModal) return;
        window.speechSynthesis?.cancel();
        placementModal.querySelectorAll('audio').forEach(audio => audio.pause());
        if (placementRecognition) {
            try { placementRecognition.abort(); } catch (_) {}
            placementRecognition = null;
        }
        placementModal.hidden = true;
        document.body.style.overflow = '';
        placementSkill = null;
    }

    function placementTestItems() {
        if (placementSkill === 'listening') {
            const trackId = listeningTrackId();
            const track = getListeningCurriculum().tracks[trackId];
            return (track ? track.stages : []).map(stage => {
                if (trackId === 'foundation' && stage.stage === 1) {
                    return { type: 'listening', stage: 1, speech: 'C, A, T.', question: 'Chọn từ được đánh vần.', options: ['cat', 'cap', 'can', 'car'], answer: 0 };
                }
                const lesson = listeningStageExercises(trackId, stage.stage).find(item =>
                    (item.coverageQuestions || item.questions || []).some(q => q.options && Number.isInteger(q.answer)));
                const question = lesson && (lesson.coverageQuestions || lesson.questions).find(q => q.options && Number.isInteger(q.answer));
                return question ? { type: 'listening', stage: stage.stage, audioUrl: (lesson.referenceAudioUrls || [])[0] || lesson.audioUrl, question: question.text, options: question.options, answer: question.answer } : null;
            }).filter(Boolean);
        }
        return PLACEMENT_TESTS[placementSkill] || [];
    }

    function placementAnswerScore(index) {
        const item = placementAnswers[index];
        return item && Number.isFinite(Number(item.score)) ? Number(item.score) : null;
    }

    function advancePlacement(score, value) {
        const items = placementTestItems();
        placementAnswers[placementIndex] = { score: Number(score) || 0, value: value };
        window.setTimeout(() => {
            if (!placementSkill) return;
            if (placementIndex < items.length - 1) {
                placementIndex++;
                renderPlacementQuestion();
            } else {
                renderPlacementResult();
            }
        }, 220);
    }

    function renderPlacementQuestion() {
        const config = SKILLS[placementSkill];
        const items = placementTestItems();
        if (!config || !items.length) return;

        placementIndex = Math.min(Math.max(placementIndex, 0), items.length - 1);
        const item = items[placementIndex];
        const body = placementModal.querySelector('.ldd-placement-body');
        const progress = placementModal.querySelector('.ldd-placement-progress span');

        progress.style.width = (((placementIndex + 1) / items.length) * 100) + '%';
        placementModal.querySelector('#ldd-placement-title').textContent = 'Kiểm tra đầu vào · ' + config.title;

        const saved = placementAnswers[placementIndex];
        const context = item.context ? '<div class="ldd-placement-context">' + item.context + '</div>' : '';
        const back = '<div class="ldd-placement-actions is-compact"><button type="button" class="ldd-roadmap-btn" data-placement-back' + (placementIndex === 0 ? ' disabled' : '') + '>← Câu trước</button><span class="ldd-placement-auto-hint">Câu ' + (placementIndex + 1) + ' / ' + items.length + '</span></div>';

        if (item.type === 'speaking') {
            body.innerHTML =
                '<div class="ldd-placement-count">Nói · Giai đoạn ' + item.stage + '</div>' +
                '<h4 class="ldd-placement-question">' + item.question + '</h4>' +
                '<div class="ldd-speaking-prompt">' + item.display + '</div>' +
                '<button type="button" class="ldd-placement-mic" data-placement-speak>🎙️ Bắt đầu nói</button>' +
                '<div class="ldd-speaking-status" data-speaking-status>Cho phép micro khi trình duyệt hỏi.</div>' +
                back;
            const speakButton = body.querySelector('[data-placement-speak]');
            speakButton.addEventListener('click', () => startPlacementSpeech(item, speakButton, body.querySelector('[data-speaking-status]')));
        } else {
            const listenButton = item.type === 'listening'
                ? (item.speech ? '<button type="button" class="ldd-roadmap-btn" data-placement-speech>▶ Nghe đánh vần</button>' : item.audioUrl
                    ? '<div class="ldd-placement-audio-wrap"><audio class="ldd-placement-audio" data-placement-audio controls preload="metadata" src="' + item.audioUrl + '"></audio><div class="ldd-placement-audio-missing" data-audio-missing hidden><strong>🎧 Chưa có file MP3</strong><span>Thêm file đúng tên vào thư mục audio là dùng được ngay.</span></div><small>Nghe tối đa 2 lần</small></div>'
                    : '<div class="ldd-placement-audio-empty"><strong>🎧 Chưa thêm audio MP3</strong><span>Giáo viên sẽ bổ sung file sau.</span></div>') +
                  (item.sourceUrl ? '<div class="ldd-placement-source">Tham khảo ý tưởng/dạng bài: <a href="' + item.sourceUrl + '" target="_blank" rel="noopener noreferrer">Loigiaihay.com ↗</a><span>Audio: giáo viên tự ghi âm và lưu trên lddenglish.</span></div>' : '')
                : '';
            body.innerHTML =
                '<div class="ldd-placement-count">' + (item.type === 'listening' ? 'Nghe' : (placementSkill === 'writing' ? 'Viết' : 'Đọc')) + ' · Giai đoạn ' + item.stage + '</div>' +
                listenButton + context +
                '<h4 class="ldd-placement-question">' + item.question + '</h4>' +
                '<div class="ldd-placement-options">' +
                    item.options.map((option, index) => placementChoice(index, option, saved && Number(saved.value) === index)).join('') +
                '</div>' +
                back;

            if (item.type === 'listening') {
                const speechButton = body.querySelector('[data-placement-speech]');
                if (speechButton) speechButton.addEventListener('click', () => {
                    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
                        toast('Trình duyệt chưa hỗ trợ giọng đọc. Hãy thử trình duyệt khác.');
                        return;
                    }
                    window.speechSynthesis.cancel();
                    const utterance = new window.SpeechSynthesisUtterance(item.speech);
                    utterance.lang = 'en-GB';
                    utterance.rate = 0.75;
                    window.speechSynthesis.speak(utterance);
                });
                const audio = body.querySelector('[data-placement-audio]');
                if (audio) {
                    const missing = body.querySelector('[data-audio-missing]');
                    audio.addEventListener('error', function () {
                        audio.hidden = true;
                        if (missing) missing.hidden = false;
                    });
                    audio.addEventListener('loadedmetadata', function () {
                        audio.hidden = false;
                        if (missing) missing.hidden = true;
                    });
                    let plays = 0;
                    audio.addEventListener('play', function () {
                        if (audio.currentTime < 0.35) plays++;
                        if (plays > 2) {
                            audio.pause();
                            audio.currentTime = 0;
                            audio.controls = false;
                            const wrap = audio.closest('.ldd-placement-audio-wrap');
                            if (wrap) wrap.insertAdjacentHTML('beforeend', '<span class="ldd-placement-audio-limit">Đã nghe đủ 2 lần.</span>');
                        }
                    });
                }
            }

            body.querySelectorAll('[data-placement-value]').forEach(option => {
                option.addEventListener('click', function () {
                    body.querySelectorAll('[data-placement-value]').forEach(node => {
                        node.disabled = true;
                        node.classList.remove('is-selected');
                    });
                    this.classList.add('is-selected');
                    const chosen = Number(this.dataset.placementValue);
                    advancePlacement(chosen === Number(item.answer) ? 2 : 0, chosen);
                });
            });
        }

        const backButton = body.querySelector('[data-placement-back]');
        if (backButton) {
            backButton.addEventListener('click', function () {
                                if (placementIndex > 0) {
                    placementIndex--;
                    renderPlacementQuestion();
                }
            });
        }
    }

    function placementChoice(value, title, selected) {
        return '<button type="button" class="ldd-placement-option' + (selected ? ' is-selected' : '') + '" data-placement-value="' + value + '">' +
            '<span class="ldd-placement-choice-dot" aria-hidden="true"></span>' +
            '<span><strong>' + String.fromCharCode(65 + value) + '.</strong> ' + title + '</span>' +
        '</button>';
    }

    function normalizePlacementSpeech(text) {
        return String(text || '')
            .toLowerCase()
            .replace(/[^a-z0-9' ]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function scorePlacementSpeech(item, transcript) {
        const heard = normalizePlacementSpeech(transcript);
        if (!heard) return 0;
        const words = heard.split(' ').filter(Boolean);

        if (item.target) {
            const targetWords = normalizePlacementSpeech(item.target).split(' ').filter(Boolean);
            const targetSet = new Set(targetWords);
            const hitCount = words.filter(word => targetSet.has(word)).length;
            const overlap = targetWords.length ? hitCount / targetWords.length : 0;
            if (overlap >= 0.75 && words.length >= Math.max(5, item.minWords - 2)) return 2;
            if (overlap >= 0.45) return 1;
            return 0;
        }

        if (words.length >= item.minWords) return 2;
        if (words.length >= Math.max(3, Math.ceil(item.minWords * 0.5))) return 1;
        return 0;
    }

    function startPlacementSpeech(item, button, status) {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) {
            status.innerHTML = '<span class="is-error">Trình duyệt chưa hỗ trợ nhận diện giọng nói. Hãy mở bằng Chrome hoặc Edge để kiểm tra Nói.</span>';
            return;
        }

        let recognition;
        try { recognition = new SR(); } catch (_) { recognition = null; }
        if (!recognition) {
            status.innerHTML = '<span class="is-error">Không khởi động được micro. Hãy kiểm tra quyền micro rồi thử lại.</span>';
            return;
        }

        placementRecognition = recognition;
        button.disabled = true;
        button.textContent = '🎙️ Đang nghe...';
        status.textContent = 'Hãy nói tự nhiên. Hệ thống sẽ tự chuyển câu khi nhận xong.';
        recognition.lang = 'en-US';
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.maxAlternatives = 3;

        let settled = false;
        const finish = function (transcript, errorMessage) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (placementRecognition === recognition) placementRecognition = null;

            if (errorMessage) {
                button.disabled = false;
                button.textContent = '🎙️ Thử nói lại';
                status.innerHTML = '<span class="is-error">' + errorMessage + '</span>';
                return;
            }

            const clean = String(transcript || '').trim();
            if (!clean) {
                button.disabled = false;
                button.textContent = '🎙️ Thử nói lại';
                status.innerHTML = '<span class="is-error">Chưa nghe rõ. Hãy nói gần micro hơn và thử lại.</span>';
                return;
            }

            const score = scorePlacementSpeech(item, clean);
            status.innerHTML = '<strong>Máy nghe được:</strong> “' + clean.replace(/[<>]/g, '') + '”';
            button.textContent = '✓ Đã ghi nhận';
            advancePlacement(score, clean);
        };

        recognition.onresult = function (event) {
            let best = '';
            const last = event.results[event.results.length - 1];
            if (last && last[0]) best = last[0].transcript || '';
            finish(best, '');
        };
        recognition.onerror = function (event) {
            const code = event && event.error;
            const message = code === 'not-allowed'
                ? 'Bạn chưa cấp quyền micro cho trang web.'
                : 'Chưa nhận diện được giọng nói. Hãy thử lại.';
            finish('', message);
        };
        recognition.onend = function () {
            if (!settled) finish('', 'Chưa nghe rõ. Hãy thử lại.');
        };

        const timer = window.setTimeout(function () {
            try { recognition.stop(); } catch (_) {}
            if (!settled) finish('', 'Hết thời gian ghi âm. Hãy thử nói lại.');
        }, 12000);

        try {
            recognition.start();
        } catch (_) {
            clearTimeout(timer);
            button.disabled = false;
            button.textContent = '🎙️ Thử nói lại';
            status.innerHTML = '<span class="is-error">Không mở được micro. Hãy kiểm tra quyền truy cập.</span>';
        }
    }

    function renderPlacementResult() {
        const config = SKILLS[placementSkill];
        const items = placementTestItems();
        if (!config || !items.length) return;
        const stages = placementSkill === 'listening' ? getListeningCurriculum().tracks[listeningTrackId()].stages : config.stages;

        const scores = items.map((_, index) => placementAnswerScore(index) === null ? 0 : placementAnswerScore(index));
        let recommended = scores.findIndex(score => score < 2) + 1;
        if (recommended <= 0) recommended = items.length;

        const weakStages = scores
            .map((score, index) => score < 2 ? index + 1 : null)
            .filter(Boolean);

        const totalPoints = scores.reduce((sum, score) => sum + score, 0);
        const maxPoints = items.length * 2;
        const overallScore = Math.round(totalPoints / maxPoints * 100);

        const state = getSkillState(placementSkill);
        state.recommended = recommended;
        state.current = 0;
        state.assessed = true;
        state.weakStages = weakStages;
        state.assessmentScore = overallScore;
        if (placementSkill === 'listening') ensureListeningTrackProgress(listeningTrackId()).current = recommended;
        saveState();
        renderHub(placementSkill);

        const nextStage = recommended < items.length ? recommended + 1 : null;
        const weakToShow = weakStages.filter(number => number !== recommended).slice(0, 2);

        placementModal.querySelector('.ldd-placement-progress span').style.width = '100%';
        placementModal.querySelector('.ldd-placement-body').innerHTML =
            '<div class="ldd-placement-result">' +
                '<div class="ldd-placement-result-mark">' + overallScore + '<small>%</small></div>' +
                '<span class="ldd-control-label">Kết quả kiểm tra đầu vào</span>' +
                '<h4>Nên bắt đầu từ Giai đoạn ' + recommended + '</h4>' +
                '<p><strong>' + stages[recommended - 1].title + '</strong> là phần nên ưu tiên trước. Bạn không cần học lại toàn bộ từ đầu.</p>' +
                '<div class="ldd-placement-recommendations">' +
                    '<div><b>Học trước</b><span>Giai đoạn ' + recommended + ' · ' + stages[recommended - 1].title + '</span></div>' +
                    (weakToShow.length ? '<div><b>Cần củng cố</b><span>' + weakToShow.map(number => 'GĐ ' + number + ' · ' + stages[number - 1].title).join('<br>') + '</span></div>' : '') +
                    (nextStage ? '<div><b>Sau khi đạt 80%</b><span>Chuyển sang Giai đoạn ' + nextStage + ' · ' + stages[nextStage - 1].title + '</span></div>' : '<div><b>Duy trì</b><span>Luyện lại Giai đoạn ' + recommended + ' để tăng độ chắc và tốc độ.</span></div>') +
                '</div>' +
                '<div class="ldd-placement-actions" style="justify-content:center;">' +
                    '<button type="button" class="ldd-roadmap-btn" data-result-close>Xem lộ trình</button>' +
                    '<button type="button" class="ldd-roadmap-btn is-primary" data-result-start>Bắt đầu phần được đề xuất</button>' +
                '</div>' +
            '</div>';

        placementModal.querySelector('[data-result-close]').addEventListener('click', closePlacement);
        placementModal.querySelector('[data-result-start]').addEventListener('click', function () {
            const skill = placementSkill;
            closePlacement();
            openStage(skill, recommended);
        });
    }



    function buildListeningLab() {
        const tab = document.getElementById(SKILLS.listening.tabId);
        if (!tab) return;
        const panel = document.createElement('section');
        panel.id = 'ldd-listening-lab-panel';
        panel.className = 'ldd-stage-lab';
        panel.hidden = true;
        tab.appendChild(panel);
        labs.listening = panel;
    }

    function listeningTrackId() {
        const state = getSkillState('listening');
        return state.audience === 'thcs' ? 'thcs' : 'foundation';
    }

    function ensureListeningTrackProgress(trackId) {
        const state = getSkillState('listening');
        if (!state.listeningTracks || typeof state.listeningTracks !== 'object') state.listeningTracks = {};
        if (!state.listeningTracks[trackId]) {
            state.listeningTracks[trackId] = { current: 1, completed: [] };
        }
        const progress = state.listeningTracks[trackId];
        if (!Array.isArray(progress.completed)) progress.completed = [];
        const track = getListeningCurriculum().tracks[trackId];
        const maxStage = track && track.stages ? track.stages.length : 1;
        progress.current = Math.min(maxStage, Math.max(1, Number(progress.current) || 1));
        progress.completed = progress.completed
            .map(Number)
            .filter(number => number >= 1 && number <= maxStage)
            .filter((number, index, array) => array.indexOf(number) === index)
            .sort((a, b) => a - b);
        return progress;
    }

    function listeningStageExercises(trackId, stageNumber) {
        return (getListeningCurriculum().exercises || []).filter(item =>
            item.track === trackId && Number(item.stage) === Number(stageNumber)
        );
    }

    function renderListeningHub() {
        const hub = hubs.listening;
        if (!hub) return;
        const state = getSkillState('listening');
        if (state.audience !== 'foundation' && state.audience !== 'thcs') state.audience = 'foundation';
        const trackId = listeningTrackId();
        const track = getListeningCurriculum().tracks[trackId];
        if (!track || !isListeningCurriculumReady()) {
            const tab = document.getElementById(SKILLS.listening.tabId);
            if (!tab || !tab.classList.contains('active')) {
                hub.innerHTML = '<div class="ldd-lab-feedback is-review" role="status">Mở mục Luyện Nghe để tải chương trình học.</div>';
                return;
            }

            hub.innerHTML = '<div class="ldd-lab-feedback is-review" role="status">Đang tải chương trình Luyện Nghe… Hệ thống sẽ tự hiển thị khi hoàn tất.</div>';
            ensureListeningCurriculumLoaded().then(() => {
                if (hubs.listening !== hub || !tab.classList.contains('active')) return;
                if (getListeningCurriculum().tracks[listeningTrackId()] && isListeningCurriculumReady()) {
                    renderListeningHub();
                } else {
                    hub.innerHTML = '<div class="ldd-lab-feedback is-review" role="alert">Chưa thể tải dữ liệu Luyện Nghe. Vui lòng kiểm tra kết nối mạng.</div>';
                }
            });
            return;
        }
        const progress = ensureListeningTrackProgress(trackId);
        const done = progress.completed.length;
        const total = track.stages.length;
        const current = Math.min(total, Math.max(1, progress.current || 1));

        hub.innerHTML =
            '<div class="ldd-skill-hero is-compact">' +
                '<div class="ldd-skill-identity">' +
                    '<span class="ldd-skill-icon">' + iconSvg('headphones') + '</span>' +
                    '<div class="ldd-skill-copy"><span class="ldd-skill-eyebrow">Listening Lab</span><h2>Luyện Nghe</h2>' +
                    '</div>' +
                '</div>' +
                '<div class="ldd-skill-header-actions">' + placementButtonHtml(state) + '<div class="ldd-skill-summary"><div class="ldd-skill-stat"><strong>' + done + '/' + total + '</strong><span>giai đoạn đã đạt</span></div></div></div>' +
            '</div>' +

            '<section class="ldd-listening-track-picker">' +
                '<span class="ldd-control-label">Chọn đúng lộ trình</span>' +
                '<div class="ldd-listening-track-options">' +
                    '<button type="button" class="ldd-listening-track-option' + (trackId === 'foundation' ? ' is-active' : '') + '" data-listening-track="foundation">' +
                        '<strong>Mất gốc / người mới</strong><span>Nền tảng lớp 1 → lớp 5 · 5 giai đoạn · 50 bài</span>' +
                    '</button>' +
                    '<button type="button" class="ldd-listening-track-option' + (trackId === 'thcs' ? ' is-active' : '') + '" data-listening-track="thcs">' +
                        '<strong>THCS</strong><span>Lớp 6 → lớp 9 · 4 giai đoạn · 40 bài</span>' +
                    '</button>' +
                '</div>' +
            '</section>' +

            '<ol class="ldd-stage-list ldd-listening-stage-list">' +
                track.stages.map(stage => {
                    const complete = progress.completed.includes(stage.stage);
                    const isCurrent = current === stage.stage;
                    const count = listeningStageExercises(trackId, stage.stage).length;
                    return '<li class="ldd-stage-card' + (complete ? ' is-complete' : '') + (isCurrent ? ' is-current' : '') + '">' +
                        '<span class="ldd-stage-number">' + (complete ? iconSvg('check') : stage.stage) + '</span>' +
                        '<div class="ldd-stage-copy">' +
                            '<div class="ldd-stage-topline"><span class="ldd-stage-kicker">Giai đoạn ' + stage.stage + '</span>' +
                                '<span class="ldd-stage-badge is-grade">' + stage.grade + '</span>' +
                                (complete ? '<span class="ldd-stage-badge is-done">Đã đạt</span>' : '') +
                            '</div>' +
                            '<h3>' + stage.title + '</h3><p>' + stage.description + '</p>' +
                            '<div class="ldd-stage-audiences"><span>' + count + ' bài tập</span><span>' + (trackId === 'thcs' ? '12 Unit · 3 MP3/Unit' : 'MP3 luyện nghe') + '</span></div>' +
                        '</div>' +
                        '<button type="button" class="ldd-stage-open" data-listening-stage="' + stage.stage + '">' + (complete ? 'Luyện lại' : 'Bắt đầu') + ' →</button>' +
                    '</li>';
                }).join('') +
            '</ol>';

        hub.querySelector('[data-roadmap-assess]').addEventListener('click', () => openPlacement('listening'));
        addMiniLesson(hub, 'listening', trackId);
        hub.querySelectorAll('[data-listening-track]').forEach(button => {
            button.addEventListener('click', function () {
                const nextTrack = this.dataset.listeningTrack;
                if (!getListeningCurriculum().tracks[nextTrack]) return;
                state.audience = nextTrack;
                ensureListeningTrackProgress(nextTrack);
                saveState();
                renderListeningHub();
            });
        });
        hub.querySelectorAll('[data-listening-stage]').forEach(button => {
            button.addEventListener('click', () => openListeningLab(trackId, Number(button.dataset.listeningStage)));
        });
    }

    function normalizeListeningText(value) {
        return String(value || '')
            .toLowerCase()
            .replace(/[’‘]/g, "'")
            .replace(/[^a-z0-9'\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function escapeListening(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function isEasySpelling(item) {
        return item.type === 'spelling' && item.track === 'foundation' && Number(item.stage) === 1;
    }

    function listeningAudioHtml(item) {
        if (isEasySpelling(item)) {
            return '<div class="ldd-listening-audio-card">' +
                '<div class="ldd-listening-exercise-player">' +
                    '<strong>🔊 ' + (item.difficulty === 'Dễ' ? 'Nghe đánh vần' : 'Nghe nguyên từ') + '</strong>' +
                    '<button type="button" class="ldd-roadmap-btn is-primary" data-listening-spell-play>▶ Nghe giọng Anh</button>' +
                    '<button type="button" class="ldd-roadmap-btn" data-listening-spell-stop hidden>■ Dừng</button>' +
                    '<small data-listening-spell-status role="status">Nhấn để nghe, có thể nghe lại.</small>' +
                '</div>' +
            '</div>';
        }
        const files = Array.isArray(item.referenceAudioUrls) ? item.referenceAudioUrls : [];
        if (!files.length) {
            return '<div class="ldd-listening-audio-card"><strong>Bài nghe chưa có tệp âm thanh.</strong></div>';
        }
        return '<div class="ldd-listening-audio-card">' +
            '<div class="ldd-listening-exercise-player">' +
                '<strong>🎧 Bài nghe</strong>' +
                '<audio controls preload="metadata" data-listening-audio src="' + escapeListening(files[0]) + '"></audio>' +
                '<small data-listening-audio-status role="status">' +
                    (files.length > 1 ? files.length + ' đoạn ghi âm sẽ tự phát lần lượt.' : 'Nhấn ▶ trên trình phát để nghe.') +
                '</small>' +
            '</div>' +
        '</div>';
    }

    function stopListeningPlayback(panel) {
        if (!panel) return;
        panel.querySelector('[data-listening-audio]')?.pause();
        if (panel.querySelector('[data-listening-spell-play]')) window.speechSynthesis?.cancel();
    }

    function attachListeningSpellingSpeech(host, item) {
        const play = host.querySelector('[data-listening-spell-play]');
        const stop = host.querySelector('[data-listening-spell-stop]');
        const status = host.querySelector('[data-listening-spell-status]');
        if (!play || !stop || !status) return;
        const synth = window.speechSynthesis;
        if (!synth || typeof window.SpeechSynthesisUtterance !== 'function') {
            play.disabled = true;
            status.textContent = 'Thiết bị chưa hỗ trợ giọng đọc. Hãy dùng Chrome, Edge hoặc Safari.';
            return;
        }
        const finish = function () {
            play.disabled = false;
            stop.hidden = true;
        };
        play.addEventListener('click', function () {
            synth.cancel();
            const utterance = new SpeechSynthesisUtterance(String(item.recordingScript || item.script || ''));
            const voices = synth.getVoices();
            const british = voices.filter(voice => /^en-GB$/i.test(voice.lang));
            utterance.voice = british.find(voice => /daniel|oliver|arthur|ryan|george|male/i.test(voice.name)) ||
                british[0] || voices.find(voice => /^en/i.test(voice.lang)) || null;
            utterance.lang = utterance.voice?.lang || 'en-GB';
            utterance.rate = 0.72;
            utterance.onstart = function () {
                play.disabled = true;
                stop.hidden = false;
                status.textContent = item.difficulty === 'Dễ' ? 'Đang đọc bài đánh vần…' : 'Đang đọc nguyên từ…';
            };
            utterance.onend = function () {
                finish();
                status.textContent = 'Đã đọc xong. Có thể nghe lại.';
            };
            utterance.onerror = function (event) {
                finish();
                if (event.error !== 'canceled' && event.error !== 'interrupted') {
                    status.textContent = 'Không phát được giọng đọc. Hãy kiểm tra âm lượng và thử lại.';
                }
            };
            status.textContent = 'Đang chuẩn bị giọng đọc…';
            synth.speak(utterance);
        });
        stop.addEventListener('click', function () {
            synth.cancel();
            finish();
            status.textContent = 'Đã dừng. Có thể nghe lại.';
        });
    }

    function attachListeningPlaylist(host, item) {
        const files = Array.isArray(item.referenceAudioUrls) ? item.referenceAudioUrls : [];
        const audio = host.querySelector('[data-listening-audio]');
        const status = host.querySelector('[data-listening-audio-status]');
        if (!audio || !status || !files.length) return;
        let index = 0;
        const statusFor = () => 'Đang phát đoạn ' + (index + 1) + '/' + files.length + '.';
        const playCurrent = function () {
            status.textContent = statusFor();
            const attempt = audio.play();
            if (attempt && typeof attempt.catch === 'function') {
                attempt.catch(function () {
                    status.textContent = 'Trình duyệt đã chặn phát tiếp. Nhấn ▶ trên trình phát để nghe đoạn ' +
                        (index + 1) + '/' + files.length + '.';
                });
            }
        };
        audio.addEventListener('play', function () {
            status.textContent = statusFor();
        });
        audio.addEventListener('ended', function () {
            if (index + 1 >= files.length) {
                status.textContent = 'Đã nghe hết ' + files.length + ' đoạn. Nhấn ▶ trên trình phát để nghe lại.';
                index = 0;
                audio.src = files[0];
                audio.load();
                return;
            }
            index++;
            audio.src = files[index];
            audio.load();
            playCurrent();
        });
        audio.addEventListener('error', function () {
            status.textContent = 'Không tải được đoạn ' + (index + 1) + '/' + files.length +
                '. Hãy thử phát lại bài nghe.';
        });
    }

    function renderSpellingTask(item) {
        if (item.mode === 'spell_order') {
            const display = item.words.slice().sort((a, b) => a.localeCompare(b));
            return '<p class="ldd-listening-instruction">Nghe các từ rồi bấm các từ theo đúng thứ tự được đọc.</p>' +
                '<div class="ldd-listening-word-bank" data-spell-order-bank>' +
                    display.map(word => '<button type="button" data-spell-order-word="' + escapeListening(word) + '">' + escapeListening(word) + '</button>').join('') +
                '</div><div class="ldd-listening-order-answer" data-spell-order-answer>Chưa chọn từ nào.</div>';
        }
        if (item.mode === 'spell_numbered') {
            return '<p class="ldd-listening-instruction">Nghe các từ theo thứ tự rồi điền đúng từ vào từng số.</p>' +
                '<div class="ldd-listening-word-bank is-static">' + item.bank.map(word => '<span>' + escapeListening(word) + '</span>').join('') + '</div>' +
                '<div class="ldd-listening-fill-grid">' + item.words.map((_,i) =>
                    '<label><span>' + (i + 1) + '</span><input type="text" autocomplete="off" data-spell-number="' + i + '" placeholder="word ' + (i + 1) + '"></label>'
                ).join('') + '</div>';
        }
        if (item.mode === 'spell_tick') {
            return '<p class="ldd-listening-instruction">Nghe rồi tick tất cả các từ bạn nghe thấy.</p>' +
                '<div class="ldd-listening-check-grid">' + item.options.map(word =>
                    '<label><input type="checkbox" data-spell-tick="' + escapeListening(word) + '"><span>' + escapeListening(word) + '</span></label>'
                ).join('') + '</div>';
        }
        return '<p class="ldd-listening-instruction">' +
            (item.mode === 'whole_word' ? 'Nghe nguyên từ, không có đánh vần. Gõ chính xác từ bạn nghe được.' : 'Nghe từng chữ cái được đánh vần rồi gõ lại từ hoàn chỉnh.') +
            '</p><input class="ldd-listening-text-input" type="text" autocomplete="off" data-spell-single placeholder="Type the word...">';
    }

    function listeningFocusHtml(item) {
        return item.focus ? '<p class="ldd-listening-focus"><strong>' + (item.coverageQuestions ? 'Cặp/câu cần ghi: ' : 'Đoạn cần làm: ') + '</strong> ' +
            escapeListening(item.focus) + '</p>' : '';
    }

    function renderQaTranscribe(item, withChoice) {
        return listeningFocusHtml(item) +
            '<p class="ldd-listening-instruction">' + escapeListening(item.taskPrompt || 'Nghe và ghi lại cặp hỏi–đáp được chỉ định.') + ' Không chấm dấu câu/viết hoa.</p>' +
            '<div class="ldd-listening-transcribe-grid">' +
                '<label><span>Câu hỏi</span><input type="text" autocomplete="off" data-qa-question placeholder="What...?"></label>' +
                '<label><span>Câu trả lời</span><input type="text" autocomplete="off" data-qa-answer placeholder="..."></label>' +
            '</div>' +
            (withChoice ? '<div class="ldd-listening-followup"><h5>' + escapeListening(item.choicePrompt || 'Câu trả lời trong MP3 có nghĩa là gì?') + '</h5><div class="ldd-reading-answers">' +
                item.options.map((option,index) => '<button type="button" data-followup="' + index + '" aria-pressed="false">' + escapeListening(option) + '</button>').join('') +
            '</div></div>' : '');
    }

    function renderDialogueGap(item) {
        const blanks = new Set(item.blankIndices || []);
        let blankNo = 0;
        return listeningFocusHtml(item) +
            '<p class="ldd-listening-instruction">' + escapeListening(item.taskPrompt || 'Nghe đoạn được chỉ định và điền hai câu bị ẩn.') + ' Không chấm dấu câu/viết hoa.</p>' +
            '<div class="ldd-listening-dialogue">' + item.dialogue.map((line,index) => {
                if (!blanks.has(index)) return '<p>' + escapeListening(line) + '</p>';
                const speaker = line.match(/^([AB]):/) ? line.match(/^([AB]):/)[1] : '';
                const current = blankNo++;
                return '<label class="ldd-listening-dialogue-gap"><span>' + (speaker ? speaker + ':' : 'Câu ' + (current + 1)) + '</span><input type="text" autocomplete="off" data-dialogue-gap="' + current + '" placeholder="Gõ câu bạn nghe được..."></label>';
            }).join('') + '</div>';
    }

    function renderMcqSet(item) {
        return '<p class="ldd-listening-instruction">' + escapeListening(item.taskPrompt || 'Nghe toàn bộ bài rồi trả lời các câu hỏi.') + '</p>' +
            '<div class="ldd-listening-mcq-set">' + item.questions.map((question,qIndex) =>
                '<section class="ldd-listening-mcq-question' + (question.format === 'long_answer' ? ' is-long-answer' : '') + '"><h5>Câu ' + (qIndex + 1) + ' · ' +
                    (question.format === 'true_false' ? 'True / False' : question.format === 'short_answer' ? 'Đáp án ngắn (≤5 từ)' : question.format === 'long_answer' ? 'Đáp án dài (>5 từ)' : 'Trắc nghiệm') +
                    '. ' + escapeListening(question.text) + '</h5><div class="ldd-reading-answers">' +
                    question.options.map((option,aIndex) => '<button type="button" data-listening-q="' + qIndex + '" data-listening-a="' + aIndex + '" aria-pressed="false">' + (question.format === 'true_false' ? escapeListening(option) : String.fromCharCode(65 + aIndex) + '. ' + escapeListening(option)) + '</button>').join('') +
                '</div></section>'
            ).join('') + '</div>';
    }

    function renderListeningTimeline(item, taskHtml) {
        const questions = item.coverageQuestions || [];
        if (!questions.length) return taskHtml;
        const primary = '<section class="ldd-listening-timeline-primary"><span class="ldd-listening-timeline-label">Ghi câu ở đoạn này</span>' + taskHtml + '</section>';
        let sections = '';
        questions.forEach((question,qIndex) => {
            if (qIndex === item.timelineIndex) sections += primary;
            sections += '<section class="ldd-listening-mcq-question"><h5>Câu ' + (qIndex + 1) + '. ' + escapeListening(question.text) + '</h5><div class="ldd-reading-answers">' +
                question.options.map((option,aIndex) => '<button type="button" data-listening-q="' + qIndex + '" data-listening-a="' + aIndex + '" aria-pressed="false">' + String.fromCharCode(65 + aIndex) + '. ' + escapeListening(option) + '</button>').join('') +
                '</div></section>';
        });
        if (item.timelineIndex === questions.length) sections += primary;
        return '<div class="ldd-listening-full-coverage"><h5>Câu hỏi theo thứ tự MP3</h5>' +
            '<p>Nghe từ đầu đến cuối và trả lời lần lượt. Phần ghi câu xuất hiện đúng vị trí trong bài nghe.</p>' +
            '<div class="ldd-listening-mcq-set">' + sections + '</div></div>';
    }

    function gradeListeningCoverage(item, host, primaryCorrect, primaryTotal) {
        const questions = item.coverageQuestions || [];
        let correct = 0;
        questions.forEach((question,qIndex) => {
            const selected = host.querySelector('[data-listening-q="' + qIndex + '"].is-selected');
            if (selected && Number(selected.dataset.listeningA) === Number(question.answer)) correct++;
        });
        const weightedCorrect = primaryCorrect * 2 + correct;
        const weightedTotal = primaryTotal * 2 + questions.length;
        return { score: Math.round(weightedCorrect / weightedTotal * 100),
            detail: 'Phần ghi/hiểu: ' + primaryCorrect + '/' + primaryTotal +
                '; toàn bộ MP3: ' + correct + '/' + questions.length + ' câu.' };
    }

    function missingListeningAnswer(item, host) {
        const blank = selector => Array.from(host.querySelectorAll(selector)).find(input => !input.value.trim());
        if (item.type === 'spelling') {
            if (item.mode === 'spell_order' && host.querySelectorAll('[data-chosen-word]').length !== item.words.length) return host.querySelector('[data-spell-order-bank]');
            if (item.mode === 'spell_numbered') return blank('[data-spell-number]');
            if (item.mode === 'spell_tick' && !host.querySelector('[data-spell-tick]:checked')) return host.querySelector('[data-spell-tick]');
            if (item.mode !== 'spell_order' && item.mode !== 'spell_numbered' && item.mode !== 'spell_tick') return blank('[data-spell-single]');
        }
        if (item.type === 'qa_transcribe' || item.type === 'qa_choice') {
            const missing = blank('[data-qa-question], [data-qa-answer]') ||
                (item.type === 'qa_choice' && !host.querySelector('[data-followup].is-selected') ? host.querySelector('[data-followup]') : null);
            if (missing) return missing;
        }
        if (item.type === 'dialogue_gap') {
            const missing = blank('[data-dialogue-gap]');
            if (missing) return missing;
        }
        if (item.type === 'mcq_set') {
            for (let index = 0; index < item.questions.length; index++) {
                if (!host.querySelector('[data-listening-q="' + index + '"].is-selected')) {
                    return host.querySelector('[data-listening-q="' + index + '"]');
                }
            }
        }
        for (let index = 0; index < (item.coverageQuestions || []).length; index++) {
            if (!host.querySelector('[data-listening-q="' + index + '"].is-selected')) {
                return host.querySelector('[data-listening-q="' + index + '"]');
            }
        }
        return null;
    }

    function gradeListeningExercise(item, host) {
        if (item.type === 'spelling') {
            if (item.mode === 'spell_order') {
                const chosen = Array.from(host.querySelectorAll('[data-spell-order-answer] [data-chosen-word]')).map(node => node.dataset.chosenWord);
                const ok = chosen.length === item.words.length && chosen.every((word,index) => normalizeListeningText(word) === normalizeListeningText(item.words[index]));
                return { score: ok ? 100 : 0, detail: ok ? 'Đúng thứ tự.' : 'Thứ tự chưa đúng.' };
            }
            if (item.mode === 'spell_numbered') {
                const values = Array.from(host.querySelectorAll('[data-spell-number]')).map(input => normalizeListeningText(input.value));
                const correct = item.words.filter((word,index) => values[index] === normalizeListeningText(word)).length;
                return { score: Math.round(correct / item.words.length * 100), detail: 'Đúng ' + correct + '/' + item.words.length + ' từ.' };
            }
            if (item.mode === 'spell_tick') {
                const selected = Array.from(host.querySelectorAll('[data-spell-tick]:checked')).map(input => normalizeListeningText(input.dataset.spellTick)).sort();
                const expected = item.heard.map(normalizeListeningText).sort();
                const ok = selected.length === expected.length && selected.every((word,index) => word === expected[index]);
                return { score: ok ? 100 : 0, detail: ok ? 'Tick đúng toàn bộ từ.' : 'Danh sách từ được tick chưa chính xác.' };
            }
            const value = normalizeListeningText((host.querySelector('[data-spell-single]') || {}).value);
            const ok = value === normalizeListeningText(item.expected);
            return { score: ok ? 100 : 0, detail: ok ? 'Chính xác.' : 'Từ nghe được chưa đúng.' };
        }

        if (item.type === 'qa_transcribe' || item.type === 'qa_choice') {
            const q = normalizeListeningText((host.querySelector('[data-qa-question]') || {}).value);
            const a = normalizeListeningText((host.querySelector('[data-qa-answer]') || {}).value);
            let parts = 2;
            let correct = (q === normalizeListeningText(item.expectedQuestion) ? 1 : 0) + (a === normalizeListeningText(item.expectedAnswer) ? 1 : 0);
            if (item.type === 'qa_choice') {
                parts++;
                const selected = host.querySelector('[data-followup].is-selected');
                if (selected && Number(selected.dataset.followup) === Number(item.answer)) correct++;
            }
            return gradeListeningCoverage(item, host, correct, parts);
        }

        if (item.type === 'dialogue_gap') {
            const values = Array.from(host.querySelectorAll('[data-dialogue-gap]')).map(input => normalizeListeningText(input.value));
            const correct = item.expectedBlanks.filter((line,index) => values[index] === normalizeListeningText(line)).length;
            return gradeListeningCoverage(item, host, correct, item.expectedBlanks.length);
        }

        if (item.type === 'mcq_set') {
            let correct = 0;
            item.questions.forEach((question,qIndex) => {
                const selected = host.querySelector('[data-listening-q="' + qIndex + '"].is-selected');
                if (selected && Number(selected.dataset.listeningA) === Number(question.answer)) correct++;
            });
            return { score: Math.round(correct / item.questions.length * 100), detail: 'Đúng ' + correct + '/' + item.questions.length + ' câu.' };
        }

        return { score: 0, detail: 'Chưa hỗ trợ dạng bài này.' };
    }

    function listeningResultHtml(item, host) {
        const rows = [];
        const row = (label, given, expected, correct) => '<li class="' + (correct ? 'is-correct' : 'is-wrong') + '">' +
            '<strong>' + escapeListening(label) + ': ' + (correct ? 'Đúng' : 'Sai') + '.</strong> ' +
            'Bạn trả lời: ' + escapeListening(given || '—') + '. Đáp án: ' + escapeListening(expected) + '.</li>';
        const choiceRow = (label, options, selected, answer) => {
            const correct = selected && Number(selected.dataset.listeningA ?? selected.dataset.followup) === Number(answer);
            return row(label, selected ? selected.textContent.trim() : '', options[answer], !!correct);
        };
        const primary = [];
        if (item.type === 'qa_transcribe' || item.type === 'qa_choice') {
            const question = host.querySelector('[data-qa-question]').value;
            const answer = host.querySelector('[data-qa-answer]').value;
            primary.push(row('Câu hỏi nghe được', question, item.expectedQuestion,
                normalizeListeningText(question) === normalizeListeningText(item.expectedQuestion)));
            primary.push(row('Câu trả lời nghe được', answer, item.expectedAnswer,
                normalizeListeningText(answer) === normalizeListeningText(item.expectedAnswer)));
            if (item.type === 'qa_choice') {
                primary.push(choiceRow('Ý nghĩa câu trả lời', item.options, host.querySelector('[data-followup].is-selected'), item.answer));
            }
        } else if (item.type === 'dialogue_gap') {
            host.querySelectorAll('[data-dialogue-gap]').forEach((input,index) => {
                const expected = item.expectedBlanks[index];
                primary.push(row('Lượt lời ' + (index + 1), input.value, expected,
                    normalizeListeningText(input.value) === normalizeListeningText(expected)));
            });
        } else if (item.type === 'spelling') {
            if (item.mode === 'spell_order') {
                const chosen = Array.from(host.querySelectorAll('[data-spell-order-answer] [data-chosen-word]')).map(node => node.dataset.chosenWord);
                primary.push(row('Thứ tự từ', chosen.join(' → '), item.words.join(' → '),
                    chosen.length === item.words.length && chosen.every((word,index) => normalizeListeningText(word) === normalizeListeningText(item.words[index]))));
            } else if (item.mode === 'spell_numbered') {
                host.querySelectorAll('[data-spell-number]').forEach((input,index) => {
                    primary.push(row('Từ ' + (index + 1), input.value, item.words[index],
                        normalizeListeningText(input.value) === normalizeListeningText(item.words[index])));
                });
            } else if (item.mode === 'spell_tick') {
                const chosen = Array.from(host.querySelectorAll('[data-spell-tick]:checked')).map(input => input.dataset.spellTick).sort();
                const expected = item.heard.slice().sort();
                primary.push(row('Từ đã nghe', chosen.join(', '), expected.join(', '), chosen.join('|') === expected.join('|')));
            } else {
                const value = host.querySelector('[data-spell-single]').value;
                primary.push(row('Từ đã nghe', value, item.expected, normalizeListeningText(value) === normalizeListeningText(item.expected)));
            }
        }
        const questions = item.coverageQuestions || item.questions || [];
        questions.forEach((question,index) => {
            if (index === item.timelineIndex) rows.push(...primary);
            const selected = host.querySelector('[data-listening-q="' + index + '"].is-selected');
            rows.push(choiceRow(question.text, question.options, selected, question.answer));
            host.querySelectorAll('[data-listening-q="' + index + '"]').forEach(button => {
                button.classList.remove('is-correct', 'is-wrong');
                if (Number(button.dataset.listeningA) === Number(question.answer)) button.classList.add('is-correct');
                else if (button.classList.contains('is-selected')) button.classList.add('is-wrong');
            });
        });
        if (!questions.length || item.timelineIndex === questions.length) rows.push(...primary);
        if (item.type === 'qa_choice') {
            host.querySelectorAll('[data-followup]').forEach(button => {
                button.classList.remove('is-correct', 'is-wrong');
                if (Number(button.dataset.followup) === Number(item.answer)) button.classList.add('is-correct');
                else if (button.classList.contains('is-selected')) button.classList.add('is-wrong');
            });
        }
        return '<div class="ldd-listening-result-detail"><h5>Kết quả từng câu</h5><ol>' + rows.join('') + '</ol></div>';
    }

    function buildStudentSpelling(template, vocabulary, previous) {
        const item = Object.assign({}, template);
        const shuffle = values => {
            for (let i = values.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [values[i], values[j]] = [values[j], values[i]];
            }
            return values;
        };
        const previousWords = new Set((previous?.words || previous?.heard ||
            (previous?.expected ? [previous.expected] : [])).map(word => word.toLowerCase()));
        const pick = (count, min, max, excluded = []) => {
            const banned = new Set(excluded);
            let candidates = vocabulary.filter(word => word.length >= min && word.length <= max &&
                !banned.has(word) && !previousWords.has(word));
            if (candidates.length < count) candidates = vocabulary.filter(word =>
                word.length >= min && word.length <= max && !banned.has(word));
            if (candidates.length < count) candidates = vocabulary.filter(word => !banned.has(word));
            return shuffle(candidates.slice()).slice(0, count);
        };
        const spell = word => word.toUpperCase().split('').join(', ') + '.';
        const lengths = {'Dễ': [2,5], 'Trung bình': [3,7], 'Khá': [4,9],
            'Khó': [5,12], 'Địa ngục': [6,16]};
        const range = lengths[item.difficulty] || [2,16];
        item.title = item.title.split('·')[0].trim() + ' · ' +
            (item.difficulty === 'Dễ' ? 'Nghe đánh vần' : 'Nghe nguyên từ');
        item.referenceAudioUrls = [];
        item.audioUrl = '';
        if (item.mode === 'spell_single' || item.mode === 'whole_word') {
            item.expected = pick(1, ...range)[0];
            item.recordingScript = item.mode === 'whole_word' ? item.expected : spell(item.expected);
        } else if (item.mode === 'spell_tick') {
            item.heard = pick(3, ...range);
            item.options = shuffle(item.heard.concat(pick(3, 2, 16, item.heard)));
            item.recordingScript = item.heard.join('. ') + '.';
        } else {
            const count = template.words.length;
            item.words = shuffle(pick(count, ...range));
            // The audio order should not be readable from the alphabetic word bank.
            if (item.words.join('|') === item.words.slice().sort().join('|')) item.words.reverse();
            if (item.mode === 'spell_numbered') item.bank = shuffle(item.words.slice());
            item.recordingScript = item.words.join('. ') + '.';
        }
        item.script = item.recordingScript;
        return item;
    }

    async function openListeningLab(trackId, stageNumber) {
        const panel = labs.listening;
        const track = getListeningCurriculum().tracks[trackId];
        const stage = track && track.stages ? track.stages.find(item => Number(item.stage) === Number(stageNumber)) : null;
        const audioBank = listeningStageExercises(trackId, stageNumber);
        if (!panel || !track || !stage || !audioBank.length) {
            showHub('listening');
            toast('Chưa tải được bài nghe của giai đoạn này.');
            return;
        }

        const state = getSkillState('listening');
        state.audience = trackId;
        const progress = ensureListeningTrackProgress(trackId);
        progress.current = stageNumber;
        saveState();

        const useStudentVocab = trackId === 'foundation' && stageNumber === 1;
        const useAudioBank = trackId === 'thcs' || (trackId === 'foundation' && stageNumber >= 2);
        const lessonCount = audioBank.length;
        const bankVersion = trackId === 'thcs' ? getListeningCurriculum().thcsBankVersion : '';
        // Only class 9 Units 1–2 changed; keep other grades and units' listening scores.
        const questionRevision = trackId === 'thcs' && stageNumber === 4 ? '2026-11-09-g9-u1-u2-tf-mcq' : '';
        let selectedUnit = trackId === 'thcs' ? 1 : null;
        let vocabWords = [];
        let vocabUserId = null;
        if (useStudentVocab) {
            panel.style.display = '';
            panel.hidden = false;
            if (hubs.listening) hubs.listening.hidden = true;
            panel.innerHTML = '<div class="ldd-lab-feedback is-review" role="status">Đang lấy từ trong kho từ vựng của bạn…</div>';
            try {
                if (!window.LDDListeningVocab) throw new Error('Chưa kết nối được kho từ vựng.');
                const result = await window.LDDListeningVocab.getWords();
                vocabUserId = result.userId;
                vocabWords = Array.from(new Set((result.words || []).map(word =>
                    String(word || '').toLowerCase().trim()).filter(word => /^[a-z]{2,16}$/.test(word))));
            } catch (error) {
                console.error('Không tải được từ vựng cho bài nghe:', error);
                panel.innerHTML = '<div class="ldd-lab-feedback is-review">Không tải được kho từ vựng. Hãy thử mở lại giai đoạn.</div>' +
                    '<button type="button" class="ldd-roadmap-btn" data-listening-back>← Lộ trình Nghe</button>';
                panel.querySelector('[data-listening-back]').addEventListener('click', () => showHub('listening'));
                return;
            }
            if (!vocabUserId || vocabWords.length < 6) {
                panel.innerHTML = '<div class="ldd-lab-feedback is-review">' +
                    (vocabUserId ? 'Kho từ vựng của bạn hiện có ' + vocabWords.length +
                        ' từ tiếng Anh đơn lẻ phù hợp. Hãy lưu ít nhất 6 từ để làm giai đoạn đánh vần.' :
                        'Hãy đăng nhập để luyện nghe bằng kho từ vựng của mình.') + '</div>' +
                    '<button type="button" class="ldd-roadmap-btn" data-listening-back>← Lộ trình Nghe</button>';
                panel.querySelector('[data-listening-back]').addEventListener('click', () => showHub('listening'));
                return;
            }
        }
        const attemptKey = 'ldd_listening_attempt_' +
            (useStudentVocab ? 'v4' : useAudioBank ? 'v6' : 'v2') +
            '::' + trackId + '::' + stageNumber + (useStudentVocab ? '::' + vocabUserId : '') + (bankVersion ? '::' + bankVersion : '');
        let stored = null;
        try { stored = JSON.parse(localStorage.getItem(attemptKey) || 'null'); }
        catch (error) { /* Continue with a new local attempt. */ }
        const randomOrder = function (previous) {
            // A bank entry always carries its own recording, questions and answer key.
            const indices = audioBank.map((_, index) => index);
            const shuffle = values => {
                for (let i = values.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [values[i], values[j]] = [values[j], values[i]];
                }
                return values;
            };
            if (trackId === 'thcs') return indices;
            if (!useAudioBank || !previous) return useAudioBank ? shuffle(indices) : indices;
            const result = Array(indices.length).fill(-1);
            const used = new Set();
            const slots = shuffle(indices.slice()).sort((a,b) =>
                indices.filter(source => audioBank[source].referenceAudioUrls[0] !==
                    audioBank[previous[a]].referenceAudioUrls[0]).length -
                indices.filter(source => audioBank[source].referenceAudioUrls[0] !==
                    audioBank[previous[b]].referenceAudioUrls[0]).length);
            const assign = depth => {
                if (depth === slots.length) return true;
                const slot = slots[depth];
                for (const source of shuffle(indices.slice())) {
                    if (used.has(source) || audioBank[source].referenceAudioUrls[0] ===
                        audioBank[previous[slot]].referenceAudioUrls[0]) continue;
                    used.add(source);
                    result[slot] = source;
                    if (assign(depth + 1)) return true;
                    used.delete(source);
                }
                return false;
            };
            return assign(0) ? result : shuffle(indices);
        };
        const newSeed = function () { return Math.floor(Math.random() * 2147483647); };
        let order = useAudioBank && Array.isArray(stored && stored.order) &&
            stored.order.length === lessonCount && new Set(stored.order).size === lessonCount &&
            stored.order.every(index => Number.isInteger(index) && index >= 0 && index < lessonCount)
            ? stored.order.slice() : randomOrder(null);
        let variants = useAudioBank && Array.isArray(stored && stored.variants) && stored.variants.length === lessonCount
            ? stored.variants.slice() : audioBank.map(() => newSeed());
        let scores = audioBank.map((_, index) => {
            const previous = useAudioBank || useStudentVocab ? stored && stored.scores : stored;
            return Array.isArray(previous) && Number.isFinite(previous[index]) ? previous[index] : null;
        });
        if (questionRevision && stored && stored.questionRevision !== questionRevision) {
            scores = scores.map((score, index) => [1, 2].includes(audioBank[order[index]]?.unit) ? null : score);
        }
        const buildExercise = function (sourceIndex, seed) {
            const source = audioBank[sourceIndex];
            if (!useAudioBank) return source;
            // Copy the bank entry so shuffling choices never changes the answer key in the curriculum.
            const item = Object.assign({}, source);
            const nextRandom = function () {
                seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
                return seed / 4294967296;
            };
            const shuffleQuestion = function (question) {
                // T/F is always shown in the familiar True, False order.
                if (question.format === 'true_false') return Object.assign({}, question);
                const indices = question.options.map((_, i) => i);
                for (let i = indices.length - 1; i > 0; i--) {
                    const j = Math.floor(nextRandom() * (i + 1));
                    [indices[i], indices[j]] = [indices[j], indices[i]];
                }
                return Object.assign({}, question, {
                    options: indices.map(index => question.options[index]),
                    answer: indices.indexOf(Number(question.answer))
                });
            };
            const variant = seed % 2;
            if (item.coverageQuestions) item.coverageQuestions = item.coverageQuestions.map(question =>
                shuffleQuestion(Object.assign({}, question, {text: variant ?
                    'Nghe và chọn đáp án: ' + question.text.charAt(0).toLowerCase() + question.text.slice(1) : question.text})));
            if (item.questions) item.questions = item.questions.map((question,index) =>
                shuffleQuestion(Object.assign({}, question, {
                    text: variant && question.alternateText ? question.alternateText : question.text
                })));
            if (item.options) {
                const followup = shuffleQuestion({options: item.options, answer: item.answer});
                item.options = followup.options;
                item.answer = followup.answer;
            }
            return item;
        };
        const savedSpellingValid = useStudentVocab && Array.isArray(stored?.exercises) &&
            stored.exercises.length === lessonCount && stored.exercises.every((item,index) => {
                const answers = item.mode === 'spell_single' || item.mode === 'whole_word'
                    ? [item.expected] : item.mode === 'spell_tick' ? item.heard : item.words;
                const visible = (item.options || item.bank || []);
                return item.mode === audioBank[index].mode &&
                    Array.isArray(answers) && answers.length ===
                        (audioBank[index].words?.length || audioBank[index].heard?.length || 1) &&
                    answers.concat(visible).every(word => vocabWords.includes(word)) &&
                    typeof item.recordingScript === 'string';
            });
        let exercises = savedSpellingValid ? stored.exercises : useStudentVocab
            ? audioBank.map(template => buildStudentSpelling(template, vocabWords))
            : order.map((source,index) => buildExercise(source, variants[index]));
        if (useStudentVocab && !savedSpellingValid) scores = scores.map(() => null);
        const saveAttempt = function () {
            try { localStorage.setItem(attemptKey, JSON.stringify(useAudioBank ?
                {order: order, variants: variants, scores: scores, questionRevision: questionRevision} :
                useStudentVocab ? {exercises: exercises, scores: scores} : scores)); }
            catch (error) { /* Continue grading locally. */ }
        };
        if (useAudioBank || useStudentVocab) saveAttempt();
        let activeIndex = 0;
        panel.style.display = '';
        panel.hidden = false;
        if (hubs.listening) hubs.listening.hidden = true;

        const renderShell = function () {
            panel.innerHTML =
                '<div class="ldd-stage-lab-head">' +
                    '<div class="ldd-stage-lab-title-wrap"><span class="ldd-stage-lab-index">' + stageNumber + '</span><div>' +
                        '<span class="ldd-control-label">' + escapeListening(track.label) + ' · ' + escapeListening(stage.grade) + '</span>' +
                        '<h3>' + escapeListening(stage.title) + '</h3><p class="ldd-stage-lab-subtitle">' + escapeListening(stage.description) + '</p>' +
                    '</div></div>' +
                    '<button type="button" class="ldd-roadmap-btn" data-listening-back>← Lộ trình Nghe</button>' +
                '</div>' +
                (trackId === 'foundation' && stageNumber === 1
                    ? '<div class="ldd-listening-difficulty-legend"><span class="is-easy">Dễ</span><span>Trung bình</span><span>Khá</span><span>Khó</span><span class="is-hell">💀 Địa ngục</span></div>'
                    : '') +
                '<div class="ldd-listening-submit-guide"><span>Trả lời đủ các câu rồi bấm <strong>Nộp bài này và xem điểm</strong>. Điểm giai đoạn hiện tự động khi nộp đủ ' + lessonCount + ' bài. ' + (useStudentVocab ? 'Giọng đọc tiếng Anh dùng từ trong kho của bạn; làm mới giai đoạn để lấy bộ từ khác.' :
                        useAudioBank ? (trackId === 'thcs' ? 'Chọn Unit để luyện; câu hỏi theo thứ tự MP3, vị trí đáp án thay đổi mỗi lượt.' : 'Mỗi lượt rút bài nghe kèm câu hỏi từ ngân hàng MP3.') : '') + '</span>' +
                    '<strong data-listening-stage-count aria-live="polite">0/' + lessonCount + ' đã nộp</strong></div>' +
                (useAudioBank || useStudentVocab ? '<div class="ldd-lab-actions"><button type="button" class="ldd-roadmap-btn" data-listening-new-attempt>Làm mới giai đoạn</button></div>' : '') +
                (trackId === 'thcs' ? '<label class="ldd-listening-unit-picker">Chọn Unit <select data-listening-unit aria-label="Chọn Unit nghe">' + Array.from(new Set(audioBank.map(item => item.unit))).map(unit => '<option value="' + unit + '">Unit ' + unit + ' · 3 bài nghe</option>').join('') + '</select></label>' : '') +
                '<div class="ldd-listening-bank">' +
                    '<div class="ldd-listening-lesson-list" data-listening-list></div>' +
                    '<div class="ldd-listening-exercise" data-listening-exercise></div>' +
                '</div>';

            panel.querySelector('[data-listening-back]').addEventListener('click', () => showHub('listening'));
            const unitPicker = panel.querySelector('[data-listening-unit]');
            if (unitPicker) unitPicker.addEventListener('change', () => {
                stopListeningPlayback(panel);
                selectedUnit = Number(unitPicker.value);
                activeIndex = exercises.findIndex(item => item.unit === selectedUnit);
                renderList();
                renderExercise(activeIndex);
            });
            if (useAudioBank || useStudentVocab) panel.querySelector('[data-listening-new-attempt]').addEventListener('click', async () => {
                const button = panel.querySelector('[data-listening-new-attempt]');
                button.disabled = true;
                stopListeningPlayback(panel);
                if (useStudentVocab) {
                    try {
                        const result = await window.LDDListeningVocab.getWords(true);
                        if (result.userId !== vocabUserId) { showHub('listening'); return; }
                        const fresh = Array.from(new Set(result.words.map(word =>
                            String(word || '').toLowerCase().trim()).filter(word => /^[a-z]{2,16}$/.test(word))));
                        if (fresh.length < 6) {
                            toast('Kho từ vựng cần ít nhất 6 từ tiếng Anh đơn lẻ.');
                            button.disabled = false;
                            return;
                        }
                        vocabWords = fresh;
                    } catch (error) {
                        console.error('Không làm mới được kho từ vựng:', error);
                        toast('Chưa tải được kho từ vựng mới. Hãy thử lại.');
                        button.disabled = false;
                        return;
                    }
                    exercises = audioBank.map((template,index) =>
                        buildStudentSpelling(template, vocabWords, exercises[index]));
                } else {
                    order = randomOrder(order);
                    variants = variants.map(() => newSeed());
                    exercises = order.map((source,index) => buildExercise(source, variants[index]));
                }
                scores = scores.map(() => null);
                activeIndex = trackId === 'thcs' ? exercises.findIndex(item => item.unit === selectedUnit) : 0;
                saveAttempt();
                renderList();
                renderExercise(activeIndex);
                button.disabled = false;
            });
            renderList();
            renderExercise(activeIndex);
            if (scores.every(value => value !== null)) completeStage();
        };

        const renderList = function () {
            const list = panel.querySelector('[data-listening-list]');
            const count = panel.querySelector('[data-listening-stage-count]');
            if (count) {
                const finished = scores.filter(value => value !== null);
                count.textContent = finished.length === exercises.length
                    ? 'Đã nộp ' + lessonCount + '/' + lessonCount + ' · ' + Math.round(finished.reduce((sum,value) => sum + value, 0) / finished.length) + '/100'
                    : finished.length + '/' + lessonCount + ' đã nộp';
            }
            list.innerHTML = exercises.map((item,index) =>
                '<button type="button" class="ldd-listening-lesson' + (index === activeIndex ? ' is-active' : '') + (scores[index] !== null && scores[index] >= 80 ? ' is-done' : scores[index] !== null ? ' is-wrong' : '') + '" data-listening-index="' + index + '"' + (trackId === 'thcs' && item.unit !== selectedUnit ? ' hidden' : '') + '>' +
                    '<span class="ldd-listening-lesson-no">' + String(trackId === 'thcs' ? item.lesson : index + 1).padStart(2, '0') + '</span>' +
                    '<span><strong>' + escapeListening(item.title) + '</strong>' +
                    (item.difficulty ? '<span class="ldd-listening-audience-badge">' + escapeListening(item.difficulty) + '</span>' : '') +
                    '<small>' + (scores[index] === null ? 'Chưa làm' : scores[index] + '/100') + '</small></span>' +
                '</button>'
            ).join('');
            list.querySelectorAll('[data-listening-index]').forEach(button => {
                button.addEventListener('click', function () {
                    stopListeningPlayback(panel);
                    activeIndex = Number(this.dataset.listeningIndex);
                    renderList();
                    renderExercise(activeIndex);
                });
            });
        };

        const renderExercise = function (index) {
            const item = exercises[index];
            if (trackId === 'thcs' && selectedUnit !== item.unit) {
                selectedUnit = item.unit;
                panel.querySelector('[data-listening-unit]').value = String(selectedUnit);
                renderList();
            }
            const host = panel.querySelector('[data-listening-exercise]');
            stopListeningPlayback(panel);
            let taskHtml = '';
            if (item.type === 'spelling') taskHtml = renderSpellingTask(item);
            else if (item.type === 'qa_transcribe') taskHtml = renderQaTranscribe(item, false);
            else if (item.type === 'qa_choice') taskHtml = renderQaTranscribe(item, true);
            else if (item.type === 'dialogue_gap') taskHtml = renderDialogueGap(item);
            else if (item.type === 'mcq_set') taskHtml = renderMcqSet(item);

            host.innerHTML =
                '<div class="ldd-listening-exercise-top"><div><span class="ldd-control-label">' + (trackId === 'thcs' ? 'Unit ' + item.unit + ' · Bài ' + item.lesson + ' / 3' : 'Bài ' + (index + 1) + ' / ' + lessonCount) + '</span><h4>' + escapeListening(item.title) + '</h4>' +
                    '<span class="ldd-listening-audience-badge is-large">' + escapeListening(stage.grade) + (item.difficulty ? ' · ' + escapeListening(item.difficulty) : '') + '</span></div>' +
                    '<span class="ldd-listening-progress-mini">' + scores.filter(value => value !== null).length + '/' + lessonCount + ' đã làm</span></div>' +
                listeningAudioHtml(item, trackId, stageNumber) +
                renderListeningTimeline(item, taskHtml) +
                '<div class="ldd-lab-actions"><button type="button" class="ldd-roadmap-btn is-primary" data-listening-submit>Nộp bài này và xem điểm</button></div>' +
                '<div class="ldd-lab-feedback" data-listening-feedback hidden></div>';

            if (isEasySpelling(item)) attachListeningSpellingSpeech(host, item);
            else attachListeningPlaylist(host, item);

            const orderBank = host.querySelector('[data-spell-order-bank]');
            const orderAnswer = host.querySelector('[data-spell-order-answer]');
            if (orderBank && orderAnswer) {
                const chosen = [];
                orderBank.querySelectorAll('[data-spell-order-word]').forEach(button => {
                    button.addEventListener('click', function () {
                        if (this.disabled) return;
                        chosen.push(this.dataset.spellOrderWord);
                        this.disabled = true;
                        orderAnswer.innerHTML = chosen.map((word,idx) =>
                            '<span data-chosen-word="' + escapeListening(word) + '">' + (idx + 1) + '. ' + escapeListening(word) + '</span>'
                        ).join('');
                    });
                });
            }

            host.querySelectorAll('[data-followup]').forEach(button => {
                button.addEventListener('click', function () {
                    host.querySelectorAll('[data-followup]').forEach(node => {
                        node.classList.remove('is-selected', 'is-correct', 'is-wrong');
                        node.setAttribute('aria-pressed', 'false');
                    });
                    this.classList.add('is-selected');
                    this.setAttribute('aria-pressed', 'true');
                    host.querySelector('[data-listening-feedback]').hidden = true;
                });
            });
            host.querySelectorAll('[data-listening-q]').forEach(button => {
                button.addEventListener('click', function () {
                    const q = this.dataset.listeningQ;
                    host.querySelectorAll('[data-listening-q="' + q + '"]').forEach(node => {
                        node.classList.remove('is-selected', 'is-correct', 'is-wrong');
                        node.setAttribute('aria-pressed', 'false');
                    });
                    this.classList.add('is-selected');
                    this.setAttribute('aria-pressed', 'true');
                    host.querySelector('[data-listening-feedback]').hidden = true;
                });
            });

            host.querySelector('[data-listening-submit]').addEventListener('click', function () {
                const missing = missingListeningAnswer(item, host);
                const feedback = host.querySelector('[data-listening-feedback]');
                if (missing) {
                    feedback.hidden = false;
                    feedback.className = 'ldd-lab-feedback is-review';
                    feedback.textContent = 'Hãy trả lời đủ các câu của bài này trước khi nộp.';
                    missing.focus();
                    return;
                }
                const result = gradeListeningExercise(item, host);
                scores[index] = result.score;
                saveAttempt();
                const details = listeningResultHtml(item, host);
                const stageScore = completeStage();
                const nextIndex = scores.findIndex((value,offset) =>
                    value === null && offset > index);
                const remainingIndex = nextIndex !== -1 ? nextIndex : scores.findIndex(value => value === null);
                feedback.hidden = false;
                feedback.className = 'ldd-lab-feedback ' + (result.score >= 80 ? 'is-success' : 'is-review');
                feedback.innerHTML = '<span class="ldd-feedback-score">' + result.score + '/100</span><strong>' +
                    (result.score >= 80 ? 'Đạt bài này.' : 'Chưa đạt 80%.') + '</strong><p>' + escapeListening(result.detail) + '</p>' +
                    details +
                    (stageScore === null ? '' : '<div class="ldd-listening-stage-result"><strong>Điểm giai đoạn: ' +
                        stageScore + '/100 · ' + lessonCount + ' bài</strong><p>' +
                        (stageScore >= SCORE_TO_COMPLETE ? 'Đã đạt giai đoạn này.' :
                            'Chưa đạt mốc 80%. Bạn có thể mở bài trong danh sách và nộp lại để cải thiện.') +
                        '</p></div>') +
                    '<div class="ldd-lab-actions"><button type="button" class="ldd-roadmap-btn is-primary" data-listening-next>' +
                    (remainingIndex === -1 ? 'Về lộ trình →' : 'Bài tiếp theo →') + '</button>' +
                    (useAudioBank || useStudentVocab ? '<button type="button" class="ldd-roadmap-btn" data-listening-retry>' +
                        (useStudentVocab ? 'Làm lại với từ khác' : 'Đổi câu hỏi · làm lại bài này') + '</button>' : '') + '</div>';
                if (useAudioBank || useStudentVocab) feedback.querySelector('[data-listening-retry]').addEventListener('click', () => {
                    if (useStudentVocab) exercises[index] = buildStudentSpelling(audioBank[index], vocabWords, exercises[index]);
                    else {
                        variants[index] = (newSeed() & ~1) | (variants[index] % 2 ? 0 : 1);
                        exercises[index] = buildExercise(order[index], variants[index]);
                    }
                    scores[index] = null;
                    saveAttempt();
                    renderList();
                    renderExercise(index);
                });
                feedback.querySelector('[data-listening-next]').addEventListener('click', () => {
                    if (remainingIndex === -1) {
                        showHub('listening');
                        return;
                    }
                    activeIndex = remainingIndex;
                    renderList();
                    renderExercise(activeIndex);
                    panel.querySelector('[data-listening-exercise]').scrollIntoView({ behavior: 'smooth', block: 'start' });
                });
                renderList();
                feedback.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            });
        };

        const completeStage = function () {
            if (scores.some(value => value === null)) return null;
            const score = Math.round(scores.reduce((sum,value) => sum + value, 0) / scores.length);
            if (score >= SCORE_TO_COMPLETE) {
                if (!progress.completed.includes(stageNumber)) progress.completed.push(stageNumber);
                progress.completed.sort((a,b) => a - b);
                progress.current = Math.min(track.stages.length, stageNumber + 1);
                saveState();
            }
            return score;
        };

        renderShell();
    }

    function buildReadingLab() {
        const tab = document.getElementById(SKILLS.reading.tabId);
        if (!tab) return;
        const panel = document.createElement('section');
        panel.id = 'ldd-reading-lab-panel';
        panel.className = 'ldd-stage-lab';
        panel.hidden = true;
        tab.appendChild(panel);
        labs.reading = panel;
    }

    function readingTrackForAudience(audience) {
        if (audience === 'work') return 'work';
        if (audience === 'exam10' || audience === 'thpt' || audience === 'ielts') return 'exam';
        return 'school';
    }

    function openReadingLab(stageNumber) {
        const panel = labs.reading;
        const state = getSkillState('reading');
        const exercise = READING_TRACKS[readingTrackForAudience(state.audience)][stageNumber - 1];
        const selected = new Array(exercise.questions.length).fill(null);
        panel.style.display = '';
        panel.hidden = false;
        panel.innerHTML =
            '<div class="ldd-stage-lab-head">' +
                '<div class="ldd-stage-lab-title-wrap"><span class="ldd-stage-lab-index">' + stageNumber + '</span><div><h3>' + SKILLS.reading.stages[stageNumber - 1].title + '</h3><p class="ldd-stage-lab-subtitle">Bài luyện cho mục tiêu ' + audienceLabel(state.audience) + ' · ' + exercise.title + '</p></div></div>' +
                '<button type="button" class="ldd-roadmap-btn" data-reading-back>← Lộ trình Đọc</button>' +
            '</div>' +
            '<div class="ldd-lab-card">' +
                '<div class="ldd-reading-passage">' + exercise.passage + '</div>' +
                '<div class="ldd-reading-questions">' + exercise.questions.map((question, qIndex) =>
                    '<div class="ldd-reading-question"><h4>Câu ' + (qIndex + 1) + '. ' + question[0] + '</h4><div class="ldd-reading-answers">' +
                    question[1].map((answer, aIndex) => '<button type="button" class="ldd-reading-answer" data-reading-q="' + qIndex + '" data-reading-a="' + aIndex + '">' + answer + '</button>').join('') +
                    '</div></div>'
                ).join('') + '</div>' +
                '<div class="ldd-lab-actions"><button type="button" class="ldd-roadmap-btn is-primary" data-reading-submit>Nộp bài và xem kết quả</button></div>' +
                '<div class="ldd-lab-feedback" data-reading-feedback hidden></div>' +
            '</div>';

        panel.querySelector('[data-reading-back]').addEventListener('click', () => showHub('reading'));
        panel.querySelectorAll('[data-reading-q]').forEach(button => {
            button.addEventListener('click', function () {
                const q = Number(this.dataset.readingQ);
                selected[q] = Number(this.dataset.readingA);
                panel.querySelectorAll('[data-reading-q="' + q + '"]').forEach(item => item.classList.remove('is-selected'));
                this.classList.add('is-selected');
            });
        });
        panel.querySelector('[data-reading-submit]').addEventListener('click', function () {
            if (selected.some(answer => answer === null)) {
                toast('Bạn hãy trả lời đủ các câu trước khi nộp bài.');
                return;
            }
            let correct = 0;
            exercise.questions.forEach((question, qIndex) => {
                if (selected[qIndex] === question[2]) correct++;
                panel.querySelectorAll('[data-reading-q="' + qIndex + '"]').forEach(item => {
                    const answer = Number(item.dataset.readingA);
                    item.disabled = true;
                    if (answer === question[2]) item.classList.add('is-correct');
                    else if (answer === selected[qIndex]) item.classList.add('is-wrong');
                });
            });
            const score = Math.round(correct / exercise.questions.length * 100);
            const feedback = panel.querySelector('[data-reading-feedback]');
            feedback.hidden = false;
            feedback.className = 'ldd-lab-feedback ' + (score >= SCORE_TO_COMPLETE ? 'is-success' : 'is-review');
            feedback.innerHTML = '<span class="ldd-feedback-score">' + score + '% · ' + correct + '/' + exercise.questions.length + ' câu đúng</span>' +
                (score >= SCORE_TO_COMPLETE ? 'Bạn đã đạt yêu cầu của giai đoạn này. Giai đoạn tiếp theo đã được đề xuất trên lộ trình.' : 'Bạn chưa đạt mốc 80%. Hãy xem đáp án được tô xanh, đọc lại bài và thử lại.') +
                '<div class="ldd-lab-actions"><button type="button" class="ldd-roadmap-btn" data-reading-retry>Làm lại</button><button type="button" class="ldd-roadmap-btn is-primary" data-reading-route>Về lộ trình</button></div>';
            window.dispatchEvent(new CustomEvent('ldd:skill-result', { detail: { skill: 'reading', stage: stageNumber, score: score } }));
            feedback.querySelector('[data-reading-retry]').addEventListener('click', () => openReadingLab(stageNumber));
            feedback.querySelector('[data-reading-route]').addEventListener('click', () => showHub('reading'));
            feedback.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    }

    function buildWritingLab() {
        const tab = document.getElementById(SKILLS.writing.tabId);
        if (!tab) return;
        const panel = document.createElement('section');
        panel.id = 'ldd-writing-stage2-panel';
        panel.className = 'ldd-stage-lab';
        panel.hidden = true;
        tab.appendChild(panel);
        labs.writing = panel;
    }

    function openWritingLab() {
        const panel = labs.writing;
        const state = getSkillState('writing');
        const task = WRITING_TASKS[state.audience] || WRITING_TASKS.thcs;
        panel.style.display = '';
        panel.hidden = false;
        panel.innerHTML =
            '<div class="ldd-stage-lab-head">' +
                '<div class="ldd-stage-lab-title-wrap"><span class="ldd-stage-lab-index">2</span><div><h3>Liên kết câu thành đoạn</h3><p class="ldd-stage-lab-subtitle">Bài luyện cho mục tiêu ' + audienceLabel(state.audience) + '</p></div></div>' +
                '<button type="button" class="ldd-roadmap-btn" data-writing-back>← Lộ trình Viết</button>' +
            '</div>' +
            '<div class="ldd-lab-card">' +
                '<div class="ldd-writing-brief"><strong>' + task.title + '</strong><br>' + task.brief + '</div>' +
                '<span class="ldd-control-label">Từ nối có thể sử dụng</span>' +
                '<div class="ldd-writing-prompts">' + task.prompts.map(prompt => '<span>' + prompt + '</span>').join('') + '</div>' +
                '<textarea class="ldd-writing-area" data-writing-area placeholder="Write your paragraph here..."></textarea>' +
                '<div class="ldd-writing-live-stats"><span data-writing-words>0 từ</span><span data-writing-sentences>0 câu</span><span data-writing-connectors>0 từ nối</span></div>' +
                '<div class="ldd-lab-actions"><button type="button" class="ldd-roadmap-btn is-primary" data-writing-submit>Kiểm tra đoạn văn</button></div>' +
                '<div class="ldd-lab-feedback" data-writing-feedback hidden></div>' +
            '</div>';

        const textarea = panel.querySelector('[data-writing-area]');
        const updateStats = function () {
            const metrics = writingMetrics(textarea.value, task);
            panel.querySelector('[data-writing-words]').textContent = metrics.words + ' từ / cần ' + task.minWords;
            panel.querySelector('[data-writing-sentences]').textContent = metrics.sentences + ' câu / cần ' + task.minSentences;
            panel.querySelector('[data-writing-connectors]').textContent = metrics.connectors + ' từ nối / cần 2';
        };
        textarea.addEventListener('input', updateStats);
        panel.querySelector('[data-writing-back]').addEventListener('click', () => showHub('writing'));
        panel.querySelector('[data-writing-submit]').addEventListener('click', function () {
            const text = textarea.value.trim();
            if (!text) {
                toast('Bạn hãy viết đoạn văn trước khi kiểm tra.');
                textarea.focus();
                return;
            }
            const metrics = writingMetrics(text, task);
            const checks = [
                { pass: metrics.words >= task.minWords, text: 'Đủ ít nhất ' + task.minWords + ' từ' },
                { pass: metrics.sentences >= task.minSentences, text: 'Có ít nhất ' + task.minSentences + ' câu hoàn chỉnh' },
                { pass: metrics.connectors >= 2, text: 'Dùng ít nhất 2 từ nối phù hợp' },
                { pass: metrics.surface, text: 'Câu bắt đầu bằng chữ hoa và kết thúc bằng dấu câu' },
                { pass: metrics.topicHits >= 2, text: 'Nội dung bám sát chủ đề đã chọn' }
            ];
            const passed = checks.filter(check => check.pass).length;
            const score = passed * 20;
            const feedback = panel.querySelector('[data-writing-feedback]');
            feedback.hidden = false;
            feedback.className = 'ldd-lab-feedback ' + (score >= SCORE_TO_COMPLETE ? 'is-success' : 'is-review');
            feedback.innerHTML = '<span class="ldd-feedback-score">' + score + '/100 · đạt ' + passed + '/5 tiêu chí</span><ul>' +
                checks.map(check => '<li>' + (check.pass ? '✓ ' : '• ') + check.text + '</li>').join('') + '</ul>' +
                (score >= SCORE_TO_COMPLETE ? '<strong>Đoạn văn đạt yêu cầu của Giai đoạn 2.</strong>' : '<strong>Hãy chỉnh những tiêu chí còn thiếu rồi kiểm tra lại.</strong>') +
                '<div class="ldd-lab-actions"><button type="button" class="ldd-roadmap-btn" data-writing-edit>Tiếp tục chỉnh sửa</button><button type="button" class="ldd-roadmap-btn is-primary" data-writing-route>Về lộ trình</button></div>';
            window.dispatchEvent(new CustomEvent('ldd:skill-result', { detail: { skill: 'writing', stage: 2, score: score } }));
            feedback.querySelector('[data-writing-edit]').addEventListener('click', () => textarea.focus());
            feedback.querySelector('[data-writing-route]').addEventListener('click', () => showHub('writing'));
            feedback.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        updateStats();
    }

    function writingMetrics(text, task) {
        const clean = String(text || '').trim();
        const words = clean ? clean.split(/\s+/).filter(Boolean).length : 0;
        const sentenceParts = clean.split(/[.!?]+/).map(item => item.trim()).filter(Boolean);
        const sentences = sentenceParts.length;
        const lower = clean.toLowerCase();
        const connectors = task.prompts.filter(prompt => lower.includes(prompt.toLowerCase())).length;
        const topicHits = task.keywords.filter(keyword => lower.includes(keyword.toLowerCase())).length;
        const surface = sentenceParts.length > 0 && sentenceParts.every(sentence => /^[A-Z]/.test(sentence)) && /[.!?]\s*$/.test(clean);
        return { words, sentences, connectors, topicHits, surface };
    }

    function replaceMenuIcons() {
        const menuItems = {
            'tab-luyen-nghe': 'headphones',
            'tab-luyen-noi': 'microphone',
            'tab-luyen-doc': 'book',
            'tab-luyen-viet': 'pen'
        };
        Object.entries(menuItems).forEach(([target, icon]) => {
            const button = document.querySelector('[data-main-target="' + target + '"]');
            if (!button || button.querySelector('.ldd-menu-skill-icon')) return;
            Array.from(button.childNodes).forEach(node => {
                if (node.nodeType === Node.TEXT_NODE) node.nodeValue = String(node.nodeValue || '').replace(/^\s*[🎧🗣️📖✍️]\s*/u, '');
            });
            const iconNode = document.createElement('span');
            iconNode.className = 'ldd-menu-skill-icon';
            iconNode.setAttribute('aria-hidden', 'true');
            iconNode.innerHTML = iconSvg(icon);
            button.insertBefore(iconNode, button.firstChild);
        });
    }

    function toast(message) {
        if (window.vocabTap && typeof window.vocabTap.toast === 'function') {
            window.vocabTap.toast(message, 'info');
            return;
        }
        const container = document.getElementById('app-toast-container');
        if (!container) return;
        const item = document.createElement('div');
        item.className = 'app-toast';
        item.textContent = message;
        container.appendChild(item);
        window.setTimeout(() => item.remove(), 3200);
    }

    function installListeningTabObserver() {
        const tab = document.getElementById(SKILLS.listening.tabId);
        if (!tab || tab.dataset.lddListeningLoadObserver === '1') return;
        tab.dataset.lddListeningLoadObserver = '1';

        const refreshWhenActive = function () {
            if (tab.classList.contains('active')) renderListeningHub();
        };
        new MutationObserver(refreshWhenActive).observe(tab, {
            attributes: true,
            attributeFilter: ['class']
        });
        refreshWhenActive();
    }

    function init() {
        replaceMenuIcons();
        buildPlacementModal();
        buildListeningLab();
        buildReadingLab();
        buildWritingLab();
        Object.keys(SKILLS).forEach(buildHub);
        installListeningTabObserver();
        installResultBridge();
    }

    ready(init);
})();
