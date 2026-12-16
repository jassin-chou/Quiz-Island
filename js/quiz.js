// quiz.js — 出題、判分、間隔複習（Leitner 5 盒）、文字格式匯入
import { todayKey, uid, allQuestions } from './store.js';

export const TYPE_LABEL = { single: '單選', multi: '多選', tf: '是非', fill: '填空' };
const INTERVALS = [0, 10 * 60e3, 864e5, 3 * 864e5, 7 * 864e5, 16 * 864e5]; // 盒子 1~5 的複習間隔

export function deckPool(state, deck) {
  const all = allQuestions(state);
  return deck === 'all' ? all : all.filter(q => q.deck === deck);
}
export const isWrongBook = (state, q) => { const p = state.prog[q.id]; return !!p && p.w > 0 && p.box < 4; };

export function poolFor(state, deck, mode) {
  let qs = deckPool(state, deck);
  if (mode === 'wrong') qs = qs.filter(q => isWrongBook(state, q));
  return qs;
}

export function pick(state, { deck = 'all', mode = 'smart', exclude = [] } = {}) {
  const qs = poolFor(state, deck, mode);
  if (!qs.length) return null;
  const ex = new Set(exclude);
  let cand = qs.filter(q => !ex.has(q.id));
  if (!cand.length) cand = qs.filter(q => q.id !== exclude[exclude.length - 1]);
  if (!cand.length) cand = qs;
  if (mode === 'random') return cand[Math.floor(Math.random() * cand.length)];
  const now = Date.now();
  const weights = cand.map(q => {
    const p = state.prog[q.id];
    if (!p) return 4;                         // 新題
    let w = p.due <= now ? 7 - p.box : .35;   // 到期的優先
    if (p.w > p.c) w += 2;                    // 常錯的再加權
    return w;
  });
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < cand.length; i++) { r -= weights[i]; if (r <= 0) return cand[i]; }
  return cand[cand.length - 1];
}

export function normalize(s) {
  return String(s ?? '')
    .replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/　/g, ' ').toLowerCase().replace(/\s+/g, '').replace(/[。.,，、！!]+$/, '');
}

export function check(q, resp) {
  if (q.type === 'fill') { const n = normalize(resp); return q.ans.some(a => normalize(a) === n); }
  const a = [...q.ans].sort().join(','), b = [...new Set(resp)].sort().join(',');
  return a === b;
}

export function record(state, q, ok) {
  const p = state.prog[q.id] || (state.prog[q.id] = { c: 0, w: 0, box: 0, due: 0 });
  if (ok) { p.c++; p.box = Math.min(5, p.box + 1); } else { p.w++; p.box = 1; }
  p.due = Date.now() + INTERVALS[p.box];
  p.last = Date.now();
  const d = state.daily[todayKey()] || (state.daily[todayKey()] = { c: 0, w: 0 });
  ok ? d.c++ : d.w++;
}

export function answerText(q) {
  if (q.type === 'fill') return q.ans.join(' / ');
  if (q.type === 'tf') return q.ans[0] === 0 ? '正確（O）' : '錯誤（X）';
  return q.ans.map(i => q.opts[i]).join('、');
}

// ---------- 文字格式匯入 / 匯出 ----------
const TRUE_RE = /^(o|○|◯|⭕|true|t|對|是|正確|yes|y|✓|v)$/i;
const FALSE_RE = /^(x|×|✗|❌|false|f|錯|否|錯誤|no|n)$/i;

