// util.js — 內建題庫共用的小工具（固定亂數，確保每次產生的題目一樣）
export function hash(str) { let h = 2166136261; for (const c of str) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) { let a = seed || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function shuffled(arr, r) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// 把正確答案放到隨機位置（就算關掉「選項隨機排列」，答案也不會一直是 A）
export function placeAnswer(correct, wrongs, seed) {
  const r = rng(seed); const opts = shuffled([correct, ...wrongs], r);
  return { opts, ans: [opts.indexOf(correct)] };
}
