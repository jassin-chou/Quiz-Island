// social.js — 登入畫面、探索島嶼、參觀模式、按讚、送禮、留言板、島嶼動態
import { state, commit, levelInfo } from './store.js';
import * as cloud from './cloud.js';
import { h, $, openModal, toast, confirmBox, copyText } from './ui.js';
import { I, avatarEl, googleLogo } from './icons.js';
import { TERRAINS, OBJECTS, ANIMALS, CROPS } from './catalog.js';
import { animalView, cropStage, feed, isFavorite } from './farm.js';
import { thumb } from './render.js';
import { sfx } from './sfx.js';

const GUEST_KEY = 'quiz-island-guest';
let ctx = null;      // { world, renderHUD, closePanel, select }
let visit = null;    // 正在參觀的島

export const visiting = () => visit;
export function init(c) { ctx = c; }
export const me = () => ({ name: state.player.name, avatar: state.player.avatar, color: state.player.color | 0 });
export const isGuest = () => localStorage.getItem(GUEST_KEY) === '1';
const timeAgo = t => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return '剛剛';
  if (s < 3600) return Math.floor(s / 60) + ' 分鐘前';
  if (s < 86400) return Math.floor(s / 3600) + ' 小時前';
  if (s < 86400 * 30) return Math.floor(s / 86400) + ' 天前';
  return new Date(t).toLocaleDateString();
};
const loading = () => h('div', { class: 'loading' }, I('refresh-cw', 'spin'), ' 載入中…');

// 需要登入的功能先檢查
export function requireLogin() {
  if (!cloud.loadConfig()) { notConfigured(); return false; }
  if (!cloud.isReady()) { toast('正在連線 Firebase，請稍候再試'); return false; }
  if (!cloud.user) { showLogin(true); return false; }
  return true;
}
function notConfigured() {
  openModal({
    icon: 'cloud', title: '尚未設定 Firebase', cls: 'small',
    body: [h('p', {}, '登入、看別人的島、互動這些功能需要 Firebase。'),
      h('p', { class: 'muted small' }, '請依照 README 的「Firebase 設定」建立專案，把設定貼到 js/firebase-config.js（或到「設定 → 帳號與雲端」貼上）。'),
      h('p', { class: 'muted small' }, '沒有設定也能照常答題蓋島，資料會存在這個瀏覽器。')],
  });
}

// ================= 登入畫面 =================
export function showLogin(fromAction = false) {
  const el = $('#login-screen');
  let mode = 'choose', tab = 'signin', err = '', busy = false;
  const email = h('input', { class: 'input', type: 'email', placeholder: 'Email', autocomplete: 'email' });
  const pw = h('input', { class: 'input', type: 'password', placeholder: '密碼（至少 6 個字元）', autocomplete: 'current-password' });
  const name = h('input', { class: 'input', placeholder: '島主名稱（顯示給其他玩家）', maxlength: 16 });
  el.classList.remove('hidden');
  render();

  async function run(fn) {
    if (busy) return; busy = true; err = ''; render();
    try { await fn(); } catch (e) { err = cloud.authMessage(e); }
    busy = false; if (!el.classList.contains('hidden')) render();
  }
  function render() {
    el.innerHTML = '';
    const body = mode === 'choose' ? [
      h('button', { class: 'btn login-btn google', disabled: busy || !cloud.isReady(), onclick: () => run(cloud.signInGoogle) }, googleLogo(20), '使用 Google 登入'),
      h('button', { class: 'btn login-btn', disabled: busy || !cloud.isReady(), onclick: () => { mode = 'email'; err = ''; render(); } }, I('mail'), '使用 Email 登入／註冊'),
      !cloud.isReady() ? h('p', { class: 'muted small center' }, I('refresh-cw', 'spin'), ' 正在連線 Firebase…') : null,
    ] : [
      h('div', { class: 'seg full' },
        h('button', { class: 'seg-btn' + (tab === 'signin' ? ' on' : ''), onclick: () => { tab = 'signin'; err = ''; render(); } }, '登入'),
        h('button', { class: 'seg-btn' + (tab === 'signup' ? ' on' : ''), onclick: () => { tab = 'signup'; err = ''; render(); } }, '註冊新帳號')),
      tab === 'signup' ? name : null, email, pw,
      h('button', {
        class: 'btn primary login-btn', disabled: busy,
        onclick: () => run(() => tab === 'signin' ? cloud.signInEmail(email.value.trim(), pw.value) : cloud.signUpEmail(email.value.trim(), pw.value, name.value.trim())),
      }, I(tab === 'signin' ? 'log-in' : 'user-plus'), tab === 'signin' ? '登入' : '建立帳號'),
      h('div', { class: 'row between small' },
        h('button', { class: 'link-btn', onclick: () => { mode = 'choose'; err = ''; render(); } }, I('arrow-left'), ' 其他登入方式'),
        tab === 'signin' ? h('button', {
          class: 'link-btn', onclick: () => run(async () => {
            if (!email.value.trim()) throw new Error('請先輸入 Email');
            await cloud.resetPassword(email.value.trim()); toast('已寄出重設密碼信，請到信箱查看', 4000);
          }),
        }, '忘記密碼？') : null),
    ];
    pw.onkeydown = e => { if (e.key === 'Enter') el.querySelector('.btn.primary')?.click(); };
    el.append(h('div', { class: 'login-card' },
      h('div', { class: 'login-logo' }, thumb('meadow', 'house', 138)),
      h('h1', {}, '知識島'),
      h('p', { class: 'login-sub' }, '寫題目、答題開拓，建造屬於你的島嶼，還能去朋友的島上按讚、送禮、留言。'),
      body,
      err ? h('div', { class: 'login-err' }, I('triangle-alert'), ' ', err) : null,
      h('div', { class: 'login-foot' },
        h('button', { class: 'link-btn', onclick: () => { localStorage.setItem(GUEST_KEY, '1'); hideLogin(); if (fromAction) toast('之後可以在「設定」登入'); } },
          fromAction ? '先不要' : '先以訪客身分遊玩（資料只存在這台裝置）'))));
    if (mode === 'email') setTimeout(() => (tab === 'signup' ? name : email).focus(), 30);
  }
}
export function hideLogin() { const el = $('#login-screen'); el.classList.add('hidden'); el.innerHTML = ''; }
export function clearGuest() { localStorage.removeItem(GUEST_KEY); }