export function parseBlocks(text, deckId) {
  const blocks = text.replace(/\r/g, '').split(/\n\s*\n/);
  const out = [], errors = [];
  blocks.forEach((b, bi) => {
    const lines = b.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) return;
    const qLines = [], opts = [], starred = [];
    let ansStr = null, exp = '', inExp = false;
    for (const l of lines) {
      let m;
      if (inExp) { exp += '\n' + l; continue; }
      if ((m = l.match(/^(\*|＊)?\s*([A-Ha-h])\s*[.)、．:：）]\s*(.+)$/)) && (qLines.length || opts.length)) {
        let t = m[3]; let star = !!m[1];
        if (/\s*[*＊]$/.test(t)) { t = t.replace(/\s*[*＊]$/, ''); star = true; }
        if (star) starred.push(opts.length);
        opts.push(t); continue;
      }
      if ((m = l.match(/^(答案|正解|ans(?:wer)?)\s*[:：]\s*(.+)$/i))) { ansStr = m[2].trim(); continue; }
      if ((m = l.match(/^(解析|說明|詳解|explanation)\s*[:：]\s*(.*)$/i))) { exp = m[2]; inExp = true; continue; }
      if (!opts.length) qLines.push(qLines.length ? l : l.replace(/^(\d+\s*[.)、．]|Q\d*\s*[:：.]|題目\s*[:：])\s*/i, ''));
      else opts[opts.length - 1] += ' ' + l;
    }
    const qText = qLines.join('\n').trim();
    const label = `第 ${bi + 1} 題`;
    if (!qText) { errors.push(`${label}：找不到題目文字`); return; }
    const base = { id: uid() + bi, deck: deckId, q: qText, exp: exp.trim() };
    if (opts.length >= 2) {
      let ans = starred;
      if (!ans.length && ansStr) {
        const s = ansStr.toUpperCase().replace(/[^A-H1-9]/g, '');
        ans = [...new Set([...s].map(ch => /\d/.test(ch) ? +ch - 1 : ch.charCodeAt(0) - 65))].filter(i => i >= 0 && i < opts.length);
      }
      if (!ans.length) { errors.push(`${label}：選擇題缺少正確答案（在選項前加 * 或寫「答案：B」）`); return; }
      out.push({ ...base, type: ans.length > 1 ? 'multi' : 'single', opts, ans });
    } else if (ansStr != null) {
      if (TRUE_RE.test(ansStr)) out.push({ ...base, type: 'tf', ans: [0] });
      else if (FALSE_RE.test(ansStr)) out.push({ ...base, type: 'tf', ans: [1] });
      else out.push({ ...base, type: 'fill', ans: ansStr.split(/[|｜]/).map(s => s.trim()).filter(Boolean) });
    } else errors.push(`${label}：缺少選項或「答案：」`);
  });
  return { questions: out, errors };
}

export function toBlocks(qs) {
  return qs.map(q => {
    const L = [q.q.replace(/\n\s*\n/g, '\n')];
    if (q.type === 'single' || q.type === 'multi') q.opts.forEach((o, i) => L.push(`${q.ans.includes(i) ? '*' : ''}${'ABCDEFGH'[i]}. ${o}`));
    else if (q.type === 'tf') L.push('答案：' + (q.ans[0] === 0 ? 'O' : 'X'));
    else L.push('答案：' + q.ans.join('|'));
    if (q.exp) L.push('解析：' + q.exp.replace(/\n\s*\n/g, '\n'));
    return L.join('\n');
  }).join('\n\n');
}

export const FORMAT_EXAMPLE = `台灣最高的山是哪一座？
A. 雪山
*B. 玉山
C. 合歡山
D. 阿里山
解析：玉山主峰海拔 3,952 公尺。

下列哪些是哺乳類？
*A. 海豚
B. 鯊魚
*C. 蝙蝠
D. 企鵝

太陽從東邊升起。
答案：O

日本的首都是？
答案：東京|Tokyo`;

export const AI_PROMPT = `請根據我提供的內容出 20 題練習題，題型可混合單選、多選、是非、填空。
請嚴格只輸出下面的格式（每題之間空一行，不要加編號以外的任何說明文字）：

【單選題】題目一行，選項用 A. B. C. D. 開頭，在「正確選項」最前面加 *
題目文字
A. 選項
*B. 正確選項
C. 選項
D. 選項
解析：一句話說明

【多選題】每個正確選項前都加 *

【是非題】
題目文字
答案：O   （錯的寫 X）
解析：……

【填空題】多個可接受答案用 | 分隔
題目文字
答案：答案一|另一種寫法
解析：……

以下是內容：
（在這裡貼上你的課本、筆記或講義）`;
