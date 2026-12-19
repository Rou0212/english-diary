// Input is the learner's local calendar date. UTC is used only for day arithmetic,
// so daylight saving changes and device time zones cannot shift a Monday boundary.
(() => {
  'use strict';
  const DAY = 86400000;
  const levels = ['A1','A2','B1','B2','C1'];
  const mod = (n,m) => ((n % m) + m) % m;
  const stamp = n => new Date(n * DAY).toISOString().slice(0,10).replaceAll('-','');
  function ordinal(date) {
    const day = Date.parse(date+'T00:00:00Z') / DAY;
    if (!Number.isInteger(day) || stamp(day)!==date.replaceAll('-','')) {
      throw new RangeError('Expected a local calendar date in YYYY-MM-DD format');
    }
    return day;
  }
  function proficiency(level) {
    return levels.includes(level) ? level : 'A2';
  }
  const turn = ([q,zh,hint,sample,tip]) => ({q,zh,hint,sample,tip});

  // In each set the options are interchangeable noun phrases. Each setting
  // supplies its own reason rather than grafting unrelated examples onto it.
  const settings = [
    {role:'陪你逛街的朋友',art:0,options:[
['挑一份伴手禮','a box of tea','a bag of cookies','the tea is easier to pack','一盒茶葉／一袋餅乾'],
['買早餐麵包','a bagel','a croissant','the bagel will keep me full','貝果／可頌'],
['挑一束花','sunflowers','roses','yellow is her favorite color','向日葵／玫瑰'],
['找一本筆記本','a pocket notebook','a large journal','I carry a small bag','口袋筆記本／大本日記簿'],
['試穿外套','a raincoat','a denim jacket','the forecast says rain','雨衣／牛仔外套'],
['買朋友的生日禮物','a scarf','a hat','I know she loves scarves','圍巾／帽子'],
['挑一副耳機','earbuds','headphones','I need something light for running','入耳式耳機／頭戴式耳機'],
['買一把雨傘','a folding umbrella','a full-size umbrella','I take the subway every day','折疊傘／一般長傘'],
['選露營裝備','a lantern','a flashlight','we need light for the whole tent','露營燈／手電筒'],
['逛二手書店','a comic book','a novel','the drawings make it fun to read','漫畫／小說'],
['買一個杯子','a travel mug','a glass cup','I like to take my tea to work','隨行杯／玻璃杯'],
['挑室內植物','a cactus','a fern','my room gets a lot of sun','仙人掌／蕨類'],
['選張明信片','a city view','a beach scene','my friend misses Taipei','市景／海景']
    ]},
    {role:'旅伴',art:2,options:[
['趕車去機場','a taxi','the airport train','we have three heavy bags','計程車／機場捷運'],
['規劃台南一日遊','a walking tour','a bus tour','the streets are full of little shops','步行導覽／巴士導覽'],
['找地方過夜','a hostel','a hotel','I enjoy meeting other travelers','青年旅館／飯店'],
['轉機等候','a quiet lounge','a shopping trip','I need to rest before the next flight','安靜的休息室／逛街購物'],
['安排行李寄放','a station locker','the hotel desk','we leave by train tonight','車站置物櫃／飯店櫃檯'],
['找路去海邊','the coastal road','the highway','I want to see the ocean','濱海公路／高速公路'],
['規劃賞花行程','a morning trip','an afternoon trip','the park gets busy after lunch','上午／下午'],
['買火車票','a window seat','an aisle seat','the mountain views are beautiful','靠窗座位／走道座位'],
['安排夜市交通','the subway','a taxi','traffic is heavy at night','捷運／計程車'],
['訂一趟船票','the early ferry','the late ferry','we can have lunch on the island','早班船／晚班船'],
['選旅遊導覽','an audio guide','a group tour','I like to go at my own pace','語音導覽／團體導覽'],
['準備出國上網','a local SIM card','a portable router','I only need data on my phone','當地 SIM 卡／攜帶式分享器'],
['決定走哪條步道','the forest trail','the ridge trail','we need some shade','森林步道／稜線步道']
    ]},
    {role:'同事',art:3,options:[
['安排新人報到','a team lunch','an office tour','lunch gives us time to talk','團隊午餐／辦公室導覽'],
['開會時間撞期','a shorter meeting','a new date','we need an answer today','縮短會議／改期'],
['報告呈現方式','a chart','a table','the trend will be easier to see','圖表／表格'],
['客戶需要回覆','a phone call','an email','the issue is urgent','打電話／寄電子郵件'],
['同事要離職了','a farewell card','a group photo','everyone can leave a message','歡送卡片／團體照'],
['教大家用新工具','a live demo','a written guide','people can ask questions right away','現場示範／書面指南'],
['選擇工作地點','a quiet room','an open office','we need to focus','安靜的房間／開放式辦公室'],
['規劃腦力激盪','small group discussions','one big discussion','more people will get a chance to speak','分組討論／集體討論'],
['專案檔案整理','one shared folder','separate folders','everyone needs the same files','共用資料夾／個別資料夾'],
['午休活動提案','a short walk','a coffee break','we’ve been sitting all morning','短程散步／喝咖啡'],
['排練簡報','a practice run','a slide review','we need to check the timing','完整演練／檢查投影片'],
['新產品試用','a small trial','a full launch','we still need feedback','小規模試用／正式上市'],
['決定怎麼交班','a checklist','a voice note','it is easier to check each task','檢查清單／語音留言']
    ]},
    {role:'一起吃飯的朋友',art:4,options:[
['夜市第一攤','fried chicken','oyster noodles','we can eat it as we walk','炸雞／蚵仔麵線'],
['野餐帶什麼','sandwiches','noodles','we can eat them without forks','三明治／麵食'],
['選火鍋湯底','mushroom broth','spicy broth','not everyone likes spicy food','菇類湯底／辣湯底'],
['買一個生日蛋糕','a strawberry cake','a chocolate cake','she loves fresh strawberries','草莓蛋糕／巧克力蛋糕'],
['凌晨的早餐店','an egg sandwich','a rice ball','I feel like having eggs','蛋三明治／飯糰'],
['試試台灣甜點','shaved ice','tofu pudding','it is hot outside','剉冰／豆花'],
['自取還是外送','pickup','delivery','the shop is just around the corner','自取／外送'],
['下班一起煮飯','fried rice','pasta','we have rice left over','炒飯／義大利麵'],
['小吃店選位子','a table inside','a table outside','the street is noisy','室內座位／戶外座位'],
['上山要帶的點心','nuts','chocolate','nuts will not melt in the heat','堅果／巧克力'],
['聚餐怎麼點','shared dishes','individual meals','we can try more things','合菜／個人餐'],
['準備早午餐','pancakes','omelets','we have some maple syrup','美式鬆餅／歐姆蛋'],
['買手搖飲','green tea','milk tea','I want something light','綠茶／奶茶']
    ]},
    {role:'朋友',art:5,options:[
['河濱騎車','a city bike','a mountain bike','the bike path is flat','城市自行車／登山車'],
['下雨天的備案','a museum','a movie','the new exhibit opens today','博物館／電影'],
['看現場表演','a jazz concert','a play','I like live music','爵士音樂會／舞台劇'],
['嘗試一堂手作課','pottery','painting','I want to make a bowl','陶藝／繪畫'],
['選一項運動','swimming','running','I live near a pool','游泳／跑步'],
['幫朋友搬家','a van','a small truck','everything fits in a van','廂型車／小貨車'],
['逛假日市集','the craft stalls','the food stalls','I want to find a handmade gift','手作攤位／美食攤位'],
['去海邊拍照','sunrise','sunset','the beach is quiet early in the day','日出／日落'],
['社區志工活動','a beach cleanup','a book drive','I want to help protect sea life','淨灘／募集書籍'],
['選一門新課','a cooking class','a dance class','I want to cook for my family','烹飪課／舞蹈課'],
['規劃電影之夜','a comedy','a thriller','we could use a good laugh','喜劇片／驚悚片'],
['朋友來台北玩','a temple visit','a shopping trip','my friend loves history','參觀寺廟／逛街購物'],
['寵物的週末','a dog park','a pet café','my dog likes to run','狗公園／寵物咖啡廳']
    ]}
  ];

  const capitalize = s => s.charAt(0).toUpperCase()+s.slice(1);
  function decide([,a,b,why,gloss],rank) {
    const prompt=turn([
      [`Which one do you want, ${a} or ${b}?`,'你想選哪一個？','說出喜歡的選項，句尾加 please。',capitalize(a)+', please.','兩個選項聽不清楚時，可以先問 Could you say that again?'],
      [`Would you like ${a} or ${b}? Why?`,'你想選哪一個？為什麼？','用 I’d like 接選項，再用 because 說原因。',`I'd like ${a} because ${why}.`,'because 輕讀，把重音留給原因。'],
      [`How would you choose between ${a} and ${b}?`,'你會怎麼在兩者之間做選擇？','用 I’d go with 說出選擇，再解釋理由。',`I'd go with ${a}. For one thing, ${why}.`,'For one thing 常用來引出一個重要理由。'],
      [`Which makes more sense in this situation, ${a} or ${b}?`,'考量目前情況，你覺得哪個選項更適合？','說出取捨，並解釋決定性的因素。',`Both options have their merits, but I'd lean toward ${a} given that ${why}.`,'lean toward 表示目前傾向某個選擇，仍能討論。'],
      [`If you had to make a case for ${a} over ${b}, what would you emphasize?`,'如果要說服對方選第一個選項，你會強調哪一點？','先建構有說服力的理由，再指出前提。',`The strongest argument for ${a} is that ${why}. That assumes we agree on our priorities, of course.`,'句尾補充前提，能讓強烈主張保有討論空間。']
    ][rank]);
    prompt.zh+='（'+gloss+'）';
    return prompt;
  }

  // Each event changes both the follow-up and its model answer. The choice
  // concerns two alternatives, so a learner can reasonably prefer either one.
  const events = [
    ['趕時間','We only have ten minutes.','只剩十分鐘。','pick the faster option','選比較快的方案','time is tight'],
    ['資訊有誤','I just found a mistake in my notes.','我剛發現筆記裡有個錯誤。','check the facts first','先核對資訊','we may have the wrong information'],
    ['還有人要加入','Someone else wants to join us.','還有人想加入。','ask what they prefer','先問對方的偏好','we need a plan that works for everyone'],
    ['難以決定','I can’t decide between these two.','兩個選項我拿不定主意。','list the pros and cons','列出優缺點','we need to see the full picture'],
    ['意見不同','I prefer the other option.','我比較喜歡另一個方案。','talk about our reasons','聊聊各自的理由','I may have missed something'],
    ['資訊不足','We know very little about the second option.','我們對第二個選項知道得很少。','find out more','先蒐集更多資訊','we should compare both options fairly'],
    ['突發變化','Our first choice is no longer available.','首選已經無法安排。','look for another option','尋找替代方案','we need a backup plan'],
    ['不能反悔','We cannot change our minds later.','決定以後就不能再改。','double-check the details','再確認細節','a mistake would be hard to fix']
  ];
  function obstacle([,line,meaning,action,hint,why],rank) {
    const questions=['What can we do?','What should we do now?','How would you deal with that?',
      'How would you adjust your plan, and why?', 'How would you respond without losing sight of your original goal?'];
    const meanings=['我們能怎麼做？','現在我們該怎麼做？','你會怎麼處理？','你會怎麼調整計畫？為什麼？','如何因應變化，同時顧及原本的目標？'];
    return turn([
      line+' '+questions[rank],meaning+meanings[rank],
      ['用 Let’s 加動詞原形','用 We could 提個建議','用 I’d 加上理由','試著說出改變的原因與具體行動','用讓步句表達你願意調整的部分'][rank]+'，例如'+hint+'。',
      [`Let's ${action}.`,`We could ${action}. What do you think?`,`I'd ${action} because ${why}.`,
       `Given the change, I'd ${action}. After all, ${why}.`,
       `Much as I'd like to stick to the original plan, ${why}. My first move would be to ${action}.`][rank],
      ['Let’s 和後面的動詞連著說。','What do you think? 讓對方有機會提出意見。','用 because 把行動和理由接起來。','After all 放句首，用來提醒對方別忘了某個理由。','Much as I’d like to … 能先表示意願，再解釋限制。'][rank]
    ]);
  }
  function conclude(rank,variant) {
    if(variant===1) return turn([
      ['Do you need more time?','你需要更多時間嗎？','說出你還需要多久。','Yes, five more minutes, please.','more 放在分鐘數和 minutes 之間。'],
      ['Who can help us decide?','誰可以幫我們做決定？','用 We can ask 加上人選。','We can ask my friend. She knows a lot about this.','ask 後面直接接人，不用加 to。'],
      ['How could we check that this will work?','怎麼確認這個方案行得通？','提出一種可行的確認方法。','We could ask someone who has tried it before.','who 在這裡引出你想請教的人的特徵。'],
      ['What would you do if that plan fell through?','如果計畫泡湯，你會怎麼辦？','用 If that happened 開頭提出備案。',"If that happened, I'd take a step back and look at the alternatives.",'take a step back 是先暫停一下，重新評估狀況。'],
      ['What assumption in your reasoning would you most want to test?','你最想先驗證自己推論中的哪個假設？','指出一個可能有誤的前提，並說明如何驗證。',"I'm assuming we both value convenience over cost. Before committing, I'd check whether that's actually the case.",'whether that’s actually the case 可以用來確認某個前提是否成立。']
    ][rank]);
    if(variant===2) return turn([
      ['Are you ready to decide?','你準備好決定了嗎？','用 Not yet 表示還沒準備好，再說需要多久。',"Not yet. I need a minute.",'I need a minute 可以用來請對方稍等一下。'],
      ['How do you feel about our plan?','你覺得我們的計畫怎麼樣？','用 I feel 加上感受。','I feel good about it. Thanks for your help.','把 thanks for 連在一起說。'],
      ['What matters most to you here?','這件事對你來說最重要的是什麼？','用 What matters most is 開頭。','What matters most is that we both feel comfortable with the choice.','說完 is 稍停，再說你重視的事。'],
      ['How would you explain our decision to someone in a hurry?','如果對方在趕時間，你會怎麼簡短說明決定？','用 In short 濃縮兩個考量。',"In short, we’re trying to save time without spending more than we need to.",'without 後面接動名詞，說明你想避免的事。'],
      ['How would you respond to someone who said we were overthinking this?','如果有人覺得我們想太多，你會怎麼回應？','先承認對方的觀點，再說明你在意的風險。',"That's a fair point. Still, I'd rather spend a minute weighing the options than regret a rushed decision.",'I’d rather 加原形動詞，再用 than 帶出另一個做法。']
    ][rank]);
    return turn([
      ['Can you help me?','可以幫我嗎？','簡短回應，再問要做什麼。','Sure. What do you need?','Sure 可以單獨回答，稍停後再追問。'],
      ['When can we talk again?','什麼時候再聊？','用 How about 加時間。','How about in five minutes?','重讀 five，句尾微微上揚。'],
      ['What do you need from me before we decide?','決定之前，你需要我做什麼？','用 Could you 請對方幫一個具體的忙。','Could you check the details and get back to me soon?','get back to me 在這裡是「再回覆我」。'],
      ['How can we make sure we both agree on the next step?','怎麼確認我們對下一步有共識？','把決定說成暫定方案，再邀請對方確認。',"I'll sum up our options in a message. Could you let me know if I've left anything out?",'leave something out 表示漏掉一個細節。'],
      ['Under what circumstances would you reconsider your decision?','什麼情況會讓你重新考慮這個決定？','提出可能改變選擇的條件，並說明理由。',"I'd revisit the decision if our priorities shifted. Otherwise, changing course now could cost us more time than we'd save.",'把 otherwise 單獨分成一個語段，接著對比兩種後果。']
    ][rank]);
  }
  function week(date,level) {
    level=proficiency(level);
    const day=ordinal(date), monday=day-mod(day-4,7), n=(monday-4)/7, rank=levels.indexOf(level);
    // 13 settings per category × 8 obstacles = 104 distinct weekly sets.
    return settings.map(({role,art,options},i)=>{
      const option=options[mod(n+i*3,options.length)];
      const event=events[mod(n+i*3,events.length)];
      return {id:'w-'+stamp(monday)+'-'+i+'-'+level.toLowerCase(),title:option[0],role,art,level,
        goal:`遇到「${event[0]}」時，和${role}討論兩個選項，試著${event[4]}。`,
        turns:[decide(option,rank),obstacle(event,rank),conclude(rank,mod(n+i,8)%3)]};
    });
  }

  // A separate set of memories for the daily speaking challenge. The first
  // answer gives a real detail learners can replace with one from their diary.
  const memories=[
    [1,'童年的遊戲','a game you played as a child','I played tag with my cousins','we used to play until dark'],
    [5,'騎車的回憶','a bike ride','I rode to the river','I fell twice on the way'],
    [3,'新技能','a skill you learned','I learned to edit videos','my sister showed me how'],
    [4,'最想念的味道','a meal you miss','I had noodles at my grandma’s house','she made the broth from scratch'],
    [2,'難忘的風景','a beautiful view','I saw the sun rise over the ocean','the sky turned pink in seconds'],
    [0,'安靜的角落','a quiet spot','I found a seat by the window','I could hear the rain outside'],
    [1,'遲到的小插曲','a time you were late','I missed my bus','I had to run to class'],
    [3,'團隊合作','a team effort','I helped organize a party','everyone brought something different'],
    [5,'最愛的歌','a song you like','I heard a pop song on the radio','I sang along all the way home'],
    [4,'料理實驗','something you cooked','I made pancakes','the first one stuck to the pan'],
    [2,'搭錯方向','a time you got lost','I got on the wrong train','a stranger helped me find my way back'],
    [0,'意外的禮物','a surprise gift','I got a new sketchbook','my name was on the cover'],
    [1,'難忘的一句話','advice you received','I asked my teacher for advice','she told me to trust myself'],
    [5,'一場運動比賽','a sports event','I watched a baseball game','our team won in the last inning'],
    [3,'克服緊張','a time you felt nervous','I gave a short talk in English','my hands were shaking'],
    [2,'不一樣的節日','a holiday you celebrated','I spent New Year’s Eve in Taipei','the streets were packed'],
    [4,'家鄉小吃','a local snack','I tried a pepper bun','the crust was crispy'],
    [0,'一本好書','a book you enjoyed','I read a mystery novel','I guessed the ending halfway through'],
    [1,'小小的善意','a kind gesture','I held the door for a neighbor','she gave me a big smile'],
    [3,'打工的回憶','a job you tried','I worked in a bakery','I got up at five every morning'],
    [5,'週末散步','a weekend walk','I walked around the lake','I saw a family of ducks'],
    [2,'旅行紀念品','a souvenir','I bought a small bell','it sounded like the one at our hotel'],
    [4,'朋友的拿手菜','a dish a friend made','I tried my friend’s curry','it was sweeter than I expected'],
    [0,'雨天的午後','a rainy afternoon','I stayed home with my cat','we both fell asleep on the sofa'],
    [1,'一通電話','a phone call','I called an old friend','we talked for two hours'],
    [3,'有用的發明','a useful tool','I tried a translation app','it helped me read a menu'],
    [5,'最近拍的照片','a photo you took','I took a picture of my dog','he was wearing my hat'],
    [2,'車站的回憶','a trip by train','I took a train to Hualien','the tracks ran right along the coast'],
    [4,'生日的回憶','a birthday celebration','I had a picnic on my birthday','my friends brought a cake'],
    [0,'偶然的相遇','a chance meeting','I ran into my old neighbor','we had not seen each other for years'],
    [1,'小小的成就','a small success','I finished my first English diary entry','it took me only ten minutes']
  ];
  const reflections=[
    ['說心情','How did you feel?','你當時心情如何？','I felt excited','it was a change from my usual routine','用 I felt 加形容詞。'],
    ['交代時間','When did it happen?','那是什麼時候？','I think it was a few years ago','I remember being in school then','用 a few years ago 表示幾年前。'],
    ['分享給誰','Who would you tell about it?','你想跟誰分享這件事？',"I'd tell my best friend",'we share almost everything','用 I’d tell 加上對象。'],
    ['講下一幕','What happened next?','接著發生了什麼？','I wrote it down','I wanted to remember the details','用過去式再說一個動作。'],
    ['給故事取名','What would you call this story?','你會給這個故事取什麼名字？',"I'd call it “A Day to Remember”",'the memory still feels special to me','用 I’d call it 接你取的名字。'],
    ['用顏色聯想','What color comes to mind?','你想到什麼顏色？','I think of blue','it reminds me of the sky that day','用 I think of 接顏色。'],
    ['用聲音回想','What could you hear?','當時聽見了什麼？','I could hear people talking','there were people nearby','用 I could hear 加聲音。'],
    ['聊聊地點','Where were you?','你當時人在哪裡？','I was in Taiwan','my family lived there then','用 I was in 加地點。'],
    ['留下紀念','How can you keep this memory alive?','怎麼留住這段回憶？','I can sketch the scene','drawing helps me recall small details','用 I can 加動詞原形。'],
    ['連結另一段回憶','What else does it remind you of?','這還讓你想到什麼？','It reminds me of school','I had a similar experience there','用 It reminds me of 接另一段回憶。'],
    ['回到當時','Would you like to go back to that moment?','你想回到那一刻嗎？','Yes, I would','there is so much I want to remember','用 Yes, I would 或 No, I wouldn’t 表態。'],
    ['說一個關鍵字','What one word describes that day?','用哪一個字形容那天？',"I'd say “surprising”",'I never expected it to happen','用 I’d say 接一個形容詞。']
  ];
  function daily(date,level) {
    level=proficiency(level);
    const day=ordinal(date), rank=levels.indexOf(level);
    const [art,title,subject,first,detail]=memories[mod(day,memories.length)];
    const [angle,q,zh,answer,why,hint]=reflections[mod(day,reflections.length)];
    const opening=turn([
      [`Can you tell me about ${subject}?`,`聊聊「${title}」好嗎？`,'先用一句話說出發生的事。',first+'.','抓住句子裡的動作，放慢念一次。'],
      [`What do you remember about ${subject}?`,`關於「${title}」，你記得什麼？`,'說出一件事，再補一個畫面。',first+'. '+capitalize(detail)+'.','說完第一句先換氣，再把細節說清楚。'],
      [`Could you share a story about ${subject} and point out one detail you remember?`,`能說說「${title}」的故事，再加一個細節嗎？`,'用 What I remember most is that 帶出你印象最深的部分。',first+'. What I remember most is that '+detail+'.','把重音留給 most 和下一段的關鍵字。'],
      [`Thinking about ${subject}, which detail stands out most in hindsight?`,`回頭看「${title}」，哪個細節最令你印象深刻？`,'先鋪陳背景，再把焦點轉到現在仍記得的細節。',first+'. Looking back, what really stands out is that '+detail+'.','Looking back 後稍停，讓聽者察覺時間視角的轉換。'],
      [`How would you describe ${subject} to someone unfamiliar with the setting?`,`如何向不了解當時背景的人描述「${title}」？`,'用一個具體細節吸引對方，再解釋它為什麼值得一提。',first+'. What makes the memory so vivid, oddly enough, is that '+detail+'. That one detail brings the whole scene back to me.','oddly enough 是插入語，前後略停，語氣放輕。']
    ][rank]);
    const focus=turn([q,zh,hint+(rank>0?' 再補充理由。':''),
      [answer+'.',answer+'. '+capitalize(why)+'.',answer+' because '+why+'.',
        answer+'. The main reason is that '+why+'.',
        answer+'. If I had to put my finger on why, I’d say it’s because '+why+'.'][rank],
      ['先說出關鍵字，再連成一句話。','描述那件事時，留意動詞時態。','because 前稍停，再接具體原因。','The main reason is that 可把對方的注意力帶到理由上。','put my finger on 在這裡表示「明確說出」。'][rank]]);
    const end=turn([
      ['Was it a good day?','那是美好的一天嗎？','用 Yes, it was 或 No, it wasn’t。','Yes, it was.','短答時稍微強調 was。'],
      ['Was anything difficult about it?','過程中有什麼困難嗎？','說說困難，或用 Not really 表示還好。','Not really. Everything went well.','Not really 語氣比直接說 No 緩和。'],
      ['What did you learn from the experience?','這次經驗讓你學到什麼？','用 I learned that 說一個新的體會。','I learned that small moments can mean a lot.','mean a lot 是「意義重大」，可以連著說。'],
      ['If you could relive that day, what would you do differently?','如果能重來，你想改變什麼？','用 If I could …, I would … 談想像中的選擇。',"If I could go back, I'd pay closer attention to the people around me.",'假設語氣可用 could 搭配 would。'],
      ['How might someone else interpret that same experience, and why?','換成另一個人，可能會如何解讀這段經驗？為什麼？','對比兩種觀點，再說明差異來自哪裡。',"To someone else, it might seem like an ordinary day. For me, though, it marked a turning point in how I notice small details.",'在 For me 後稍停，凸顯觀點不同。']
    ][rank]);
    return {id:'d-'+stamp(day)+'-'+level.toLowerCase(),level,title,role:'語伴',art,
      goal:`${angle}。分享一段「${title}」的故事，可用真實回憶，也能自由想像。`,
      turns:[opening,focus,end]};
  }
  window.Lessons={week,daily};
})();