// ================= 登入後 =================
export async function onLogin() {
  localStorage.removeItem(GUEST_KEY);
  refreshBadge(true);
  const target = new URLSearchParams(location.search).get('island');
  if (target && target !== cloud.user.uid) enterVisit(target);
}
let badgeTimer = null;
export async function refreshBadge(announce = false) {
  clearTimeout(badgeTimer);
  const badge = $('#bell-badge');
  if (!cloud.user) { if (badge) badge.textContent = ''; return; }
  try {
    await processFeeds();
    const [gifts, msgs] = await Promise.all([cloud.listUnclaimedGifts(), cloud.listMessages(cloud.user.uid, 20)]);
    const newMsgs = msgs.filter(m => m.at > (state.settings.lastMsgSeen || 0) && m.from !== cloud.user.uid).length;
    const n = gifts.length + newMsgs;
    if (badge) badge.textContent = n ? (n > 9 ? '9+' : n) : '';
    if (announce && gifts.length) toast([I('gift'), ` 你收到 ${gifts.length} 份禮物！點右側的鈴鐺領取`], 4000);
  } catch (e) { console.warn('badge', e); }
  badgeTimer = setTimeout(refreshBadge, 120000);
}

// ================= 探索 =================
export function openExplore() {
  if (!requireLogin()) return;
  let tab = 'prosperity';
  const list = h('div', { class: 'isl-list' });
  const seg = h('div', { class: 'seg' }, [['prosperity', 'sparkles', '繁榮排行'], ['updatedAt', 'history', '最近活躍']].map(([id, ic, label]) =>
    h('button', { class: 'seg-btn' + (tab === id ? ' on' : ''), onclick: e => { tab = id; seg.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('on')); e.currentTarget.classList.add('on'); load(); } }, I(ic), ' ', label)));
  const m = openModal({
    icon: 'compass', title: '探索其他島嶼', wide: true,
    body: [h('div', { class: 'row between wrap' }, seg,
      h('button', { class: 'btn small', onclick: () => { copyText(shareLink(cloud.user.uid)); toast('已複製你的島嶼連結，傳給朋友就能來參觀'); } }, I('share-2'), ' 分享我的島')), list],
  });
  load();
  async function load() {
    list.innerHTML = ''; list.append(loading());
    try {
      const arr = await cloud.listIslands(tab, 40);
      list.innerHTML = '';
      if (!arr.length) { list.append(h('div', { class: 'empty small' }, '還沒有其他人公開島嶼，把連結分享給朋友吧！')); return; }
      arr.forEach((p, i) => {
        const mine = p.uid === cloud.user.uid;
        list.append(h('div', { class: 'isl-card' + (mine ? ' mine' : '') },
          h('div', { class: 'rank r' + (i + 1) }, i < 3 && tab === 'prosperity' ? I('medal') : i + 1),
          avatarEl(p.avatar, p.color, 24),
          h('div', { class: 'isl-info' },
            h('b', {}, p.name, mine ? h('span', { class: 'tag' }, '我') : null),
            h('div', { class: 'muted small' }, p.island || ''),
            h('div', { class: 'isl-stats' },
              h('span', {}, 'Lv.' + (p.lv || 1)), h('span', {}, I('hexagon'), ' ', p.tileCount || 0),
              h('span', {}, I('sparkles'), ' ', (p.prosperity || 0).toLocaleString()),
              h('span', { class: 'muted' }, timeAgo(p.updatedAt || 0)))),
          mine ? null : h('button', { class: 'btn primary small', onclick: () => { m.close(); enterVisit(p.uid, p); } }, I('footprints'), ' 參觀')));
      });
    } catch (e) { list.innerHTML = ''; list.append(h('div', { class: 'empty small' }, I('triangle-alert'), ' 載入失敗：' + e.message)); }
  }
}
export const shareLink = uid => `${location.origin}${location.pathname}?island=${uid}`;

