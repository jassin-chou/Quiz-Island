// main.js — 介面與遊戲流程
import { state, commit, onChange, replaceState, resetState, levelInfo, uid, todayKey, allQuestions, runtime } from './store.js';
import { loadAllSources, buildPack, linkPack, unlinkPack, isLinked, packIdOfDeck, syncPacks } from './packs/index.js';
import { World, key, parseKey, frontier, isFrontier, hexDist, thumb } from './render.js';
import { TERRAINS, TERRAIN_GROUPS, OBJECTS, ANIMALS, CROPS, prosperity, unlocksAt } from './catalog.js';
import { newAnimal, animalView, feed, collect, isFavorite, bestFood, newCrop, cropStage, cropProgress, cropLeftMs, boostCrops, fmtDur, farmAlerts } from './farm.js';
import { pick, check, record, poolFor, deckPool, isWrongBook, answerText, parseBlocks, toBlocks, TYPE_LABEL, FORMAT_EXAMPLE, AI_PROMPT } from './quiz.js';
import { sfx, setSoundGate } from './sfx.js';
import * as cloud from './cloud.js';
import * as social from './social.js';
import { h, $, openModal, toast, confirmBox, promptBox, download, pickFile, copyText, modalOpen } from './ui.js';
import { I, avatarEl, AVATARS, AVATAR_COLORS } from './icons.js';

setSoundGate(() => state.settings.sound);
const deckName = id => id === 'all' ? '全部題庫' : (state.decks.find(d => d.id === id)?.name || '（未分類）');
const LETTERS = 'ABCDEFGH';
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const coin = n => h('span', { class: 'coin-txt' }, I('coins'), n);

// ================= 地圖 =================
const world = new World($('#world'), {
  getTiles: () => social.visiting()?.tiles || state.tiles,
  showFrontier: () => !social.visiting(),
  onTap: (q, r) => onTap(key(q, r)),
});
requestAnimationFrame(() => world.fit(false));

function select(k) { world.sel = k; }
const isMobile = () => innerWidth <= 760;
function focusForPanel(k) { if (isMobile()) world.focus(k, undefined, innerHeight * .22); }
function onTap(k) {
  if (social.visiting()) { social.onVisitTap(k); return; }
  if (state.tiles[k]) { sfx.click(); select(k); openTilePanel(k); focusForPanel(k); }
  else if (isFrontier(state.tiles, k)) { sfx.click(); select(k); openSeaPanel(k); focusForPanel(k); }
  else { select(null); closePanel(); }
}

// ================= HUD =================
function renderHUD() {
  const p = state.player, L = levelInfo(p.exp);
  const card = $('#player'); card.innerHTML = '';
  card.append(
    h('button', { class: 'avatar', title: '編輯個人資料', onclick: openProfile }, avatarEl(p.avatar, p.color, 40), h('span', { class: 'lv' }, 'Lv.' + L.lv)),
    h('div', { class: 'pc-body' },
      h('div', { class: 'pc-name' }, p.name),
      h('div', { class: 'pc-coins' }, h('span', { class: 'coin' }, '$'), h('b', {}, p.coins.toLocaleString())),
      h('div', { class: 'pc-exp', title: `EXP ${L.cur} / ${L.need}` }, h('div', { class: 'bar' }, h('i', { style: { width: Math.min(100, L.cur / L.need * 100) + '%' } })), h('small', {}, `${L.cur}/${L.need}`))),
  );
  const info = $('#island-info'); info.innerHTML = '';
  if (social.visiting()) return;
  const sel = h('select', { class: 'deck-select', title: '開拓時從哪個題庫出題', onchange: e => { state.settings.deck = e.target.value; commit(); } },
    h('option', { value: 'all' }, `全部題庫（${deckCount('all')}）`),
    state.decks.map(d => h('option', { value: d.id, selected: state.settings.deck === d.id }, `${d.name}（${deckCount(d.id)}）`)));
  sel.value = state.decks.some(d => d.id === state.settings.deck) ? state.settings.deck : 'all';
  info.append(
    h('div', { class: 'island-name' }, I('map'), p.island),
    h('div', { class: 'stats-row' },
      h('span', { title: '土地數' }, I('hexagon'), Object.keys(state.tiles).length),
      h('span', { title: '繁榮度' }, I('sparkles'), prosperity(state.tiles).toLocaleString()),
      p.streak > 1 ? h('span', { class: 'hot', title: '連續答對' }, I('flame'), p.streak) : null,
      cloud.user ? h('span', { class: 'cloud-on', title: '已登入並同步：' + (cloud.user.email || '') }, I('cloud')) : null),
    h('label', { class: 'deck-wrap', title: '開拓時從哪個題庫出題' }, I('library'), sel));
}

function renderDock() {
  const b = (ic, label, fn, cls = '') => h('button', { class: cls, onclick: () => { sfx.click(); fn(); } }, h('span', { class: 'ic-box' }, I(ic)), h('span', {}, label));
  $('#dock').append(
    b('library', '題庫', openBank),
    b('pencil', '練習', openPracticeSetup),
    b('flag', '開拓', quickExpand, 'main'),
    b('compass', '探索', social.openExplore),
    b('book-x', '錯題本', openWrongBook),
    b('chart-column', '統計', openStats),
  );
  const s = (ic, title, fn, extra) => h('button', { class: 'side-btn', title, onclick: () => { sfx.click(); fn(); } }, I(ic), extra);
  $('#side-btns').append(
    s('shopping-basket', '農場與倉庫', openFarm, h('span', { id: 'farm-badge', class: 'badge-dot green' })),
    s('bell', '島嶼動態（禮物、訪客、留言）', social.openInbox, h('span', { id: 'bell-badge', class: 'badge-dot' })),
    s('settings', '設定', openSettings),
    s('locate-fixed', '島嶼置中', () => world.fit()));
}

// ================= 土地面板 =================
let panelTab = 'terrain';
let terrainGroup = 'all';
let panelTimer = null;
function closePanel() { clearInterval(panelTimer); const p = $('#tile-panel'); p.classList.add('hidden'); p.classList.remove('mini'); p.innerHTML = ''; }
function panelHead(icon, title, sub) {
  return h('div', { class: 'tp-head' }, icon, h('div', { class: 'tp-title' }, h('b', {}, title), h('small', {}, sub)),
    h('button', { class: 'x', onclick: () => { closePanel(); select(null); } }, I('x')));
}
const foodName = id => CROPS[id]?.name || id;
const hearts = (n, love) => h('span', { class: 'hearts', title: love != null ? `愛心 ${Math.min(love, 50)}/50，產出 +${Math.min(love, 50) * 2}%` : `好感度 ${n}/5` }, [...Array(5)].map((_, i) => I('heart', i < n ? 'on' : '', 13)));
const meter = (label, pct, cls) => h('div', { class: 'meter ' + cls }, h('span', {}, label), h('div', { class: 'meter-bar' }, h('i', { style: { width: Math.round(pct) + '%' } })), h('b', {}, Math.round(pct) + '%'));
function tileThumb(tile, size) {
  return thumb(tile.t, tile.o, size, { animal: tile.a?.id, crop: tile.c?.id, stage: tile.c ? cropStage(tile.c) : undefined });
}
function tileTitle(tile) {
  return [TERRAINS[tile.t]?.name, tile.c && CROPS[tile.c.id]?.name, tile.o && OBJECTS[tile.o]?.name, tile.a && ANIMALS[tile.a.id]?.name].filter(Boolean).join('・');
}

function openTilePanel(k) {
  const tile = state.tiles[k]; if (!tile) return closePanel();
  clearInterval(panelTimer);
  const p = $('#tile-panel'); p.innerHTML = ''; p.classList.remove('hidden', 'mini');
  const lv = levelInfo(state.player.exp).lv;
  const tabs = [['terrain', 'layers', '地形'], ['plant', 'flower', '植物'], ['decor', 'palette', '裝飾'], ['building', 'house', '建築'], ['animal', 'paw-print', '動物']];
  if (tile.t === 'farm') tabs.push(['crop', 'wheat', '農作']);
  if (!tabs.some(t => t[0] === panelTab)) panelTab = 'terrain';
  let entries;
  if (panelTab === 'terrain') entries = Object.entries(TERRAINS).filter(([, it]) => terrainGroup === 'all' || it.g === terrainGroup).map(([id, it]) => ({ id, it, price: it.price, cur: tile.t === id, img: () => thumb(id, null, 68) }));
  else if (panelTab === 'animal') entries = Object.entries(ANIMALS).map(([id, it]) => ({ id, it, price: it.price, cur: tile.a?.id === id, img: () => thumb(tile.t, null, 68, { animal: id }), sub: `每小時 ${it.rate} 金幣・愛吃` + it.likes.map(foodName).join('、') }));
  else if (panelTab === 'crop') entries = Object.entries(CROPS).map(([id, it]) => ({ id, it, price: it.seed, cur: tile.c?.id === id, img: () => thumb('farm', null, 68, { crop: id, stage: 3 }), sub: `${fmtDur(it.min * 60e3)}・收 ${it.yield}` }));
  else entries = Object.entries(OBJECTS).filter(([, o]) => o.cat === panelTab).map(([id, it]) => ({ id, it, price: it.price, cur: tile.o === id, img: () => thumb(tile.t, id, 68) }));
  const grid = h('div', { class: 'item-grid' }, entries.map(({ id, it, price, cur, img, sub }) => {
    const locked = lv < it.lv, afford = state.player.coins >= price;
    return h('button', {
      class: 'item' + (locked ? ' locked' : '') + (cur ? ' current' : '') + (!afford && !locked && !cur ? ' poor' : ''),
      disabled: locked || cur, title: it.name, onclick: () => buy(k, panelTab, id),
    },
    img(), h('div', { class: 'iname' }, it.name),
    sub && !locked ? h('div', { class: 'isub' }, sub) : null,
    h('div', { class: 'iprice' }, locked ? [I('lock'), ` Lv.${it.lv}`] : cur ? [I('check'), ' 使用中'] : price ? coin(price) : '免費'));
  }));
  const status = h('div', { class: 'status-area' });
  renderStatus(k, status);
  panelTimer = setInterval(() => { if (!state.tiles[k] || p.classList.contains('hidden')) return clearInterval(panelTimer); renderStatus(k, status); }, 5000);
  const obj = tile.o && OBJECTS[tile.o];
  const hint = panelTab === 'animal' && tile.a ? '一塊地只能養一隻動物，要換的話先讓牠搬走。'
    : panelTab === 'crop' && tile.c ? '收成或鏟除現在的作物後才能種新的。'
    : panelTab === 'crop' ? '種下種子後會隨時間成長；答對題目還能讓作物長得更快！'
    : panelTab === 'terrain' && terrainGroup === 'water' ? '河流、運河、木橋放在相鄰的格子會自動連起來，也會流進湖泊和池塘。'
    : panelTab === 'terrain' && terrainGroup === 'road' ? '小徑、石板路、木棧道相鄰時會自動相連；木橋可以讓道路跨過河流。'
    : tile.t !== 'farm' && panelTab === 'terrain' ? '提示：把地形換成「農田」就能種作物；河流和道路放在相鄰格子會自動連起來。' : null;
  p.append(...[
    panelHead(tileThumb(tile, 56), tileTitle(tile), '點選下方項目來建設這塊土地'),
    status,
    h('div', { class: 'tabs' }, tabs.map(([id, ic, label]) => h('button', { class: 'tab' + (panelTab === id ? ' on' : ''), onclick: () => { panelTab = id; openTilePanel(k); } }, I(ic), h('span', {}, label)))),
    panelTab === 'terrain' ? h('div', { class: 'chips' }, [['all', `全部 ${Object.keys(TERRAINS).length}`], ...TERRAIN_GROUPS].map(([g, label]) =>
      h('button', { class: 'chip-btn' + (terrainGroup === g ? ' on' : ''), onclick: () => { terrainGroup = g; openTilePanel(k); } }, label))) : null,
    hint ? h('div', { class: 'tab-hint' }, I('info'), ' ', hint) : null,
    grid,
    obj ? h('div', { class: 'tp-foot' }, h('button', { class: 'btn ghost', onclick: () => removeObj(k) }, I('trash-2'), ` 拆除${obj.name}（退還 `, coin(Math.floor(obj.price / 2)), '）')) : null,
  ].filter(Boolean));
}

