'use strict';
function readData(key, fallback) {
  try {
    const val = JSON.parse(localStorage.getItem(key));
    if (val && typeof val === 'object' && Array.isArray(val) === Array.isArray(fallback)) return val;
  } catch { /* A storage error must never clear saved diaries. */ }
  return fallback;
}
function writeData(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    showToast('無法儲存，請檢查瀏覽器的儲存空間及設定。');
    return false;
  }
}

const STORAGE_KEY = 'englishDiary_entries_v1';

function loadEntries() { return readData(STORAGE_KEY, []); }
function saveEntries(entries) {
  try {
    const raw=localStorage.getItem(STORAGE_KEY);
    if(raw!==null&&!Array.isArray(JSON.parse(raw)))throw Error();
  } catch {
    showToast('無法讀取原有日記，已暫停寫入，避免覆蓋紀錄。');
    return false;
  }
  return writeData(STORAGE_KEY, entries);
}
function uid() {
  return 'e_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
}

/* =========================================================
   每日一句跟讀任務 — 資料與邏輯
   ========================================================= */
const DAILY_TASK_KEY = 'englishDiary_dailyTaskLog_v1'; // { "2026-08-19": true, ... }

const DAILY_SENTENCES = [
  { en: "I'm really looking forward to the weekend.", zh: "我真的很期待週末。" },
  { en: "Could you say that again, please?", zh: "可以請你再說一次嗎？" },
  { en: "I had a pretty good day today.", zh: "我今天過得還不錯。" },
  { en: "Let's grab a coffee sometime this week.", zh: "這禮拜找時間一起喝杯咖啡吧。" },
  { en: "I'm still getting used to my new job.", zh: "我還在適應我的新工作。" },
  { en: "It's been raining on and off all day.", zh: "今天一整天斷斷續續在下雨。" },
  { en: "I need to finish this by tomorrow morning.", zh: "我明天早上前得完成這件事。" },
  { en: "Sorry I'm late. Traffic was terrible.", zh: "抱歉遲到了，路上塞車塞得很嚴重。" },
  { en: "I can't believe how fast this year went by.", zh: "真不敢相信今年過得這麼快。" },
  { en: "Do you have any plans for tonight?", zh: "你今晚有什麼計畫嗎？" },
  { en: "I'm trying to eat healthier these days.", zh: "我最近在努力吃得健康一點。" },
  { en: "That meeting could have been an email.", zh: "那個會議其實用一封信就能解決了。" },
  { en: "I finally got around to cleaning my room.", zh: "我終於抽空把房間打掃乾淨了。" },
  { en: "It took me a while to fall asleep last night.", zh: "我昨晚花了好一段時間才睡著。" },
  { en: "I'm not a morning person at all.", zh: "我完全不是那種早起的人。" },
  { en: "This song always puts me in a good mood.", zh: "這首歌總是能讓我心情變好。" },
  { en: "I should really start saving more money.", zh: "我真的應該開始多存點錢了。" },
  { en: "He always knows how to make people laugh.", zh: "他總是知道怎麼逗大家笑。" },
  { en: "I've been meaning to call you back all week.", zh: "我這禮拜一直想回你電話卻沒空。" },
  { en: "Let me know if you need any help with that.", zh: "如果你需要幫忙的話跟我說一聲。" },
  { en: "I'm not sure what I want for dinner tonight.", zh: "我還不確定今晚晚餐想吃什麼。" },
  { en: "It's finally starting to feel like summer.", zh: "終於開始有夏天的感覺了。" },
  { en: "I really appreciate you taking the time to explain this.", zh: "很感謝你花時間解釋這件事。" },
  { en: "I've got a lot on my plate this week.", zh: "我這禮拜手上事情很多。" },
  { en: "Let's just play it by ear.", zh: "我們就隨機應變吧。" },
  { en: "I was up all night studying for the exam.", zh: "我為了考試熬夜念了一整晚。" },
  { en: "It's the little things that make a big difference.", zh: "是那些小事造就了大不同。" },
  { en: "I'll keep that in mind. Thanks for the advice.", zh: "我會記在心上的，謝謝你的建議。" },
  { en: "We should catch up sometime soon.", zh: "我們應該找時間好好聊聊。" },
  { en: "I'm on my way. I'll be there in ten minutes.", zh: "我正在路上，十分鐘後到。" }
];