// ================= 參觀模式 =================
export async function enterVisit(uid, profile) {
  if (!requireLogin()) return;
  if (uid === cloud.user.uid) { toast('這是你自己的島'); return exitVisit(); }
  try { profile = profile || await cloud.getIsland(uid); } catch (e) { return toast('載入失敗：' + e.message); }
  if (!profile) return toast('找不到這座島（可能島主設為不公開）');
  visit = { uid, p: profile, tiles: cloud.decodeTiles(profile.tiles, profile.updatedAt), likes: 0, liked: false, gifted: false, fed: {} };
  ctx.closePanel(); ctx.select(null);
  history.replaceState(null, '', '?island=' + uid);
  document.body.classList.add('visiting');
  ctx.renderHUD(); renderVisitUI();
  requestAnimationFrame(() => ctx.world.fit());
  sfx.claim();
  cloud.recordVisit(uid, me()).catch(e => console.warn(e));
  const [likes, liked, gifted] = await Promise.allSettled([cloud.likeCount(uid), cloud.hasLiked(uid), cloud.giftedToday(uid)]);
  if (visit?.uid !== uid) return;
  visit.likes = likes.value || 0; visit.liked = !!liked.value; visit.gifted = !!gifted.value;
  renderVisitUI();
}
export function exitVisit() {
  if (!visit) return;
  visit = null;
  history.replaceState(null, '', location.pathname);
  document.body.classList.remove('visiting');
  $('#visit-bar').innerHTML = ''; $('#visit-dock').innerHTML = '';
  ctx.closePanel(); ctx.select(null); ctx.renderHUD();
  requestAnimationFrame(() => ctx.world.fit());
}
function renderVisitUI() {
  if (!visit) return;
  const p = visit.p;
  const bar = $('#visit-bar'); bar.innerHTML = '';
  bar.append(
    avatarEl(p.avatar, p.color, 22),
    h('div', { class: 'vb-text' },
      h('div', {}, h('b', {}, p.name), ' 的島嶼'),
      h('small', {}, p.island || '', '　Lv.', p.lv || 1, '　', I('hexagon'), ' ', p.tileCount || 0, '　', I('sparkles'), ' ', (p.prosperity || 0).toLocaleString())),
    h('button', { class: 'btn small', onclick: exitVisit }, I('house'), ' 回到我的島'));
  const dock = $('#visit-dock'); dock.innerHTML = '';
  const b = (ic, label, fn, cls = '', disabled = false) => h('button', { class: cls, disabled, onclick: () => { sfx.click(); fn(); } }, h('span', { class: 'ic-box' }, I(ic)), h('span', {}, label));
  dock.append(
    b('house', '回家', exitVisit),
    b('heart', visit.liked ? `已按讚 ${visit.likes}` : `按讚 ${visit.likes}`, toggleLike, 'like' + (visit.liked ? ' on' : '')),
    b('gift', visit.gifted ? '今天已送' : '送禮', gift, 'gift', visit.gifted),
    b('message-circle', '留言板', () => openGuestbook(visit.uid, visit.p.name)),
    b('share-2', '分享', () => { copyText(shareLink(visit.uid)); toast('已複製這座島的連結'); }));
}
async function toggleLike() {
  const v = visit; const on = !v.liked;
  v.liked = on; v.likes += on ? 1 : -1; renderVisitUI();
  try { await cloud.setLike(v.uid, me(), on); if (on) { sfx.ok(); toast([I('heart'), ` 你幫 ${v.p.name} 的島按了讚`]); } }
  catch (e) { v.liked = !on; v.likes += on ? -1 : 1; renderVisitUI(); toast('操作失敗：' + e.message); }
}
async function gift() {
  const v = visit; if (v.gifted) return;
  try {
    await cloud.sendGift(v.uid, me());
    v.gifted = true; renderVisitUI();
    state.player.coins += 5; commit(); sfx.claim();
    toast([I('gift'), ` 送出 ${cloud.GIFT_AMOUNT} 金幣給 ${v.p.name}！你也得到 5 金幣`], 3500);
  } catch (e) { toast('送禮失敗：' + e.message); }
}
export function onVisitTap(k) {
  const tile = visit?.tiles[k];
  if (!tile) { ctx.select(null); ctx.closePanel(); return; }
  sfx.click(); ctx.select(k);
  renderVisitPanel(k);
  if (tile.a && visit.fed[k] == null) cloud.fedToday(visit.uid, k).then(v => { if (!visit) return; visit.fed[k] = v; if (ctx.world.sel === k) renderVisitPanel(k); }).catch(() => {});
}
function renderVisitPanel(k) {
  const tile = visit?.tiles[k]; if (!tile) return;
  const panel = $('#tile-panel'); panel.innerHTML = ''; panel.classList.remove('hidden'); panel.classList.add('mini');
  const names = [TERRAINS[tile.t]?.name, tile.c && CROPS[tile.c.id]?.name, tile.o && OBJECTS[tile.o]?.name, tile.a && ANIMALS[tile.a.id]?.name].filter(Boolean).join('・');
  panel.append(h('div', { class: 'tp-head' }, thumb(tile.t, tile.o, 56, { animal: tile.a?.id, crop: tile.c?.id, stage: tile.c ? cropStage(tile.c) : undefined }),
    h('div', { class: 'tp-title' }, h('b', {}, names), h('small', {}, `${visit.p.name} 的島`)),
    h('button', { class: 'x', onclick: () => { ctx.closePanel(); ctx.select(null); } }, I('x'))));
  if (tile.a) {
    const d = ANIMALS[tile.a.id], v = animalView(tile.a), fed = visit.fed[k];
    panel.append(h('div', { class: 'status-area' }, h('div', { class: 'status-card' + (v.hungry ? ' warn' : '') },
      thumb(null, null, 52, { animal: tile.a.id }),
      h('div', { class: 'sc-main' },
        h('div', { class: 'sc-title' }, h('b', {}, d.name), h('span', { class: 'muted small' }, v.hungry ? '看起來肚子餓了' : '吃得飽飽的')),
        h('div', { class: 'meter ' + (v.hungry ? 'bad' : 'ok') }, h('span', {}, '飽足'), h('div', { class: 'meter-bar' }, h('i', { style: { width: Math.round(v.full) + '%' } })), h('b', {}, Math.round(v.full) + '%')),
        h('div', { class: 'muted small' }, '最愛：', d.likes.map(f => CROPS[f].name).join('、'), '・用你倉庫的食物餵牠，你會得到 3 金幣'),
        h('div', { class: 'row' }, h('button', {
          class: 'btn small primary', disabled: fed !== false,
          onclick: () => ctx.pickFood(tile.a.id, f => feedVisit(k, f), '幫忙餵食'),
        }, I('utensils'), fed === true ? ' 今天已經餵過了' : fed == null ? ' 確認中…' : ' 幫忙餵食'))))));
  } else if (tile.c) {
    const st = cropStage(tile.c);
    panel.append(h('div', { class: 'status-area' }, h('div', { class: 'muted small' }, I('sprout'), st === 3 ? ' 作物已經成熟了' : ' 作物正在成長中')));
  }
}
async function feedVisit(k, food) {
  const tile = visit?.tiles[k]; if (!tile?.a || !(state.inv[food] > 0)) return;
  try {
    await cloud.feedAnimal(visit.uid, k, tile.a.id, food, me());
    state.inv[food]--; state.player.coins += 3; commit();
    feed(tile.a, food, .8); visit.fed[k] = true;
    sfx.ok(); ctx.world.floatText(k, isFavorite(tile.a.id, food) ? '最愛！' : '好吃！', '#ffd0e0');
    toast([I('heart'), ` 你餵了 ${visit.p.name} 的${ANIMALS[tile.a.id].name}，得到 3 金幣`]);
  } catch (e) { visit.fed[k] = true; toast('今天已經餵過這隻了'); }
  renderVisitPanel(k);
}

