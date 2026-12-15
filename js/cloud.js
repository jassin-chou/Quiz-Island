// cloud.js — 選用的 Firebase 雲端同步（Google 登入 + Firestore）
// 只有在「設定 → 雲端同步」貼上 Firebase 設定後才會載入 SDK。
const V = '10.12.2';
const BASE = `https://www.gstatic.com/firebasejs/${V}`;
const CFG_KEY = 'quiz-island-firebase-config';
const CHUNK = 250000; // 每份字元數，確保單一文件 < 1MB

let F = null;
export let user = null;

export function loadConfig() {
  try { return JSON.parse(localStorage.getItem(CFG_KEY)); } catch { return null; }
}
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

export async function signIn() {
  const provider = new F.A.GoogleAuthProvider();
  try { await F.A.signInWithPopup(F.auth, provider); }
  catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) await F.A.signInWithRedirect(F.auth, provider);
    else throw e;
  }
}
export async function signOut() { if (F) await F.A.signOut(F.auth); }

function split(str) {
  const out = []; let i = 0;
  while (i < str.length) {
    let j = Math.min(str.length, i + CHUNK);
    const c = str.charCodeAt(j - 1);
    if (j < str.length && c >= 0xD800 && c <= 0xDBFF) j--; // 不切斷 emoji
    out.push(str.slice(i, j)); i = j;
  }
  return out.length ? out : [''];
}

// 資料結構：quizIsland/{uid} = { updatedAt, n }；quizIsland/{uid}/chunks/{i} = { s }
export async function push(state) {
  if (!F || !user) return;
  const { S, db } = F;
  const parts = split(JSON.stringify(state));
  const batch = S.writeBatch(db);
  batch.set(S.doc(db, 'quizIsland', user.uid), { updatedAt: state.updatedAt || Date.now(), n: parts.length, savedAt: S.serverTimestamp() });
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