function renderStatus(k, el) {
  const tile = state.tiles[k]; el.innerHTML = '';
  if (tile?.a) el.append(animalCard(k, tile.a));
  if (tile?.c) el.append(cropCard(k, tile.c));
}
function animalCard(k, a) {
  const d = ANIMALS[a.id], v = animalView(a);
  return h('div', { class: 'status-card' + (v.hungry ? ' warn' : '') },
    thumb(null, null, 52, { animal: a.id }),
    h('div', { class: 'sc-main' },
      h('div', { class: 'sc-title' }, h('b', {}, d.name), hearts(v.loveLv, v.love)),
      meter('飽足', v.full, v.hungry ? 'bad' : 'ok'),
      h('div', { class: 'muted small' }, v.full <= 0 ? '餓扁了，沒有力氣產出金幣…' : v.hungry ? '肚子餓了！快餵牠吧' : `每小時產出 ${v.rate.toFixed(1)} 金幣`, v.bonus > 0 ? `（愛心加成 +${Math.round(v.bonus * 100)}%）` : '', '・最愛：', d.likes.map(foodName).join('、')),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn small primary', onclick: () => pickFood(a.id, food => feedOwn(k, food)) }, I('utensils'), ' 餵食'),
        h('button', { class: 'btn small', disabled: v.prod < 1, onclick: () => collectAnimal(k) }, I('hand-coins'), ` 收集 ${Math.floor(v.prod)}`),
        h('button', { class: 'btn small ghost', onclick: () => releaseAnimal(k) }, '搬走'))));
}
function cropCard(k, c) {
  const d = CROPS[c.id], st = cropStage(c);
  return h('div', { class: 'status-card' + (st === 3 ? ' good' : '') },
    thumb('farm', null, 52, { crop: c.id, stage: st }),
    h('div', { class: 'sc-main' },
      h('div', { class: 'sc-title' }, h('b', {}, d.name), h('span', { class: 'muted small' }, st === 3 ? '可以收成了！' : `還要 ${fmtDur(cropLeftMs(c))}`)),
      meter('成長', cropProgress(c) * 100, 'growth'),
      h('div', { class: 'row wrap' },
        st === 3 ? h('button', { class: 'btn small primary', onclick: () => harvest(k) }, I('wheat'), ` 收成 +${d.yield}`) : h('span', { class: 'muted small' }, I('sprout'), ' 答對一題就加速 5 分鐘'),
        h('button', { class: 'btn small ghost', onclick: () => removeCrop(k) }, I('shovel'), ' 鏟除'))));
}

function buy(k, cat, id) {
  const tile = state.tiles[k];
  const it = cat === 'terrain' ? TERRAINS[id] : cat === 'animal' ? ANIMALS[id] : cat === 'crop' ? CROPS[id] : OBJECTS[id];
  const price = cat === 'crop' ? it.seed : it.price;
  if (cat === 'animal' && tile.a) { toast('這塊地已經有動物了，先讓牠搬走才能養新的'); return; }
  if (cat === 'crop' && tile.c) { toast('先把現在的作物收成或鏟除'); return; }
  if (state.player.coins < price) { sfx.bad(); toast([I('coins'), ' 金幣不夠！去答題賺金幣吧']); return; }
  let refund = 0;
  if ((cat === 'plant' || cat === 'decor' || cat === 'building') && tile.o) refund = Math.floor((OBJECTS[tile.o]?.price || 0) / 2);
  state.player.coins += refund - price;
  if (cat === 'terrain') {
    if (id !== 'farm' && tile.c) { delete tile.c; toast('農田換掉了，上面的作物也一起移除'); }
    tile.t = id; world.pop(k, 't');
  } else if (cat === 'animal') {
    tile.a = newAnimal(id); world.pop(k, 'a');
    toast([I('paw-print'), ` ${it.name}搬來了！牠最愛吃${it.likes.map(foodName).join('、')}`], 3500);
  } else if (cat === 'crop') {
    tile.c = newCrop(id); world.pop(k, 't');
  } else { tile.o = id; world.pop(k, 'o'); }
  commit(); sfx.build();
  if (price) world.floatText(k, `-${price - refund}`, '#ffe08a', true);
  if (cat === 'crop') panelTab = 'crop';
  openTilePanel(k);
}
function removeObj(k) {
  const tile = state.tiles[k]; if (!tile?.o) return;
  const refund = Math.floor(OBJECTS[tile.o].price / 2);
  tile.o = null; state.player.coins += refund; commit(); sfx.click();
  if (refund) world.floatText(k, `+${refund}`, '#ffe08a', true);
  openTilePanel(k);
}

// ---------- 農場動作 ----------
function pickFood(animalId, onPick, title = '選擇食物') {
  const foods = Object.keys(CROPS).filter(f => (state.inv[f] || 0) > 0);
  const d = ANIMALS[animalId];
  const m = openModal({
    icon: 'utensils', title: `${title}：${d.name}`, cls: 'small',
    body: foods.length ? [
      h('p', { class: 'muted small' }, '最愛的食物會讓牠更飽、好感度也加得更多。'),
      h('div', { class: 'food-grid' }, foods.sort((a, b) => isFavorite(animalId, b) - isFavorite(animalId, a)).map(f => h('button', {
        class: 'food' + (isFavorite(animalId, f) ? ' fav' : ''), onclick: () => { m.close(); onPick(f); },
      }, thumb(null, null, 48, { food: f }), h('b', {}, foodName(f)), h('small', {}, '× ' + state.inv[f]), isFavorite(animalId, f) ? h('span', { class: 'fav-tag' }, I('heart'), '最愛') : null)))]
      : [h('div', { class: 'empty' }, h('div', { class: 'big-icon' }, I('shopping-basket', '', 48)),
        h('p', {}, '倉庫裡沒有食物。'), h('p', { class: 'muted small' }, `把一塊地換成「農田」，在「農作」分頁種${d.likes.map(foodName).join('或')}，收成後就能餵牠了。`))],
  });
}
function feedOwn(k, food) {
  const a = state.tiles[k]?.a; if (!a || !(state.inv[food] > 0)) return;
  state.inv[food]--;
  const fav = feed(a, food);
  commit(); sfx.ok();
  world.floatText(k, fav ? '最愛！好感 +2' : '好吃！好感 +1', '#ffd0e0');
  if (!$('#tile-panel').classList.contains('hidden')) openTilePanel(k);
}
function collectAnimal(k, quiet = false) {
  const a = state.tiles[k]?.a; if (!a) return 0;
  const n = collect(a);
  if (n > 0) { state.player.coins += n; world.floatText(k, `+${n}`, '#ffe08a', true); if (!quiet) { commit(); sfx.claim(); } }
  return n;
}
async function releaseAnimal(k) {
  const a = state.tiles[k]?.a; if (!a) return;
  const d = ANIMALS[a.id], refund = Math.floor(d.price / 2);
  if (!await confirmBox(`讓${d.name}搬離這座島？\n會退還 ${refund} 金幣，好感度也會歸零。`, { ok: '搬走', danger: true })) return;
  collectAnimal(k);
  delete state.tiles[k].a; state.player.coins += refund; commit();
  openTilePanel(k);
}
function harvest(k, quiet = false) {
  const c = state.tiles[k]?.c; if (!c || cropStage(c) < 3) return 0;
  const d = CROPS[c.id];
  state.inv[c.id] = (state.inv[c.id] || 0) + d.yield;
  delete state.tiles[k].c;
  state.player.exp += 2;
  if (!quiet) { commit(); sfx.claim(); }
  world.floatText(k, `+${d.yield} ${d.name}`, '#d9ffb0');
  return d.yield;
}

// ---------- 一鍵操作：收成、種植、收集 ----------
const tileKeys = f => Object.keys(state.tiles).filter(k => f(state.tiles[k]));
const emptyFarms = () => tileKeys(t => t.t === 'farm' && !t.c);
const ripeTiles = () => tileKeys(t => t.c && cropStage(t.c) === 3);
const readyAnimals = () => tileKeys(t => t.a && animalView(t.a).prod >= 1);
function farmSummary() {
  const coins = readyAnimals().reduce((n, k) => n + Math.floor(animalView(state.tiles[k].a).prod), 0);
  return {
    ripe: ripeTiles().length, empty: emptyFarms().length, coins,
    farms: tileKeys(t => t.t === 'farm').length, animals: tileKeys(t => t.a).length,
    hungry: tileKeys(t => t.a && animalView(t.a).hungry).length,
  };
}
function harvestAll() {
  const ks = ripeTiles();
  if (!ks.length) { toast('目前沒有成熟的作物'); return 0; }
  const got = {}, replant = state.settings.autoReplant;
  const ids = Object.fromEntries(ks.map(k => [k, state.tiles[k].c.id]));
  for (const k of ks) got[ids[k]] = (got[ids[k]] || 0) + harvest(k, true);
  let re = 0, short = 0;
  if (replant) for (const k of ks) { const seed = CROPS[ids[k]].seed; if (state.player.coins < seed) { short++; continue; } state.player.coins -= seed; state.tiles[k].c = newCrop(ids[k]); re++; }
  commit(); sfx.claim();
  const list = Object.entries(got).map(([id, n]) => `${CROPS[id].name} ×${n}`).join('、');
  toast([I('wheat'), ` 收成了 ${list}` + (re ? `，也重新種下 ${re} 塊` : '') + (short ? `（金幣不夠，${short} 塊沒重種）` : '')], 4000);
  refreshOpenPanel();
  return ks.length;
}
function collectAll() {
  const ks = readyAnimals();
  if (!ks.length) { toast('小動物們還沒有金幣可以收，記得讓牠們吃飽喔'); return 0; }
  let n = 0;
  for (const k of ks) n += collectAnimal(k, true);
  commit(); sfx.claim();
  toast([I('coins'), ` 從 ${ks.length} 隻動物收集了 ${n} 金幣`]);
  refreshOpenPanel();
  return n;
}
function feedHungry() {
  const ks = tileKeys(t => t.a && animalView(t.a).hungry);
  if (!ks.length) { toast('大家都吃得飽飽的'); return 0; }
  let n = 0, miss = 0;
  for (const k of ks) { const a = state.tiles[k].a, f = bestFood(a.id, state.inv); if (!f) { miss++; continue; } state.inv[f]--; feed(a, f); n++; world.floatText(k, '好吃！', '#ffd0e0'); }
  if (n) { commit(); sfx.ok(); }
  toast(n ? `餵了 ${n} 隻動物` + (miss ? `，還有 ${miss} 隻因為倉庫沒有食物沒餵到` : '') : '倉庫沒有食物了，先去種作物吧');
  refreshOpenPanel();
  return n;
}
function refreshOpenPanel() {
  const p = $('#tile-panel');
  if (!p.classList.contains('hidden') && world.sel && state.tiles[world.sel] && !social.visiting()) openTilePanel(world.sel);
}
// 一次種植：可以自由搭配，每種作物要種幾塊都能調整
function plantPlan(plan) {
  const plots = emptyFarms();
  const items = Object.entries(plan).filter(([id, n]) => CROPS[id] && n > 0);
  if (!plots.length || !items.length) return 0;
  let i = 0, cost = 0; const done = {};
  for (const [id, n] of items) {
    for (let c = 0; c < n && i < plots.length; c++) {
      const seed = CROPS[id].seed;
      if (state.player.coins < seed) break;
      state.player.coins -= seed; cost += seed;
      state.tiles[plots[i]].c = newCrop(id); world.pop(plots[i], 't'); i++;
      done[id] = (done[id] || 0) + 1;
    }
  }
  if (!i) { sfx.bad(); toast([I('coins'), ' 金幣不夠，沒有種下任何作物']); return 0; }
  state.settings.lastPlan = plan;
  commit(); sfx.build();
  const list = Object.entries(done).map(([id, n]) => `${CROPS[id].name} ${n} 塊`).join('、');
  toast([I('sprout'), ` 種下 ${list}，花了 ${cost} 金幣`], 4000);
  refreshOpenPanel();
  return i;
}
function plantAll(id) { return plantPlan({ [id]: emptyFarms().length }); }

