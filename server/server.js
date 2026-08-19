/**
 * 英語日記本 — AI 文法校正後端（純 Node.js 內建模組，無需額外套件）
 * ------------------------------------------------------------
 * 這支伺服器是「英語日記本」網站的後端，唯一的職責是：
 *   1. 接收前端送來的日記內容（POST /api/check-grammar）
 *   2. 用「伺服器端環境變數」裡的 Anthropic API 金鑰呼叫 Claude API
 *   3. 回傳結構化的批改結果（修正、中文說明、更自然的說法、鼓勵回饋）
 *
 * ★ API 金鑰安全性重點 ★
 *   - 金鑰只存在這支伺服器讀取的環境變數 ANTHROPIC_API_KEY 中
 *   - 金鑰「絕對不會」被送到瀏覽器 / 前端程式碼裡
 *   - 前端只知道這支後端的網址，不知道也拿不到金鑰本身
 *   - .env 檔案已被 .gitignore 排除，不要把它 commit 進版本控制
 *
 * 執行方式：
 *   cd server
 *   cp .env.example .env   # 編輯 .env 填入金鑰
 *   node server.js
 *
 * 不需要 npm install —— 全部只用 Node.js 內建模組（http / fs / path），
 * 方便在任何有 Node 18+ 的環境（含本機、Render、Railway、VPS）直接執行。
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

/* -----------------------------------------------------------
   簡易 .env 讀取（不依賴 dotenv 套件）
----------------------------------------------------------- */
function loadEnvFile(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    raw.split('\n').forEach(line => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) return;
      const key = trimmed.slice(0, eqIdx).trim();
      let value = trimmed.slice(eqIdx + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = value;
    });
  } catch (e) {
    // .env 不存在也沒關係，改用系統環境變數（例如雲端平台的 Environment Variables 設定）
  }
}
loadEnvFile(path.join(__dirname, '.env'));

const PORT = Number(process.env.PORT || 3000);
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5-20250929';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*'; // 上線後建議改成你的網站網域，多個網域用逗號分隔
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 30); // 每個 IP 每小時最多幾次
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

/* -----------------------------------------------------------
   簡易速率限制（避免金鑰額度被濫用）
   正式上線建議換成 Redis 等共用儲存 + 更完整的限流方案
----------------------------------------------------------- */
const rateBuckets = new Map();
function isRateLimited(ip) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip) || [];
  const recent = bucket.filter(t => now - t < RATE_LIMIT_WINDOW_MS);
  recent.push(now);
  rateBuckets.set(ip, recent);
  return recent.length > RATE_LIMIT_MAX;
}

/* -----------------------------------------------------------
   CORS 處理
----------------------------------------------------------- */
function applyCors(req, res) {
  if (ALLOWED_ORIGIN === '*') {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else {
    const origin = req.headers.origin;
    const allowed = ALLOWED_ORIGIN.split(',').map(s => s.trim());
    if (origin && allowed.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
    }
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, statusCode, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    let size = 0;
    const MAX_SIZE = 200 * 1024; // 200KB 上限
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_SIZE) {
        reject(new Error('payload_too_large'));
        req.destroy();
        return;
      }
      data += chunk;
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch (e) {
        reject(new Error('invalid_json'));
      }
    });
    req.on('error', reject);
  });
}