// 島主：套用別人來餵食的紀錄
let processing = false;
export async function processFeeds() {
  if (!cloud.user || processing) return;
  processing = true;
  try {
    const feeds = await cloud.listUnclaimedFeeds();
    const done = [];
    for (const f of feeds) {
      const a = state.tiles[f.tile]?.a;
      if (a && a.id === f.animal) { feed(a, f.food, .8); done.push(f); }
      try { await cloud.claimFeed(f.id); } catch (e) { console.warn(e); }
    }
    if (done.length) {
      commit();
      const who = [...new Set(done.map(f => f.name))].join('、');
      toast([I('heart-handshake'), ` ${who} 來餵過你的動物（${done.length} 次）`], 4500);
    }
  } catch (e) { console.warn('feeds', e); }
  processing = false;
}

// ================= 留言板 =================
export function openGuestbook(uid, ownerName) {
  if (!requireLogin()) return;
  const isOwner = uid === cloud.user.uid;
  const list = h('div', { class: 'msg-list' });
  const inp = h('textarea', { class: 'input', rows: 2, maxlength: 200, placeholder: isOwner ? '在自己的島上留句話…' : `留言給 ${ownerName}（最多 200 字）` });
  const send = h('button', { class: 'btn primary', onclick: post }, I('send'), ' 送出');
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) post(); });
  openModal({ icon: 'message-circle', title: isOwner ? '我的島嶼留言板' : `${ownerName} 的留言板`, body: [h('div', { class: 'msg-compose' }, inp, send), list] });
  load();
  async function load() {
    list.innerHTML = ''; list.append(loading());
    try {
      const msgs = await cloud.listMessages(uid);
      list.innerHTML = '';
      if (isOwner && msgs[0]) { state.settings.lastMsgSeen = msgs[0].at; commit(); refreshBadge(); }
      if (!msgs.length) { list.append(h('div', { class: 'empty small' }, '還沒有留言，當第一個留言的人吧！')); return; }
      for (const m of msgs) {
        const mine = m.from === cloud.user.uid;
        list.append(h('div', { class: 'msg' + (mine ? ' mine' : '') },
          avatarEl(m.avatar, m.color, 18),
          h('div', { class: 'msg-body' },
            h('div', { class: 'msg-head' },
              h('button', { class: 'link-btn', title: '去他的島參觀', onclick: () => { if (m.from === cloud.user.uid) return; document.querySelectorAll('.modal-back').forEach(x => x.remove()); if (m.from === visit?.uid) return; enterVisit(m.from); } }, h('b', {}, m.name)),
              h('small', { class: 'muted' }, timeAgo(m.at))),
            h('div', { class: 'msg-text' }, m.text)),
          mine || isOwner ? h('button', { class: 'icon', title: '刪除', onclick: async () => { if (await confirmBox('刪除這則留言？', { danger: true, ok: '刪除' })) { try { await cloud.deleteMessage(uid, m.id); load(); } catch (e) { toast(e.message); } } } }, I('trash-2')) : null));
      }
    } catch (e) { list.innerHTML = ''; list.append(h('div', { class: 'empty small' }, '載入失敗：' + e.message)); }
  }
  async function post() {
    const text = inp.value.trim(); if (!text) return;
    send.disabled = true;
    try { await cloud.postMessage(uid, me(), text); inp.value = ''; sfx.ok(); load(); }
    catch (e) { toast('留言失敗：' + e.message); }
    send.disabled = false;
  }
}

