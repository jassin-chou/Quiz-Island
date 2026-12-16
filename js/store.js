// store.js — 遊戲存檔（localStorage），可再同步到 Firebase
import { SAMPLE_DECK, SAMPLE_QUESTIONS } from './sample.js';

const KEY = 'quiz-island-save-v1';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function defaults() {
  return {
    v: 1,
    player: { name: '島主', island: '我的知識島', avatar: 'cat', color: 0, coins: 120, exp: 0, streak: 0, best: 0, claimed: 0 },
    tiles: {
      '0,0': { t: 'grass', o: 'tent' },
      '1,-1': { t: 'meadow', o: null },
      '0,-1': { t: 'grass', o: null },
      '-1,0': { t: 'sand', o: null },
      '-1,1': { t: 'grass', o: 'pine' },
      '0,1': { t: 'farm', o: null, c: { id: 'wheat', t0: Date.now() - 25 * 60e3 } },
      '1,0': { t: 'grass', o: 'tree', a: { id: 'chicken', full: 20, t: Date.now(), love: 0, prod: 0 } },
    },
    inv: { wheat: 4, carrot: 2 },   // 倉庫：作物收成的食物
    decks: [{ ...SAMPLE_DECK }],
    questions: SAMPLE_QUESTIONS.map(q => JSON.parse(JSON.stringify(q))),
    linked: [],    // 加入的內建題庫 id（題目由 js/packs 即時產生，不存進存檔）
    hiddenQ: [],   // 刪掉的內建題目 id
    prog: {},      // 題目 id → { c: 答對次數, w: 答錯次數, box: 熟練度 0-5, due: 下次複習時間, last }
    daily: {},     // 'YYYY-MM-DD' → { c, w }
    settings: { deck: 'all', shuffle: true, sound: true, public: true, lastMsgSeen: 0 },
    updatedAt: 0,
  };
}

function migrate(s) {
  const d = defaults();
  const out = { ...d, ...s };
  out.player = { ...d.player, ...(s.player || {}) };
  if (!/^[a-z0-9-]+$/.test(out.player.avatar)) out.player.avatar = 'cat'; // 舊版 emoji 頭像
  out.settings = { ...d.settings, ...(s.settings || {}) };
  out.tiles = s.tiles && Object.keys(s.tiles).length ? s.tiles : d.tiles;
  out.prog = s.prog || {};
  out.inv = s.inv || { wheat: 6, carrot: 4 }; // 舊存檔第一次有農場功能時送一點食物
  out.daily = s.daily || {};
  out.decks = Array.isArray(s.decks) ? s.decks : d.decks;
  out.questions = Array.isArray(s.questions) ? s.questions : [];
  out.linked = Array.isArray(s.linked) ? s.linked : [];
  out.hiddenQ = Array.isArray(s.hiddenQ) ? s.hiddenQ : [];
  if (!out.decks.length) out.decks.push({ id: 'd_' + uid(), name: '我的題庫' });
  return out;
}

function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return migrate(JSON.parse(raw)); }
  catch (e) { console.warn('讀取存檔失敗', e); }
  return defaults();
}

export let state = load();

// 執行期資料（不存檔）：內建題庫產生的題目
export const runtime = { packQs: [], ver: 0 };
let memo = { key: '', list: [] };
// 全部題目 = 自己的題目 + 加入的內建題目（自己改過的版本優先、刪掉的不顯示）
export function allQuestions(s = state) {
  const key = runtime.ver + '|' + s.questions.length + '|' + s.hiddenQ.length;
  if (memo.key === key && memo.s === s && memo.q === s.questions) return memo.list;
  let list = s.questions;
  if (runtime.packQs.length) {
    const own = new Set(s.questions.map(q => q.id)), hide = new Set(s.hiddenQ);
    list = s.questions.concat(runtime.packQs.filter(q => !own.has(q.id) && !hide.has(q.id)));
  }
  memo = { key, s, q: s.questions, list };
  return list;
}
export const isOwnQuestion = (q, s = state) => s.questions.some(x => x.id === q.id);
const listeners = new Set();
export const onChange = f => listeners.add(f);

let saveTimer = null;
function persist() {
  clearTimeout(saveTimer); saveTimer = null;
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { console.error(e); alert('存檔失敗：瀏覽器儲存空間可能不足，請到設定匯出備份。'); }
}
export function commit() {
  state.updatedAt = Date.now();
  runtime.ver++;
  clearTimeout(saveTimer); saveTimer = setTimeout(persist, 250);
  listeners.forEach(f => f(state));
}
export function replaceState(s) {
  state = migrate(s);
  persist();
  listeners.forEach(f => f(state, { replaced: true }));
}
export function resetState(keepQuestions) {
  const d = defaults();
  if (keepQuestions) { d.decks = state.decks; d.questions = state.questions; d.linked = state.linked; d.hiddenQ = state.hiddenQ; d.prog = state.prog; d.daily = state.daily; d.settings = state.settings; }
  replaceState(d);
}
addEventListener('pagehide', () => { if (saveTimer) persist(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) persist(); });

// 等級：Lv1→2 需 90 EXP，之後每級多 30
export function levelInfo(exp) {
  let lv = 1, acc = 0, need = 90;
  while (exp >= acc + need) { acc += need; lv++; need = 60 + 30 * lv; }
  return { lv, cur: exp - acc, need };
}
export function todayKey(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
