// packs/index.js — 內建題庫的載入與「連結」
// 內建題目不再整份複製進存檔：存檔只記住加入了哪些題庫（state.linked），
// 題目在開啟遊戲時由程式即時產生，存檔和雲端同步都只多幾十個字。
import { runtime } from '../store.js';

export const SOURCES = [
  { id: 'ceec', load: () => import('./ceec.js') },
  { id: 'toeic', load: () => import('./toeic.js') },
];
const srcOfPack = id => SOURCES.find(s => id.startsWith(s.id + '_'));

const loaded = {};   // source id → { SOURCE, PACKS }
const built = {};    // pack id → { p, qs, deck }

export async function loadSource(src) {
  if (!loaded[src.id]) loaded[src.id] = await src.load();
  return loaded[src.id];
}
export function buildPack(p) {
  if (!built[p.id]) {
    const deck = 'pack_' + p.id;
    built[p.id] = { p, deck, qs: p.build().map(q => ({ ...q, deck })) };
  }
  return built[p.id];
}

// 讀取所有來源（給「內建題庫」視窗用）
export async function loadAllSources() {
  const out = [];
  for (const s of SOURCES) { const m = await loadSource(s); out.push({ src: s, ...m }); }
  return out;
}

// 依存檔裡的 linked 產生題目，並把舊版「整份複製」的內建題目換成連結
export async function syncPacks(state) {
  const want = new Set(state.linked || []);
  // 舊版存檔：題目直接放在 questions，deck 為 pack_xxx
  for (const q of state.questions) if (q.deck && q.deck.startsWith('pack_')) want.add(q.deck.slice(5));
  let changed = false;
  for (const id of want) {
    const src = srcOfPack(id); if (!src) continue;
    let m; try { m = await loadSource(src); } catch (e) { console.warn('載入題庫失敗', id, e); continue; }
    const p = m.PACKS.find(x => x.id === id); if (!p) continue;
    const b = buildPack(p);
    if (!state.linked.includes(id)) {
      // 舊版複製來的題庫：使用者刪掉的題目維持隱藏
      const have = new Set(state.questions.map(q => q.id));
      for (const q of b.qs) if (!have.has(q.id) && !state.hiddenQ.includes(q.id)) state.hiddenQ.push(q.id);
      state.linked.push(id); changed = true;
    }
    if (!state.decks.some(d => d.id === b.deck)) { state.decks.push({ id: b.deck, name: p.name }); changed = true; }
    // 沒被改過的舊複製題目可以刪掉（改過的保留，會覆蓋內建版本）
    const byId = new Map(b.qs.map(q => [q.id, q]));
    const before = state.questions.length;
    state.questions = state.questions.filter(q => {
      const o = byId.get(q.id);
      return !(o && q.deck === o.deck && q.q === o.q && JSON.stringify(q.opts) === JSON.stringify(o.opts) && JSON.stringify(q.ans) === JSON.stringify(o.ans) && (q.exp || '') === (o.exp || ''));
    });
    if (state.questions.length !== before) changed = true;
  }
  refreshRuntime(state);
  return changed;
}

export function refreshRuntime(state) {
  const qs = [];
  for (const id of state.linked || []) if (built[id]) qs.push(...built[id].qs);
  runtime.packQs = qs;
  runtime.ver++;
}

export function linkPack(state, p) {
  const b = buildPack(p);
  if (!state.linked.includes(p.id)) state.linked.push(p.id);
  if (!state.decks.some(d => d.id === b.deck)) state.decks.push({ id: b.deck, name: p.name });
  // 重新加入時，把之前刪掉的題目找回來
  const ids = new Set(b.qs.map(q => q.id));
  state.hiddenQ = state.hiddenQ.filter(id => !ids.has(id));
  refreshRuntime(state);
  return b.qs.length;
}
export function unlinkPack(state, packId) {
  state.linked = state.linked.filter(x => x !== packId);
  const b = built[packId];
  if (b) { const ids = new Set(b.qs.map(q => q.id)); state.hiddenQ = state.hiddenQ.filter(id => !ids.has(id)); }
  refreshRuntime(state);
}
export const isLinked = (state, packId) => (state.linked || []).includes(packId);
export const packIdOfDeck = deck => deck && deck.startsWith('pack_') ? deck.slice(5) : null;