function openPlantPicker() {
  const N = emptyFarms().length, lv = levelInfo(state.player.exp).lv;
  const usable = id => CROPS[id] && lv >= CROPS[id].lv;
  const last = Object.fromEntries(Object.entries(state.settings.lastPlan || (state.settings.lastCrop ? { [state.settings.lastCrop]: N } : {})).filter(([id, n]) => usable(id) && n > 0));
  // 上次的組合按比例縮放到現在的空地數
  const lastTotal = Object.values(last).reduce((a, b) => a + b, 0);
  const scaled = {};
  if (lastTotal) { let left = N; const ids = Object.keys(last); ids.forEach((id, k) => { const n = k === ids.length - 1 ? left : Math.min(left, Math.round(last[id] / lastTotal * N)); scaled[id] = n; left -= n; }); }
  let plan = {};
  const body = h('div', { class: 'plant-picker' });
  const m = openModal({ icon: 'sprout', title: '一鍵種植', cls: 'plant-modal', body });
  if (!N) {
    body.append(h('div', { class: 'empty' }, h('div', { class: 'big-icon' }, I('sprout', '', 48)),
      h('p', {}, tileKeys(t => t.t === 'farm').length ? '所有農田都種滿了！' : '還沒有農田。'),
      h('p', { class: 'muted small' }, '點一塊土地，在「地形 → 田園」把它換成「農田」，就能在這裡一次種滿。')));
    return;
  }
  render();
  function used() { return Object.values(plan).reduce((a, b) => a + b, 0); }
  function costOf(p) { return Object.entries(p).reduce((a, [id, n]) => a + CROPS[id].seed * n, 0); }
  function set(id, n) { const others = used() - (plan[id] || 0); plan[id] = Math.max(0, Math.min(n, N - others)); if (!plan[id]) delete plan[id]; render(); }
  function render() {
    body.innerHTML = '';
    const u = used(), cost = costOf(plan), over = cost > state.player.coins;
    body.append(...[
      h('p', { class: 'muted' }, `你有 ${N} 塊空的農田。用 ＋／－ 決定每種作物要種幾塊，可以混著種；按「全種這個」就把剩下的空地都種成同一種。`),
      lastTotal ? h('button', { class: 'btn ghost full plan-last', onclick: () => { plan = { ...scaled }; render(); } }, I('rotate-ccw'),
        ' 照上次的組合：' + Object.entries(scaled).filter(([, n]) => n).map(([id, n]) => `${CROPS[id].name} ${n}`).join('、')) : null,
      h('div', { class: 'plant-list' }, Object.entries(CROPS).map(([id, d]) => {
        const locked = lv > 0 && lv < d.lv, n = plan[id] || 0;
        return h('div', { class: 'plant-row' + (locked ? ' locked' : '') + (n ? ' on' : '') },
          thumb('farm', null, 52, { crop: id, stage: 3 }),
          h('div', { class: 'pr-info' }, h('b', {}, d.name),
            h('small', {}, locked ? `Lv.${d.lv} 解鎖` : `${fmtDur(d.min * 60e3)}・每塊收 ${d.yield}・`, locked ? null : coin(d.seed))),
          locked ? h('span', { class: 'pr-lock' }, I('lock')) : h('div', { class: 'stepper' },
            h('button', { class: 'st-btn', disabled: !n, onclick: () => set(id, n - 1), 'aria-label': '少種一塊' }, '－'),
            h('span', { class: 'st-num' }, n),
            h('button', { class: 'st-btn', disabled: u >= N, onclick: () => set(id, n + 1), 'aria-label': '多種一塊' }, '＋'),
            h('button', { class: 'link-btn st-all', disabled: n === N, onclick: () => { plan = { [id]: N }; render(); } }, '全種這個')));
      })),
      h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: !!state.settings.autoReplant, onchange: e => { state.settings.autoReplant = e.target.checked; commit(); } }), h('span', {}, '一鍵收成時，自動種回同樣的作物')),
      h('div', { class: 'plant-foot' },
        h('div', { class: 'pf-sum' }, h('b', {}, `已選 ${u} / ${N} 塊`), h('span', { class: over ? 'over' : '' }, '共 ', coin(cost), over ? '（金幣不夠）' : '')),
        u ? h('button', { class: 'btn ghost', onclick: () => { plan = {}; render(); } }, '清除') : null,
        h('button', { class: 'btn primary', disabled: !u || over, onclick: () => { m.close(); plantPlan(plan); } }, I('sprout'), ' 種下')),
    ].filter(Boolean));
  }
}
function renderFarmBar() {
  const bar = $('#farm-bar'); if (!bar) return;
  const b = (cls, ic, label, fn, title) => h('button', { class: 'fbar-btn ' + cls, title, onclick: () => { sfx.click(); fn(); } }, I(ic), h('span', { class: 'fbar-label' }, label), h('span', { class: 'fbar-count' }));
  bar.append(
    b('fb-harvest', 'wheat', '收成', harvestAll, '一鍵收成所有成熟的作物（H）'),
    b('fb-plant', 'sprout', '種植', openPlantPicker, '在所有空的農田一次種下作物（P）'),
    b('fb-collect', 'hand-coins', '收集', collectAll, '一鍵收集所有動物產出的金幣（C）'),
    b('fb-feed', 'utensils', '餵食', feedHungry, '用倉庫裡的食物餵飽所有餓肚子的動物（F）'));
  updateFarmBar();
}
function updateFarmBar() {
  const bar = $('#farm-bar'); if (!bar) return;
  const s = farmSummary();
  bar.classList.toggle('hidden', !s.farms && !s.animals && !s.ripe);
  const set = (cls, n, text, show = true) => {
    const el = bar.querySelector('.' + cls); if (!el) return;
    el.classList.toggle('has', n > 0); el.classList.toggle('hidden', !show);
    el.querySelector('.fbar-count').textContent = n > 0 ? text : '';
  };
  set('fb-harvest', s.ripe, s.ripe, s.farms > 0 || s.ripe > 0);
  set('fb-plant', s.empty, s.empty, s.farms > 0);
  set('fb-collect', s.coins, '+' + s.coins, s.animals > 0);
  set('fb-feed', s.hungry, s.hungry, s.animals > 0);
}
async function removeCrop(k) {
  const c = state.tiles[k]?.c; if (!c) return;
  if (cropStage(c) < 3 && !await confirmBox(`鏟除還沒長好的${CROPS[c.id].name}？種子不會退還。`, { ok: '鏟除', danger: true })) return;
  if (cropStage(c) === 3) return harvest(k), openTilePanel(k);
  delete state.tiles[k].c; commit(); openTilePanel(k);
}

// ---------- 農場總覽 ----------
function openFarm() {
  const body = h('div', { class: 'farm' });
  const m = openModal({ icon: 'shopping-basket', title: '農場與倉庫', body, wide: true });
  render();
  const timer = setInterval(() => { if (!body.isConnected) return clearInterval(timer); render(); }, 10000);
  function goto(k) { m.close(); select(k); world.focus(k); openTilePanel(k); }
  function render() {
    body.innerHTML = '';
    const entries = Object.entries(state.tiles);
    const crops = entries.filter(([, t]) => t.c), animals = entries.filter(([, t]) => t.a);
    const foods = Object.keys(CROPS).filter(f => state.inv[f] > 0);
    const ripe = crops.filter(([, t]) => cropStage(t.c) === 3);
    const hungry = animals.filter(([, t]) => animalView(t.a).hungry);
    const ready = animals.filter(([, t]) => animalView(t.a).prod >= 1);
    body.append(
      h('div', { class: 'farm-actions' },
        h('button', { class: 'btn' + (ripe.length ? ' primary' : ''), disabled: !ripe.length, onclick: () => { harvestAll(); render(); } }, I('wheat'), ` 一鍵收成${ripe.length ? `（${ripe.length}）` : ''}`),
        h('button', { class: 'btn', disabled: !emptyFarms().length, onclick: () => { m.close(); openPlantPicker(); } }, I('sprout'), ` 一鍵種植${emptyFarms().length ? `（${emptyFarms().length} 塊空地）` : ''}`),
        h('button', { class: 'btn' + (ready.length ? ' primary' : ''), disabled: !ready.length, onclick: () => { collectAll(); render(); } }, I('hand-coins'), ` 一鍵收集${ready.length ? `（+${farmSummary().coins}）` : ''}`),
        h('button', { class: 'btn', disabled: !hungry.length, onclick: () => { feedHungry(); render(); } }, I('utensils'), ` 餵飽餓肚子的${hungry.length ? `（${hungry.length}）` : ''}`)),
      h('h3', {}, I('shopping-basket'), ' 倉庫'),
      foods.length ? h('div', { class: 'inv-row' }, foods.map(f => h('div', { class: 'inv-item' }, thumb(null, null, 40, { food: f }), h('b', {}, foodName(f)), h('span', {}, '× ' + state.inv[f]))))
        : h('p', { class: 'muted' }, '倉庫是空的。把地形換成「農田」，在「農作」分頁種東西吧！'),
      h('div', { class: 'row between wrap' }, h('h3', {}, I('paw-print'), ` 動物（${animals.length}）`),
        null),
      animals.length ? h('div', { class: 'farm-list' }, animals.map(([k, t]) => {
        const v = animalView(t.a), d = ANIMALS[t.a.id];
        return h('div', { class: 'farm-row' + (v.hungry ? ' warn' : '') },
          thumb(null, null, 44, { animal: t.a.id }),
          h('div', { class: 'grow' }, h('button', { class: 'link-btn', onclick: () => goto(k) }, h('b', {}, d.name)), ' ', hearts(v.loveLv, v.love), meter('飽足', v.full, v.hungry ? 'bad' : 'ok')),
          h('button', { class: 'btn small', onclick: () => pickFood(t.a.id, f => { feedOwn(k, f); render(); }) }, I('utensils'), ' 餵'),
          h('button', { class: 'btn small', disabled: v.prod < 1, onclick: () => { collectAnimal(k); render(); } }, I('hand-coins'), ' ', Math.floor(v.prod)));
      })) : h('p', { class: 'muted' }, '還沒有動物。點一塊土地，在「動物」分頁領養一隻吧！'),
      h('div', { class: 'row between wrap' }, h('h3', {}, I('wheat'), ` 作物（${crops.length}）`),
        null),
      crops.length ? h('div', { class: 'farm-list' }, crops.map(([k, t]) => {
        const st = cropStage(t.c), d = CROPS[t.c.id];
        return h('div', { class: 'farm-row' + (st === 3 ? ' good' : '') },
          thumb('farm', null, 44, { crop: t.c.id, stage: st }),
          h('div', { class: 'grow' }, h('button', { class: 'link-btn', onclick: () => goto(k) }, h('b', {}, d.name)), ' ', h('span', { class: 'muted small' }, st === 3 ? '可以收成了！' : `還要 ${fmtDur(cropLeftMs(t.c))}`), meter('成長', cropProgress(t.c) * 100, 'growth')),
          st === 3 ? h('button', { class: 'btn small primary', onclick: () => { harvest(k); render(); } }, ' 收成') : null);
      })) : h('p', { class: 'muted' }, '還沒有種作物。'),
    );
  }
}
function updateFarmBadge() {
  updateFarmBar();
  const b = $('#farm-badge'); if (!b) return;
  const n = farmAlerts(state.tiles).total;
  b.textContent = n ? (n > 9 ? '9+' : n) : '';
}
setInterval(updateFarmBadge, 20000);