function loadDailyTaskLog() { return readData(DAILY_TASK_KEY, {}); }
function saveDailyTaskLog(log) { return writeData(DAILY_TASK_KEY, log); }
function markDailyTaskDone(dateKey) {
  const log = loadDailyTaskLog();
  if (!log[dateKey]) {
    log[dateKey] = true;
    saveDailyTaskLog(log);
  }
}
function getTodaySentence() {
  const daysSinceEpoch = Math.floor(Date.parse(todayStr()) / 86400000);
  const idx = ((daysSinceEpoch % DAILY_SENTENCES.length) + DAILY_SENTENCES.length) % DAILY_SENTENCES.length;
  return DAILY_SENTENCES[idx];
}
function calcDailyTaskStreak(log) {
  const doneDates = new Set(Object.keys(log).filter(k => log[k]));
  if (doneDates.size === 0) return 0;
  let streak = 0;
  let checkDate = new Date();
  if (!doneDates.has(todayStr())) {
    checkDate.setDate(checkDate.getDate() - 1);
  }
  while (true) {
    const key = checkDate.getFullYear() + '-' + String(checkDate.getMonth() + 1).padStart(2, '0') + '-' + String(checkDate.getDate()).padStart(2, '0');
    if (doneDates.has(key)) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}


function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}


function calcStreak(entries) {
  if (entries.length === 0) return 0;
  const dateSet = new Set(entries.map(e => e.date));
  let streak = 0;
  let d = new Date();
  // 若今天沒寫，從昨天開始算（避免今天還沒寫就歸零）
  let checkDate = new Date(d);
  const todayKey = todayStr();
  if (!dateSet.has(todayKey)) {
    checkDate.setDate(checkDate.getDate() - 1);
  }
  while (true) {
    const key = checkDate.getFullYear() + '-' + String(checkDate.getMonth() + 1).padStart(2, '0') + '-' + String(checkDate.getDate()).padStart(2, '0');
    if (dateSet.has(key)) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function calcGrammarStats(entries) {
  const counts = Object.create(null);
  entries.forEach(e => {
    if (!e.corrections || e.correctionsSource === 'mock') return;
    e.corrections.forEach(r => {
      if (!r.grammarType || r.grammarType.startsWith('（示範）')) return;
      counts[r.grammarType] = (counts[r.grammarType] || 0) + 1;
    });
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}

function calcLearnedWords(entries) {
  const seen = new Set();
  const words = [];
  const VOCAB_BANK = [
    { en: 'exhausted', zh: '筋疲力盡的' },
    { en: 'a really busy day', zh: '真的很忙的一天' },
    { en: 'so happy', zh: '非常開心' },
    { en: 'way busier', zh: '忙碌許多' },
    { en: 'full of meetings', zh: '滿滿都是會議' }
  ];
  entries.forEach(e => {
    if (!e.corrections || e.correctionsSource === 'mock') return;
    e.corrections.forEach(r => {
      if (!r.natural) return;
      VOCAB_BANK.forEach(v => {
        if (r.natural.toLowerCase().includes(v.en.toLowerCase()) && !seen.has(v.en)) {
          seen.add(v.en);
          words.push(v);
        }
      });
    });
  });
  return words;
}


function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}


function normWord(word) { return word.toLowerCase().replace(/[’‘]/g, "'"); }
function tokenizeSentence(sentence) {
  return (sentence.match(/[a-z\d]+(?:['’‘][a-z\d]+)*/gi) || []).slice(0, 500);
}

function computeWordDiff(targetWords, saidWords) {
  const a = targetWords.map(normWord);
  const b = saidWords.map(normWord);
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { ops.push({ type: 'match', word: targetWords[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push({ type: 'missing', word: targetWords[i] }); i++; }
    else { ops.push({ type: 'extra', word: saidWords[j] }); j++; }
  }
  while (i < n) { ops.push({ type: 'missing', word: targetWords[i] }); i++; }
  while (j < m) { ops.push({ type: 'extra', word: saidWords[j] }); j++; }
  return ops;
}
