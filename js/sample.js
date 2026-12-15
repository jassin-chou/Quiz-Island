// sample.js — 第一次開啟時的範例題庫（可在題庫管理中刪除）
export const SAMPLE_DECK = { id: 'd_sample', name: '範例題庫' };

export const SAMPLE_QUESTIONS = [
  { id: 's1', deck: 'd_sample', type: 'single', q: '台灣最高峰「玉山」主峰的海拔約為多少公尺？', opts: ['3,952 公尺', '3,886 公尺', '4,095 公尺', '3,776 公尺'], ans: [0], exp: '玉山主峰海拔 3,952 公尺；3,886 公尺是雪山，3,776 公尺是富士山。' },
  { id: 's2', deck: 'd_sample', type: 'tf', q: '光在真空中的速度大約是每秒 30 萬公里。', ans: [0], exp: '光速約為 299,792 公里／秒。' },
  { id: 's3', deck: 'd_sample', type: 'single', q: '水的化學式是？', opts: ['H₂O', 'CO₂', 'O₂', 'NaCl'], ans: [0], exp: '一個水分子由兩個氫原子和一個氧原子組成。' },
  { id: 's4', deck: 'd_sample', type: 'multi', q: '下列哪些是質數？（可複選）', opts: ['2', '9', '11', '15', '17'], ans: [0, 2, 4], exp: '9 = 3×3、15 = 3×5 不是質數。' },
  { id: 's5', deck: 'd_sample', type: 'fill', q: '三角形的內角和是幾度？（填數字）', ans: ['180', '180度', '180°'], exp: '任何平面三角形的內角和都是 180 度。' },
  { id: 's6', deck: 'd_sample', type: 'single', q: '英文單字 “library” 的意思是？', opts: ['圖書館', '實驗室', '書店', '教室'], ans: [0], exp: '書店是 bookstore，實驗室是 laboratory。' },
  { id: 's7', deck: 'd_sample', type: 'tf', q: 'JavaScript 和 Java 是同一種程式語言。', ans: [1], exp: '兩者名稱相似，但是不同的語言。' },
  { id: 's8', deck: 'd_sample', type: 'single', q: '下列哪一種動物是哺乳類？', opts: ['鯨魚', '鯊魚', '企鵝', '青蛙'], ans: [0], exp: '鯨魚用肺呼吸、胎生並哺乳；鯊魚是魚類，企鵝是鳥類，青蛙是兩棲類。' },
  { id: 's9', deck: 'd_sample', type: 'fill', q: '日本的首都是？', ans: ['東京', '東京都', 'Tokyo'], exp: '' },
  { id: 's10', deck: 'd_sample', type: 'single', q: '二進位數 1010 等於十進位的多少？', opts: ['10', '8', '12', '5'], ans: [0], exp: '1×8 + 0×4 + 1×2 + 0×1 = 10。' },
  { id: 's11', deck: 'd_sample', type: 'multi', q: '下列哪些屬於再生能源？', opts: ['太陽能', '風力', '煤炭', '地熱', '天然氣'], ans: [0, 1, 3], exp: '煤炭與天然氣是化石燃料，用完就沒有了。' },
  { id: 's12', deck: 'd_sample', type: 'tf', q: '地球繞太陽公轉一圈大約需要 365 天。', ans: [0], exp: '精確來說約 365.25 天，所以每四年有一次閏年。' },
];
