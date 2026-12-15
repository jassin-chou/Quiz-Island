# 🏝️ 知識島 Quiz Island

這是一個參考 PaGamO 玩法的**答題蓋島**練習遊戲，給自己用。
在題庫裡寫題目，答對就能填海開拓新土地、賺金幣，再用金幣把島上的地形、景觀和建築換成自己喜歡的樣子。

- 純前端靜態網站，用 HTML、CSS 和原生 JavaScript（ES Modules）寫成，**不需要 build，也不需要伺服器**
- 所有圖案都是用 Canvas 程式畫的，不需要任何圖片素材
- 資料預設存在瀏覽器（localStorage）。想在多台裝置同步時，再接上 Firebase 即可（選用）

---

## 🎮 玩法

| 功能 | 說明 |
|---|---|
| 🚩 **開拓** | 自動挑一塊相鄰海域出題，**答對就得到新土地**（+5 💰）。也可以直接點地圖上的虛線六角格 |
| 🏗️ **建設** | 點自己的土地 → 換**地形**（草地、花田、沙灘、雪原、櫻花地…）或放**景觀**（樹、雪人、企鵝…）或**建築**（小屋、風車、燈塔、鳥居、城堡…） |
| ✏️ **練習** | 一次練 5/10/20/50 題，模式有「智慧複習」「隨機」「只練錯題」，答對一樣有金幣 |
| 📚 **題庫** | 支援多個題庫，題型有單選、多選、是非、填空，可以批次貼上匯入，也可以匯出 JSON 或文字 |
| 📕 **錯題本** | 答錯的題目會自動收進來，同一題連續答對 3 次就會移出 |
| 📊 **統計** | 正確率、近 14 天作答圖、各題庫熟練度 |

- 答對得 10 💰 + 10 EXP，連續答對每題再加 1 💰（最多加 10）
- 等級越高，能解鎖的地形和建築越多（價格、解鎖等級可在 `js/catalog.js` 調整）
- 出題使用 Leitner 間隔複習：新題、到期該複習的題目和常錯的題目會比較常出現
- 快捷鍵：答題時按 `1~9` 或 `A~H` 選擇，按 `Enter` 進下一題；在地圖上按 `E` 可快速開拓

### 批次匯入格式（也可以叫 AI 依這個格式出題）

```
台灣最高的山是哪一座？
A. 雪山
*B. 玉山
C. 合歡山
解析：玉山主峰海拔 3,952 公尺。

下列哪些是哺乳類？
*A. 海豚
B. 鯊魚
*C. 蝙蝠

太陽從東邊升起。
答案：O

日本的首都是？
答案：東京|Tokyo
```

- 每題之間空一行
- 在正確選項前加 `*`；有多個 `*` 就是多選題。也可以寫 `答案：B` 或 `答案：AC`
- 是非題寫 `答案：O` 或 `答案：X`
- 填空題寫 `答案：…`，有多個可接受的答案時用 `|` 分隔
- 匯入視窗裡有「🤖 複製 AI 出題提示詞」：把它貼到 ChatGPT 或 Claude，再附上你的筆記，就能直接產生可以匯入的題目

---

## 🚀 部署

**建議用 GitHub Pages。** 這是純靜態網站，免費也最簡單。Vercel 也可以，兩者都不需要另外架伺服器。

### 本機試玩

ES Modules 不能直接雙擊用 `file://` 開啟，要先起一個本機伺服器：

```bash
cd quiz-island
python3 -m http.server 8000     # 或 npx serve .
# 打開 http://localhost:8000
```

### 方法 A：GitHub Pages（推薦）

1. 在 GitHub 建立新的 repository（例如 `quiz-island`），把這個資料夾的所有檔案推上去：
   ```bash
   git init && git add . && git commit -m "init"
   git branch -M main
   git remote add origin https://github.com/<你的帳號>/quiz-island.git
   git push -u origin main
   ```
2. 到 repo 的 **Settings → Pages**
3. Source 選 **Deploy from a branch**，Branch 選 `main`、資料夾選 `/ (root)`，按 Save
4. 等大約 1 分鐘，網址會是 `https://<你的帳號>.github.io/quiz-island/`

> 已附上 `.nojekyll`，避免 GitHub 用 Jekyll 處理檔案。

### 方法 B：Vercel

1. 到 [vercel.com](https://vercel.com) → **Add New → Project**，匯入上面的 GitHub repo
2. Framework Preset 選 **Other**，Build Command 和 Output Directory 都留空
3. 按 Deploy

---

## ☁️（選用）Firebase 雲端同步

不設定也能正常使用。想讓手機和電腦共用同一座島時，再照下面設定：

1. 到 [Firebase 主控台](https://console.firebase.google.com/) 建立專案
2. **Build → Authentication → Sign-in method**：啟用 **Google**
3. **Authentication → Settings → Authorized domains**：加入你的網域，例如 `<你的帳號>.github.io` 或 `xxx.vercel.app`
4. **Build → Firestore Database → Create database**（選離你近的區域，例如 `asia-east1`）
5. Firestore 的 **Rules** 改成下面這樣後發布（只有你自己能讀寫自己的資料）：
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /quizIsland/{uid}/{document=**} {
         allow read, write: if request.auth != null && request.auth.uid == uid;
       }
     }
   }
   ```
6. **專案設定（齒輪）→ 一般 → 你的應用程式 → 新增網頁應用程式 `</>`**，複製 `const firebaseConfig = {...}` 那一段
7. 打開遊戲 → ⚙️ **設定 → 雲端同步**，貼上這段設定 → 按「儲存並連線」→ 按「用 Google 登入」

之後每次有變動，約 3 秒後會自動上傳。在另一台裝置登入時，如果雲端的存檔比較新，會先問你要不要載入。

> Firebase 的 `apiKey` 本來就會公開在前端，不算機密；真正保護資料的是上面的 Firestore 規則。
> 存檔會切成多份文件存放，所以題庫很大也不會超過單一文件 1MB 的限制。

---

## 📁 檔案結構

```
index.html            入口
css/style.css         介面樣式（木框 + 羊皮紙風）
js/main.js            介面與遊戲流程（HUD、面板、答題、題庫、統計、設定）
js/render.js          六角格地圖：繪製、拖曳、縮放、點選、動畫
js/sprites.js         地形與建物的程式繪圖（新增造型就在這裡加函式）
js/catalog.js         商店清單：名稱、價格、解鎖等級
js/quiz.js            出題、判分、間隔複習、文字格式匯入與匯出
js/store.js           存檔、等級公式
js/cloud.js           Firebase 同步（選用，需要時才載入 SDK）
js/sample.js          第一次開啟時的範例題庫
js/sfx.js             WebAudio 合成音效
```

### 自訂

- **新增建築**：先在 `js/sprites.js` 的 `BUILDING`（或 `SCENERY`）加一個繪圖函式（座標以格子中心為原點，向上為負），再到 `js/catalog.js` 的 `OBJECTS` 加上同樣 id 的項目
- **新增地形**：在 `TSTYLE` 加顏色，在 `DECOR` 加裝飾，再到 `TERRAINS` 加項目
- **調整獎勵**：`js/main.js` 裡的 `reward()`；等級曲線在 `js/store.js` 的 `levelInfo()`

---

本專案只參考玩法概念，所有程式碼與圖案都是重新原創，沒有使用 PaGamO 的任何素材或商標。