function openSeaPanel(k) {
  const p = $('#tile-panel'); p.innerHTML = ''; p.classList.remove('hidden', 'mini');
  const n = poolFor(state, state.settings.deck, 'smart').length;
  p.append(
    panelHead(h('div', { class: 'sea-icon' }, I('waves', '', 34)), '未開拓的海域', '答對一題就能填海造陸！'),
    h('div', { class: 'sea-body' },
      h('p', {}, '出題題庫：', h('b', {}, deckName(state.settings.deck)), `（${n} 題）`),
      h('p', { class: 'muted' }, '答對可獲得新土地、金幣和經驗值；連續答對還有額外獎勵。'),
      h('button', { class: 'btn primary big', onclick: () => startExpand(k) }, I('swords'), ' 答題開拓')),
  );
}

// ================= 開拓 =================
function pickFrontier() {
  const f = frontier(state.tiles).map(k => ({ k, d: hexDist(...parseKey(k)) + Math.random() * 1.6 }));
  f.sort((a, b) => a.d - b.d);
  return f[0]?.k;
}
function quickExpand() {
  const k = world.sel && isFrontier(state.tiles, world.sel) ? world.sel : pickFrontier();
  if (!k) return;
  startExpand(k);
}
function startExpand(k) {
  closePanel(); select(k); world.focus(k);
  runQuiz({ purpose: 'expand', tileKey: k });
}
function claim(k) {
  state.tiles[k] = { t: 'grass', o: null };
  state.player.coins += 5; state.player.claimed = (state.player.claimed || 0) + 1;
  world.pop(k, 't'); sfx.claim();
  setTimeout(() => world.floatText(k, '新土地！+5', '#fff', true), 250);
}

// ================= 答題 =================
function reward(ok) {
  const p = state.player, before = levelInfo(p.exp).lv;
  let coins = 0, exp = 2;
  if (ok) { p.streak++; p.best = Math.max(p.best, p.streak); coins = 10 + Math.min(p.streak - 1, 10); exp = 10; }
  else p.streak = 0;
  p.coins += coins; p.exp += exp;
  const after = levelInfo(p.exp).lv;
  return { coins, exp, levelUp: after > before ? after : 0 };
}
function levelUp(lv) {
  sfx.level();
  const un = [];
  for (let l = 2; l <= lv; l++) if (l === lv) un.push(...unlocksAt(l));
  toast([I('party-popper'), ` 升級到 Lv.${lv}！${un.length ? '解鎖：' + un.join('、') : ''}`], 4000);
}
const recent = [];

function runQuiz(opts) {
  const { purpose = 'practice', count = 10, mode = 'smart' } = opts;
  const deck = opts.deck ?? state.settings.deck;
  let tileKey = opts.tileKey;
  const seen = [], wrongs = [];
  let idx = 0, nOk = 0, coinsSum = 0, expSum = 0, keyHandler = null;
  const body = h('div', { class: 'quiz' });
  const onKey = e => { if (keyHandler && !e.target.matches('textarea')) keyHandler(e); };
  const m = openModal({
    icon: purpose === 'expand' ? 'swords' : mode === 'wrong' ? 'book-x' : 'pencil',
    title: purpose === 'expand' ? '開拓挑戰' : mode === 'wrong' ? '錯題練習' : '練習模式',
    body, cls: 'quiz-modal', dismissable: false,
    onClose: () => { document.removeEventListener('keydown', onKey); if (purpose === 'expand' && tileKey && state.tiles[tileKey]) { select(tileKey); openTilePanel(tileKey); focusForPanel(tileKey); } },
  });
  document.addEventListener('keydown', onKey);
  next();

  function next() {
    if (purpose !== 'expand' && idx >= count) return summary();
    const q = pick(state, { deck, mode, exclude: [...recent, ...seen] });
    if (!q) return empty();
    seen.push(q.id); recent.push(q.id); if (recent.length > 6) recent.shift();
    show(q);
  }
  function empty() {
    keyHandler = null; body.innerHTML = '';
    body.append(h('div', { class: 'empty' },
      h('div', { class: 'big-icon' }, I('inbox', '', 56)),
      h('p', {}, mode === 'wrong' ? '錯題本是空的，太厲害了！' : `「${deckName(deck)}」裡還沒有題目。`),
      h('div', { class: 'row center' },
        h('button', { class: 'btn', onclick: () => m.close() }, '回到島嶼'),
        mode !== 'wrong' ? h('button', { class: 'btn', onclick: () => { m.close(); openBank(); } }, I('library'), ' 去新增題目') : null,
        mode !== 'wrong' ? h('button', { class: 'btn primary', onclick: () => { m.close(); openPacks(); } }, I('sparkles'), ' 加入內建題庫') : null)));
  }
  function show(q) {
    body.innerHTML = '';
    let answered = false;
    const chosen = new Set();
    const buttons = [];
    const meta = h('div', { class: 'q-meta' },
      h('span', { class: 'badge t-' + q.type }, TYPE_LABEL[q.type]),
      h('span', { class: 'muted' }, deckName(q.deck)),
      h('span', { class: 'spacer' }),
      state.player.streak > 1 ? h('span', { class: 'streak' }, I('flame'), ` ${state.player.streak} 連對`) : null,
      purpose !== 'expand' ? h('span', { class: 'prog-txt' }, `${idx + 1} / ${count}`) : null);
    const bar = purpose !== 'expand' ? h('div', { class: 'qbar' }, h('i', { style: { width: (idx / count * 100) + '%' } })) : null;
    const area = h('div', { class: 'q-area' });
    const feedback = h('div', { class: 'q-feedback' });
    const actions = h('div', { class: 'q-actions' });
    body.append(...[meta, bar, h('div', { class: 'q-text' }, q.q), area, feedback, actions].filter(Boolean));

    let inp = null;
    if (q.type === 'tf') {
      area.classList.add('tf-area');
      [['circle', '正確'], ['x', '錯誤']].forEach(([ic, label], i) => {
        const b = h('button', { class: 'opt tf ' + (i ? 'tf-x' : 'tf-o'), onclick: () => submit([i]) }, h('span', { class: 'tf-ic' }, I(ic, '', 40)), label);
        b.dataset.i = i; buttons.push(b); area.append(b);
      });
    } else if (q.type === 'fill') {
      inp = h('input', { class: 'input fill-input', placeholder: '輸入答案，按 Enter 送出', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
      area.append(inp);
      actions.append(h('button', { class: 'btn primary', onclick: () => submit(inp.value) }, '送出答案'));
      setTimeout(() => inp.focus(), 60);
    } else {
      const order = q.opts.map((_, i) => i);
      if (state.settings.shuffle) shuffle(order);
      order.forEach((oi, di) => {
        const b = h('button', {
          class: 'opt', onclick: () => {
            if (q.type === 'single') return submit([oi]);
            chosen.has(oi) ? chosen.delete(oi) : chosen.add(oi); b.classList.toggle('chosen'); sfx.click();
          },
        }, h('span', { class: 'letter' }, LETTERS[di]), h('span', { class: 'otext' }, q.opts[oi]));
        b.dataset.i = oi; buttons.push(b); area.append(b);
      });
      if (q.type === 'multi') {
        area.prepend(h('div', { class: 'hint' }, '可複選，選好後按「確定答案」'));
        actions.append(h('button', { class: 'btn primary', onclick: () => submit([...chosen]) }, '確定答案'));
      }
    }
    keyHandler = e => {
      if (answered) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); actions.querySelector('.btn.primary')?.click(); } return; }
      if (q.type === 'fill') { if (e.key === 'Enter') { e.preventDefault(); submit(inp.value); } return; }
      if (q.type === 'tf') { const k = e.key.toLowerCase(); if (k === '1' || k === 'o') buttons[0].click(); if (k === '2' || k === 'x') buttons[1].click(); return; }
      let di = '123456789'.indexOf(e.key); if (di < 0) di = 'abcdefgh'.indexOf(e.key.toLowerCase());
      if (di >= 0 && buttons[di]) { e.preventDefault(); buttons[di].click(); }
      else if (e.key === 'Enter' && q.type === 'multi') submit([...chosen]);
    };

    function submit(resp) {
      if (answered) return;
      if (q.type === 'multi' && !resp.length) return toast('請至少選一個選項');
      if (q.type === 'fill' && !String(resp).trim()) return;
      answered = true;
      const ok = check(q, resp);
      record(state, q, ok);
      const boosted = ok ? boostCrops(state.tiles) : 0;
      const rw = reward(ok);
      idx++; if (ok) nOk++; else wrongs.push(q);
      coinsSum += rw.coins; expSum += rw.exp;
      buttons.forEach(b => {
        b.disabled = true; const i = +b.dataset.i;
        const isAns = q.ans.includes(i), picked = Array.isArray(resp) && resp.includes(i);
        if (isAns) b.classList.add('correct'); else if (picked) b.classList.add('wrong');
      });
      if (inp) { inp.disabled = true; inp.classList.add(ok ? 'ok' : 'bad'); }
      actions.innerHTML = '';
      const praise = ['答對了！', '太厲害了！', '完全正確！', '漂亮！', '就是這樣！'];
      feedback.append(h('div', { class: 'fb ' + (ok ? 'ok' : 'bad') },
        h('div', { class: 'fb-title' }, ok ? [I('circle-check'), ' ', praise[Math.floor(Math.random() * praise.length)]] : [I('circle-x'), ' 答錯了']),
        !ok ? h('div', { class: 'fb-ans' }, '正確答案：', h('b', {}, answerText(q))) : null,
        h('div', { class: 'reward' }, ok ? [coin('+' + rw.coins), `　+${rw.exp} EXP`] : `+${rw.exp} EXP（努力獎）`, ok && purpose === 'expand' ? ['　', I('hexagon'), ' +1 新土地'] : '', boosted ? ['　', I('sprout'), ` ${boosted} 塊作物加速 5 分鐘`] : ''),
        q.exp ? h('div', { class: 'exp' }, I('lightbulb'), ' ', q.exp) : null));
      if (ok) { sfx.ok(); } else { sfx.bad(); body.classList.remove('shake'); void body.offsetWidth; body.classList.add('shake'); }
      if (purpose === 'expand' && ok) claim(tileKey);
      commit();
      if (rw.levelUp) setTimeout(() => levelUp(rw.levelUp), 350);

      if (purpose === 'expand') {
        if (ok) actions.append(
          h('button', { class: 'btn', onclick: () => m.close() }, I('hammer'), ' 去建設'),
          h('button', { class: 'btn primary', onclick: () => { tileKey = pickFrontier(); select(tileKey); world.focus(tileKey); next(); } }, '繼續開拓'));
        else actions.append(
          h('button', { class: 'btn', onclick: () => { select(null); m.close(); } }, '回到島嶼'),
          h('button', { class: 'btn primary', onclick: next }, '換一題再挑戰'));
      } else {
        actions.append(
          h('button', { class: 'btn', onclick: () => m.close() }, '結束'),
          h('button', { class: 'btn primary', onclick: next }, idx >= count ? '看結果' : '下一題'));
      }
      setTimeout(() => actions.querySelector('.btn.primary')?.focus({ preventScroll: true }), 30);
    }
  }
  function summary() {
    keyHandler = null; body.innerHTML = '';
    const acc = idx ? Math.round(nOk / idx * 100) : 0;
    body.append(h('div', { class: 'summary' },
      h('div', { class: 'big-icon' }, I(acc >= 90 ? 'trophy' : acc >= 60 ? 'party-popper' : 'dumbbell', '', 56)),
      h('div', { class: 'big-score' }, `${nOk} / ${idx}`),
      h('div', {}, `正確率 ${acc}%`),
      h('div', { class: 'reward' }, '獲得 ', coin(coinsSum), `　${expSum} EXP`),
      wrongs.length ? h('div', { class: 'wrong-list' }, h('h3', {}, `本輪錯題（${wrongs.length}）`),
        wrongs.map(q => h('div', { class: 'wl-item' }, h('div', {}, q.q), h('div', { class: 'muted' }, '答案：' + answerText(q))))) : h('p', {}, '全部答對！太厲害了！'),
      h('div', { class: 'row center' },
        h('button', { class: 'btn', onclick: () => m.close() }, '回到島嶼'),
        h('button', { class: 'btn primary', onclick: () => { m.close(); runQuiz(opts); } }, '再來一輪'))));
  }
}

