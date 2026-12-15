// ui.js — 小型 DOM 工具：元素建立、對話框、提示
import { I } from './icons.js';
export const $ = (s, root = document) => root.querySelector(s);

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') el[k] = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const stack = [];
export function openModal({ title, icon, body, wide = false, cls = '', dismissable = true, onClose } = {}) {
  const bodyEl = h('div', { class: 'modal-body' }, body);
  const closeBtn = h('button', { class: 'x', 'aria-label': '關閉', onclick: () => close() }, I('x'));
  const titleEl = h('span', {}, title);
  const box = h('div', { class: `modal ${wide ? 'wide' : ''} ${cls}`, role: 'dialog' },
    h('div', { class: 'modal-head' }, h('h2', {}, icon ? I(icon) : null, titleEl), closeBtn), bodyEl);
  const back = h('div', { class: 'modal-back' }, box);
  if (dismissable) back.addEventListener('pointerdown', e => { if (e.target === back) close(); });
  $('#modals').append(back);
  let closed = false;
  const api = {
    box, body: bodyEl, dismissable,
    setTitle: t => { titleEl.textContent = t; },
    close() {
      if (closed) return; closed = true;
      back.remove(); const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1);
      onClose && onClose();
    },
  };
  function close() { api.close(); }
  stack.push(api);
  return api;
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && stack.length) { const top = stack[stack.length - 1]; top.close(); }
});
export const modalOpen = () => stack.length > 0;

export function toast(msg, ms = 2200) {
  const el = h('div', { class: 'toast' }, msg);
  $('#toasts').append(el);
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 400);
}

export function confirmBox(msg, { ok = '確定', cancel = '取消', danger = false } = {}) {
  return new Promise(res => {
    let done = false;
    const finish = v => { if (done) return; done = true; m.close(); res(v); };
    const m = openModal({
      icon: 'circle-help', title: '確認', cls: 'small',
      body: [h('p', { class: 'pre' }, msg),
        h('div', { class: 'row end' },
          h('button', { class: 'btn', onclick: () => finish(false) }, cancel),
          h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: () => finish(true) }, ok))],
      onClose: () => { if (!done) { done = true; res(false); } },
    });
  });
}

export function promptBox(title, value = '', placeholder = '') {
  return new Promise(res => {
    let done = false;
    const inp = h('input', { class: 'input', value, placeholder });
    const finish = v => { if (done) return; done = true; m.close(); res(v); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') finish(inp.value.trim()); });
    const m = openModal({
      title, cls: 'small',
      body: [inp, h('div', { class: 'row end' },
        h('button', { class: 'btn', onclick: () => finish(null) }, '取消'),
        h('button', { class: 'btn primary', onclick: () => finish(inp.value.trim()) }, '確定'))],
      onClose: () => { if (!done) { done = true; res(null); } },
    });
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  });
}

export function download(filename, text, type = 'application/json') {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function pickFile(accept = '.json,.txt') {
  return new Promise(res => {
    const inp = h('input', { type: 'file', accept, style: { display: 'none' } });
    inp.addEventListener('change', async () => { const f = inp.files[0]; inp.remove(); res(f ? await f.text() : null); });
    document.body.append(inp); inp.click();
  });
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = h('textarea', { style: { position: 'fixed', opacity: 0 } }, text);
    document.body.append(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
  }
}
