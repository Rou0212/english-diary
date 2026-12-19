# 英語日記本 — AI 文法校正後端

這是「英語日記本」網站的後端服務。它唯一的工作是安全地保管你的 Anthropic（Claude）API 金鑰，並代替前端呼叫 Claude API 做文法校正，金鑰**不會**出現在瀏覽器或前端程式碼中。

## 本機執行

這支後端只用 Node.js 內建模組（http / fs / path），**不需要 `npm install`**，有 Node 18 以上就能直接跑：

```bash
cd server
cp .env.example .env
# 編輯 .env，填入 ANTHROPIC_API_KEY=sk-ant-...
node server.js
# 或： npm start
```

啟動後伺服器會在 `http://localhost:3000` 提供：

- `GET /api/health` — 健康檢查，回傳是否已設定金鑰
- `POST /api/check-grammar` — 文法校正主要 API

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

## 部署到雲端（三選一）

### 選項一：Render / Railway（最簡單，推薦）

1. 把 `server/` 資料夾推到一個 Git repo
2. 在 Render 或 Railway 建立新的 Web Service，指到這個 repo
3. Build command：可留空（沒有依賴套件）；Start command：`node server.js`
4. 在該平台的「Environment Variables」設定 `ANTHROPIC_API_KEY`
5. 部署完成後會拿到一個網址，例如 `https://your-app.onrender.com`
6. 把這個網址填入前端 `grammar.js` 的 `endpoint` 並加上 `/api/check-grammar`（見下方「前端設定」）

### 選項二：自己的主機 / VPS

用 `pm2`、`systemd` 或 Docker 常駐執行 `npm start`，並在主機的環境變數或 `.env` 檔設定金鑰。建議在前面加 Nginx 做 HTTPS。

### 選項三：Serverless（Vercel Functions / Cloudflare Workers）

若你偏好 serverless 部署方式，需要把 `server.js` 的邏輯改寫成對應平台的函式格式（例如 Vercel 的 `/api/check-grammar.js`）。如果你決定走這個方向，跟我說一聲，我可以另外幫你產生對應版本的程式碼。

## 前端設定

前端在 `grammar.js` 中設定完整的 `endpoint`，例如 `https://your-app.onrender.com/api/check-grammar`。如果更換後端，請一併更新 `ui.js` 中的服務說明。

預設只做本機檢查，且只涵蓋部分句型。在「練習設定」開啟「AI 文法檢查」並儲存後，按「檢查英文」才會送出標題、心情和內文。若內容超過 4,000 字、後端超時或回覆無法對應到原句，介面會說明原因並改用本機規則。

## 安全性注意事項

- 請將 `.env` 放在非公開目錄，勿提交金鑰，也不要在靜態網站目錄存放任何機密
- 上線後建議把 `ALLOWED_ORIGIN` 設成你自己的網站網域，避免其他網站盜用你的 API 額度
- 內建有簡易的每 IP 每小時流量限制（`RATE_LIMIT_MAX`），可依需求調整
- 之後要加上發音評測 API，也建議用同樣的模式：在這支後端新增 `/api/pronunciation-check` 端點，金鑰一樣只放在伺服器端