function openPracticeSetup() {
  let deck = state.settings.deck, mode = 'smart', count = 10;
  const info = h('p', { class: 'muted' });
  const upd = () => { const n = poolFor(state, deck, mode).length; info.textContent = `可出題數：${n} 題`; };
  const seg = (name, options, get, set) => h('div', { class: 'seg' }, options.map(([v, label]) => {
    const b = h('button', { class: 'seg-btn' + (get() === v ? ' on' : ''), onclick: () => { set(v); b.parentNode.querySelectorAll('.seg-btn').forEach(x => x.classList.remove('on')); b.classList.add('on'); upd(); } }, label);
    return b;
  }));
  const m = openModal({
    icon: 'pencil', title: '練習模式', cls: 'small',
    body: [
      h('label', { class: 'field' }, h('span', {}, '題庫'),
        h('select', { class: 'input', onchange: e => { deck = e.target.value; upd(); } },
          h('option', { value: 'all', selected: deck === 'all' }, `全部題庫（${deckCount('all')}）`),
          state.decks.map(d => h('option', { value: d.id, selected: deck === d.id }, `${d.name}（${deckCount(d.id)}）`)))),
      h('div', { class: 'field' }, h('span', {}, '模式'), seg('mode', [['smart', [I('brain'), ' 智慧複習']], ['random', [I('shuffle'), ' 隨機']], ['wrong', [I('book-x'), ' 只練錯題']]], () => mode, v => mode = v)),
      h('div', { class: 'field' }, h('span', {}, '題數'), seg('count', [[5, '5'], [10, '10'], [20, '20'], [50, '50']], () => count, v => count = v)),
      info,
      h('p', { class: 'muted small' }, '智慧複習會優先出「新題、到期該複習、常答錯」的題目。答對一樣能賺金幣與經驗值。'),
      h('div', { class: 'row end' }, h('button', { class: 'btn primary big', onclick: () => { m.close(); runQuiz({ purpose: 'practice', deck, mode, count }); } }, '開始練習')),
    ],
  });
  upd();
}

// ================= 題庫管理 =================
let dcMemo = { list: null, map: {} };
function deckCount(id) {
  const list = allQuestions(state);
  if (dcMemo.list !== list) { const m = {}; for (const q of list) m[q.deck] = (m[q.deck] || 0) + 1; dcMemo = { list, map: m }; }
  return id === 'all' ? list.length : (dcMemo.map[id] || 0);
}
function removeQuestion(q) {
  state.questions = state.questions.filter(x => x.id !== q.id);
  if (runtime.packQs.some(x => x.id === q.id) && !state.hiddenQ.includes(q.id)) state.hiddenQ.push(q.id);
  delete state.prog[q.id];
}
// 依存檔產生內建題目（開啟時、雲端載入或還原存檔後）
let packQueue = Promise.resolve();
function ensurePacks() {
  packQueue = packQueue.then(async () => {
    const s0 = state;
    const changed = await syncPacks(s0);
    if (state !== s0) return;            // 途中換了存檔，下一輪會再處理
    if (changed) commit(); else renderHUD();
  }).catch(e => console.warn('內建題庫載入失敗', e));
  return packQueue;
}
function openBank() {
  let cur = state.settings.deck === 'all' || !state.decks.some(d => d.id === state.settings.deck) ? 'all' : state.settings.deck;
  let search = '';
  const side = h('div', { class: 'bank-side' }), main = h('div', { class: 'bank-main' }), list = h('div', { class: 'q-list' });
  const m = openModal({ icon: 'library', title: '題庫管理', wide: true, body: h('div', { class: 'bank' }, side, main), onClose: renderHUD });
  render();

  function render() {
    side.innerHTML = '';
    side.append(
      h('button', { class: 'deck-item' + (cur === 'all' ? ' on' : ''), onclick: () => { cur = 'all'; render(); } }, h('span', {}, I('layers'), ' 全部題目'), h('small', {}, deckCount('all'))),
      ...state.decks.map(d => h('button', { class: 'deck-item' + (cur === d.id ? ' on' : ''), onclick: () => { cur = d.id; render(); } }, h('span', {}, I(packIdOfDeck(d.id) ? 'sparkles' : 'book-open'), ' ' + d.name), h('small', {}, deckCount(d.id)))),
      h('button', { class: 'btn small add-deck', onclick: addDeck }, '＋ 新增題庫'));
    main.innerHTML = '';
    const searchInp = h('input', { class: 'input', placeholder: '搜尋題目…', value: search, oninput: e => { search = e.target.value; renderList(); } });
    main.append(
      h('div', { class: 'bank-head' },
        h('h3', {}, deckName(cur)),
        cur !== 'all' ? h('div', { class: 'row' },
          h('button', { class: 'btn small', onclick: renameDeck }, I('pen-line'), ' 改名'),
          h('button', { class: 'btn small danger-ghost', onclick: deleteDeck }, I('trash-2'), ' 刪除題庫')) : null),
      h('div', { class: 'bank-tools' },
        h('button', { class: 'btn primary', onclick: () => editQuestion(null, cur, render) }, I('plus'), ' 新增題目'),
        h('button', { class: 'btn', onclick: () => openPacks(() => { render(); renderHUD(); }) }, I('sparkles'), ' 內建題庫'),
        h('button', { class: 'btn', onclick: () => openImport(cur, render) }, I('upload'), ' 批次匯入'),
        h('button', { class: 'btn', onclick: () => openExport(cur) }, I('download'), ' 匯出'),
        searchInp),
      list);
    renderList();
  }
  function renderList() {
    list.innerHTML = '';
    const s = search.trim().toLowerCase();
    const qs = deckPool(state, cur).filter(q => !s || q.q.toLowerCase().includes(s) || (q.opts || []).some(o => o.toLowerCase().includes(s)));
    if (!qs.length) { list.append(h('div', { class: 'empty small' }, s ? '找不到符合的題目' : '這裡還沒有題目，按「新增題目」、「內建題庫」或「批次匯入」開始吧！')); return; }
    let shown = 0;
    const more = h('button', { class: 'btn ghost full', onclick: () => { more.remove(); page(); } });
    const page = () => {
      const next = qs.slice(shown, shown + 120); shown += next.length;
      next.forEach(row);
      if (shown < qs.length) { more.textContent = `顯示更多（還有 ${qs.length - shown} 題）`; list.append(more); }
    };
    page();
  }
  function row(q) {
    {
      const p = state.prog[q.id];
      const acc = p && (p.c + p.w) ? Math.round(p.c / (p.c + p.w) * 100) + '%' : '—';
      list.append(h('div', { class: 'q-row' },
        h('span', { class: 'badge t-' + q.type }, TYPE_LABEL[q.type]),
        h('div', { class: 'q-row-text', onclick: () => editQuestion(q, cur, renderList) }, h('div', { class: 'qt' }, q.q), h('div', { class: 'muted small' }, '答案：' + answerText(q))),
        h('span', { class: 'acc', title: '正確率 / 熟練度' }, acc, h('br'), h('span', { class: 'stars' }, [...Array(5)].map((_, i) => I('star', i < (p?.box || 0) ? 'on' : '', 11)))),
        h('button', { class: 'icon', title: '編輯', onclick: () => editQuestion(q, cur, renderList) }, I('square-pen')),
        h('button', { class: 'icon', title: '刪除', onclick: async () => { if (await confirmBox('確定刪除這題？\n\n' + q.q, { danger: true, ok: '刪除' })) { removeQuestion(q); commit(); render(); } } }, I('trash-2'))));
    }
  }
  async function addDeck() {
    const name = await promptBox('新題庫名稱', '', '例如：英文單字、歷史第三章');
    if (!name) return;
    const d = { id: 'd_' + uid(), name }; state.decks.push(d); cur = d.id; commit(); render();
  }
  async function renameDeck() {
    const d = state.decks.find(x => x.id === cur); const name = await promptBox('重新命名題庫', d.name);
    if (name) { d.name = name; commit(); render(); }
  }
  async function deleteDeck() {
    const d = state.decks.find(x => x.id === cur); const n = deckPool(state, cur).length;
    if (!await confirmBox(`確定刪除題庫「${d.name}」？\n裡面的 ${n} 題也會一起刪除，無法復原。`, { danger: true, ok: '刪除' })) return;
    const ids = new Set(deckPool(state, cur).map(q => q.id));
    const pid = packIdOfDeck(cur); if (pid) unlinkPack(state, pid);
    state.questions = state.questions.filter(q => !ids.has(q.id) && q.deck !== cur); ids.forEach(id => delete state.prog[id]);
    state.decks = state.decks.filter(x => x.id !== cur);
    if (!state.decks.length) state.decks.push({ id: 'd_' + uid(), name: '我的題庫' });
    if (state.settings.deck === cur) state.settings.deck = 'all';
    cur = 'all'; commit(); render();
  }
}

