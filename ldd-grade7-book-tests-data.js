/* Mai Lan Hương – Hà Thanh Uyên: Bài tập Tiếng Anh 7 (Global Success).
   Verbatim transcription checked against uploaded scanned book, TEST FOR UNIT 1,
   printed pages 12–15 (PDF pages 14–17); answers against printed pp. 178–179.
   Do not publish unverified OCR as exercises for the remaining units. */
(function () {
  'use strict';
  const c=(text,options)=>({text,options,type:'choice'});
  const t=(text)=>({text,type:'written'});
  const m=(text)=>({text,type:'match'});
  const units=[
    'HOBBIES','HEALTHY LIVING','COMMUNITY SERVICE','MUSIC AND ARTS',
    'FOOD AND DRINK','A VISIT TO A SCHOOL','TRAFFIC','FILMS',
    'FESTIVALS AROUND THE WORLD','ENERGY SOURCES',
    'TRAVELLING IN THE FUTURE','ENGLISH-SPEAKING COUNTRIES'
  ];
  const tests=[{
    id:'mlh7-unit1-test',unit:1,title:'TEST FOR UNIT 1',bookPages:'12–15',
    pdfPages:'14–17',verified:true,
    source:'Bài tập Tiếng Anh 7 – Mai Lan Hương, Hà Thanh Uyên',
    sections:[
      {label:'I',title:'Choose the word whose underlined part is pronounced differently from the others.',questions:[
        c('', ['exciting','excellent','experience','expensive']),
        c('', ['hobby','cycle','bye','why']),
        c('', ['pottery','collect','melody','monopoly']),
        c('', ['heard','bird','world','picture']),
        c('', ['bird-watching','children','school','challenge'])
      ],underlines:[['ex','ex','ex','ex'],['y','y','y','y'],['o','o','o','o'],['ear','ir','or','ure'],['ch','ch','ch','ch']]},
      {label:'II',title:'Match the word(s) in A with the rest in B to make a complete sentence.',type:'match',
        choices:[
          'helps you learn about different countries and their currencies.',
          'needs a pattern, a needle and threads.',
          'is the process of cutting a piece of wood to make decorative objects.',
          'means making very small replicas of real objects.',
          'is the practice of growing and cultivating plants.',
          'develops your imagination and widens your knowledge.'
        ],
        questions:[m('Model making'),m('Coin collecting'),m('Reading'),m('Sewing'),m('Woodcarving'),m('Gardening')]},
      {label:'III',title:'Choose the best answer a, b, c, or d to complete the sentence.',questions:[
        c('My father can make beautiful pieces of art ______ empty eggshells.', ['of','from','in','into']),
        c('Why don’t you take ______ a new hobby?', ['up','in','over','after']),
        c('Collecting cars is a(n) ______ hobby. It costs a lot of money.', ['interesting','cheap','expensive','unusual']),
        c('More people are ______ birds today than ever before.', ['seeing','looking','hearing','watching']),
        c('Do you enjoy ______ board games?', ['play','to play','playing','played']),
        c('Be careful not to drop it; it’s very ______.', ['unique','fragile','difficult','unusual']),
        c('Sam and I ______ the same hobby. We both like playing computer games.', ['share','play','do','work']),
        c('I hope he’ll teach me ______ to do eggshell carving.', ['what','where','how','when']),
        c('______ have you had your hobby? ~ For three years.', ['How much','How long','How often','When']),
        c('“I think model making is an expensive hobby.” “______. It’s incredibly cheap.”', ['You’re right','Certainly','No matter','Not at all'])
      ]},
      {label:'IV',title:'Complete the sentences with the correct form or tense of the verb play, go, do or collect.',questions:[
        t('______ Alex ______ computer games at the weekend?'),
        t('We ______ camping in Dam Sen Park yesterday.'),
        t('______ you ______ coins some day in the future?'),
        t('Do you want ______ mountain biking with me this weekend?'),
        t('My grandpa enjoys ______ gardening in his free time.'),
        t('My uncle ______ karate when he was young.'),
        t('The children ______ volleyball on the beach at the moment.'),
        t('When I’m waiting for the train, I usually ______ Sudoku puzzles.'),
        t('She dislikes ______ chess because she finds it boring.'),
        t('Nick’s hobby is ______ postcards. He has postcards from countries all over the world.')
      ]},
      {label:'V',title:'Supply the correct form of the words in brackets.',questions:[
        t('Rossie has a large ______ of dolls. (collect)'),
        t('A ______ is someone who enjoys watching birds. (birdwatch)'),
        t('My sister’s hobby is ______. She took a lot of nice photos. (photo)'),
        t('I find woodcarving ______ because it’s a creative activity. (interest)'),
        t('______ eggshells are unique gifts for family and friends. (carve)'),
        t('A hobby is an ______ that you do for pleasure. (act)'),
        t('I think collecting glass bottles is ______. (usual)'),
        t('Susan is very ______ and she paints very well. (create)')
      ]},
      {label:'VI',title:'There is one mistake in each sentence. Underline and correct the mistake.',questions:[
        t('Nam is my classmates. He watches TV every night.'),
        t('I think collecting stamps are interesting.'),
        t('My dad cooks very good. He loves preparing meals for our family.'),
        t('I enjoy to ride my bike to school.'),
        t('We usually go in a small lake out of the city at weekends.'),
        t('I don’t collecting anything for a hobby.'),
        t('We like doing fishing because it is relaxing.'),
        t('Do your sister find bird-watching interesting?')
      ]},
      {label:'VII',title:'Match the questions with the answers.',type:'match',
        choices:[
          'I think it is dangerous.',
          'Nope, I have another plan.',
          'Maybe. I find it really interesting.',
          'Yes, she enjoys mountain biking.',
          'No, she loves going to the cinema.',
          'About three years ago.',
          'Because it takes too much time.',
          'Swimming and playing chess.'
        ],questions:[
          m('Will you go swimming tomorrow?'),
          m('Does your mother like watching films on TV?'),
          m('What do you think about windsurfing?'),
          m('Will you take up carving eggshells someday?'),
          m('Why do you find making models boring?'),
          m('What are your hobbies?'),
          m('When did your brother start painting?'),
          m('Does she have any difficult hobby?')
        ]},
      {label:'VIII',title:'Choose the word which best fits each gap.',
        passage:'Many people (1)______ crafting with paper. The materials are readily available and don’t cost much; and no super special talents are needed. Anyone (2)______ be a paper crafter.\n\nThere are many different paper craft techniques. Origami is one of ancient techniques developed in Japan where squares of paper are (3)______ and formed into various objects such as flowers, animals, and boxes. Card (4)______ is also a favourite paper craft technique. Birthday cards are the most popular greeting cards, followed by Christmas cards. Receiving a (5)______ card is a special gift, because of the time and effort someone spent making it. It lets the recipient know just how much you care (6)______ them.',
        questions:[
          c('', ['enjoy','decide','want','learn']),
          c('', ['must','should','can','will']),
          c('', ['wrapped','folded','torn','taken']),
          c('', ['making','doing','changing','receiving']),
          c('', ['handmake','handmaking','handmade','making hand']),
          c('', ['in','on','over','about'])
        ]},
      {label:'IX',title:'Read the text carefully, then answer the questions.',
        passage:'My name’s Susan. I have two favourite hobbies. My first hobby is reading. I started to do it when I was four years old. The first time I did it, I felt interested. So I kept reading. I enjoy reading because it can make me relaxed and calm. Moreover, it can give me an imagination, so I can write books in the future. I can learn the different cultures and customs of other countries in the world, too.\n\nMy second hobby is gardening. I have made a small garden and planted many beds of flowers. In the spring season, my garden is full of beautiful flowers. I have a separate plot for vegetables – carrots, potatoes, etc. In the evening, I water the plants and remove the weeds. I love sitting in my garden and reading my books. It is very pleasant to be there!',
        questions:[
          t('What are Susan’s hobbies?'),
          t('When did she start reading?'),
          t('How did she feel when she first read a book?'),
          t('Why does she enjoy reading?'),
          t('What has she planted in her garden?'),
          t('When does she water the plants?')
        ]},
      {label:'X',title:'Write sentences, using the cues given.',questions:[
        t('I/ enjoy/ play/ sports/ because/ it/ good/ health'),
        t('your children/ go/ camp/ every summer holiday?'),
        t('I/ think/ photography/ can/ expensive hobby'),
        t('My cousin/ give/ me/ book/ gift/ next birthday'),
        t('He/ find/ mountain climbing/ dangerous/ so/ he/ not take/ it'),
        t('James/ always/ wear/ knee support/ when/ he/ go/ running')
      ]}
    ]
  }];
  window.LDDGrade7BookTests={source:'Bài tập Tiếng Anh 7 – Mai Lan Hương, Hà Thanh Uyên (Global Success)',units,tests};
})();