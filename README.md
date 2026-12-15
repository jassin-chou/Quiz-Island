# 知識島 Quiz Island

這是一個參考 PaGamO 玩法的**答題蓋島**遊戲。
在題庫裡寫題目，答對就能填海開拓新土地、賺金幣，再把島上的地形、景觀和建築換成自己喜歡的樣子。
用 Google 或 Email 登入後，還可以**參觀別人的島**，在島上**按讚、送禮、留言**。

- 純前端靜態網站，用 HTML、CSS 和原生 JavaScript（ES Modules）寫成，**不需要 build**，直接部署到 GitHub Pages 即可
- 帳號、雲端存檔和社交資料存在 **Firebase**（Authentication + Firestore）
- 地形和海浪由 Canvas 繪製，角色、建物、選單和頭像共用本機像素圖集。標題與遊戲數字採用 [俐方體 11 號](https://github.com/ACh-K/Cubic-11)（[授權](assets/OFL.txt)），輔助圖示沿用 [Lucide](https://lucide.dev)（[授權](LICENSE-lucide.txt)）。

---

## 玩法

| 功能 | 說明 |
|---|---|
| **開拓** | 自動挑一塊相鄰的海域出題，答對就得到新土地。也可以直接點地圖上的虛線六角格 |
| **建設** | 點自己的土地：換**地形**（花田、沙灘、雪原、櫻花地…）、種**植物**（37 種，從向日葵、竹林、多肉到木棉花、猴麵包樹、聖誕樹）、放**裝飾**（稻草人、柵欄、雪人…）或蓋**建築**（小屋、風車、燈塔、鳥居、城堡…） |
| **農作** | 把地形換成「農田」就能種作物（小麥、紅蘿蔔、玉米、草莓、竹筍、西瓜、鳳梨…共 9 種）。作物會隨真實時間成長，**每答對一題，所有作物加速 5 分鐘**，成熟後收成，放進倉庫當食物 |
| **養動物** | 在「動物」分頁領養 12 種動物（小雞、兔子、綿羊、乳牛、梅花鹿、羊駝、水豚、熊貓…）。動物會慢慢肚子餓，用倉庫的食物餵牠（餵最愛的食物效果更好、好感度加更多），吃飽的動物會持續產出金幣，好感度越高產得越多 |
| **練習** | 一次練 5／10／20／50 題，模式有「智慧複習」「隨機」「只練錯題」 |
| **題庫** | 可以有多個題庫，題型有單選、多選、是非、填空，支援批次貼上匯入，也能匯出成 JSON 或文字 |
| **錯題本** | 答錯的題目會自動收進來，同一題連續答對 3 次就會移出 |
| **統計** | 正確率、近 14 天作答圖、各題庫熟練度 |
| **探索** | 看其他玩家的島嶼（繁榮排行／最近活躍），點「參觀」就能進到他的島上 |
| **互動** | 在別人的島上可以**按讚**、**送禮**（每天每座島一次，島主得 20 金幣、你得 5 金幣）、**用自己種的食物餵他的動物**（每隻每天一次，你得 3 金幣，島主上線時動物就會吃到）、在**留言板**留言，也能複製島嶼連結分享 |
| **農場與倉庫** | 右側的籃子：看倉庫裡的食物、所有動物的飽足度、作物進度，可以一鍵收成、一鍵餵食、全部收集金幣 |
| **島嶼動態** | 右側的鈴鐺：領取朋友送的禮物，看誰來餵過你的動物、最近的訪客、按讚數和新留言 |

- 答對得 10 金幣 + 10 EXP，連續答對每題再加 1 金幣（最多加 10）
- 等級越高，能解鎖的地形和建築越多（價格、解鎖等級可以在 `js/catalog.js` 調整）
- 快捷鍵：答題時按 `1~9` 或 `A~H` 選擇，按 `Enter` 進下一題；在地圖上按 `E` 可快速開拓
- 島嶼連結格式是 `https://<網址>/?island=<玩家ID>`，朋友點開登入後就會直接進到你的島

### 登入方式

- **Google 登入**
- **Email + 密碼**（可註冊、登入，也有忘記密碼）
- **訪客模式**：不登入也能玩，資料只存在這台裝置的瀏覽器。之後可以到「設定」登入，本機進度會上傳到你的帳號

---

## Firebase 設定（第一次要做）

社交功能和登入都需要 Firebase。沒有設定的話，遊戲會以**單機模式**執行（照樣可以答題蓋島）。

1. 到 [Firebase 主控台](https://console.firebase.google.com/) →「新增專案」（Google Analytics 可以關掉）
2. **新增網頁應用程式**：專案總覽 → `</>` 圖示 → 取個名字 → 註冊。畫面上會出現 `const firebaseConfig = { ... }`，先複製下來
3. **開啟登入方式**：左側選單 **Build → Authentication → 開始使用 → Sign-in method**
   - 啟用 **Google**（要選一個支援 Email）
   - 啟用 **電子郵件/密碼**
4. **授權網域**：Authentication → **Settings → Authorized domains → 新增網域**，加入 `jassin-chou.github.io`
5. **建立資料庫**：**Build → Firestore Database → 建立資料庫**，地區選 `asia-east1`（台灣），以「正式版模式」建立
6. **安全規則**：Firestore → **規則（Rules）**，把本專案的 [`firestore.rules`](firestore.rules) 整個貼上 → **發布**（之後 `firestore.rules` 有更新時，也要再貼一次）
7. **填入設定**：打開 [`js/firebase-config.js`](js/firebase-config.js)，把第 2 步的設定值填進去，然後 commit 並 push：
   ```bash
   git add js/firebase-config.js
   git commit -m "設定 Firebase"
   git push
   ```

> `apiKey` 出現在前端是正常的，它不是密碼；真正保護資料的是 `firestore.rules`。
> 這些規則讓每個人只能改自己的島，留言和送禮都要登入，送禮的金額和次數也有限制。
> 如果不想把設定放進 repo，也可以在遊戲的「設定 → 帳號與雲端」貼上（只存在那個瀏覽器）。

### 資料結構

| 路徑 | 內容 | 誰能讀／寫 |
|---|---|---|
| `quizIsland/{uid}`（+ `chunks/`） | 完整存檔：題庫、作答紀錄、島嶼 | 只有本人 |
| `islands/{uid}` | 公開島嶼：名稱、頭像、等級、地塊 | 登入的人都能看，本人能寫（設定裡可以關閉公開） |
| `islands/{uid}/likes/{訪客uid}` | 按讚 | 訪客自己按、自己收回 |
| `islands/{uid}/visits/{訪客uid}` | 拜訪紀錄 | 只有島主看得到 |
| `islands/{uid}/messages/{id}` | 留言（最多 200 字） | 大家都能看；留言者或島主可刪除 |
| `islands/{uid}/gifts/{訪客uid_日期}` | 禮物（每天一份，固定 20 金幣） | 島主領取 |
| `islands/{uid}/feeds/{訪客uid_地塊_日期}` | 訪客餵動物的紀錄（每隻每天一次） | 島主上線時套用 |

> 題目本身不會公開，只有島嶼外觀和基本資料會公開。

---

## 部署（GitHub Pages）

1. Repo → **Settings → Pages**
2. **Source** 選 **Deploy from a branch**，Branch 選 `main`、資料夾選 `/ (root)` → **Save**
3. 等 1～2 分鐘，網址會是 `https://jassin-chou.github.io/Quiz-Island/`

之後只要 `git push`，網站就會自動更新。

### 本機試玩

ES Modules 不能雙擊用 `file://` 開啟，要先起一個本機伺服器：

```bash
python -m http.server 8000     # 或 npx serve .
# 打開 http://localhost:8000
```

> 想在本機測試 Google 登入，要在 Firebase 的授權網域加入 `localhost`（預設已經有了）。

---

## 檔案結構

```
index.html              入口
css/style.css           介面樣式（木框 + 羊皮紙風）
firestore.rules         Firestore 安全規則（貼到 Firebase 主控台）
js/firebase-config.js   Firebase 設定（填這裡）
js/main.js              主流程：HUD、建設面板、農場、答題、題庫、統計、設定、登入同步
js/farm.js              作物成長、動物飽足度／好感度／產出的計算
js/social.js            登入畫面、探索、參觀模式、按讚、送禮、留言板、島嶼動態
js/cloud.js             Firebase 存取：登入、存檔同步、公開島嶼、社交資料
js/render.js            六角格地圖：繪製、拖曳、縮放、點選、動畫
js/sprites.js           像素地形、作物與物件快取
js/atlas.js             圖集索引、地圖和選單圖示繪製
assets/island.png       12 欄像素圖集，每格 64 × 64 px
assets/frame.svg        選單和對話框的九宮格邊框
assets/Cubic_11.woff2   本機繁體中文點陣字型
js/icons.js             選單分類、頭像與輔助圖示
js/catalog.js           商店清單：地形、植物、裝飾、建築、作物、動物的價格與解鎖等級
js/quiz.js              出題、判分、間隔複習、文字匯入與匯出
js/store.js             本機存檔、等級公式
js/sample.js            範例題庫
js/sfx.js               WebAudio 合成音效
```

### 自訂

- **新增建築、植物、動物或作物**時，在 `assets/island.png` 底部擴充一列 12 格透明底圖示，每格 64 × 64 px。將遊戲物件置中靠下，依照由左至右的順序，把對應 ID 加到 `js/atlas.js` 的 `rows`。在 `js/catalog.js` 的 `OBJECTS`、`ANIMALS` 或 `CROPS` 中登錄同名 ID。地圖上物件大小可在 `js/sprites.js` 的 `sizes` 調整。
- **新增地形**時，在 `js/sprites.js` 的 `surfaces` 新增配色，在 `terrain()` 繪製地表細節，再到 `js/catalog.js` 的 `TERRAINS` 加入同名項目。
- **新增圖示**：從 [lucide.dev](https://lucide.dev) 找到圖示名稱，把它的 SVG 內容加進 `js/icons.js` 的 `P` 物件
- **調整養成節奏**：飢餓速度、餵食效果、答題加速時間都在 `js/farm.js` 最上面
- **調整獎勵**：答題獎勵在 `js/main.js` 的 `reward()`，送禮金額在 `js/cloud.js` 的 `GIFT_AMOUNT`（也要一起改 `firestore.rules` 裡的 `amount == 20`）

### 批次匯入格式

```
台灣最高的山是哪一座？
A. 雪山
*B. 玉山
C. 合歡山
解析：玉山主峰海拔 3,952 公尺。

太陽從東邊升起。
答案：O

日本的首都是？
答案：東京|Tokyo
```

正確選項前加 `*`（有多個 `*` 就是多選題），是非題寫 `答案：O／X`，填空題寫 `答案：…`（可接受多種寫法時用 `|` 分隔）。匯入視窗裡有「複製 AI 出題提示詞」可以使用。

---

本專案只參考玩法概念，程式碼與圖案都是原創，沒有使用 PaGamO 的任何素材或商標。
