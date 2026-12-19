window.SCENES = [
  {
    id: 'cafe',
    title: '咖啡店點餐',
    level: 'A1',
    role: '咖啡師',
    goal: '點一杯喜歡的咖啡，說清楚大小和內用或外帶。',
    turns: [
      {
        q: 'Hi! What can I get for you?',
        zh: '嗨！今天想喝點什麼？',
        hint: '用 Can I get ...? 點飲料，記得說冰的或熱的。',
        sample: 'Can I get an iced latte, please?',
        tip: '把 get an 連起來念，重音放在 iced 和 latte 的第一個音節。'
      },
      {
        q: 'What size would you like?',
        zh: '想要什麼尺寸？',
        hint: '選 small、medium 或 large，加上 please 就能回答。',
        sample: 'A medium, please.',
        tip: 'medium 的重音在第一個音節。說完尺寸稍停一下，再補 please。'
      },
      {
        q: 'Is that for here or to go?',
        zh: '要內用還是外帶？',
        hint: '內用說 for here，外帶說 to go。',
        sample: 'To go, please.',
        tip: 'to 輕輕帶過，把 go 念得長一點，讓對方聽清楚。'
      },
      {
        q: 'Anything else?',
        zh: '還需要別的嗎？',
        hint: '可以再加點一樣東西，或用 That’s all 結束點餐。',
        sample: "That's all, thanks!",
        tip: '把 that’s 結尾的 s 接到 all，整句一口氣說完。'
      }
    ]
  },
  {
    id: 'day',
    title: '和朋友聊今天',
    level: 'A2',
    role: '朋友',
    goal: '從日記挑一件事，聊聊經過、心情和明天的打算。',
    turns: [
      {
        q: 'How was your day?',
        zh: '你今天過得怎麼樣？',
        hint: '先用 It was ... 說感受，再用過去式分享日記裡的一件事。',
        sample: 'It was pretty good. I had lunch with an old friend.',
        tip: 'pretty good 裡的 pretty 是「滿、蠻」的意思，重音放在 good。'
      },
      {
        q: 'What do you remember most about today?',
        zh: '今天讓你印象最深的是什麼？',
        hint: '用 I still remember ... 描述一個畫面、一句話或一個聲音。',
        sample: 'I still remember how hard we laughed.',
        tip: 'laughed 結尾聽起來像 ft，輕輕收住，不要多念一個音節。'
      },
      {
        q: 'How are you feeling now?',
        zh: '你現在心情如何？',
        hint: '用 I feel ... 說現在的心情，試著加上 because 說原因。',
        sample: 'I feel better because I got to talk to someone.',
        tip: 'got to 在這裡表示「有機會」。把 got to talk 當成一小段來說。'
      },
      {
        q: 'What are you hoping to do tomorrow?',
        zh: '你希望明天做點什麼？',
        hint: '用 I hope to ... 加上動詞原形，說一件想做的事。',
        sample: 'I hope to go for a walk before work.',
        tip: '把 go for a walk 連起來說，for 和 a 輕讀，凸顯 walk。'
      }
    ]
  },
  {
    id: 'travel',
    title: '飯店入住',
    level: 'A2',
    role: '飯店櫃檯人員',
    goal: '用化名辦理入住，確認住幾晚，再問一個住宿問題。',
    turns: [
      {
        q: 'Welcome! How can I help you?',
        zh: '歡迎光臨！有什麼需要幫忙的嗎？',
        hint: '用 I’d like to ... 說明來意。辦理入住可以說 check in。',
        sample: "I'd like to check in, please.",
        tip: '把 check 結尾的 k 接到 in，讓 check in 聽起來像一個詞。'
      },
      {
        q: 'What name is the reservation under?',
        zh: '請問是用什麼名字訂房的？',
        hint: '用 It’s under ... 加上一個練習用的英文名字。',
        sample: "It's under Alex Lin.",
        tip: 'under 在這裡是「以某人的名義」。名字可以放慢說，讓對方好核對。'
      },
      {
        q: 'How many nights will you be staying?',
        zh: '您預計住幾晚？',
        hint: '用 I’ll be staying for ... 接晚數。住一晚說 one night。',
        sample: "I'll be staying for two nights.",
        tip: '把數字 two 念清楚，nights 結尾保留輕短的 ts 音。'
      },
      {
        q: 'Do you have any questions about your stay?',
        zh: '關於這次住宿，您有什麼想問的嗎？',
        hint: '用 What time ...? 問早餐時間或退房時間。',
        sample: 'What time does breakfast start?',
        tip: '問時間時，把 time 和 start 說清楚，句尾的語調自然往下降。'
      }
    ]
  },
  {
    id: 'work',
    title: '工作近況',
    level: 'B1',
    role: '同事',
    goal: '簡短說明手上的工作、目前進度和下一步。',
    turns: [
      {
        q: 'What are you working on this week?',
        zh: '你這週在忙什麼？',
        hint: '用 I’m working on ... 加上一項任務或專案。',
        sample: "I'm working on a presentation for Friday.",
        tip: 'working on 連著念。說到 Friday 時稍微放慢，讓同事聽清楚日期。'
      },
      {
        q: 'How’s it going so far?',
        zh: '到目前為止進行得怎麼樣？',
        hint: '用 I’ve finished ... 交代已完成的部分，再用 I still need to ... 補充待辦。',
        sample: "I've finished the slides, but I still need to check the numbers.",
        tip: '在 but 前短暫停頓，重讀 still，凸顯還有什麼沒做完。'
      },
      {
        q: 'Is there anything I can help with?',
        zh: '有什麼我能幫忙的嗎？',
        hint: '用 Could you ...? 提出一個具體請求。暫時不用幫忙可說 I’m good for now, thanks.',
        sample: 'Could you take a look at the last slide?',
        tip: 'take a look at 表示「幫忙看一下」。把 take a 和 look at 各自連起來念。'
      },
      {
        q: 'When would be a good time to catch up again?',
        zh: '什麼時候方便再碰面聊一下？',
        hint: '用 How about ...? 提議下一次討論的時間。',
        sample: 'How about tomorrow after lunch?',
        tip: '用 after lunch 把時間說得更具體，句尾稍微上揚，邀請對方回應。'
      }
    ]
  },
  {
    id: 'food',
    title: '餐廳用餐',
    level: 'A2',
    role: '餐廳服務生',
    goal: '點餐、提出一個小要求，並練習結帳。',
    turns: [
      {
        q: 'What would you like to drink?',
        zh: '想喝點什麼？',
        hint: '用 Could I have ...? 點飲料。只想喝水也可以。',
        sample: 'Could I have some water, please?',
        tip: '把 Could I 連著念，讓對方一聽到 water 就知道你想喝什麼。'
      },
      {
        q: 'And what would you like to eat?',
        zh: '那您想吃點什麼？',
        hint: '用 I’ll have ... 加上菜名，試著點一道你喜歡的主餐。',
        sample: "I'll have the grilled chicken, please.",
        tip: 'grilled 只有一個音節。結尾的 d 輕輕收住，再接 chicken。'
      },
      {
        q: 'Is there anything else you need?',
        zh: '還需要什麼嗎？',
        hint: '用 Could we get ...? 要餐具或紙巾，也可以說 We’re all set, thanks.',
        sample: 'Could we get a few extra napkins?',
        tip: 'extra 的重音在第一個音節。a few 表示「幾張」，後面接複數 napkins。'
      },
      {
        q: 'Can I get you some dessert?',
        zh: '餐後想來點甜點嗎？',
        hint: '可以點一份甜點，或先婉拒，再用 the check 表示想結帳。',
        sample: 'No, thanks. Could we get the check, please?',
        tip: '在 thanks 後停一下再提出請求。美式英文常說 the check，英式常說 the bill。'
      }
    ]
  },
  {
    id: 'plans',
    title: '約朋友出門',
    level: 'A2',
    role: '朋友',
    goal: '提議週末活動，約好見面的時間和地點。',
    turns: [
      {
        q: 'What should we do this weekend?',
        zh: '這週末我們要做什麼？',
        hint: '用 How about ...? 接動名詞，提議一個想一起做的活動。',
        sample: 'How about going to the night market?',
        tip: 'How about 後面接 going。把 night market 放在一起說，凸顯 night。'
      },
      {
        q: 'What day and time work for you?',
        zh: '你哪一天、幾點方便？',
        hint: '用 Does ... work for you? 提議日期和時間，順便確認對方是否方便。',
        sample: 'Does Saturday at six work for you?',
        tip: 'work 在這裡表示「方便、可行」。重讀 Saturday 和 six，讓時間一聽就清楚。'
      },
      {
        q: 'Where should we meet?',
        zh: '我們在哪裡碰面？',
        hint: '用 Let’s meet at ... 約在明確的地標，像是捷運站出口。',
        sample: "Let's meet at Exit Two of the MRT station.",
        tip: '把 meet at 連起來念。MRT 逐個字母念，出口編號 Two 可以說慢一點。'
      }
    ]
  }
];
