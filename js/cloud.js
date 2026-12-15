// cloud.js — Firebase：登入（Google / Email）、私人存檔同步、公開島嶼與社交互動
import { FIREBASE_CONFIG } from './firebase-config.js';
import { animalView, cropStage } from './farm.js';

const V = '10.12.2';
const BASE = `https://www.gstatic.com/firebasejs/${V}`;
const CFG_KEY = 'quiz-island-firebase-config';
const CHUNK = 250000; // 每份字元數，確保單一文件 < 1MB

let F = null;
export let user = null;

// ---------- 設定 ----------
export function loadConfig() {
  if (FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId) return FIREBASE_CONFIG;
  try { return JSON.parse(localStorage.getItem(CFG_KEY)); } catch { return null; }
}
export const configFromFile = () => !!(FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey);
export function saveConfig(cfg) {
  if (cfg) localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); else localStorage.removeItem(CFG_KEY);
}
// 接受 Firebase 主控台給的 `const firebaseConfig = { apiKey: "...", ... };` 或 JSON
export function parseConfig(text) {
  const m = String(text).match(/\{[\s\S]*\}/);
  if (!m) throw new Error('找不到 { ... } 設定內容');
  const json = m[0]
    .replace(/(^|[^:"'])\/\/.*$/gm, '$1')
    .replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":')
    .replace(/'/g, '"')
    .replace(/,\s*}/g, '}');
  const cfg = JSON.parse(json);
  if (!cfg.apiKey || !cfg.projectId) throw new Error('設定缺少 apiKey 或 projectId');
  return cfg;
}

export const isReady = () => !!F;

export async function connect(config, onUser) {
  if (F) return F;
  const [appM, A, S] = await Promise.all([
    import(`${BASE}/firebase-app.js`), import(`${BASE}/firebase-auth.js`), import(`${BASE}/firebase-firestore.js`),
  ]);
  const app = appM.initializeApp(config);
  F = { app, auth: A.getAuth(app), db: S.getFirestore(app), A, S };
  A.onAuthStateChanged(F.auth, u => { user = u; onUser && onUser(u); });
  return F;
}

// ---------- 登入 ----------
const AUTH_ERR = {
  'auth/invalid-email': 'Email 格式不正確',
  'auth/missing-password': '請輸入密碼',
  'auth/weak-password': '密碼至少需要 6 個字元',
  'auth/email-already-in-use': '這個 Email 已經註冊過了，請直接登入',
  'auth/invalid-credential': 'Email 或密碼錯誤',
  'auth/wrong-password': 'Email 或密碼錯誤',
  'auth/user-not-found': '找不到這個帳號，請先註冊',
  'auth/too-many-requests': '嘗試太多次了，請稍後再試',
  'auth/popup-closed-by-user': '登入視窗被關閉了',
  'auth/cancelled-popup-request': '登入視窗被關閉了',
  'auth/unauthorized-domain': '這個網域尚未加入 Firebase 的「授權網域」',
  'auth/operation-not-allowed': '這種登入方式尚未在 Firebase 啟用',
  'auth/network-request-failed': '網路連線失敗',
};
export const authMessage = e => AUTH_ERR[e?.code] || e?.message || String(e);

export async function signInGoogle() {
  const provider = new F.A.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try { await F.A.signInWithPopup(F.auth, provider); }
  catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) await F.A.signInWithRedirect(F.auth, provider);
    else throw e;
  }
}
export async function signInEmail(email, pw) { await F.A.signInWithEmailAndPassword(F.auth, email, pw); }
export async function signUpEmail(email, pw, name) {
  const cred = await F.A.createUserWithEmailAndPassword(F.auth, email, pw);
  if (name) await F.A.updateProfile(cred.user, { displayName: name });
}
export async function resetPassword(email) { await F.A.sendPasswordResetEmail(F.auth, email); }
export async function signOut() { if (F) await F.A.signOut(F.auth); }

// ---------- 私人存檔：quizIsland/{uid} + chunks ----------
function split(str) {
  const out = []; let i = 0;
  while (i < str.length) {
    let j = Math.min(str.length, i + CHUNK);
    const c = str.charCodeAt(j - 1);
    if (j < str.length && c >= 0xD800 && c <= 0xDBFF) j--; // 不切斷 emoji / 罕用字
    out.push(str.slice(i, j)); i = j;
  }
  return out.length ? out : [''];
}
export async function push(state) {
  if (!F || !user) return;
  const { S, db } = F;
  const parts = split(JSON.stringify(state));
  const batch = S.writeBatch(db);
  batch.set(S.doc(db, 'quizIsland', user.uid), { updatedAt: state.updatedAt || Date.now(), n: parts.length });
  parts.forEach((s, i) => batch.set(S.doc(db, 'quizIsland', user.uid, 'chunks', String(i)), { s }));
  await batch.commit();
}
export async function pullMeta() {
  const snap = await F.S.getDoc(F.S.doc(F.db, 'quizIsland', user.uid));
  return snap.exists() ? snap.data() : null;
}
export async function pull(meta) {
  meta = meta || await pullMeta();
  if (!meta) return null;
  const snaps = await Promise.all(Array.from({ length: meta.n }, (_, i) => F.S.getDoc(F.S.doc(F.db, 'quizIsland', user.uid, 'chunks', String(i)))));
  return JSON.parse(snaps.map(s => s.data().s).join(''));
}

// ---------- 公開島嶼：islands/{uid} ----------
// 每塊地：q,r,地形,物件,動物,飽足度,作物,成長階段
export function encodeTiles(tiles, now = Date.now()) {
  return Object.entries(tiles).map(([k, t]) => {
    const a = t.a ? [t.a.id, Math.round(animalView(t.a, now).full)] : ['', ''];
    const c = t.c ? [t.c.id, cropStage(t.c, now)] : ['', ''];
    return [k, t.t, t.o || '', ...a, ...c].join(',');
  }).join(';');
}
export function decodeTiles(str, at = Date.now()) {
  const tiles = {};
  for (const part of String(str || '').split(';')) {
    const [q, r, t, o, a, full, c, stage] = part.split(',');
    if (!t) continue;
    const tile = { t, o: o || null };
    if (a) tile.a = { id: a, full: +full || 0, t: at, love: 0, prod: 0 };
    if (c) tile.c = { id: c, stage: +stage || 0 };
    tiles[q + ',' + r] = tile;
  }
  return tiles;
}
const isl = uid => F.S.doc(F.db, 'islands', uid);
const sub = (uid, name) => F.S.collection(F.db, 'islands', uid, name);
const data = snap => ({ id: snap.id, ...snap.data() });

export async function publishIsland(profile) {
  if (!F || !user) return;
  await F.S.setDoc(isl(user.uid), { ...profile, uid: user.uid, updatedAt: Date.now() });
}
export async function unpublishIsland() {
  if (!F || !user) return;
  await F.S.deleteDoc(isl(user.uid));
}
export async function getIsland(uid) {
  const snap = await F.S.getDoc(isl(uid));
  return snap.exists() ? data(snap) : null;
}
export async function listIslands(order = 'prosperity', n = 30) {
  const { S } = F;
  const snap = await S.getDocs(S.query(S.collection(F.db, 'islands'), S.orderBy(order, 'desc'), S.limit(n)));
  return snap.docs.map(data);
}

// 按讚：islands/{owner}/likes/{me}
export async function likeCount(uid) {
  const snap = await F.S.getCountFromServer(sub(uid, 'likes'));
  return snap.data().count;
}
export async function hasLiked(uid) {
  return (await F.S.getDoc(F.S.doc(F.db, 'islands', uid, 'likes', user.uid))).exists();
}
export async function setLike(uid, me, on) {
  const ref = F.S.doc(F.db, 'islands', uid, 'likes', user.uid);
  if (on) await F.S.setDoc(ref, { from: user.uid, name: me.name, at: Date.now() });
  else await F.S.deleteDoc(ref);
}

// 拜訪紀錄：islands/{owner}/visits/{me}（只有島主看得到）
export async function recordVisit(uid, me) {
  if (uid === user.uid) return;
  await F.S.setDoc(F.S.doc(F.db, 'islands', uid, 'visits', user.uid), { from: user.uid, name: me.name, avatar: me.avatar, color: me.color, at: Date.now() });
}
export async function listVisits(n = 20) {
  const { S } = F;
  const snap = await S.getDocs(S.query(sub(user.uid, 'visits'), S.orderBy('at', 'desc'), S.limit(n)));
  return snap.docs.map(data);
}

// 留言板：islands/{owner}/messages/{auto}
export async function listMessages(uid, n = 40) {
  const { S } = F;
  const snap = await S.getDocs(S.query(sub(uid, 'messages'), S.orderBy('at', 'desc'), S.limit(n)));
  return snap.docs.map(data);
}
export async function postMessage(uid, me, text) {
  await F.S.addDoc(sub(uid, 'messages'), { from: user.uid, name: me.name, avatar: me.avatar, color: me.color, text: text.slice(0, 200), at: Date.now() });
}
export async function deleteMessage(uid, id) { await F.S.deleteDoc(F.S.doc(F.db, 'islands', uid, 'messages', id)); }

// 送禮：islands/{owner}/gifts/{me}_{YYYYMMDD}，每人每天一份，島主領取時把 claimed 設成 true
export const GIFT_AMOUNT = 20;
const ymd = (d = new Date()) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
export async function giftedToday(uid) {
  return (await F.S.getDoc(F.S.doc(F.db, 'islands', uid, 'gifts', `${user.uid}_${ymd()}`))).exists();
}
export async function sendGift(uid, me) {
  await F.S.setDoc(F.S.doc(F.db, 'islands', uid, 'gifts', `${user.uid}_${ymd()}`),
    { from: user.uid, name: me.name, avatar: me.avatar, color: me.color, amount: GIFT_AMOUNT, claimed: false, at: Date.now() });
}
export async function listUnclaimedGifts() {
  const { S } = F;
  const snap = await S.getDocs(S.query(sub(user.uid, 'gifts'), S.where('claimed', '==', false)));
  return snap.docs.map(data);
}
export async function claimGift(id) {
  await F.S.updateDoc(F.S.doc(F.db, 'islands', user.uid, 'gifts', id), { claimed: true });
}

// 餵別人的動物：islands/{owner}/feeds/{me}_{地塊}_{YYYYMMDD}，每隻動物每人每天一次，島主上線時套用
const feedId = k => `${user.uid}_${k}_${ymd()}`;
export async function fedToday(uid, k) {
  return (await F.S.getDoc(F.S.doc(F.db, 'islands', uid, 'feeds', feedId(k)))).exists();
}
export async function feedAnimal(uid, k, animal, food, me) {
  await F.S.setDoc(F.S.doc(F.db, 'islands', uid, 'feeds', feedId(k)),
    { from: user.uid, name: me.name, avatar: me.avatar, color: me.color, tile: k, animal, food, claimed: false, at: Date.now() });
}
export async function listUnclaimedFeeds() {
  const { S } = F;
  const snap = await S.getDocs(S.query(sub(user.uid, 'feeds'), S.where('claimed', '==', false)));
  return snap.docs.map(data);
}
export async function claimFeed(id) {
  await F.S.updateDoc(F.S.doc(F.db, 'islands', user.uid, 'feeds', id), { claimed: true });
}
export async function listFeeds(n = 10) {
  const { S } = F;
  const snap = await S.getDocs(S.query(sub(user.uid, 'feeds'), S.orderBy('at', 'desc'), S.limit(n)));
  return snap.docs.map(data);
}