function editQuestion(orig, deckHint, onSaved) {
  const d = orig ? JSON.parse(JSON.stringify(orig)) : {
    id: 'q_' + uid(), deck: deckHint && deckHint !== 'all' ? deckHint : state.decks[0].id,
    type: 'single', q: '', opts: ['', '', '', ''], ans: [0], exp: '',
  };
  const form = h('div', { class: 'editor' });
  const m = openModal({ icon: orig ? 'square-pen' : 'plus', title: orig ? '編輯題目' : '新增題目', body: form });
  render();

  function setType(t) {
    if (t === d.type) return;
    if (t === 'tf') { d.ans = [0]; delete d.opts; }
    else if (t === 'fill') { d.ans = d.type === 'fill' ? d.ans : []; delete d.opts; }
    else {
      if (!d.opts) { d.opts = ['', '', '', '']; d.ans = [0]; }
      if (t === 'single') d.ans = [d.ans[0] ?? 0];
    }
    d.type = t; render();
  }
  function render() {
    form.innerHTML = '';
    const typeSeg = h('div', { class: 'seg' }, Object.entries(TYPE_LABEL).map(([t, label]) =>
      h('button', { class: 'seg-btn' + (d.type === t ? ' on' : ''), onclick: () => setType(t) }, label)));
    let ansUI;
    if (d.type === 'single' || d.type === 'multi') {
      ansUI = h('div', { class: 'opts-editor' },
        h('div', { class: 'muted small' }, d.type === 'single' ? '點左邊圓圈選出唯一正確答案' : '勾選所有正確答案'),
        d.opts.map((o, i) => h('div', { class: 'opt-edit' + (d.ans.includes(i) ? ' is-ans' : '') },
          h('button', {
            class: 'mark', title: '設為正確答案', onclick: () => {
              if (d.type === 'single') d.ans = [i]; else d.ans = d.ans.includes(i) ? d.ans.filter(x => x !== i) : [...d.ans, i];
              render();
            },
          }, d.ans.includes(i) ? I('check') : LETTERS[i]),
          h('input', { class: 'input', value: o, placeholder: `選項 ${LETTERS[i]}`, oninput: e => { d.opts[i] = e.target.value; } }),
          d.opts.length > 2 ? h('button', {
            class: 'icon', title: '刪除選項', onclick: () => {
              d.opts.splice(i, 1); d.ans = d.ans.filter(x => x !== i).map(x => x > i ? x - 1 : x);
              if (!d.ans.length && d.type === 'single') d.ans = [0]; render();
            },
          }, I('x')) : null)),
        d.opts.length < 8 ? h('button', { class: 'btn small', onclick: () => { d.opts.push(''); render(); } }, '＋ 新增選項') : null);
    } else if (d.type === 'tf') {
      ansUI = h('div', { class: 'seg' }, [[[I('circle'), ' 正確'], 0], [[I('x'), ' 錯誤'], 1]].map(([label, v]) =>
        h('button', { class: 'seg-btn' + (d.ans[0] === v ? ' on' : ''), onclick: () => { d.ans = [v]; render(); } }, label)));
    } else {
      ansUI = h('div', {},
        h('input', { class: 'input', value: d.ans.join(' | '), placeholder: '例如：東京 | Tokyo', oninput: e => { d.ans = e.target.value.split(/[|｜]/).map(s => s.trim()).filter(Boolean); } }),
        h('div', { class: 'muted small' }, '多個可接受的答案用 | 分隔。比對時會忽略大小寫、空白與全形半形差異。'));
    }
    form.append(
      h('div', { class: 'row wrap' },
        h('label', { class: 'field grow' }, h('span', {}, '題庫'),
          h('select', { class: 'input', onchange: e => d.deck = e.target.value }, state.decks.map(x => h('option', { value: x.id, selected: d.deck === x.id }, x.name)))),
        h('div', { class: 'field' }, h('span', {}, '題型'), typeSeg)),
      h('label', { class: 'field' }, h('span', {}, '題目'), h('textarea', { class: 'input', rows: 3, placeholder: '輸入題目…', oninput: e => d.q = e.target.value }, d.q)),
      h('div', { class: 'field' }, h('span', {}, '答案'), ansUI),
      h('label', { class: 'field' }, h('span', {}, '解析（選填）'), h('textarea', { class: 'input', rows: 2, placeholder: '答完後會顯示的說明', oninput: e => d.exp = e.target.value }, d.exp || '')),
      h('div', { class: 'row end' },
        h('button', { class: 'btn', onclick: () => m.close() }, '取消'),
        !orig ? h('button', { class: 'btn', onclick: () => save(true) }, '儲存並新增下一題') : null,
        h('button', { class: 'btn primary', onclick: () => save(false) }, '儲存')));
  }
  function save(again) {
    d.q = d.q.trim();
    if (!d.q) return toast('請輸入題目');
    if (d.type === 'single' || d.type === 'multi') {
      const keep = d.opts.map((o, i) => [o.trim(), i]).filter(([o]) => o);
      if (keep.length < 2) return toast('至少需要兩個選項');
      const map = new Map(keep.map(([, i], ni) => [i, ni]));
      d.ans = d.ans.filter(i => map.has(i)).map(i => map.get(i)); d.opts = keep.map(([o]) => o);
      if (!d.ans.length) return toast('請標記正確答案');
      if (d.type === 'single' && d.ans.length > 1) d.ans = [d.ans[0]];
    }
    if (d.type === 'fill' && !d.ans.length) return toast('請輸入至少一個答案');
    d.exp = (d.exp || '').trim();
    const i = state.questions.findIndex(x => x.id === d.id);
    if (i >= 0) state.questions[i] = d; else state.questions.push(d);
    commit(); toast([I('check'), ' 已儲存']); onSaved && onSaved();
    m.close();
    if (again) editQuestion(null, d.deck, onSaved);
  }
}

// ================= 內建題庫 =================
async function openPacks(onDone) {
  const body = h('div', { class: 'packs' }, h('div', { class: 'empty small' }, I('loader'), ' 載入題庫中…'));
  openModal({ icon: 'sparkles', title: '內建題庫', wide: true, body, onClose: () => onDone && onDone() });
  let sources;
  try { sources = await loadAllSources(); } catch (e) { body.innerHTML = ''; body.append(h('div', { class: 'empty small' }, '載入內建題庫失敗：' + e.message)); return; }
  await new Promise(r => setTimeout(r, 30)); // 讓「載入中」先畫出來
  const groups = sources.map(m => ({ ...m, built: m.PACKS.map(buildPack) }));
  render();
  function add(list) {
    let n = 0;
    for (const b of list) if (!isLinked(state, b.p.id)) n += linkPack(state, b.p);
    commit(); sfx.claim(); toast([I('check'), ` 已加入 ${n.toLocaleString()} 題`]); render();
  }
  function btnFor(b, small) {
    return isLinked(state, b.p.id)
      ? h('span', { class: 'pack-done', title: '已加入' }, I('check'), h('span', { class: 'lbl' }, ' 已加入'))
      : h('button', { class: 'btn' + (small ? ' small' : ' primary'), title: '加入', onclick: () => add([b]) }, I('plus'), h('span', { class: 'lbl' }, ' 加入'));
  }
  function render() {
    body.innerHTML = '';
    for (const g of groups) {
      const total = g.built.reduce((a, b) => a + b.qs.length, 0);
      const missing = g.built.filter(b => !isLinked(state, b.p.id));
      const missN = missing.reduce((a, b) => a + b.qs.length, 0);
      const sec = h('section', { class: 'pack-sec' },
        h('div', { class: 'packs-head' },
          h('div', {}, h('h3', {}, I(g.SOURCE.icon || 'library'), ` ${g.SOURCE.title}`, h('span', { class: 'pack-count' }, `${total.toLocaleString()} 題`)),
            h('p', { class: 'muted small' }, g.SOURCE.note)),
          missN ? h('button', { class: 'btn primary', onclick: () => add(missing) }, I('plus'), ` 全部加入（${missN.toLocaleString()} 題）`)
            : h('span', { class: 'pack-done' }, I('circle-check'), ' 全部都已加入')));
      const levels = [...new Set(g.built.map(b => b.p.level).filter(Boolean))];
      if (levels.length) {
        // 分級題庫：一列一個 Level，兩種題型並排
        sec.append(h('div', { class: 'level-grid' }, levels.map(lv => {
          const row = g.built.filter(b => b.p.level === lv);
          const miss = row.filter(b => !isLinked(state, b.p.id));
          return h('div', { class: 'level-row' + (miss.length ? '' : ' done') },
            h('div', { class: 'level-name' }, h('b', {}, 'Level ' + lv), h('small', { class: 'muted' }, row[0].p.desc.split('。')[0])),
            ...row.map(b => h('div', { class: 'level-pack' },
              h('div', {}, h('span', {}, I(b.p.icon, '', 15), ' ' + b.p.name.split('：').pop()), h('small', { class: 'muted' }, `${b.qs.length.toLocaleString()} 題`)),
              btnFor(b, true))),
            miss.length > 1 ? h('button', { class: 'btn small ghost', onclick: () => add(miss) }, '兩種都加') : h('span'));
        })));
        const ex = g.built[0].qs[7];
        if (ex) sec.append(h('p', { class: 'pack-sample muted small' }, '例：', ex.q, '　', ex.opts.join(' / ')));
      } else {
        sec.append(h('div', { class: 'pack-list' }, g.built.map(b => {
          const n = b.qs.length, on = isLinked(state, b.p.id);
          return h('div', { class: 'pack-card' + (on ? ' done' : '') },
            h('div', { class: 'pack-ic' }, I(b.p.icon || 'library', '', 22)),
            h('div', { class: 'pack-info' },
              h('b', {}, b.p.name, h('span', { class: 'pack-count' }, `${n} 題`)),
              h('p', {}, b.p.desc),
              h('div', { class: 'pack-sample muted small' }, '例：', b.qs[Math.min(7, n - 1)].q.split('\n')[0])),
            btnFor(b));
        })));
      }
      body.append(sec);
    }
    body.append(h('p', { class: 'muted small' }, '加入後可在題庫管理裡編輯或刪除單題；刪除整個題庫就會移除。右上角的題庫選單可以只從某個題庫出題。內建題目不會占用存檔空間，換裝置登入也會自動帶過去。'));
  }
}

