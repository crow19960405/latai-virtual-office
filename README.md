# 3D 虛擬辦公室

用 Three.js 搭的即時狀態看板，看 14 位 AI 助理現在是在座位上工作、等你決定、出錯、回總經理室報告，還是在休息區。介面是繁體中文，給本機預覽與自行用 Docker 架設，不會部署到外部服務。

## 團隊配置

名冊與部門區塊寫在 `config/team.json`。目前編制：

| 部門 | 成員 | 代表色 |
| --- | --- | --- |
| 總經理室 | 執行長 | `#F59E0B` |
| 行銷統籌部 | 社群行銷主管 | `#EF4444` |
| 策略調研部 | 推廣策略規劃專員 | `#3B82F6` |
| 策略調研部 | 市場及競業同行調查專員 | `#06B6D4` |
| 策略調研部 | 爆點分析專員 | `#6366F1` |
| 內容產製部 | 內容構思專員 | `#8B5CF6` |
| 內容產製部 | 圖片製作專員 | `#EC4899` |
| 內容產製部 | 影片製作專員 | `#F97316` |
| 營運互動部 | 發文專員 | `#10B981` |
| 營運互動部 | 社群海巡與互動專員 | `#14B8A6` |
| 私域與數據技術部 | 私域轉換與數據主管（主管席，在三個專員座位北側） | `#0284C7` |
| 私域與數據技術部 | LINE OA 留存與裂變專員 | `#22C55E` |
| 私域與數據技術部 | 數據與演算法覆盤專員 | `#0EA5E9` |
| 私域與數據技術部 | 網頁與追蹤技術專員 | `#A855F7` |

改名、調色或移動座位時，只改這份 JSON，重新啟動即可。`name` 必須和狀態 API 完全一致。

## 用 Docker 啟動

```bash
cp .env.example .env
```

編輯 `.env`，把 `APP_PASSWORD` 和 `WRITE_API_KEY` 換成只有你知道的值。不要把 `.env` 提交到版本庫。

```bash
docker compose up --build
```

瀏覽器打開 `http://localhost:8080`，用 `APP_PASSWORD` 登入。

## 不用 Docker，直接用 npm

需要 Node.js 20 以上。

```bash
npm install
export APP_PASSWORD='請換成你的密碼'
export WRITE_API_KEY='請換成寫入金鑰'
npm start
```

預設聽 `8080`。想換連接埠就設定 `PORT`。放在 HTTPS 反向代理後面時，加上 `COOKIE_SECURE=1`，工作階段 Cookie 才會帶 `Secure`。

## 登入

除了登入頁、`POST /api/login`、`GET /api/health`，以及字型與 Three.js 靜態檔，其餘頁面與讀取 API 都要有 HttpOnly 工作階段 Cookie。密碼只從環境變數 `APP_PASSWORD` 讀取，並用固定時間比較。

右上角可以登出。

## 讓 AI 助理回報狀態

`POST /api/status` 不使用登入 Cookie，改看寫入金鑰。金鑰放在環境變數 `WRITE_API_KEY`，用 `X-API-Key` 或 `Authorization: Bearer` 傳送。不要把金鑰寫進前端、HTML 或版本庫。

```bash
curl -X POST http://localhost:8080/api/status \
  -H 'Content-Type: application/json' \
  -H "X-API-Key: $WRITE_API_KEY" \
  -d '{"name":"私域轉換與數據主管","status":"working","description":"正在整理私域轉換數據"}'
```

`name` 用上表的全名。`status` 只能是：

| 值 | 畫面 |
| --- | --- |
| `working` | 走回自己的座位坐下，螢幕亮起 |
| `waiting` | 頭頂黃燈 |
| `error` | 頭頂紅燈閃爍 |
| `done` | 走到總經理室短暫回報，再回到自己的座位。執行長則在原位起立 |
| `idle` | 走到休息區 |

`description` 會去掉 HTML、標籤與控制字元，以字素為單位最多 80 字，畫面一律當純文字顯示。

已登入的瀏覽器可用 `GET /api/status` 讀全部成員的有效狀態、說明與 `updatedAt`，或用 `GET /api/events` 收 Server-Sent Events。連線中斷時，頁面會改為約每 3 秒輪詢。

## 工作中超過十分鐘

若儲存的狀態是 `working`，而且超過 10 分鐘沒有新的更新，讀取時會把有效狀態算成 `idle`，人物會去休息區。剛好滿 10 分鐘仍算工作中。其他狀態不會因為時間自動改變。

## 模擬模式

右上角有「模擬模式」開關。還沒有任何一筆真實的 `POST /api/status` 時，它預設開啟，讓 14 位助理同時呈現五種狀態，方便檢查走路、螢幕、頭頂燈、休息區與總經理室。收到第一筆真實回報後會自動關掉。之後仍可手動打開；模擬只影響畫面，不會寫回伺服器。

畫質會依螢幕寬度與裝置能力從「高」開始，手機直向多半是「中」。若每秒畫面長時間低於 22，會再降到「中」或「低」（像素比、陰影、幾何細分）。目前等級顯示在「畫質」徽章。

手機直向可以單指旋轉、雙指縮放，面板可收合。

## 測試

```bash
npm test
```

涵蓋登入、寫入金鑰、80 字清理，以及工作中超過十分鐘改為閒置。
