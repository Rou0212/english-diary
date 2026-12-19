# 英語日記本的 AI 文法與口說服務

後端使用原有的 Anthropic（Claude）金鑰處理日記批改、自由對話、日記追問及口說回顧。只有 AI 功能會向 Claude 送出文字，會依伺服器帳戶用量計費。金鑰只放在後端環境變數，請勿寫進前端或提交至 Git。

## 本機執行

需要 Node.js 18 以上，無需安裝套件。若要使用線上服務，先在執行環境設定 `ANTHROPIC_API_KEY`。只測試本機功能時不用設定金鑰。

```bash
cd server
node server.js
```

啟動後伺服器在 `http://localhost:3000` 提供以下服務。

- `GET /api/health` 健康檢查。`conversation: true` 代表支援對話，`hasApiKey: true` 代表已設定金鑰，無法保證餘額、模型權限或上游連線可用。健康檢查不會呼叫模型。
- `POST /api/check-grammar` 提供文法校正。
- `POST /api/conversation` 產生一輪問題或給出結束回饋。

## 口說對話

使用 `Content-Type: application/json`。每次請求只呼叫一次模型，伺服器不會自動重試。以下例子會追問使用者買的帽子。

```json
{
  "mode": "diary",
  "level": "A2",
  "topic": "",
  "diary": "I went shopping with my friends.",
  "history": [{"q":"What did you buy?", "answer":"I buy a purple hat."}],
  "finish": false
}
```

- `mode` 為 `free` 時，`topic` 必填，最多 300 字，`diary` 留空或省略。選擇 `diary` 時必須提供最多 2,000 字的日記片段。
- `level` 可用 A1、A2、B1、B2、C1。首輪傳 `history: []`，之後逐輪加入問答，最多 6 組。每組問題最多 500 字，答案最多 800 字。長度依 JavaScript 字串長度計算。
- `finish: false` 回傳英文問題 `q`、繁中翻譯 `zh`、句型引導 `hint`、示範回答 `sample` 及口說技巧 `tip`。
- `finish: true` 至少要有一輪問答。回傳繁中回顧 `feedback` 及 0 至 3 筆 `corrections`，欄位為 `original`、`corrected`、`explanation`、`natural`。原句必須能對應到學習者的實際回答。無法根據文字評估真實發音。

只會轉送上述的練習文字，不傳音檔。這支程式不持久儲存日記或問答，不將金鑰、原文或模型錯誤內容寫入日誌。若瀏覽器有開啟語音轉文字，辨識服務可能另行處理聲音。

## 文法檢查

`POST /api/check-grammar` 的請求格式：

```json
{
  "title": "今天的標題（選填）",
  "mood": "開心（選填）",
  "content": "Today I very busy and I go to many meeting."
}
```

回傳格式：

```json
{
  "encouragement": "你今天寫得很棒，繼續保持！",
  "corrections": [
    {
      "original": "Today I very busy and I go to many meeting.",
      "corrected": "Today I was very busy and I went to many meetings.",
      "explanation": "句子缺少 be 動詞 was；過去的事要用過去式 went；meeting 是可數名詞要加 s。",
      "natural": "I had a really busy day full of meetings.",
      "grammarType": "be動詞遺漏／過去式／複數"
    }
  ]
}
```

## 部署

1. 既有 Render 服務若連結此專案的 `main` 分支，確認自動部署已開啟或手動部署最新版本。
2. 若要建立服務，請把 Web Service 指向此專案，根目錄設為 `server/`。無外部依賴，啟動指令為 `node server.js`。
3. 設定後端環境變數 `ANTHROPIC_API_KEY`。可透過 `ANTHROPIC_MODEL` 指定有權使用且支援工具呼叫的模型。若留空或仍指定已退役的 Sonnet 4.5，改用 `claude-sonnet-4-6`。上游錯誤的 `reason` 只提供類別，不傳回原始錯誤或設定內容。
4. 檢查 `/api/health`，確認 `conversation` 和 `hasApiKey` 兩項均為 true。GitHub Pages 只能發布靜態前端，需要另行部署 Node.js 服務。
5. 前端原本使用 `https://english-diary.onrender.com`。若更換後端，請一併更新網站內文法、口說與設定頁用到的網址和服務說明，並確認新的服務只受理允許的前端來源。

預設只做本機文法檢查，且只涵蓋部分句型。在「練習設定」開啟「AI 文法檢查」並儲存後，按「檢查英文」才會送出標題、心情和內文。若內容超過 4,000 字、後端超時或回覆無法對應到原句，介面會說明原因並改用本機規則。

## 設定及限制

- 瀏覽器來源預設為 `https://rou0212.github.io`。可在 `ALLOWED_ORIGIN` 設定以逗號分隔的完整來源（不含路徑），例如 `https://rou0212.github.io,http://localhost:8080`。不開放萬用字元或 `file://`。無 Origin 的 AI 請求限由本機迴圈位址直接送出。
- 文法與對話共用每小時次數上限。每個連線來源位址預設 30 次（`RATE_LIMIT_MAX`），整個程序預設 60 次（`GLOBAL_AI_LIMIT`）。反向代理可能讓多位使用者共用相同限制。此限制保存在記憶體，重啟後會清空，不同程序各自計算。來源檢查不能替代身分驗證，請另在供應商端管理費用上限。
- 服務拒絕不符來源（403）、輸入過長或無效（400、413、415）或超過用量（429）的請求。沒有設定金鑰時回應 503，模型錯誤或內容不符規格時回應 502。等候模型最多 14 秒（文法）或 18 秒（對話），逾時回應 504。
- 在專案根目錄執行 `node --test tests/conversation.test.cjs` 進行本機測試。測試使用替代模型回覆與暫時的本機連接埠，不需要 API 金鑰，不會送出實際日記或產生模型費用。