function openImport(deckHint, onDone) {
  let target = deckHint && deckHint !== 'all' ? deckHint : state.decks[0].id;
  const ta = h('textarea', { class: 'input mono', rows: 12, placeholder: FORMAT_EXAMPLE });
  const preview = h('div', { class: 'preview muted' }, '貼上題目後會即時顯示解析結果');
  let parsed = { questions: [], errors: [] };
  const upd = () => {
    parsed = parseBlocks(ta.value, target);
    preview.innerHTML = '';
    if (!ta.value.trim()) { preview.textContent = '貼上題目後會即時顯示解析結果'; return; }
    const cnt = {}; parsed.questions.forEach(q => cnt[q.type] = (cnt[q.type] || 0) + 1);
    preview.append(h('div', { class: 'ok-txt' }, I('circle-check'), ` 解析出 ${parsed.questions.length} 題　` + Object.entries(cnt).map(([t, n]) => `${TYPE_LABEL[t]} ${n}`).join('・')),
      ...parsed.errors.map(e => h('div', { class: 'err-txt' }, I('triangle-alert'), ' ' + e)));
  };
  ta.addEventListener('input', upd);
  const m = openModal({
    icon: 'upload', title: '批次匯入題目', wide: true,
    body: [
      h('div', { class: 'import-grid' },
        h('div', {},
          h('label', { class: 'field' }, h('span', {}, '匯入到題庫'),
            h('select', { class: 'input', onchange: async e => { if (e.target.value === '__new') { const n = await promptBox('新題庫名稱'); if (n) { const d = { id: 'd_' + uid(), name: n }; state.decks.push(d); commit(); target = d.id; e.target.prepend(h('option', { value: d.id, selected: true }, n)); e.target.value = d.id; } else e.target.value = target; } else target = e.target.value; upd(); } },
              state.decks.map(d => h('option', { value: d.id, selected: d.id === target }, d.name)), h('option', { value: '__new' }, '＋ 建立新題庫…'))),
          ta, preview),
        h('div', { class: 'import-help' },
          h('h4', {}, '格式說明'),
          h('ul', {},
            h('li', {}, '每題之間空一行'),
            h('li', {}, '選項用 A. B. C. 開頭，正確選項前加 ', h('code', {}, '*'), '（多個 * = 多選題）'),
            h('li', {}, '也可以寫 ', h('code', {}, '答案：B'), ' 或 ', h('code', {}, '答案：AC')),
            h('li', {}, '是非題：', h('code', {}, '答案：O'), ' / ', h('code', {}, '答案：X')),
            h('li', {}, '填空題：', h('code', {}, '答案：東京|Tokyo')),
            h('li', {}, h('code', {}, '解析：…'), ' 可選')),
          h('pre', { class: 'example' }, FORMAT_EXAMPLE),
          h('div', { class: 'row wrap' },
            h('button', { class: 'btn small', onclick: async () => { await copyText(AI_PROMPT); toast('已複製 AI 出題提示詞，貼到 ChatGPT / Claude 並附上你的教材即可'); } }, I('bot'), ' 複製 AI 出題提示詞'),
            h('button', { class: 'btn small', onclick: async () => { const t = await pickFile('.txt,.md,.json'); if (t == null) return; if (/^\s*[[{]/.test(t)) { importJSON(t); m.close(); onDone && onDone(); } else { ta.value = t; upd(); } } }, I('folder-open'), ' 從檔案讀取')))),
      h('div', { class: 'row end' },
        h('button', { class: 'btn', onclick: () => m.close() }, '取消'),
        h('button', {
          class: 'btn primary', onclick: () => {
            if (!parsed.questions.length) return toast('沒有可匯入的題目');
            parsed.questions.forEach(q => q.deck = target);
            state.questions.push(...parsed.questions); commit();
            toast(`已匯入 ${parsed.questions.length} 題到「${deckName(target)}」`); m.close(); onDone && onDone();
          },
        }, '匯入')),
    ],
  });
}
function importJSON(text) {
  try {
    const data = JSON.parse(text);
    const qs = Array.isArray(data) ? data : data.questions;
    if (!Array.isArray(qs)) throw new Error('找不到 questions 陣列');
    for (const d of data.decks || []) if (!state.decks.some(x => x.id === d.id)) state.decks.push({ id: d.id, name: d.name });
    const have = new Set(allQuestions(state).map(q => q.id)); let n = 0;
    for (const q of qs) {
      if (!q || !q.q || !TYPE_LABEL[q.type] || !Array.isArray(q.ans)) continue;
      if (have.has(q.id)) continue;
      if (!state.decks.some(d => d.id === q.deck)) q.deck = state.decks[0].id;
      q.id = q.id || 'q_' + uid(); state.questions.push(q); n++;
    }
    commit(); toast(`已匯入 ${n} 題（略過重複題目）`);
  } catch (e) { toast('匯入失敗：' + e.message, 4000); }
}
function openExport(deck) {
  const qs = deckPool(state, deck);
  const decks = deck === 'all' ? state.decks : state.decks.filter(d => d.id === deck);
  const name = deckName(deck).replace(/[\\/:*?"<>|]/g, '_');
  openModal({
    icon: 'download', title: '匯出題目', cls: 'small',
    body: [h('p', {}, `「${deckName(deck)}」共 ${qs.length} 題`),
      h('div', { class: 'col' },
        h('button', { class: 'btn', onclick: () => download(`${name}.json`, JSON.stringify({ app: 'quiz-island', decks, questions: qs }, null, 1)) }, I('save'), ' 下載 JSON（可完整匯回）'),
        h('button', { class: 'btn', onclick: () => download(`${name}.txt`, toBlocks(qs), 'text/plain') }, I('file-text'), ' 下載文字格式（可編輯後再匯入）'),
        h('button', { class: 'btn', onclick: async () => { await copyText(toBlocks(qs)); toast('已複製到剪貼簿'); } }, I('clipboard-copy'), ' 複製文字格式'))],
  });
}

// ================= 錯題本 =================
function openWrongBook() {
  const body = h('div');
  const m = openModal({ icon: 'book-x', title: '錯題本', body, wide: true });
  render();
  function render() {
    body.innerHTML = '';
    const qs = allQuestions(state).filter(q => isWrongBook(state, q)).sort((a, b) => (state.prog[b.id].w - state.prog[b.id].c) - (state.prog[a.id].w - state.prog[a.id].c));
    if (!qs.length) { body.append(h('div', { class: 'empty' }, h('div', { class: 'big-icon' }, I('sparkles', '', 56)), h('p', {}, '目前沒有錯題！答錯的題目會自動收進來，連續答對 3 次就會畢業。'))); return; }
    body.append(
      h('div', { class: 'row between' }, h('p', { class: 'muted' }, `共 ${qs.length} 題。同一題連續答對 3 次就會離開錯題本。`),
        h('button', { class: 'btn primary', onclick: () => { m.close(); runQuiz({ purpose: 'practice', deck: 'all', mode: 'wrong', count: Math.min(10, qs.length) }); } }, I('book-x'), ' 練習錯題')),
      h('div', { class: 'q-list' }, qs.map(q => {
        const p = state.prog[q.id];
        return h('div', { class: 'q-row' },
          h('span', { class: 'badge t-' + q.type }, TYPE_LABEL[q.type]),
          h('div', { class: 'q-row-text' }, h('div', { class: 'qt' }, q.q), h('div', { class: 'muted small' }, '答案：' + answerText(q)), q.exp ? h('div', { class: 'muted small' }, I('lightbulb'), ' ' + q.exp) : null),
          h('span', { class: 'acc' }, `錯 ${p.w}`, h('br'), `對 ${p.c}`),
          h('button', { class: 'icon', title: '標記為已熟練', onclick: () => { p.box = 5; p.due = Date.now() + 16 * 864e5; commit(); render(); } }, I('check')));
      })));
  }
}

// ================= 統計 =================
function openStats() {
  const vals = Object.values(state.prog);
  const tc = vals.reduce((a, p) => a + p.c, 0), tw = vals.reduce((a, p) => a + p.w, 0);
  const mastered = vals.filter(p => p.box >= 4).length;
  const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); const k = todayKey(d); return { k, label: `${d.getMonth() + 1}/${d.getDate()}`, ...(state.daily[k] || { c: 0, w: 0 }) }; });
  const max = Math.max(5, ...days.map(d => d.c + d.w));
  let streakDays = 0; for (let i = days.length - 1; i >= 0; i--) { if (days[i].c + days[i].w) streakDays++; else if (i !== days.length - 1) break; }
  const card = (ic, label, val) => h('div', { class: 'stat-card' }, h('div', { class: 'sc-ic' }, I(ic)), h('div', { class: 'sc-val' }, val), h('div', { class: 'sc-label' }, label));
  openModal({
    icon: 'chart-column', title: '學習統計', wide: true,
    body: [
      h('div', { class: 'stat-grid' },
        card('notebook-pen', '總作答', (tc + tw).toLocaleString()),
        card('target', '正確率', tc + tw ? Math.round(tc / (tc + tw) * 100) + '%' : '—'),
        card('flame', '最高連對', state.player.best),
        card('calendar-days', '連續學習天數', streakDays),
        card('star', '已熟練題數', `${mastered} / ${deckCount('all')}`),
        card('hexagon', '開拓土地', Object.keys(state.tiles).length)),
      h('h3', {}, '近 14 天作答'),
      h('div', { class: 'chart' }, days.map(d => h('div', { class: 'col-bar', title: `${d.label}：答對 ${d.c}、答錯 ${d.w}` },
        h('div', { class: 'stack' }, h('i', { class: 'w', style: { height: d.w / max * 100 + '%' } }), h('i', { class: 'c', style: { height: d.c / max * 100 + '%' } })),
        h('small', {}, d.label)))),
      h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'c' }), '答對'), h('span', {}, h('i', { class: 'w' }), '答錯')),
      h('h3', {}, '各題庫表現'),
      h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, '題庫'), h('th', {}, '題數'), h('th', {}, '作答'), h('th', {}, '正確率'), h('th', {}, '熟練')),
        state.decks.map(d => {
          const qs = deckPool(state, d.id); let c = 0, w = 0, ms = 0;
          qs.forEach(q => { const p = state.prog[q.id]; if (p) { c += p.c; w += p.w; if (p.box >= 4) ms++; } });
          return h('tr', {}, h('td', {}, d.name), h('td', {}, qs.length), h('td', {}, c + w), h('td', {}, c + w ? Math.round(c / (c + w) * 100) + '%' : '—'),
            h('td', {}, h('div', { class: 'mini-bar' }, h('i', { style: { width: qs.length ? ms / qs.length * 100 + '%' : 0 } }))));
        })),
    ],
  });
}

// ================= 個人資料 =================
function openProfile() {
  const p = state.player;
  const name = h('input', { class: 'input', value: p.name, maxlength: 16 });
  const island = h('input', { class: 'input', value: p.island, maxlength: 20 });
  let av = p.avatar, color = p.color | 0;
  const preview = h('div', { class: 'av-preview' });
  const upd = () => { preview.innerHTML = ''; preview.append(avatarEl(av, color, 40)); };
  const grid = h('div', { class: 'avatar-grid' }, AVATARS.map(a => h('button', {
    class: 'av' + (a === av ? ' on' : ''), title: a,
    onclick: e => { av = a; grid.querySelectorAll('.av').forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); upd(); },
  }, I(a, '', 24))));
  const colors = h('div', { class: 'color-row' }, AVATAR_COLORS.map((c, i) => h('button', {
    class: 'swatch' + (i === color ? ' on' : ''), style: { background: c },
    onclick: e => { color = i; colors.querySelectorAll('.swatch').forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); upd(); },
  })));
  upd();
  const m = openModal({
    icon: 'user', title: '個人資料', cls: 'small',
    body: [h('div', { class: 'row' }, preview, h('div', { class: 'grow' }, h('label', { class: 'field' }, h('span', {}, '島主名稱'), name))),
      h('label', { class: 'field' }, h('span', {}, '島嶼名稱'), island),
      h('div', { class: 'field' }, h('span', {}, '頭像'), grid),
      h('div', { class: 'field' }, h('span', {}, '顏色'), colors),
      h('div', { class: 'row end' }, h('button', { class: 'btn primary', onclick: () => { p.name = name.value.trim() || '島主'; p.island = island.value.trim() || '我的知識島'; p.avatar = av; p.color = color; commit(); m.close(); } }, '儲存'))],
  });
}

