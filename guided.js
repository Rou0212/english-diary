// Short, deterministic conversation prompts for use without a network.
(() => {
  'use strict';

  // Within each topic, prompts progress from concrete facts to more open-ended ones.
  function ask(q, zh, hint, sample, tip) {
    return { q, zh, hint, sample, tip };
  }

  const subjects = [
    {
      match: /購物|逛街|買|百貨|商場|商店|折扣|衣服|鞋子|\b(shop(?:ping|ped|s)?|mall|stores?|buy(?:ing)?|bought|purchased?|clothes|shoes?|jeans|jackets?|sneakers?|discounts?)\b/i,
      phrase: 'try it on 是「試穿看看」。要說試穿鞋子時，用 try them on。',
      prompts: [
        ask('What did you buy?', '你買了什麼？', '用 I bought … 說出一樣東西。只逛沒買，也可以說 I just looked around.', 'I bought a pair of shoes.', '說一雙鞋要用 a pair of shoes。把 pair of 連起來念。'),
        ask('What kind of stores do you like?', '你喜歡逛哪一種店？', '用 I like … 接商店種類，例如 bookstores 或 clothing stores。', 'I like small bookstores.', '說喜歡哪一類店時，可以用複數。記得把 stores 結尾的音帶出來。'),
        ask('What matters most to you when you shop?', '買東西時，你最在意什麼？', '用 I care most about … 說明你在意價格、外觀或實用性。', 'I care most about comfort because I walk a lot.', 'care about 表示「在意」。把重音放在真正在意的特點上。'),
        ask('How do you decide if something is worth the price?', '你怎麼判斷一樣東西值不值得買？', '用 I think about how often … 估算自己會用幾次。', "I think about how often I'll actually use it.", 'worth 後面可以直接接 the price。說出判斷方法時，重讀 often。'),
        ask('When would you pass up a good deal?', '什麼時候即使很划算，你也會放棄？', '用 Even if …, I’d … 說明自己購物的原則。', "Even if it were half price, I'd pass if I didn't need it.", 'pass up 是放棄機會。先說讓步條件，停頓一下，再帶出決定。')
      ]
    },
    {
      match: /飲食|食物|美食|餐|飯|甜點|咖啡|手搖|珍奶|麵|火鍋|吃|喝|夜市|\b(food|meals?|eat(?:en|ing)?|ate|dinner|lunch|breakfast|brunch|restaurants?|cook(?:ed|ing)?|bake[sd]?|drinks?|drank|coffee|caf[eé]|teas?|boba|pizza|rice|sushi|desserts?|noodles?|dumplings?|cake|bread|delicious|spicy|night market)\b/i,
      phrase: '想說「好想吃」可以用 I’m craving …，例如 I’m craving noodles.',
      prompts: [
        ask('What do you like to eat or drink?', '你喜歡吃什麼或喝什麼？', '用 I like … 加上一種食物或飲料。', 'I like milk tea.', 'milk tea 的兩個字一起說，milk 結尾的 k 輕輕收住。'),
        ask('How does it taste?', '吃起來或喝起來如何？', '用 It tastes … 搭配 sweet、salty 或 spicy。', "It's a little sweet, but I like it.", '說 a little 時可以輕輕帶過，重音放在描述味道的字上。'),
        ask('Where would you take a friend for a good meal?', '你會帶朋友去哪裡吃頓好料？', '用 I’d take them to … 說地點，再補一句推薦的原因。', "I'd take them to a little place near the station for dumplings.", 'a little place 可以指一間小店。說完地點再介紹必點的菜。'),
        ask('What makes a meal memorable for you?', '一頓飯要有什麼，才會讓你難忘？', '用 What I remember most is … 分享一個細節。', 'What I remember most is the smell of fresh bread in the kitchen.', '把 What I remember most 當成一組，接著重讀那個讓你難忘的細節。'),
        ask('How would you describe a local specialty to someone who has never tried it?', '你會如何向沒吃過的人形容一道在地特色料理？', '用 It’s a bit like …, except … 先打比方，再點出差異。', "It's a bit like a pancake, except it's thin, flaky and full of scallions.", 'flaky 可以形容層次分明的酥皮。列出形容詞時，最後一個詞語調往下降。')
      ]
    },
    {
      match: /出差|職場|工作|上班|加班|主管|公司|會議|專案|同事|\b(work(?:ed|ing)?|jobs?|offices?|boss|teams?|projects?|meetings?|colleagues?|co-?workers?|deadlines?|reports?|presentations?|clients?|career|overtime|shifts?)\b/i,
      phrase: '用 I’m working on … 說手邊的任務，例如 I’m working on a report.',
      prompts: [
        ask('What do you do at work?', '你上班時做哪些事？', '用 I 加動詞說一件常做的事。', 'I help customers.', '可以把 help 和 customers 的第一個音節說得清楚一點。'),
        ask('What time do you usually finish work?', '你通常幾點下班？', '用 I usually finish at … 接時間。', 'I usually finish at six.', 'at 和時間連在一起，重讀 six，記得收尾的 ks 音。'),
        ask('What has kept you busy lately?', '最近什麼事讓你忙個不停？', '用 I’ve been … 加上動詞的 ing 形式。', "I've been getting ready for a meeting.", 'get ready for 是為某件事做準備。把 getting ready 當成一組。'),
        ask('How do you decide what to tackle first on a busy day?', '工作忙的時候，你如何決定先處理什麼？', '用 I tend to … first, especially when … 解釋安排順序的理由。', 'I tend to answer urgent messages first, especially when others are waiting.', 'tackle 表示著手處理。可以重讀 urgent，表達為何優先處理。'),
        ask('What would you change about the way your team works, and why?', '如果可以調整團隊的工作方式，你會改什麼？為什麼？', '用 If it were up to me, I’d … 提出具體改變，並說明影響。', "If it were up to me, I'd shorten our meetings so we could focus on one decision at a time.", 'If it were up to me 表示「如果由我決定」。說完這一段稍停，再提出建議。')
      ]
    },
    {
      match: /旅遊|旅行|出國|度假|景點|飯店|旅館|機場|搭飛機|日本|韓國|\b(travel(?:l?ed|l?ing)?|trips?|journeys?|vacations?|holidays?|hotels?|hostels?|airports?|flights?|tour(?:s|ist)?|sightseeing|abroad|japan|korea|tokyo|kyoto|osaka|seoul|beaches?|islands?)\b/i,
      phrase: '用 get around 談當地交通，例如 We got around by train.',
      prompts: [
        ask('Where would you like to go?', '你想去哪裡？', '用 I’d like to go to … 接地點。', "I'd like to go to Kyoto.", '把 go to 連起來說，重讀地名。'),
        ask('How do you like to travel?', '你喜歡搭什麼交通工具旅行？', '用 I like to travel by … 說交通工具。', 'I like to travel by train.', 'by train 中間不需要加 a。把 train 的尾音念清楚。'),
        ask('What would you do on your first day there?', '到了那裡，第一天你會做什麼？', '先說 I’d start with …，再加上 then … 說下一件事。', "I'd start with a walk and then try some local food.", '可以在 then 前停頓，把兩件事分開說。'),
        ask('How do you balance sightseeing with time to relax?', '旅行時，你會怎麼兼顧觀光與休息？', '用 I make time for … by … 提出你的安排。', 'I make time for breaks by planning just one outing each morning.', 'make time for 表示特別撥出時間，重讀 breaks。'),
        ask('How might a last-minute change lead to a better trip?', '臨時更動計畫，可能怎樣讓旅程更精彩？', '用 If …, we might … 想像計畫外的收穫。', 'If we missed the bus, we might discover a great café around the corner.', 'might 表示一種可能性。唸到 bus 時短暫停一下，再帶出意外的收穫。')
      ]
    },
    {
      match: /心情|情緒|感受|開心|高興|生氣|難過|緊張|累|焦慮|壓力|放鬆|\b(feel(?:s|ing|ings)?|felt|moods?|happy|happier|sad|tired|exhausted|relieved|excited|angry|nervous|anxious|worried|stress(?:ed|ful)?|upset|lonely|proud|afraid|frustrated|disappointed)\b/i,
      phrase: '可以用 a little、pretty 或 really 表達不同程度，例如 I feel a little tired.',
      prompts: [
        ask('How do you feel now?', '現在感覺怎麼樣？', '用 I feel … 加上心情，例如 happy 或 tired。', 'I feel a little tired.', 'feel 後面直接放形容詞，重讀描述感受的字。'),
        ask('What helps you relax?', '做什麼會讓你放鬆？', '用 I … to relax 說一個讓自己放鬆的方法。', 'I listen to music to relax.', 'relax 的重音在第二個音節，最後的 ks 音短短收住。'),
        ask('What affected your mood today?', '今天什麼事影響了你的心情？', '用 I felt … when … 把感受跟一件事連起來。', 'I felt relieved when I got home.', '描述當時的感覺，用過去式 felt。後面的 when 可以輕讀。'),
        ask('How can you tell when you need a break?', '你怎麼知道自己該休息一下了？', '用 I know I need a break when … 描述一個具體跡象。', 'I know I need a break when I keep reading the same line over and over.', 'over and over 表示一再重複。可以讓第二個 over 更突出。'),
        ask('How would you explain that feeling to someone who sees things differently?', '你會怎麼向看法不同的人描述那種心情？', '用 I see your point, but … 承認對方的角度，再補充自己感受到的部分。', 'I see your point, but what bothered me was the sudden change of plans.', '用 what bothered me was … 把真正困擾你的事放在句尾。')
      ]
    },
    {
      match: /休閒|興趣|嗜好|運動|爬山|騎車|音樂|電影|閱讀|週末|周末|散步|打球|遊戲|\b(hobb(?:y|ies)|sports?|weekends?|movies?|films?|music|books?|games?|walk(?:ing|ed)?|hik(?:e|ing)|swim(?:ming)?|runs?|running|gym|park|piano|guitar|yoga|bik(?:e|ing)|cycl(?:e|ing)|reading|singing|dancing|tennis|basketball|free time)\b/i,
      phrase: '用 I’m into … 分享最近的興趣，例如 I’m into hiking.',
      prompts: [
        ask('What do you do for fun?', '你平常喜歡做什麼消遣？', '用 I like … 加一個活動。', 'I like playing tennis.', 'playing 的尾音輕輕收住，接著重讀 tennis 的第一個音節。'),
        ask('How often do you do that?', '你多久會做一次？', '用 once a week 或 on weekends 說頻率。', 'I do it twice a week.', 'twice a week 表示每週兩次。把 twice 和 a 連起來念。'),
        ask('How did you get into it?', '當初怎麼會對這件事有興趣？', '用 I started … when … 說明開始的契機。', 'I started hiking when a friend invited me along.', 'get into 在這裡指開始喜歡某個活動，get 和 into 可以連讀。'),
        ask('What keeps you coming back to it?', '什麼原因讓你願意一直做這件事？', '用 What keeps me going is … 說明動力。', 'What keeps me going is the feeling that I get a little better each week.', '把 What keeps me going 當成一段，再強調後面的理由。'),
        ask('How would you make this hobby more accessible to a beginner?', '你會怎麼降低這項興趣的入門門檻？', '用 Rather than …, I’d … 提出對新手友善的方法。', "Rather than buying expensive gear, I'd borrow a few things and start small.", 'gear 指裝備，通常是不可數名詞。start small 表示從簡單的事開始做。')
      ]
    },
    {
      match: /朋友|友誼|同學|閨蜜|聚會|家人|爸|媽|兄弟|姊妹|家族|\b(friends?|friendship|budd(?:y|ies)|pals?|classmates?|family|parents?|mother|father|mom|dad|sisters?|brothers?|partner|girlfriend|boyfriend|kids?|cousins?|hung out|hang out)\b/i,
      phrase: 'catch up with a friend 表示跟朋友聊近況，和 hang out「一起消磨時間」的意思有點不同。',
      prompts: [
        ask('What do you like to do together?', '你們喜歡一起做什麼？', '用 We like to … 接一個活動。', 'We like to go for walks.', '一起做的事可以用 we 開頭。把 go for walks 連起來說。'),
        ask('How often do you see each other?', '你們多久見一次面？', '用 We meet … 接一個頻率。', 'We meet once a month.', 'once a month 的 once 和 a 連起來，month 結尾要讓氣流輕輕通過舌尖。'),
        ask('What do you usually talk about?', '你們平常都聊些什麼？', '用 We usually talk about … 接共同的話題。', 'We usually talk about our plans for the weekend.', '把 talk 結尾的 k 接到 about，重讀你們聊的主題。'),
        ask('What makes it easy to open up to someone?', '什麼會讓你容易向一個人敞開心房？', '用 It helps when … 分享一種讓你自在的互動方式。', 'It helps when someone listens without trying to solve everything.', 'open up to someone 指向對方吐露心事。用 without 加動名詞補充細節。'),
        ask('How do you stay close when your schedules rarely line up?', '彼此時間很難配合時，你們如何保持親近？', '用 Even when …, we make a point of … 說明維繫感情的方法。', 'Even when life gets busy, we make a point of sending each other voice messages.', 'make a point of 表示特別留意要做某件事，of 後面接動名詞。')
      ]
    }
  ];

  const openers = {
    free: [
      ask('What do you like about this topic?', '這個主題有什麼讓你喜歡的地方？', '用 I like … 說出你喜歡的一點。', 'I like trying new things.', '先說一件事就好。把最重要的那個字放慢說。'),
      ask('What first got you interested in this topic?', '當初是什麼讓你對這個話題產生興趣？', '用 I first heard about it … 說明你怎麼接觸這個主題。', 'I first heard about it on a podcast.', 'heard about 可以連讀。說到最早接觸的管道時，語速放慢一點。')
    ],
    diary: [
      ask('What happened that day?', '那天發生了什麼事？', '挑一句日記，試著用 I went … 或 I saw … 說出來。', 'I saw a rainbow on my way home.', 'on my way home 表示「在我回家的路上」，home 前面不用 to。'),
      ask('Which moment from your diary stands out the most, and why?', '日記裡哪一刻讓你印象最深？為什麼？', '用 What stood out to me was … 描述印象最深的一幕。', 'What stood out to me was how quiet the city felt after the rain.', 'stood out to me 表示「我印象特別深刻」。先說這段，再把重音留給細節。')
    ]
  };
  const bridge = [
    ask('Can you give me an example?', '可以舉個例子嗎？', '用 For example, … 帶出一件小事。', 'For example, I tried it for the first time yesterday.', 'For example 後停一下，再說例子。'),
    ask('Who would you tell about it?', '你會想跟誰分享這件事？', '用 I’d tell … 說出你想到的人。', "I'd tell my sister.", 'tell 後面可以直接加人，例如 tell my sister。'),
    ask('How did that make you feel?', '那讓你有什麼感覺？', '用 It made me … 加形容詞。', 'It made me happy.', 'made me 後面接形容詞，重讀 happy。'),
    ask('What would you like to do next?', '接下來你想做什麼？', '用 Next time, I’d like to … 說下一步。', "Next time, I'd like to try it with a friend.", '把 Next time 放在開頭，停頓一下，再說下一步。'),
    ask('What do you think people often overlook about this?', '你覺得大家常忽略哪一點？', '用 One thing people tend to overlook is … 加上你的觀察。', 'One thing people tend to overlook is how much time it takes.', 'overlook 表示忽略。用 tend to 讓口氣不那麼絕對。'),
    ask('How has your view changed over time?', '你對這件事的看法有什麼變化？', '用 I used to think …, but now … 對照兩種想法。', 'I used to think it was simple, but now I see how much effort it takes.', '說到 but now 時稍微重讀，讓前後的差異更清楚。'),
    ask('If you could change one thing about it, what would it be?', '如果能改變一件事，你會改什麼？', '用 Given the chance, I’d … 提出一項改變。', "Given the chance, I'd set aside more time for it.", 'set aside time 是特地留出時間。可以重讀 more，凸顯你想改變的地方。'),
    ask('How would you sum that up in one sentence?', '你會怎樣用一句話總結？', '用 The main thing is … 只說最重要的一點。', "The main thing is that I learned something I didn't expect.", '說完 The main thing is 後，停一下，再把結論說清楚。')
  ];
  const [shopping, food, , , mood] = subjects;
  const purchased = /\b(?:bought|picked up|purchased)\s+[a-z]|買了|選了/i;
  const followups = [
    [purchased,
      ask('Why did you choose that?', '你為什麼選了它？', '用 I chose it because … 說明選擇的原因。', 'I chose it because I liked the color.', 'choose 的過去式是 chose，注意兩個字的母音不同。')],
    [/\b(?:ate|drank|tried|ordered|had) +(a |some |the |an )?(noodles?|sushi|pizza|rice|coffee|tea|cakes?|milk|a meal|bread|dumplings?|chicken|fish|beef|eggs?)\b|吃了|喝了/i,
      food.prompts[1]],
    [/\b(?:went shopping|shopping trip|at the mall)\b|去逛街|去購物/i, shopping.prompts[0]],
    [/\b(?:tired|exhausted|stressed|worried|nervous)\b|緊張|好累|壓力大/i, mood.prompts[1]],
    [/\b(?:went to|traveled to|visited|flew to)\s+(?:japan|korea|tokyo|kyoto|osaka|seoul|taipei|tainan|london|paris)\b|去了日本|去了韓國/i,
      ask('What did you see there?', '你在那裡看到了什麼？', '試著用 I saw … 描述一個畫面。', 'I saw a little shop by the river.', '描述過去看到的畫面用 saw。by the river 表示在河邊。')]
  ];

  const order = {
    A1: [0, 1, 2], A2: [0, 2, 1], B1: [2, 3, 1, 0],
    B2: [3, 2, 4, 1, 0], C1: [4, 3, 2, 1, 0]
  };
  const words = text => String(text || '').match(/[a-z]+(?:['’][a-z]+)?/gi) || [];
  const normalized = text => words(text).join(' ').toLowerCase();
  const answers = history => history.map(h => String(h.answer || '').trim()).filter(Boolean);

  function next({ mode, topic = '', diary = '', level = 'A2', history = [] } = {}) {
    if (history.length >= 5) return null;
    const used = new Set(history.map(h => normalized(h.q)));
    const available = turn => !used.has(normalized(turn.q));
    const seed = mode === 'diary' ? diary : topic;
    const context = [...answers(history).reverse(), seed];
    const advanced = ['B1', 'B2', 'C1'].includes(level);
    const directions = [];
    // Use the last answer before the initial subject. Avoid repeating a
    // direct question (e.g. what was bought) once that detail is known.
    const latest = context[0];
    const specific = followups.find(([pattern]) => pattern.test(latest));
    if (specific && !advanced) directions.push(specific[1]);
    const cues = new Set();
    for (const item of context) {
      for (const subject of subjects) if (subject.match.test(item)) cues.add(subject);
    }
    for (const subject of cues) {
      for (const i of Object.hasOwn(order, level) ? order[level] : order.A2) {
        if (subject === shopping && i === 0 && context.some(t => purchased.test(t))) continue;
        if (subject === food && i === 1 && !history.length && !specific) continue;
        directions.push(subject.prompts[i]);
      }
    }
    if (!history.length) directions.push(openers[mode === 'diary' ? 'diary' : 'free'][Number(advanced)]);
    const fallback = advanced ? bridge.slice(4) : bridge.slice(0, 4);
    return { ...directions.concat(fallback, bridge).find(available) };
  }

  function finish({ history = [], level = 'A2' } = {}) {
    const replies = answers(history).filter(a => words(a).length);
    if (!replies.length) {
      return { feedback: '還沒有英文回答可供回顧。下一次先說一小句，或把你想說的英文打下來。', corrections: [] };
    }
    const corrections = [];
    const seen = new Set();
    for (const reply of replies) {
      for (const c of window.DiaryGrammar.local(reply).corrections) {
        if (seen.has(c.original)) continue;
        seen.add(c.original);
        corrections.push({ original: c.original, corrected: c.corrected, natural: c.natural, explanation: c.explanation });
      }
    }
    const coaching = [];
    const short = replies.findIndex(r => words(r).length < 4);
    if (short >= 0) {
      coaching.push('第 ' + (short + 1) + ' 則英文回答很精簡。再說一次，補上時間、地點或一個具體的理由。');
    } else if (!replies.some(r => /\b(because|so|since)\b/i.test(r))) {
      coaching.push('再說一次，這次用 because 加上一個理由，讓對方更容易接話。');
    } else if (['B2', 'C1'].includes(level)) {
      coaching.push('已經有連接前後想法的詞了。再試著用 Having said that, … 補充另一種觀點。');
    } else {
      coaching.push('你用連接詞把想法串起來了。下次試著加一句 How about you?，把話題交給對方。');
    }
    const subject = replies.slice().reverse().map(r => subjects.find(s => s.match.test(r))).find(Boolean);
    if (subject) coaching.push(subject.phrase);
    if (corrections.length) coaching.push('挑一個修正過的句子，先慢慢跟讀，再用自然語速說一次。');
    else coaching.push('本機只檢查部分常見句型。');
    return { feedback: '這次有 ' + replies.length + ' 則英文回答。' + coaching.join(' '), corrections };
  }

  window.Guided = { next, finish };
})();
