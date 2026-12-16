// farm.js — 農作物成長、動物飽足度／好感度／產出（純計算，不碰畫面）
import { ANIMALS, CROPS } from './catalog.js';

export const HUNGER_PER_HOUR = 5;   // 每小時掉 5 點飽足度（吃飽 100 大約撐 20 小時）
export const PROD_CAP_HOURS = 10;   // 產出最多累積 10 小時，要記得來收
export const HUNGRY_AT = 30;
export const FEED_FAV = 45, FEED_NORMAL = 25;
export const QUIZ_BOOST_MS = 5 * 60e3; // 答對一題，所有作物加速 5 分鐘

// ---------- 動物 ----------
export const newAnimal = id => ({ id, full: 70, t: Date.now(), love: 0, prod: 0 });
// 好感度：每 1 點愛心 +2% 產出，最多 50 點（產出變成 2 倍）；愛心 5 顆，每 10 點一顆
export const LOVE_MAX = 50;
export const loveBonus = love => Math.min(LOVE_MAX, love || 0) * 0.02;
export const loveLevel = love => Math.min(5, Math.floor((love || 0) / 10));
export const animalRate = a => (ANIMALS[a.id]?.rate || 0) * (1 + loveBonus(a.love));

export function animalView(a, now = Date.now()) {
  const hrs = Math.max(0, (now - (a.t || now)) / 36e5);
  const fedHours = Math.min(hrs, (a.full || 0) / HUNGER_PER_HOUR);
  const rate = animalRate(a);
  const full = Math.max(0, (a.full || 0) - hrs * HUNGER_PER_HOUR);
  const prod = Math.min(rate * PROD_CAP_HOURS, (a.prod || 0) + fedHours * rate);
  return { full, prod, rate, hungry: full < HUNGRY_AT, ready: prod >= Math.max(1, rate), love: a.love || 0, loveLv: loveLevel(a.love), bonus: loveBonus(a.love) };
}
export function settle(a, now = Date.now()) {
  const v = animalView(a, now);
  a.full = v.full; a.prod = v.prod; a.t = now;
  return a;
}
export const isFavorite = (animalId, food) => !!ANIMALS[animalId]?.likes.includes(food);
// 餵食，回傳是否為最愛；mult 用於別人來餵（效果稍弱）
export function feed(a, food, mult = 1) {
  settle(a);
  const fav = isFavorite(a.id, food);
  a.full = Math.min(100, a.full + (fav ? FEED_FAV : FEED_NORMAL) * mult);
  a.love = (a.love || 0) + (fav ? 2 : 1);
  return fav;
}
export function collect(a) {
  settle(a);
  const n = Math.floor(a.prod);
  a.prod -= n;
  return n;
}
// 從自己的倉庫挑一個食物：最愛優先，其次數量最多的
export function bestFood(animalId, inv) {
  const likes = ANIMALS[animalId]?.likes || [];
  const fav = likes.find(f => (inv[f] || 0) > 0);
  if (fav) return fav;
  return Object.keys(inv).filter(f => inv[f] > 0).sort((a, b) => inv[b] - inv[a])[0] || null;
}

// ---------- 作物 ----------
export const newCrop = id => ({ id, t0: Date.now() });
export function cropProgress(c, now = Date.now()) {
  if (c.stage != null && c.t0 == null) return c.stage / 3; // 別人島上的公開資料只有階段
  const d = CROPS[c.id]; if (!d) return 0;
  return Math.max(0, Math.min(1, (now - c.t0) / (d.min * 60e3)));
}
export function cropStage(c, now = Date.now()) {
  if (c.stage != null && c.t0 == null) return c.stage;
  const p = cropProgress(c, now);
  return p >= 1 ? 3 : p >= .55 ? 2 : p >= .2 ? 1 : 0;
}
export const cropLeftMs = (c, now = Date.now()) => Math.max(0, c.t0 + CROPS[c.id].min * 60e3 - now);
export function boostCrops(tiles, ms = QUIZ_BOOST_MS) {
  let n = 0;
  for (const k in tiles) { const c = tiles[k].c; if (c && c.t0 != null && cropProgress(c) < 1) { c.t0 -= ms; n++; } }
  return n;
}
export function fmtDur(ms) {
  const m = Math.ceil(ms / 60e3);
  if (m < 60) return `${m} 分鐘`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} 小時 ${r} 分` : `${h} 小時`;
}

// 島上需要注意的事（給 HUD 徽章用）
export function farmAlerts(tiles, now = Date.now()) {
  let ripe = 0, hungry = 0, ready = 0;
  for (const k in tiles) {
    const t = tiles[k];
    if (t.c && cropStage(t.c, now) === 3) ripe++;
    if (t.a) { const v = animalView(t.a, now); if (v.hungry) hungry++; if (v.ready) ready++; }
  }
  return { ripe, hungry, ready, total: ripe + hungry + ready };
}