// ================= 帳號、雲端同步 =================
let cloudStatus = '未設定 Firebase（單機模式）';
const cloudListeners = new Set();
function setCloudStatus(s) { cloudStatus = s; cloudListeners.forEach(f => f()); renderHUD(); }
let pushTimer = null, applyingRemote = false, firstAuth = true;

function publicProfile() {
  const p = state.player;
  return {
    name: p.name, island: p.island, avatar: p.avatar, color: p.color | 0,
    lv: levelInfo(p.exp).lv, exp: p.exp, prosperity: prosperity(state.tiles),
    tileCount: Object.keys(state.tiles).length, tiles: cloud.encodeTiles(state.tiles),
    qCount: deckCount('all'),
  };
}
async function publish() {
  if (!cloud.user) return;
  if (state.settings.public) await cloud.publishIsland(publicProfile());
  else await cloud.unpublishIsland().catch(() => {});
}

async function initCloud() {
  const cfg = cloud.loadConfig(); if (!cfg) return;
  setCloudStatus('連線中…');
  try { await cloud.connect(cfg, onCloudUser); }
  catch (e) { console.error(e); setCloudStatus('Firebase 載入失敗：' + e.message); toast('Firebase 連線失敗，先以單機模式遊玩', 4000); }
}
async function onCloudUser(u) {
  if (!u) {
    social.exitVisit();
    setCloudStatus('已連線，尚未登入');
    if (firstAuth && !social.isGuest()) social.showLogin();
    firstAuth = false;
    return;
  }
  firstAuth = false;
  social.hideLogin();
  setCloudStatus('同步中…');
  try {
    const meta = await cloud.pullMeta();
    let loaded = false;
    if (meta && meta.updatedAt > (state.updatedAt || 0)) {
      const fresh = !state.updatedAt;
      const ok = fresh || await confirmBox(`雲端存檔比這台裝置新（${new Date(meta.updatedAt).toLocaleString()}）。\n要載入雲端存檔嗎？\n\n選「用本機覆蓋」會改用這台裝置的資料覆蓋雲端。`, { ok: '載入雲端', cancel: '用本機覆蓋' });
      if (ok) {
        const remote = await cloud.pull(meta);
        applyingRemote = true; replaceState(remote); applyingRemote = false;
        closePanel(); select(null); world.fit(); toast([I('cloud-download'), ' 已載入雲端存檔']);
        loaded = true;
      }
    }
    if (!loaded && state.player.name === '島主' && u.displayName) { state.player.name = u.displayName.slice(0, 16); commit(); }
    if (!loaded) await cloud.push(state);
    await publish();
    setCloudStatus('已同步（' + (u.email || u.uid) + '）');
  } catch (e) { console.error(e); setCloudStatus('同步失敗：' + e.message); }
  social.onLogin();
}
function schedulePush() {
  if (applyingRemote || !cloud.user) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(async () => {
    try { await cloud.push(state); await publish(); setCloudStatus('已同步（' + (cloud.user.email || cloud.user.uid) + '）' + new Date().toLocaleTimeString()); }
    catch (e) { setCloudStatus('上傳失敗：' + e.message); }
  }, 3000);
}

function openSettings() {
  const s = state.settings;
  const toggle = (label, keyName, after) => h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: !!s[keyName], onchange: e => { s[keyName] = e.target.checked; commit(); after && after(); } }), h('span', {}, label));
  const account = h('div', { class: 'account-box' });
  const refresh = () => {
    account.innerHTML = '';
    const cfg = cloud.loadConfig();
    if (!cfg) {
      account.append(h('p', { class: 'muted small' }, '目前是單機模式。設定 Firebase 後就能用 Google 或 Email 登入、跨裝置同步、參觀別人的島。最簡單的方式是把設定填進 js/firebase-config.js；也可以把設定貼在這裡（只存在這個瀏覽器）。'));
      const ta = h('textarea', { class: 'input mono', rows: 6, placeholder: 'const firebaseConfig = {\n  apiKey: "...",\n  authDomain: "...",\n  projectId: "...",\n  ...\n};' });
      account.append(ta, h('div', { class: 'row wrap' }, h('button', {
        class: 'btn small primary', onclick: async () => {
          try { cloud.saveConfig(cloud.parseConfig(ta.value)); social.clearGuest(); await initCloud(); refresh(); }
          catch (e) { toast('設定格式錯誤：' + e.message, 4000); }
        },
      }, I('link'), ' 儲存並連線')));
      return;
    }
    if (cloud.user) {
      account.append(
        h('div', { class: 'acct-row' }, avatarEl(state.player.avatar, state.player.color, 20),
          h('div', { class: 'grow' }, h('b', {}, state.player.name), h('div', { class: 'muted small' }, cloud.user.email || '已登入'))),
        toggle('公開我的島嶼（讓其他玩家可以參觀、按讚、送禮、留言）', 'public', () => publish().catch(e => toast(e.message))),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn small', onclick: async () => { try { await cloud.push(state); await publish(); setCloudStatus('已手動上傳 ' + new Date().toLocaleTimeString()); } catch (e) { toast(e.message); } } }, I('cloud-upload'), ' 立即上傳'),
          h('button', { class: 'btn small', onclick: async () => { if (!await confirmBox('用雲端存檔覆蓋這台裝置的資料？')) return; const r = await cloud.pull(); if (!r) return toast('雲端沒有存檔'); applyingRemote = true; replaceState(r); applyingRemote = false; closePanel(); world.fit(); toast('已載入雲端存檔'); } }, I('cloud-download'), ' 從雲端載入'),
          h('button', { class: 'btn small', onclick: () => { copyText(social.shareLink(cloud.user.uid)); toast('已複製你的島嶼連結'); } }, I('share-2'), ' 分享我的島'),
          h('button', { class: 'btn small danger-ghost', onclick: async () => { await cloud.signOut(); refresh(); } }, I('log-out'), ' 登出')));
    } else {
      account.append(h('p', { class: 'muted small' }, '登入後可以跨裝置同步，並和其他玩家互動。'),
        h('button', { class: 'btn primary', disabled: !cloud.isReady(), onclick: () => { social.clearGuest(); social.showLogin(); } }, I('log-in'), ' 登入／註冊'));
    }
    account.append(h('div', { class: 'cloud-status' }, I('cloud'), ' ', cloudStatus));
    if (!cloud.configFromFile()) account.append(h('button', { class: 'link-btn small', onclick: () => { cloud.saveConfig(null); toast('已移除 Firebase 設定，重新整理後生效'); } }, '移除這個瀏覽器的 Firebase 設定'));
  };
  cloudListeners.add(refresh);
  const m = openModal({
    icon: 'settings', title: '設定', onClose: () => cloudListeners.delete(refresh),
    body: [
      h('h3', {}, I('user'), ' 帳號與雲端'), account,
      h('h3', {}, I('volume-2'), ' 遊戲'),
      toggle('選項隨機排列', 'shuffle'), toggle('音效', 'sound'),
      h('h3', {}, I('save'), ' 存檔備份'),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn small', onclick: () => download(`quiz-island-backup-${todayKey()}.json`, JSON.stringify(state)) }, I('download'), ' 匯出完整存檔'),
        h('button', { class: 'btn small', onclick: async () => { const t = await pickFile('.json'); if (!t) return; try { const d = JSON.parse(t); if (!d.tiles || !d.questions) throw new Error('不是知識島存檔'); if (!await confirmBox('用這個存檔覆蓋目前進度？')) return; d.updatedAt = Date.now(); replaceState(d); closePanel(); world.fit(); toast('已還原存檔'); schedulePush(); } catch (e) { toast('讀取失敗：' + e.message); } } }, I('folder-open'), ' 還原存檔')),
      devMode() ? h('h3', {}, I('bot'), ' 測試工具') : null,
      devMode() ? h('div', { class: 'dev-tools' },
        h('p', { class: 'muted small' }, '只有網址加上 ?dev=1 才會出現，改動會照常存檔並同步到雲端。'),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn small', onclick: () => devGive({ coins: 1000 }) }, I('coins'), ' +1000 金幣'),
          h('button', { class: 'btn small', onclick: () => devGive({ coins: 10000 }) }, I('coins'), ' +10000 金幣'),
          h('button', { class: 'btn small', onclick: () => devGive({ level: 1 }) }, I('star'), ' 升一級'),
          h('button', { class: 'btn small', onclick: () => devGive({ food: 10 }) }, I('shopping-basket'), ' 每種食物 +10'),
          h('button', { class: 'btn small', onclick: () => devGive({ ripen: true }) }, I('wheat'), ' 作物立即成熟'),
          h('button', { class: 'btn small', onclick: () => devGive({ produce: true }) }, I('hand-coins'), ' 動物產出 10 小時'))) : null,
      h('h3', {}, I('triangle-alert'), ' 危險區'),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn small danger-ghost', onclick: async () => { if (await confirmBox('重置島嶼、金幣與等級？\n（題庫與作答紀錄會保留）', { danger: true, ok: '重置島嶼' })) { resetState(true); state.updatedAt = Date.now(); commit(); closePanel(); select(null); world.fit(); m.close(); } } }, I('rotate-ccw'), ' 重置島嶼'),
        h('button', { class: 'btn small danger-ghost', onclick: async () => { if (await confirmBox('刪除所有資料（包含題庫）並重新開始？此動作無法復原。', { danger: true, ok: '全部刪除' })) { resetState(false); state.updatedAt = Date.now(); commit(); closePanel(); select(null); world.fit(); m.close(); } } }, I('trash-2'), ' 全部重置')),
      h('p', { class: 'muted small center' }, '知識島 Quiz Island・圖示來自 Lucide（ISC）'),
    ],
  });
  refresh();
}

const devMode = () => new URLSearchParams(location.search).has('dev') || localStorage.getItem('quiz-island-dev') === '1';
function devGive({ coins = 0, level = 0, food = 0, ripen = false, produce = false }) {
  const p = state.player;
  if (coins) p.coins += coins;
  if (level) { const L = levelInfo(p.exp); p.exp += L.need - L.cur; }
  if (food) for (const id in CROPS) state.inv[id] = (state.inv[id] || 0) + food;
  for (const k in state.tiles) {
    const t = state.tiles[k];
    if (ripen && t.c) t.c.t0 = Date.now() - CROPS[t.c.id].min * 60e3 - 1000;
    if (produce && t.a) { t.a.full = 100; t.a.t = Date.now() - 10 * 36e5; }
  }
  commit(); sfx.claim();
  toast([I('bot'), ' 測試工具：已套用']);
}

// ================= 啟動 =================
social.init({ world, renderHUD, closePanel, select, pickFood });
onChange((s, info) => { renderHUD(); updateFarmBadge(); if (info?.replaced) { select(null); ensurePacks(); } schedulePush(); });
renderHUD(); renderDock(); renderFarmBar(); updateFarmBadge(); initCloud(); ensurePacks();
document.addEventListener('keydown', e => {
  if (modalOpen() || e.target.matches('input,textarea,select') || !$('#login-screen').classList.contains('hidden')) return;
  const key = e.key.toLowerCase();
  if (!social.visiting() && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (key === 'e') quickExpand();
    if (key === 'h') harvestAll();
    if (key === 'p') openPlantPicker();
    if (key === 'c') collectAll();
    if (key === 'f') feedHungry();
  }
  if (e.key === 'Escape') { closePanel(); select(null); }
});
window.__quizIsland = { state: () => state, world, social };