/* -----------------------------------------------------------
   呼叫 Claude API（使用 tool use 強制回傳結構化 JSON）
----------------------------------------------------------- */
async function callClaudeGrammarCheck({ title, mood, content }) {
  const submitTool = {
    name: 'submit_grammar_check',
    description: '提交這篇英文日記的批改結果',
    input_schema: {
      type: 'object',
      properties: {
        encouragement: {
          type: 'string',
          description: '用溫暖、鼓勵的繁體中文，針對這篇日記整體給予 1-2 句回饋，肯定使用者的努力，語氣像朋友或老師，不要太嚴厲。'
        },
        corrections: {
          type: 'array',
          description: '找出日記中有文法或用字問題的句子（若整篇都正確，回傳空陣列）。每一項對應原文中的一個句子。',
          items: {
            type: 'object',
            properties: {
              original: { type: 'string', description: '日記中的原句（逐字摘錄）' },
              corrected: { type: 'string', description: '文法修正後的句子' },
              explanation: { type: 'string', description: '用繁體中文清楚說明錯在哪裡、為什麼要這樣修正，適合英文學習者閱讀' },
              natural: { type: 'string', description: '以母語者角度，更道地、更自然的說法（可以和 corrected 不同，著重語感而非只是修正文法）' },
              grammarType: { type: 'string', description: '這個錯誤的文法分類，用簡短繁體中文詞語表示，例如：過去式動詞、冠詞 a/an、主詞動詞一致性、介系詞、複數形式等' }
            },
            required: ['original', 'corrected', 'explanation', 'natural', 'grammarType']
          }
        }
      },
      required: ['encouragement', 'corrections']
    }
  };

  const systemPrompt = [
    '你是一位親切、有耐心的英文寫作教練，專門幫中文母語者批改英文日記。',
    '請仔細閱讀使用者的整篇日記（包含標題、心情、內容），找出文法、用字、時態、冠詞、介系詞等問題，',
    '針對「每一個」有問題的句子提供修正版、繁體中文的文法說明、以及更自然道地的英文說法。',
    '如果某句已經很好，不需要列在 corrections 裡。',
    '最後給予一段簡短、溫暖、具體的中文鼓勵回饋，讓使用者有動力繼續每天寫日記。',
    '一律使用繁體中文回覆說明文字。務必呼叫 submit_grammar_check 工具回傳結果，不要輸出額外文字。'
  ].join('\n');

  const userMessage = [
    title ? `標題：${title}` : null,
    mood ? `今天的心情：${mood}` : null,
    `日記內容：\n${content}`
  ].filter(Boolean).join('\n');

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: 2000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
      tools: [submitTool],
      tool_choice: { type: 'tool', name: 'submit_grammar_check' }
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Anthropic API ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const toolUse = (data.content || []).find(block => block.type === 'tool_use');
  if (!toolUse || !toolUse.input) {
    throw new Error('Anthropic API 未回傳預期的結構化結果');
  }

  const { encouragement, corrections } = toolUse.input;
  return {
    encouragement: encouragement || '',
    corrections: Array.isArray(corrections) ? corrections : []
  };
}

/* -----------------------------------------------------------
   路由處理
----------------------------------------------------------- */
async function handleCheckGrammar(req, res) {
  try {
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(ip)) {
      return sendJson(res, 429, { error: 'rate_limited', message: '請求太頻繁，請稍後再試。' });
    }

    if (!ANTHROPIC_API_KEY) {
      return sendJson(res, 500, {
        error: 'server_not_configured',
        message: '伺服器尚未設定 ANTHROPIC_API_KEY，請參考 server/README.md 設定環境變數。'
      });
    }

    let body;
    try {
      body = await readBody(req);
    } catch (e) {
      const code = e.message === 'payload_too_large' ? 413 : 400;
      return sendJson(res, code, { error: e.message, message: '請求格式錯誤或內容過長。' });
    }

    const title = String(body.title || '');
    const mood = String(body.mood || '');
    const content = String(body.content || '').trim();

    if (!content) {
      return sendJson(res, 400, { error: 'empty_content', message: '日記內容不可為空。' });
    }
    if (content.length > 4000) {
      return sendJson(res, 400, { error: 'content_too_long', message: '日記內容過長，請縮短後再試。' });
    }

    const result = await callClaudeGrammarCheck({ title, mood, content });
    sendJson(res, 200, result);
  } catch (err) {
    console.error('[check-grammar] error:', err);
    sendJson(res, 502, { error: 'upstream_error', message: 'AI 文法校正服務暫時無法使用，請稍後再試。' });
  }
}

const server = http.createServer(async (req, res) => {
  applyCors(req, res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && url.pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      hasApiKey: Boolean(ANTHROPIC_API_KEY),
      model: ANTHROPIC_MODEL
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/check-grammar') {
    return handleCheckGrammar(req, res);
  }

  sendJson(res, 404, { error: 'not_found', message: '找不到這個路徑。' });
});

server.listen(PORT, () => {
  console.log(`✅ 英語日記本 AI 文法校正伺服器已啟動：http://localhost:${PORT}`);
  console.log(`   ANTHROPIC_API_KEY 已設定：${ANTHROPIC_API_KEY ? '是' : '否（請設定後才能使用真實批改）'}`);
});

module.exports = server;