// ================= 島嶼動態（自己的島） =================
export function openInbox() {
  if (!requireLogin()) return;
  const body = h('div', { class: 'inbox' });
  openModal({ icon: 'bell', title: '島嶼動態', body });
  load();
  async function load() {
    body.innerHTML = ''; body.append(loading());
    try {
      await processFeeds();
      const [gifts, visits, likes, msgs, feeds] = await Promise.all([cloud.listUnclaimedGifts(), cloud.listVisits(15), cloud.likeCount(cloud.user.uid), cloud.listMessages(cloud.user.uid, 5), cloud.listFeeds(10)]);
      body.innerHTML = '';
      const total = gifts.reduce((a, g) => a + (g.amount || 0), 0);
      body.append(
        h('div', { class: 'stat-grid' },
          h('div', { class: 'stat-card' }, h('div', { class: 'sc-ic' }, I('heart')), h('div', { class: 'sc-val' }, likes), h('div', { class: 'sc-label' }, '島嶼獲讚')),
          h('div', { class: 'stat-card' }, h('div', { class: 'sc-ic' }, I('footprints')), h('div', { class: 'sc-val' }, visits.length), h('div', { class: 'sc-label' }, '最近訪客')),
          h('div', { class: 'stat-card' }, h('div', { class: 'sc-ic' }, I('gift')), h('div', { class: 'sc-val' }, gifts.length), h('div', { class: 'sc-label' }, '待領取禮物'))),
        h('h3', {}, I('gift'), ' 禮物'),
        gifts.length ? h('div', {},
          h('div', { class: 'gift-list' }, gifts.map(g => h('div', { class: 'chip' }, avatarEl(g.avatar, g.color, 14), g.name, h('b', {}, '+' + g.amount)))),
          h('button', {
            class: 'btn primary', onclick: async e => {
              e.currentTarget.disabled = true; let got = 0;
              for (const g of gifts) { try { await cloud.claimGift(g.id); got += g.amount || 0; } catch (err) { console.warn(err); } }
              state.player.coins += got; commit(); sfx.claim();
              ctx.world.floatText('0,0', `+${got}`, '#ffe08a', true);
              toast([I('coins'), ` 領取了 ${got} 金幣！`]); refreshBadge(); load();
            },
          }, I('hand-coins'), ` 全部領取（+${total}）`))
          : h('p', { class: 'muted' }, '目前沒有新禮物。朋友來參觀時，每天可以送你一份禮物。'),
        h('h3', {}, I('heart-handshake'), ' 誰來餵過你的動物'),
        feeds.length ? h('div', { class: 'gift-list' }, feeds.map(f => h('div', { class: 'chip' }, avatarEl(f.avatar, f.color, 14), f.name, h('small', { class: 'muted' }, `餵${ANIMALS[f.animal]?.name || ''}吃${CROPS[f.food]?.name || ''}・${timeAgo(f.at)}`))))
          : h('p', { class: 'muted' }, '朋友來參觀時，可以用他們種的食物餵你的動物。'),
        h('h3', {}, I('footprints'), ' 最近訪客'),
        visits.length ? h('div', { class: 'gift-list' }, visits.map(v => h('button', { class: 'chip link', title: '回訪', onclick: () => { document.querySelectorAll('.modal-back').forEach(x => x.remove()); enterVisit(v.from); } },
          avatarEl(v.avatar, v.color, 14), v.name, h('small', { class: 'muted' }, timeAgo(v.at)))))
          : h('p', { class: 'muted' }, '還沒有訪客，到「探索」分享你的島嶼連結吧！'),
        h('h3', {}, I('message-circle'), ' 最新留言'),
        msgs.length ? h('div', { class: 'msg-list compact' }, msgs.map(m => h('div', { class: 'msg' }, avatarEl(m.avatar, m.color, 16),
          h('div', { class: 'msg-body' }, h('div', { class: 'msg-head' }, h('b', {}, m.name), h('small', { class: 'muted' }, timeAgo(m.at))), h('div', { class: 'msg-text' }, m.text)))))
          : h('p', { class: 'muted' }, '還沒有留言。'),
        h('div', { class: 'row end' },
          h('button', { class: 'btn', onclick: () => { document.querySelectorAll('.modal-back').forEach(x => x.remove()); openGuestbook(cloud.user.uid, state.player.name); } }, I('message-circle'), ' 打開留言板'),
          h('button', { class: 'btn', onclick: () => { copyText(shareLink(cloud.user.uid)); toast('已複製你的島嶼連結'); } }, I('share-2'), ' 分享我的島')));
    } catch (e) { body.innerHTML = ''; body.append(h('div', { class: 'empty small' }, '載入失敗：' + e.message)); }
  }
}
