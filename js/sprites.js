// sprites.js — 所有地形與建物都用程式繪製（不需要任何圖片素材）
// 座標系：以六角格「頂面中心」為原點，半徑 100 單位，y 向下。
export const SY = 0.72;        // 頂面垂直壓縮（模擬俯視角）
export const DEPTH = 24;       // 地塊側面厚度
export const HEX_R = 100;      // 世界座標中的六角格半徑
export const TOP_R = 95;       // 實際畫出的半徑（留一點縫隙）
export const SPRITE = { w: 240, h: 340, ox: 120, oy: 228 };
const SQ3 = Math.sqrt(3);

export function rng(seed) {
  let s = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) | 0;
  if (!s) s = 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1000003) / 1000003; };
}

export function shade(col, amt) {
  const n = parseInt(col.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = amt < 0 ? v => v * (1 + amt) : v => v + (255 - v) * amt;
  return `rgb(${Math.round(f(r))},${Math.round(f(g))},${Math.round(f(b))})`;
}

export function corner(i, R = TOP_R) {
  const a = (60 * i + 30) * Math.PI / 180;
  return [R * Math.cos(a), R * Math.sin(a) * SY];
}
export function hexPath(ctx, R = TOP_R, cx = 0, cy = 0, newPath = true) {
  if (newPath) ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const [x, y] = corner(i, R);
    if (i) ctx.lineTo(cx + x, cy + y); else ctx.moveTo(cx + x, cy + y);
  }
  ctx.closePath();
}

// ---------- 小工具 ----------
function poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); }
function fs(ctx, fill, stroke, lw = 2.5) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
}
function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
function ell(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }
function rect(ctx, x, y, w, h) { ctx.beginPath(); ctx.rect(x, y, w, h); }
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function shadow(ctx, rx, ry = rx * 0.36, x = 0, y = 2) { ell(ctx, x, y, rx, ry); ctx.fillStyle = 'rgba(25,45,20,.22)'; ctx.fill(); }
function blob(ctx, circles, color, outline, lw = 3) {
  ctx.fillStyle = outline;
  for (const [x, y, r] of circles) { circ(ctx, x, y, r + lw); ctx.fill(); }
  for (const [x, y, r] of circles) {
    const g = ctx.createRadialGradient(x - r * .35, y - r * .45, r * .1, x, y, r * 1.05);
    g.addColorStop(0, shade(color, .35)); g.addColorStop(.55, color); g.addColorStop(1, shade(color, -.2));
    circ(ctx, x, y, r); ctx.fillStyle = g; ctx.fill();
  }
}
function star(ctx, x, y, R, r, n = 5, sy = 1, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const rr = i % 2 ? r : R, a = rot + i * Math.PI / n;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * sy);
  }
  ctx.closePath();
}
function vgrad(ctx, y0, y1, c0, c1) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; }
function hgrad(ctx, x0, x1, stops) { const g = ctx.createLinearGradient(x0, 0, x1, 0); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; }

// 在頂面內的隨機點 / 格狀點
function inHex(x, y, R) { return Math.abs(x) <= R * SQ3 / 2 && Math.abs(y) <= R - Math.abs(x) / SQ3; }
function scatter(rnd, n, inset = .78) {
  const R = TOP_R * inset, pts = [];
  for (let t = 0; pts.length < n && t < n * 40; t++) {
    const x = (rnd() * 2 - 1) * R, y = (rnd() * 2 - 1) * R;
    if (inHex(x, y, R)) pts.push([x, y * SY]);
  }
  return pts.sort((a, b) => a[1] - b[1]);
}
function grid(rnd, sp, inset = .8, jit = .35) {
  const R = TOP_R * inset, pts = [], dy = sp * .8;
  for (let row = Math.floor(-R / dy); row * dy <= R; row++) {
    for (let x = -R; x <= R; x += sp) {
      const xx = x + (row & 1 ? sp / 2 : 0) + (rnd() - .5) * sp * jit, yy = row * dy + (rnd() - .5) * sp * jit;
      if (inHex(xx, yy, R)) pts.push([xx, yy * SY]);
    }
  }
  return pts.sort((a, b) => a[1] - b[1]);
}

// ---------- 地形 ----------
const TSTYLE = {
  grass:    { top: '#86cf5e', side: '#9a6a3c', lip: '#5fae44' },
  meadow:   { top: '#86cf5e', side: '#9a6a3c', lip: '#5fae44' },
  lavender: { top: '#7cc25a', side: '#9a6a3c', lip: '#5fae44' },
  bluebell: { top: '#7cc25a', side: '#9a6a3c', lip: '#5fae44' },
  farm:     { top: '#bd8550', side: '#8a5a32', lip: '#5fae44' },
  lake:     { top: '#86cf5e', side: '#9a6a3c', lip: '#5fae44' },
  sand:     { top: '#f2d79c', side: '#d2a865' },
  rock:     { top: '#a9adb4', side: '#7c8088' },
  snow:     { top: '#e9f4fd', side: '#9cc8e6', lip: '#dcedfa' },
  autumn:   { top: '#ec9b52', side: '#9a5a32', lip: '#d77a35' },
  sakura:   { top: '#f7c3d4', side: '#b07a6c', lip: '#e9a3bc' },
};

function wave(ctx, a, b, n = 4) {
  for (let i = 1; i <= n; i++) {
    const t0 = (i - 1) / n, t = i / n;
    const mx = a[0] + (b[0] - a[0]) * (t0 + t) / 2, my = a[1] + (b[1] - a[1]) * (t0 + t) / 2 + 5;
    ctx.quadraticCurveTo(mx, my, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
  }
}

function prism(ctx, st) {
  const D = DEPTH, c0 = corner(0), c1 = corner(1), c2 = corner(2);
  const dn = ([x, y], d) => [x, y + d];
  poly(ctx, [c0, c1, dn(c1, D), dn(c0, D)]); ctx.fillStyle = st.side; ctx.fill();
  poly(ctx, [c1, c2, dn(c2, D), dn(c1, D)]); ctx.fillStyle = shade(st.side, -.16); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.09)'; ctx.lineWidth = 2;
  for (const f of [.62, .84]) {
    ctx.beginPath(); ctx.moveTo(c0[0], c0[1] + D * f); ctx.lineTo(c1[0], c1[1] + D * f); ctx.lineTo(c2[0], c2[1] + D * f); ctx.stroke();
  }
  if (st.lip) {
    const L = D * .4;
    ctx.beginPath(); ctx.moveTo(...c0); ctx.lineTo(...c1); ctx.lineTo(...c2); ctx.lineTo(...dn(c2, L));
    wave(ctx, dn(c2, L), dn(c1, L)); wave(ctx, dn(c1, L), dn(c0, L)); ctx.closePath();
    ctx.fillStyle = st.lip; ctx.fill();
  }
  ctx.beginPath(); ctx.moveTo(...c0); ctx.lineTo(c0[0], c0[1] + D); ctx.lineTo(c1[0], c1[1] + D); ctx.lineTo(c2[0], c2[1] + D); ctx.lineTo(...c2);
  ctx.strokeStyle = 'rgba(50,30,10,.38)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(...c1); ctx.lineTo(c1[0], c1[1] + D); ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.stroke();
  hexPath(ctx);
  ctx.fillStyle = vgrad(ctx, -TOP_R * SY, TOP_R * SY, shade(st.top, .18), shade(st.top, -.04)); ctx.fill();
  ctx.strokeStyle = shade(st.top, -.3); ctx.lineWidth = 2.5; ctx.stroke();
  hexPath(ctx, TOP_R - 5); ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 2.5; ctx.stroke();
}

function tufts(ctx, rnd, n, col) {
  ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (const [x, y] of scatter(rnd, n, .8)) {
    ctx.beginPath();
    ctx.moveTo(x - 4, y); ctx.lineTo(x - 6, y - 6);
    ctx.moveTo(x, y); ctx.lineTo(x, y - 8);
    ctx.moveTo(x + 4, y); ctx.lineTo(x + 6, y - 6);
    ctx.stroke();
  }
}
function spots(ctx, rnd, n, col) {
  for (const [x, y] of scatter(rnd, n, .75)) { ell(ctx, x, y, 9 + rnd() * 6, 4 + rnd() * 2); ctx.fillStyle = col; ctx.fill(); }
}
function flowers(ctx, rnd, col, stroke, hi, cluster = false) {
  for (const [x, y] of grid(rnd, 15, .8)) {
    ell(ctx, x, y + 2, 6, 2.6); ctx.fillStyle = 'rgba(40,90,25,.35)'; ctx.fill();
    if (cluster) {
      for (const [dx, dy] of [[-3, -3], [3, -3], [0, -7]]) { circ(ctx, x + dx, y + dy, 3.4); fs(ctx, col, stroke, 1.4); }
      circ(ctx, x - 1, y - 8, 1.3); ctx.fillStyle = hi; ctx.fill();
    } else {
      circ(ctx, x, y - 3, 4.6); fs(ctx, col, stroke, 1.4);
      circ(ctx, x - 1.3, y - 4.3, 1.7); ctx.fillStyle = hi; ctx.fill();
    }
  }
}
function petals(ctx, rnd, n, cols) {
  for (const [x, y] of scatter(rnd, n, .82)) {
    ell(ctx, x, y, 4.2, 2.4, rnd() * Math.PI); ctx.fillStyle = cols[Math.floor(rnd() * cols.length)]; ctx.fill();
  }
}

const DECOR = {
  grass(ctx, rnd) { spots(ctx, rnd, 4, 'rgba(255,255,255,.16)'); tufts(ctx, rnd, 9, '#4f9e36'); },
  meadow(ctx, rnd) {
    tufts(ctx, rnd, 6, '#4f9e36');
    for (const [x, y] of grid(rnd, 17, .8, .5)) {
      ell(ctx, x, y + 2, 7, 3); ctx.fillStyle = 'rgba(40,110,30,.4)'; ctx.fill();
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 + x; circ(ctx, x + Math.cos(a) * 3.2, y - 4 + Math.sin(a) * 2.6, 2.6); ctx.fillStyle = '#ffd23f'; ctx.fill(); }
      circ(ctx, x, y - 4, 1.8); ctx.fillStyle = '#e07b00'; ctx.fill();
    }
  },
  lavender(ctx, rnd) {
    for (const [x, y] of grid(rnd, 14, .8)) {
      ell(ctx, x, y + 2, 4.5, 2); ctx.fillStyle = 'rgba(40,80,20,.35)'; ctx.fill();
      ell(ctx, x, y - 6, 4, 8.5); fs(ctx, '#9a6ad8', '#5d3a9a', 1.5);
      ell(ctx, x - 1.2, y - 8, 1.6, 4); ctx.fillStyle = '#d2b9f7'; ctx.fill();
    }
  },
  bluebell(ctx, rnd) { flowers(ctx, rnd, '#5b8ef0', '#2f58b5', '#d6e4ff', true); },
  sakura(ctx, rnd) { petals(ctx, rnd, 30, ['#ff9fc2', '#ffffff', '#ffc4d8', '#f77fa9']); },
  autumn(ctx, rnd) { petals(ctx, rnd, 26, ['#d9472b', '#f2b134', '#b8461d', '#f5d04a']); tufts(ctx, rnd, 4, '#b8611f'); },
  sand(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 30, .85)) { circ(ctx, x, y, 1.6); ctx.fillStyle = '#d6b574'; ctx.fill(); }
    const [a, b] = scatter(rnd, 2, .55);
    if (a) { star(ctx, a[0], a[1], 10, 4.2, 5, .75); fs(ctx, '#f28a5c', '#c05a35', 2); circ(ctx, a[0], a[1], 1.6); ctx.fillStyle = '#ffd0b5'; ctx.fill(); }
    if (b) {
      ctx.beginPath(); ctx.moveTo(b[0], b[1] + 4); ctx.arc(b[0], b[1] - 1, 7, Math.PI * 1.05, Math.PI * 1.95); ctx.closePath();
      fs(ctx, '#fde6d8', '#d4a088', 1.6);
      ctx.beginPath(); for (const dx of [-4, 0, 4]) { ctx.moveTo(b[0], b[1] + 3); ctx.lineTo(b[0] + dx, b[1] - 6); } ctx.strokeStyle = '#d4a088'; ctx.lineWidth = 1; ctx.stroke();
    }
  },
  snow(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 6, .7)) {
      ell(ctx, x, y + 2, 13, 5); ctx.fillStyle = '#c9dff1'; ctx.fill();
      ell(ctx, x, y, 13, 5); ctx.fillStyle = '#ffffff'; ctx.fill();
    }
    for (const [x, y] of scatter(rnd, 6, .85)) { star(ctx, x, y, 4.5, 1.2, 4, 1); ctx.fillStyle = '#8fc6ef'; ctx.fill(); }
  },
  lake(ctx, rnd) {
    tufts(ctx, rnd, 5, '#4f9e36');
    ell(ctx, 2, 5, 62, 62 * SY * .82); ctx.fillStyle = '#e9dcae'; ctx.fill();
    ell(ctx, 2, 6, 54, 54 * SY * .8);
    ctx.fillStyle = vgrad(ctx, -25, 40, '#3a9bd6', '#76d4f3'); ctx.fill(); ctx.strokeStyle = '#2c7fb3'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(-14, 2, 15, 4, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(8, 16, 10, 3, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, 10); ctx.ellipse(24, 10, 9, 4.5, 0, .35, Math.PI * 2 - .35); ctx.closePath(); fs(ctx, '#4caf50', '#2e7d32', 1.5);
    circ(ctx, 22, 8, 2.6); ctx.fillStyle = '#ff8fb5'; ctx.fill();
    ctx.strokeStyle = '#3f8a2c'; ctx.lineWidth = 2.2;
    ctx.beginPath(); for (const dx of [-50, -46, -42]) { ctx.moveTo(dx, 12); ctx.lineTo(dx + (dx + 46) * .5, -4); } ctx.stroke();
    for (const dx of [-49, -43]) { ell(ctx, dx + 1, -2, 2, 5); ctx.fillStyle = '#7a4a2a'; ctx.fill(); }
  },
  farm(ctx, rnd) {
    ctx.save(); hexPath(ctx, TOP_R - 4); ctx.clip();
    for (let i = -4; i <= 4; i++) {
      const y = i * 15;
      ctx.beginPath(); ctx.moveTo(-100, y + 4); ctx.lineTo(100, y + 4); ctx.strokeStyle = 'rgba(90,50,20,.32)'; ctx.lineWidth = 5; ctx.stroke();
      for (let x = -88 + (i & 1) * 7; x <= 88; x += 14) {
        const xx = x + (rnd() - .5) * 3;
        ctx.strokeStyle = '#3f8a2c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(xx, y + 2); ctx.lineTo(xx, y - 3); ctx.stroke();
        ell(ctx, xx - 3, y - 3, 4, 2, -.6); ctx.fillStyle = '#64c240'; ctx.fill();
        ell(ctx, xx + 3, y - 3, 4, 2, .6); ctx.fill();
      }
    }
    ctx.restore();
  },
  rock(ctx, rnd) {
    ctx.strokeStyle = 'rgba(70,72,78,.55)'; ctx.lineWidth = 2;
    for (const [x, y] of scatter(rnd, 3, .6)) {
      ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x - 4, y + 3); ctx.lineTo(x + 2, y - 2); ctx.lineTo(x + 14, y + 2); ctx.stroke();
    }
    for (const [x, y] of scatter(rnd, 7, .8)) { ell(ctx, x, y, 5, 3); fs(ctx, '#c3c6cc', '#80848b', 1.3); }
    spots(ctx, rnd, 3, 'rgba(110,170,70,.35)');
  },
};

// ================= 更多地形（含會自動相連的河流、道路、橋） =================
Object.assign(TSTYLE, {
  clover:        { top: '#7dc95a', side: '#9a6a3c', lip: '#5fae44' },
  tallgrass:     { top: '#94c955', side: '#9a6a3c', lip: '#74a83a' },
  wildflower:    { top: '#86cf5e', side: '#9a6a3c', lip: '#5fae44' },
  lawn:          { top: '#78c65a', side: '#9a6a3c', lip: '#5aa840' },
  savanna:       { top: '#d6c26a', side: '#a07a42', lip: '#bba44c' },
  moss:          { top: '#6aa84f', side: '#7a6a4a', lip: '#4f8a3a' },
  forest:        { top: '#4f9a44', side: '#7a5a32', lip: '#3f7f35' },
  mushroomland:  { top: '#6a8f4a', side: '#7a5a32', lip: '#557a3a' },
  tulipfield:    { top: '#7cc25a', side: '#9a6a3c', lip: '#5fae44' },
  rapeseed:      { top: '#9ccf52', side: '#9a6a3c', lip: '#7cb03a' },
  cosmos:        { top: '#86cf5e', side: '#9a6a3c', lip: '#5fae44' },
  sunflowerfield:{ top: '#7cc25a', side: '#9a6a3c', lip: '#5fae44' },
  river:         { top: '#86cf5e', side: '#9a6a3c', lip: '#5fae44' },
  canal:         { top: '#cfc9bb', side: '#8f887a' },
  bridge:        { top: '#86cf5e', side: '#9a6a3c', lip: '#5fae44' },
  pond:          { top: '#86cf5e', side: '#9a6a3c', lip: '#5fae44' },
  swamp:         { top: '#73844a', side: '#5a4a32', lip: '#5a6a3a' },
  hotspring:     { top: '#b9b2a6', side: '#7c8088' },
  reef:          { top: '#62d3e2', side: '#d2a865' },
  shallows:      { top: '#8fe0e8', side: '#d2a865' },
  tidepool:      { top: '#c9c0a8', side: '#8a8270' },
  mangrove:      { top: '#6fb0a0', side: '#6a5a40', lip: '#5a8a5a' },
  icelake:       { top: '#d2ecf8', side: '#9cc8e6', lip: '#eaf6fd' },
  path:          { top: '#86cf5e', side: '#9a6a3c', lip: '#5fae44' },
  road:          { top: '#86cf5e', side: '#9a6a3c', lip: '#5fae44' },
  boardwalk:     { top: '#6fc6d8', side: '#8a6a46' },
  plaza:         { top: '#e6e0d3', side: '#a39a8a' },
  brickplaza:    { top: '#c8664a', side: '#8a4a32' },
  zengarden:     { top: '#ece6d6', side: '#a8a08a' },
  dunes:         { top: '#f0cf8a', side: '#c9a060' },
  oasis:         { top: '#f2d79c', side: '#d2a865' },
  mesa:          { top: '#d27a4a', side: '#a3502e' },
  pebbles:       { top: '#cfc8bb', side: '#8f887a' },
  saltflat:      { top: '#f4f4f0', side: '#b9b3a6' },
  hill:          { top: '#86cf5e', side: '#9a6a3c', lip: '#5fae44' },
  mountain:      { top: '#a3a8ae', side: '#7c8088' },
  volcano:       { top: '#6b5e58', side: '#4a403c' },
  crystal:       { top: '#bdb6dc', side: '#7a6fa8' },
  lava:          { top: '#3d3533', side: '#2a2422' },
  glacier:       { top: '#dff1fb', side: '#8fc3e6', lip: '#f2fafe' },
  tundra:        { top: '#a9b48a', side: '#7a7a62', lip: '#c8d0b0' },
  paddy:         { top: '#9fd8c8', side: '#7a5a32', lip: '#6cb84a' },
  teafield:      { top: '#5a9a44', side: '#8a6a3c', lip: '#3f7f35' },
  wheatfield:    { top: '#e2be58', side: '#9a6a3c', lip: '#c9a030' },
  vineyard:      { top: '#bca474', side: '#8a6a3c' },
  redleaf:       { top: '#c9472f', side: '#7a3a22', lip: '#a83a26' },
  cloud:         { top: '#ffffff', side: '#d9e6f2', lip: '#f4f8fc' },
});

// 六個相鄰方向（對應 render.js 的 DIRS）的邊中點角度
const EDGE_ANG = [0, -60, -120, 180, 120, 60];
function edgePt(i, k = 1.08) {
  const a = EDGE_ANG[i] * Math.PI / 180, d = TOP_R * 0.866 * k;
  return [Math.cos(a) * d, Math.sin(a) * d * SY];
}
const dirsOf = mask => [0, 1, 2, 3, 4, 5].filter(i => (mask >> i) & 1);
// 從中心往相連方向畫一條帶狀路徑（河道、道路）
function channel(ctx, mask, layers, curve = 6, dash = null) {
  const dirs = dirsOf(mask);
  ctx.save(); hexPath(ctx, TOP_R - 1.5); ctx.clip();
  for (const [w, c, d] of layers) {
    ctx.beginPath();
    if (!dirs.length) { ctx.moveTo(-.5, 0); ctx.lineTo(.5, 0); }
    for (const i of dirs) {
      const [x, y] = edgePt(i);
      ctx.moveTo(0, 0); ctx.quadraticCurveTo(x * .45 + (i % 2 ? curve : -curve), y * .45, x, y);
    }
    ctx.lineWidth = dirs.length ? w : w * 1.7; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = c;
    ctx.setLineDash(d || []); ctx.stroke();
  }
  ctx.restore();
}
function waterFill(ctx, c0 = '#5cc6ee', c1 = '#3a9fd8', inset = 4) {
  hexPath(ctx, TOP_R - inset); ctx.fillStyle = vgrad(ctx, -TOP_R * SY, TOP_R * SY, c0, c1); ctx.fill();
}
function ripples(ctx, rnd, n, col = 'rgba(255,255,255,.7)', w = 9) {
  ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  for (const [x, y] of scatter(rnd, n, .72)) { ctx.beginPath(); ctx.ellipse(x, y, w, 2.6, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
}
function clipTop(ctx, fn) { ctx.save(); hexPath(ctx, TOP_R - 3); ctx.clip(); fn(); ctx.restore(); }
function planks(ctx, dirs, w = 24) {
  const m = dirs.reduce((a, i) => a | (1 << i), 0);
  channel(ctx, m, [[w + 8, '#6b4423'], [w + 4, '#d9a066'], [w, '#b98552'], [w - 2, '#8a5a2a', [2, 6]]], 0);
}
function mini(ctx, x, y, s, f) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); f(); ctx.restore(); }

Object.assign(DECOR, {
  clover(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 26, .85)) for (let i = 0; i < 3; i++) { const a = i * 2.1 + x; circ(ctx, x + Math.cos(a) * 2.6, y + Math.sin(a) * 2, 2.6); ctx.fillStyle = i ? '#4f9e36' : '#62b046'; ctx.fill(); }
    for (const [x, y] of scatter(rnd, 5, .7)) { circ(ctx, x, y - 2, 3); fs(ctx, '#ffffff', '#d8d2e8', 1); }
  },
  tallgrass(ctx, rnd) {
    ctx.lineCap = 'round';
    for (const [x, y] of grid(rnd, 11, .82, .6)) {
      const h = 10 + rnd() * 8, b = (rnd() - .5) * 8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + b * .3, y - h * .6, x + b, y - h); ctx.strokeStyle = rnd() < .5 ? '#5f9a2e' : '#a8d65a'; ctx.lineWidth = 2.2; ctx.stroke();
    }
  },
  wildflower(ctx, rnd) {
    tufts(ctx, rnd, 6, '#4f9e36');
    const cols = ['#ff8fb5', '#ffffff', '#ffd23f', '#a98be0', '#ff7a5c'];
    for (const [x, y] of scatter(rnd, 34, .82)) { circ(ctx, x, y - 2, 2.8); ctx.fillStyle = cols[Math.floor(rnd() * cols.length)]; ctx.fill(); circ(ctx, x, y - 2, 1); ctx.fillStyle = '#e0a000'; ctx.fill(); }
  },
  lawn(ctx) {
    clipTop(ctx, () => { ctx.fillStyle = 'rgba(255,255,255,.13)'; for (let i = -6; i <= 6; i += 2) { ctx.beginPath(); ctx.moveTo(i * 16, -80); ctx.lineTo(i * 16 + 16, -80); ctx.lineTo(i * 16 - 30, 80); ctx.lineTo(i * 16 - 46, 80); ctx.fill(); } });
  },
  savanna(ctx, rnd) { tufts(ctx, rnd, 12, '#a88a3a'); spots(ctx, rnd, 4, 'rgba(140,110,40,.18)'); for (const [x, y] of scatter(rnd, 3, .6)) { ell(ctx, x, y, 7, 3); fs(ctx, '#7a9a3a', '#4f6a2a', 1.2); } },
  moss(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 10, .78)) { ell(ctx, x, y, 10 + rnd() * 6, 5 + rnd() * 2); ctx.fillStyle = rnd() < .5 ? '#5a9a42' : '#84bf5e'; ctx.fill(); }
    for (const [x, y] of scatter(rnd, 4, .7)) { ell(ctx, x, y, 5, 3); fs(ctx, '#b9b6ad', '#7c7a72', 1.2); }
  },
  forest(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 13, .76)) { const r = 8 + rnd() * 5; ell(ctx, x, y + 2, r, r * .5); ctx.fillStyle = 'rgba(0,40,0,.25)'; ctx.fill(); blob(ctx, [[x, y - r * .4, r]], rnd() < .5 ? '#3f8f3a' : '#56a84a', '#245c22', 1.6); }
  },
  mushroomland(ctx, rnd) {
    tufts(ctx, rnd, 6, '#3f7f35'); spots(ctx, rnd, 4, 'rgba(255,255,255,.1)');
    for (const [x, y] of scatter(rnd, 7, .72)) { rect(ctx, x - 1.5, y - 6, 3, 6); ctx.fillStyle = '#fff5e6'; ctx.fill(); ctx.beginPath(); ctx.ellipse(x, y - 6, 5, 4, 0, Math.PI, 0); ctx.closePath(); fs(ctx, rnd() < .6 ? '#e8473b' : '#d9a441', '#7a2a1a', 1.2); circ(ctx, x - 1.5, y - 8, .9); ctx.fillStyle = '#fff'; ctx.fill(); }
  },
  tulipfield(ctx, rnd) {
    const cols = ['#e8453c', '#ffd23f', '#ff8fb5', '#9b6ad6', '#ff8a3d'];
    for (const [x, y] of grid(rnd, 13, .8, .15)) {
      const c = cols[(Math.round(y / 9) + 50) % cols.length];
      ctx.beginPath(); ctx.moveTo(x, y + 1); ctx.lineTo(x, y - 4); ctx.strokeStyle = '#3f8a2a'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 3.2, y - 4); ctx.quadraticCurveTo(x - 3.6, y - 10, x - 1.6, y - 10); ctx.lineTo(x, y - 8); ctx.lineTo(x + 1.6, y - 10); ctx.quadraticCurveTo(x + 3.6, y - 10, x + 3.2, y - 4); ctx.closePath(); fs(ctx, c, shade(c, -.35), 1);
    }
  },
  rapeseed(ctx, rnd) { flowers(ctx, rnd, '#ffe14a', '#c9a000', '#fff6a0', true); },
  cosmos(ctx, rnd) {
    const cols = ['#ff9fc8', '#ffffff', '#e05a9a'];
    for (const [x, y] of grid(rnd, 16, .8, .5)) { ell(ctx, x, y + 2, 5, 2); ctx.fillStyle = 'rgba(40,90,25,.35)'; ctx.fill(); const c = cols[Math.floor(rnd() * 3)]; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ell(ctx, x + Math.cos(a) * 3, y - 4 + Math.sin(a) * 2.4, 2.4, 1.4, a); ctx.fillStyle = c; ctx.fill(); } circ(ctx, x, y - 4, 1.3); ctx.fillStyle = '#e0a000'; ctx.fill(); }
  },
  sunflowerfield(ctx, rnd) {
    for (const [x, y] of grid(rnd, 18, .8, .3)) {
      ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x, y - 6); ctx.strokeStyle = '#4f9e36'; ctx.lineWidth = 2; ctx.stroke();
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; ell(ctx, x + Math.cos(a) * 5, y - 9 + Math.sin(a) * 4, 2.8, 1.5, a); ctx.fillStyle = '#ffcf26'; ctx.fill(); }
      circ(ctx, x, y - 9, 3); ctx.fillStyle = '#6a3e1a'; ctx.fill();
    }
  },
  river(ctx, rnd, mask) {
    tufts(ctx, rnd, 6, '#4f9e36');
    channel(ctx, mask, [[50, '#d9c894'], [40, '#2f8fcf'], [28, '#4fb8ea'], [8, 'rgba(255,255,255,.22)']], 0);
  },
  canal(ctx, rnd, mask) {
    clipTop(ctx, () => { ctx.strokeStyle = 'rgba(120,112,100,.3)'; ctx.lineWidth = 1.4; for (let y = -70; y < 80; y += 14) { ctx.beginPath(); ctx.moveTo(-90, y); ctx.lineTo(90, y); ctx.stroke(); } });
    channel(ctx, mask, [[46, '#8f887a'], [40, '#b9b2a4'], [30, '#2f7fb8'], [18, '#4f9ad0'], [3, 'rgba(255,255,255,.5)', [6, 12]]], 0);
  },
  bridge(ctx, rnd, v) {
    let wm = v & 63, rm = v >> 6;
    if (!wm) wm = 1 | 8;
    tufts(ctx, rnd, 4, '#4f9e36');
    channel(ctx, wm, [[50, '#d9c894'], [40, '#2f8fcf'], [28, '#4fb8ea'], [8, 'rgba(255,255,255,.22)']], 0);
    const w0 = dirsOf(wm)[0];
    const rd = rm ? dirsOf(rm) : [(w0 + 2) % 6, (w0 + 5) % 6];
    planks(ctx, rd, 26);
  },
  pond(ctx, rnd) {
    tufts(ctx, rnd, 6, '#4f9e36');
    ell(ctx, 0, 4, 52, 28); fs(ctx, vgrad(ctx, -24, 30, '#3f9a8a', '#5fbfa8'), '#2f7a6a', 2.5);
    for (const [x, y] of [[-24, 0], [14, -8], [22, 12], [-6, 16]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.ellipse(x, y, 8, 4, 0, .4, Math.PI * 2 - .4); ctx.closePath(); fs(ctx, '#5cb83c', '#2e7d32', 1.2); }
    circ(ctx, 16, -10, 2.6); ctx.fillStyle = '#ff9fc2'; ctx.fill();
  },
  swamp(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 6, .7)) { ell(ctx, x, y, 16 + rnd() * 10, 7 + rnd() * 3); fs(ctx, '#55693a', '#3e4e2a', 1.4); ell(ctx, x - 4, y - 1, 6, 1.6); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fill(); }
    ctx.strokeStyle = '#6f8a3a'; ctx.lineWidth = 2; for (const [x, y] of scatter(rnd, 8, .85)) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y - 10); ctx.moveTo(x, y); ctx.lineTo(x + 3, y - 8); ctx.stroke(); }
  },
  hotspring(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 10, .85)) { ell(ctx, x, y, 6, 3.5); fs(ctx, '#d4cfc6', '#8a8680', 1.2); }
    ell(ctx, 0, 4, 46, 24); fs(ctx, vgrad(ctx, -20, 26, '#8fe6dc', '#4fc2c0'), '#6a6a6a', 3);
    ripples(ctx, rnd, 3, 'rgba(255,255,255,.7)', 7);
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const x of [-14, 4, 20]) { ctx.beginPath(); ctx.moveTo(x, -4); ctx.bezierCurveTo(x - 6, -14, x + 6, -20, x, -30); ctx.stroke(); }
  },
  reef(ctx, rnd) {
    waterFill(ctx, '#8ff0f0', '#3fc6d8');
    for (const [x, y] of scatter(rnd, 3, .6)) { ell(ctx, x, y, 14, 6); ctx.fillStyle = 'rgba(255,230,170,.55)'; ctx.fill(); }
    const cols = ['#ff7a9a', '#ff9f4a', '#b98be0', '#ffd23f'];
    for (const [x, y] of scatter(rnd, 9, .72)) {
      const c = cols[Math.floor(rnd() * cols.length)];
      ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 8); ctx.moveTo(x, y - 4); ctx.lineTo(x - 4, y - 9); ctx.moveTo(x, y - 5); ctx.lineTo(x + 4, y - 10); ctx.stroke();
    }
    for (const [x, y] of scatter(rnd, 2, .6)) { ell(ctx, x, y, 4, 2); ctx.fillStyle = '#ff8a1f'; ctx.fill(); poly(ctx, [[x - 4, y], [x - 7, y - 2.5], [x - 7, y + 2.5]]); ctx.fill(); }
    ripples(ctx, rnd, 4);
  },
  shallows(ctx, rnd) {
    waterFill(ctx, '#b4f0f2', '#6fd6e4');
    for (const [x, y] of scatter(rnd, 5, .7)) { ell(ctx, x, y, 12 + rnd() * 8, 5); ctx.fillStyle = 'rgba(245,215,150,.6)'; ctx.fill(); }
    ripples(ctx, rnd, 6);
  },
  tidepool(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 4, .62)) { ell(ctx, x, y, 14, 7); fs(ctx, vgrad(ctx, y - 7, y + 7, '#4fb8e0', '#8fdcef'), '#7a7260', 2); }
    for (const [x, y] of scatter(rnd, 12, .85)) { ell(ctx, x, y, 4, 2.4); fs(ctx, '#b0a88f', '#7a7260', 1); }
    const [a] = scatter(rnd, 1, .5); if (a) { star(ctx, a[0], a[1], 7, 3, 5, .75); fs(ctx, '#f28a5c', '#c05a35', 1.4); }
  },
  mangrove(ctx, rnd) {
    ripples(ctx, rnd, 4, 'rgba(255,255,255,.5)');
    for (const [x, y] of scatter(rnd, 5, .66)) {
      ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 1.8; ctx.beginPath();
      for (const dx of [-7, -3, 3, 7]) { ctx.moveTo(x, y - 8); ctx.quadraticCurveTo(x + dx, y - 4, x + dx * 1.2, y + 2); } ctx.stroke();
      blob(ctx, [[x - 5, y - 14, 7], [x + 5, y - 14, 7], [x, y - 19, 8]], '#3f8f4a', '#245c2a', 1.4);
    }
  },
  icelake(ctx, rnd) {
    ell(ctx, 0, 4, 58, 32); fs(ctx, vgrad(ctx, -28, 34, '#a8dcf5', '#d8f0fb'), '#8fc3e6', 2.5);
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.6;
    for (const [x, y] of scatter(rnd, 4, .45)) { ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x - 2, y + 3); ctx.lineTo(x + 6, y - 2); ctx.lineTo(x + 14, y + 2); ctx.stroke(); }
    for (const [x, y] of scatter(rnd, 5, .9)) { if (Math.abs(y) > 20 || Math.abs(x) > 55) { ell(ctx, x, y, 10, 4); ctx.fillStyle = '#fff'; ctx.fill(); } }
  },
  path(ctx, rnd, mask) {
    tufts(ctx, rnd, 7, '#4f9e36');
    channel(ctx, mask, [[26, '#a8794a'], [20, '#d4a870'], [2, 'rgba(120,80,40,.35)', [3, 9]]], 4);
  },
  road(ctx, rnd, mask) {
    tufts(ctx, rnd, 5, '#4f9e36');
    channel(ctx, mask, [[32, '#7c766a'], [27, '#c9c3b5'], [27, 'rgba(110,104,94,.4)', [2, 8]], [2, '#f5f1e6', [7, 8]]], 0);
  },
  boardwalk(ctx, rnd, mask) {
    waterFill(ctx, '#7fd2e2', '#4fb0cf');
    ripples(ctx, rnd, 4);
    planks(ctx, mask ? dirsOf(mask) : [0, 3], 26);
  },
  plaza(ctx) {
    clipTop(ctx, () => {
      ctx.strokeStyle = 'rgba(140,130,115,.45)'; ctx.lineWidth = 1.4;
      for (let x = -96; x <= 96; x += 18) { ctx.beginPath(); ctx.moveTo(x, -80); ctx.lineTo(x, 80); ctx.stroke(); }
      for (let y = -72; y <= 72; y += 13) { ctx.beginPath(); ctx.moveTo(-96, y); ctx.lineTo(96, y); ctx.stroke(); }
    });
    ell(ctx, 0, 2, 24, 13); fs(ctx, '#d8d0bf', '#a39a8a', 2); ell(ctx, 0, 2, 12, 6.5); fs(ctx, '#c8bea9', '#a39a8a', 1.5);
  },
  brickplaza(ctx) {
    clipTop(ctx, () => {
      ctx.strokeStyle = 'rgba(255,230,210,.55)'; ctx.lineWidth = 1.5;
      for (let y = -72, row = 0; y <= 72; y += 9, row++) {
        ctx.beginPath(); ctx.moveTo(-96, y); ctx.lineTo(96, y);
        for (let x = -96 + (row % 2) * 10; x <= 96; x += 20) { ctx.moveTo(x, y); ctx.lineTo(x, y + 9); }
        ctx.stroke();
      }
    });
  },
  zengarden(ctx) {
    clipTop(ctx, () => {
      ctx.strokeStyle = 'rgba(150,140,115,.5)'; ctx.lineWidth = 1.5;
      for (let y = -70; y < 80; y += 6) { ctx.beginPath(); ctx.moveTo(-96, y); ctx.lineTo(96, y); ctx.stroke(); }
      for (const [cx, cy, rr] of [[-22, -4, 16], [26, 10, 12]]) {
        ctx.fillStyle = '#ece6d6'; ell(ctx, cx, cy, rr * 1.9, rr * .95); ctx.fill();
        for (let r = rr * 1.8; r > rr; r -= 5) { ell(ctx, cx, cy, r, r * .5); ctx.stroke(); }
      }
    });
    for (const [x, y, r] of [[-22, -6, 9], [26, 8, 7]]) { ell(ctx, x, y, r * 1.2, r * .8); fs(ctx, '#8a8a84', '#55554f', 2); ell(ctx, x - 2, y - 3, r * .6, r * .3); ctx.fillStyle = '#6fa84f'; ctx.fill(); }
  },
  dunes(ctx, rnd) {
    clipTop(ctx, () => {
      for (let i = -3; i <= 3; i++) { const y0 = i * 16; ctx.beginPath(); ctx.moveTo(-96, y0); for (let x = -96; x <= 96; x += 8) ctx.lineTo(x, y0 + Math.sin(x / 14 + i) * 4); ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,.35)' : 'rgba(180,130,60,.3)'; ctx.lineWidth = 3; ctx.stroke(); }
    });
  },
  oasis(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 16, .85)) { circ(ctx, x, y, 1.5); ctx.fillStyle = '#d6b574'; ctx.fill(); }
    ell(ctx, 0, 4, 50, 27); ctx.fillStyle = '#7cc25a'; ctx.fill();
    ell(ctx, 2, 5, 38, 20); fs(ctx, vgrad(ctx, -16, 24, '#3aa0d8', '#76d4f3'), '#2c7fb3', 2);
    ripples(ctx, rnd, 2, 'rgba(255,255,255,.7)', 7);
    for (const [x, y] of [[-40, -6], [38, -2], [-30, 18]]) for (const a of [-2.4, -1.6, -.8]) leaf(ctx, x, y, 10, a, '#4caf50', '#2e7d32', .3);
  },
  mesa(ctx, rnd) {
    clipTop(ctx, () => { ctx.strokeStyle = 'rgba(120,40,20,.25)'; ctx.lineWidth = 3; for (let y = -60; y < 70; y += 12) { ctx.beginPath(); ctx.moveTo(-96, y); ctx.quadraticCurveTo(0, y + 5, 96, y); ctx.stroke(); } });
    poly(ctx, [[-30, -6], [26, -6], [22, -34], [-24, -34]]); fs(ctx, hgrad(ctx, -30, 26, [[0, '#e08a5a'], [1, '#a84a28']]), '#7a321a', 2);
    ell(ctx, -1, -34, 23, 6); fs(ctx, '#e8a070', '#7a321a', 2);
    ctx.strokeStyle = 'rgba(120,40,20,.35)'; ctx.lineWidth = 1.5; for (const y of [-26, -16]) { ctx.beginPath(); ctx.moveTo(-26, y); ctx.lineTo(24, y); ctx.stroke(); }
  },
  pebbles(ctx, rnd) {
    const cols = ['#b9b2a4', '#9f988a', '#d8d2c6', '#8f887a'];
    for (const [x, y] of scatter(rnd, 40, .88)) { ell(ctx, x, y, 3 + rnd() * 3.5, 2 + rnd() * 1.6, rnd()); fs(ctx, cols[Math.floor(rnd() * 4)], 'rgba(90,85,75,.6)', 1); }
  },
  saltflat(ctx, rnd) {
    ctx.strokeStyle = 'rgba(180,175,160,.6)'; ctx.lineWidth = 1.3;
    clipTop(ctx, () => { for (let yy = -4; yy <= 4; yy++) for (let xx = -5; xx <= 5; xx++) { const x = xx * 22 + (yy & 1) * 11, y = yy * 18 * SY; hexPath(ctx, 12, x, y); ctx.stroke(); } });
    for (const [x, y] of [[-24, -10], [-8, -18], [20, -6]]) { poly(ctx, [[x - 12, y + 6], [x + 12, y + 6], [x, y - 14]]); fs(ctx, '#ffffff', '#b9b3a6', 1.6); poly(ctx, [[x, y - 14], [x + 12, y + 6], [x + 3, y + 6]]); ctx.fillStyle = 'rgba(150,150,140,.18)'; ctx.fill(); }
  },
  hill(ctx, rnd) {
    ell(ctx, 0, -2, 60, 30); ctx.fillStyle = vgrad(ctx, -30, 28, '#a6df7c', '#6cb84a'); ctx.fill();
    ell(ctx, -6, -10, 30, 12); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill();
    tufts(ctx, rnd, 7, '#4f9e36');
  },
  mountain(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 6, .85)) { ell(ctx, x, y, 5, 3); fs(ctx, '#c3c6cc', '#80848b', 1.2); }
    for (const [x, h, w] of [[-22, 46, 28], [16, 62, 34]]) {
      poly(ctx, [[x - w, 14], [x + w, 14], [x, 14 - h]]); fs(ctx, hgrad(ctx, x - w, x + w, [[0, '#b8bcc2'], [.5, '#9097a0'], [1, '#6c727b']]), '#555b63', 2.2);
      poly(ctx, [[x - w * .32, 14 - h * .68], [x + w * .32, 14 - h * .68], [x + w * .12, 14 - h * .6], [x, 14 - h * .7], [x - w * .14, 14 - h * .6]]);
      poly(ctx, [[x - w * .34, 14 - h * .66], [x, 14 - h], [x + w * .34, 14 - h * .66], [x + w * .12, 14 - h * .58], [x, 14 - h * .68], [x - w * .14, 14 - h * .58]]); fs(ctx, '#ffffff', '#b9c6d2', 1.4);
    }
  },
  volcano(ctx, rnd) {
    poly(ctx, [[-50, 16], [50, 16], [16, -40], [-16, -40]]); fs(ctx, hgrad(ctx, -50, 50, [[0, '#7a6c66'], [1, '#4a403c']]), '#2e2826', 2.2);
    ell(ctx, 0, -40, 16, 5); fs(ctx, '#ff6a2a', '#8a2a10', 2);
    ctx.strokeStyle = '#ff8a3a'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-4, -38); ctx.quadraticCurveTo(-10, -18, -6, 4); ctx.stroke();
    for (const [x, y, r] of [[2, -54, 8], [10, -64, 10], [0, -76, 12]]) { circ(ctx, x, y, r); ctx.fillStyle = 'rgba(200,200,205,.85)'; ctx.fill(); }
  },
  crystal(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 5, .68)) {
      const c = rnd() < .5 ? '#8fd8f5' : '#c9a3f2';
      for (const [dx, h, a] of [[-5, 16, -.3], [0, 24, 0], [6, 14, .35]]) {
        ctx.save(); ctx.translate(x + dx, y); ctx.rotate(a);
        poly(ctx, [[-3, 0], [3, 0], [3, -h + 4], [0, -h], [-3, -h + 4]]); fs(ctx, c, shade(c, -.4), 1.3);
        poly(ctx, [[-3, 0], [0, 0], [0, -h], [-3, -h + 4]]); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fill();
        ctx.restore();
      }
    }
  },
  lava(ctx, rnd) {
    ctx.save(); ctx.shadowColor = '#ff6a00'; ctx.shadowBlur = 8;
    ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const [x, y] of scatter(rnd, 5, .7)) { ctx.beginPath(); ctx.moveTo(x - 18, y); ctx.lineTo(x - 6, y + 4); ctx.lineTo(x + 2, y - 3); ctx.lineTo(x + 16, y + 2); ctx.stroke(); }
    for (const [x, y] of scatter(rnd, 2, .5)) { ell(ctx, x, y, 12, 6); ctx.fillStyle = '#ff8a2a'; ctx.fill(); }
    ctx.restore();
    for (const [x, y] of scatter(rnd, 6, .85)) { ell(ctx, x, y, 5, 3); fs(ctx, '#544a46', '#221c1a', 1); }
  },
  glacier(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 6, .7)) { poly(ctx, [[x - 14, y + 4], [x - 6, y - 8], [x + 10, y - 6], [x + 14, y + 4]]); fs(ctx, '#c9e8f8', '#8fc3e6', 1.6); poly(ctx, [[x - 6, y - 8], [x + 10, y - 6], [x + 4, y - 2]]); ctx.fillStyle = '#fff'; ctx.fill(); }
    ctx.strokeStyle = '#7fb6dc'; ctx.lineWidth = 2; for (const [x, y] of scatter(rnd, 3, .5)) { ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.lineTo(x, y + 2); ctx.lineTo(x + 14, y - 1); ctx.stroke(); }
  },
  tundra(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 5, .7)) { ell(ctx, x, y, 14, 5); ctx.fillStyle = '#ffffff'; ctx.fill(); }
    for (const [x, y] of scatter(rnd, 18, .85)) { circ(ctx, x, y, 1.8); ctx.fillStyle = rnd() < .5 ? '#d8c66a' : '#c46a4a'; ctx.fill(); }
    tufts(ctx, rnd, 5, '#6f7a4a');
  },
  paddy(ctx, rnd) {
    clipTop(ctx, () => {
      ctx.strokeStyle = '#8a6a3c'; ctx.lineWidth = 3;
      for (const y of [-34, 0, 34]) { ctx.beginPath(); ctx.moveTo(-96, y * SY); ctx.lineTo(96, y * SY); ctx.stroke(); }
      for (let y = -60; y <= 60; y += 12) for (let x = -84 + ((y / 12) & 1) * 6; x <= 84; x += 12) {
        if (!inHex(x, y / SY, TOP_R * .9)) continue;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y - 6); ctx.moveTo(x, y); ctx.lineTo(x + 2, y - 6); ctx.moveTo(x, y); ctx.lineTo(x, y - 7); ctx.strokeStyle = '#4caf50'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    });
    ripples(ctx, rnd, 3, 'rgba(255,255,255,.6)', 6);
  },
  teafield(ctx) {
    clipTop(ctx, () => {
      for (let i = -5; i <= 5; i++) {
        const y0 = i * 14;
        ctx.beginPath(); ctx.moveTo(-96, y0 + 6); ctx.quadraticCurveTo(0, y0 - 10, 96, y0 + 6);
        ctx.strokeStyle = '#2f7a2a'; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = '#6cc25a'; ctx.lineWidth = 3.5; ctx.stroke();
      }
    });
  },
  wheatfield(ctx, rnd) {
    for (const [x, y] of grid(rnd, 9, .82, .5)) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 1, y - 10); ctx.strokeStyle = '#b88a1a'; ctx.lineWidth = 1.3; ctx.stroke();
      ell(ctx, x + 1.2, y - 12, 1.8, 4); ctx.fillStyle = '#f7d468'; ctx.fill();
    }
  },
  vineyard(ctx, rnd) {
    for (let row = -2; row <= 2; row++) {
      const y = row * 22 * SY;
      ctx.beginPath(); ctx.moveTo(-70 + Math.abs(row) * 10, y - 8); ctx.lineTo(70 - Math.abs(row) * 10, y - 8); ctx.strokeStyle = '#7a5a32'; ctx.lineWidth = 1.2; ctx.stroke();
      for (let x = -64 + Math.abs(row) * 10; x <= 64 - Math.abs(row) * 10; x += 16) {
        rect(ctx, x - 1, y - 12, 2, 12); ctx.fillStyle = '#7a5a32'; ctx.fill();
        blob(ctx, [[x - 4, y - 11, 5], [x + 4, y - 11, 5]], '#5aa83f', '#2f6a20', 1.2);
        for (const [dx, dy] of [[-2, -5], [1, -4], [-.5, -2.5]]) { circ(ctx, x + dx + 3, y + dy, 1.8); ctx.fillStyle = '#7a3fa0'; ctx.fill(); }
      }
    }
  },
  redleaf(ctx, rnd) { petals(ctx, rnd, 34, ['#e8453c', '#ff8a3d', '#ffc04a', '#9e2a1a']); tufts(ctx, rnd, 3, '#7a2a1a'); },
  cloud(ctx, rnd) {
    for (const [x, y] of scatter(rnd, 7, .7)) blob(ctx, [[x - 9, y, 9], [x + 9, y, 9], [x, y - 5, 11]], '#ffffff', '#d4e2f0', 1.5);
    ctx.save(); ctx.globalAlpha = .5; ctx.lineWidth = 3;
    ['#ff8a8a', '#ffd36a', '#8fe08a', '#7ab8f5'].forEach((c, i) => { ctx.beginPath(); ctx.ellipse(0, 20, 40 - i * 4, 22 - i * 3, 0, Math.PI, Math.PI * 2); ctx.strokeStyle = c; ctx.stroke(); });
    ctx.restore();
  },
});
// 給商店縮圖用的「示意連接方向」
export const PREVIEW_VARIANT = { river: 1 | 8, canal: 1 | 8, path: 2 | 16, road: 1 | 8, boardwalk: 1 | 8, bridge: (1 | 8) | ((2 | 16) << 6) };

export function drawTerrain(ctx, id, variant = 0) {
  const st = TSTYLE[id] || TSTYLE.grass;
  prism(ctx, st);
  const rnd = rng(variant * 977 + id.charCodeAt(0) * 31 + id.length);
  (DECOR[id] || DECOR.grass)(ctx, rnd, variant);
}

// ---------- 景觀 ----------
function trunk(ctx, h = 30, w = 6, col = '#8b5a2b') {
  poly(ctx, [[-w, 0], [w, 0], [w - 1, -h], [-w + 1, -h]]); fs(ctx, col, shade(col, -.35), 2.2);
}
function roundTree(ctx, color, outline, trunkCol = '#8b5a2b', dots = null) {
  shadow(ctx, 32);
  trunk(ctx, 32, 6, trunkCol);
  blob(ctx, [[0, -62, 25], [-18, -45, 20], [18, -45, 20], [0, -40, 21]], color, outline);
  if (dots) for (const [x, y, c] of dots) { circ(ctx, x, y, 3); ctx.fillStyle = c; ctx.fill(); }
}
function pineTree(ctx, snow) {
  shadow(ctx, 30);
  trunk(ctx, 18, 5, '#7a4a22');
  const tiers = [[-12, 38, 36], [-36, 31, 32], [-58, 24, 30]];
  for (const [by, hw, h] of tiers) {
    poly(ctx, [[-hw, by], [hw, by], [0, by - h]]); fs(ctx, snow ? '#3d8f6a' : '#2f9a5c', snow ? '#255a45' : '#1d6b3f', 2.5);
    poly(ctx, [[0, by], [hw, by], [0, by - h]]); ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.fill();
    if (snow) {
      poly(ctx, [[-hw * .45, by - h * .55], [hw * .45, by - h * .55], [0, by - h]]); fs(ctx, '#ffffff', '#c6dcee', 1.6);
      for (const dx of [-hw * .7, -hw * .2, hw * .35, hw * .8]) { ell(ctx, dx, by - 1, 6, 3); ctx.fillStyle = '#fff'; ctx.fill(); }
    }
  }
}
const SCENERY = {
  tree: ctx => roundTree(ctx, '#56b54a', '#2f7a2c'),
  pine: ctx => pineTree(ctx, false),
  snowpine: ctx => pineTree(ctx, true),
  maple: ctx => roundTree(ctx, '#f0883a', '#b0511c', '#7a4a2a', [[-12, -55, '#d9472b'], [10, -64, '#d9472b'], [16, -44, '#f8c04a'], [-20, -40, '#f8c04a'], [2, -46, '#d9472b']]),
  sakura: ctx => {
    roundTree(ctx, '#ffb3cc', '#e07a9f', '#6e4436', [[-12, -58, '#fff'], [12, -66, '#fff'], [18, -46, '#ff8fb5'], [-18, -42, '#fff'], [3, -42, '#ff8fb5'], [-4, -72, '#ff8fb5']]);
    for (const [x, y] of [[-26, 6], [22, 8], [30, -2], [-34, -2]]) { ell(ctx, x, y, 3.5, 2, .6); ctx.fillStyle = '#ff9fc2'; ctx.fill(); }
  },
  palm(ctx) {
    shadow(ctx, 28, 10, 8);
    for (let i = 0; i <= 9; i++) {
      const t = i / 9, x = 14 * t * t, y = -t * 78;
      ell(ctx, x, y, 7.5 - 2.5 * t, 6); fs(ctx, '#b07c45', '#6e4a22', 1.8);
    }
    const tx = 14, ty = -82;
    const leaf = (a, len, droop) => {
      const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * .5 + droop;
      const mx = (tx + ex) / 2, my = (ty + ey) / 2 - 16;
      const nx = -Math.sin(a) * 7, ny = Math.cos(a) * 7;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(mx + nx, my + ny, ex, ey); ctx.quadraticCurveTo(mx - nx, my - ny, tx, ty);
      fs(ctx, '#3fb04f', '#22763a', 2);
    };
    for (const a of [Math.PI * 1.1, Math.PI * 1.35, Math.PI * 1.65, Math.PI * 1.9]) leaf(a, 42, 14);
    for (const a of [Math.PI * .85, Math.PI * .15, Math.PI * .5]) leaf(a, 38, 20);
    for (const [x, y] of [[10, -78], [18, -77], [14, -73]]) { circ(ctx, x, y, 4.5); fs(ctx, '#7a4a22', '#4a2a10', 1.5); }
  },
  bush(ctx) {
    shadow(ctx, 30);
    blob(ctx, [[-14, -14, 13], [14, -14, 13], [0, -22, 15], [0, -10, 13]], '#4fae46', '#2b7a2a');
    for (const [x, y, c] of [[-14, -20, '#ff8fb5'], [6, -30, '#fff'], [14, -16, '#ff8fb5'], [-4, -14, '#fff'], [2, -22, '#ffd23f']]) {
      circ(ctx, x, y, 3.2); ctx.fillStyle = c; ctx.fill();
    }
  },
  rocks(ctx) {
    shadow(ctx, 34);
    poly(ctx, [[-30, 0], [-34, -14], [-22, -30], [-4, -28], [4, -12], [0, 0]]); fs(ctx, '#a0a6ae', '#5f656e');
    poly(ctx, [[-30, -14], [-22, -28], [-8, -26], [-14, -16]]); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fill();
    poly(ctx, [[4, 2], [2, -12], [14, -22], [28, -16], [32, 2]]); fs(ctx, '#b2b7be', '#646a73');
    poly(ctx, [[4, -10], [14, -20], [24, -15], [14, -10]]); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fill();
    ell(ctx, -18, -6, 6, 2.5); ctx.fillStyle = 'rgba(90,160,60,.6)'; ctx.fill();
  },
  mushroom(ctx) {
    shadow(ctx, 30);
    const m = (x, y, s) => {
      rrect(ctx, x - 6 * s, y - 22 * s, 12 * s, 22 * s, 4 * s); fs(ctx, '#fff5e6', '#c9b49a', 2);
      ctx.beginPath(); ctx.ellipse(x, y - 20 * s, 20 * s, 18 * s, 0, Math.PI, 0); ctx.closePath(); fs(ctx, '#e8473b', '#a3261d', 2.5);
      for (const [dx, dy, r] of [[-9, -28, 3.5], [5, -33, 3], [11, -24, 2.6], [-2, -24, 2.2]]) { circ(ctx, x + dx * s, y + dy * s, r * s); ctx.fillStyle = '#fff'; ctx.fill(); }
    };
    m(14, -4, .65); m(-8, 2, 1);
  },
  flag(ctx) {
    shadow(ctx, 16);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -88); fs(ctx, null, '#5a5a5a', 4);
    circ(ctx, 0, -90, 4); fs(ctx, '#ffd54a', '#a07a10', 1.5);
    ctx.beginPath(); ctx.moveTo(2, -86); ctx.bezierCurveTo(14, -92, 24, -80, 38, -86); ctx.lineTo(38, -62); ctx.bezierCurveTo(24, -56, 14, -68, 2, -62); ctx.closePath();
    fs(ctx, '#e74c3c', '#9e2a1c', 2.2);
    star(ctx, 20, -74, 6, 2.6); ctx.fillStyle = '#fff'; ctx.fill();
  },
  snowman(ctx) {
    shadow(ctx, 26);
    const wg = (x, y, r) => { const g = ctx.createRadialGradient(x - r * .4, y - r * .4, 1, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(1, '#d6e6f3'); return g; };
    circ(ctx, 0, -20, 21); fs(ctx, wg(0, -20, 21), '#9bbbd6');
    ctx.beginPath(); ctx.moveTo(-17, -28); ctx.lineTo(-33, -44); ctx.moveTo(17, -28); ctx.lineTo(33, -44); fs(ctx, null, '#7a4a22', 3);
    circ(ctx, 0, -50, 14); fs(ctx, wg(0, -50, 14), '#9bbbd6');
    rrect(ctx, -14, -41, 28, 7, 3); fs(ctx, '#e74c3c', '#9e2a1c', 1.5);
    rect(ctx, 6, -38, 6, 12); fs(ctx, '#e74c3c', '#9e2a1c', 1.5);
    for (const x of [-5, 5]) { circ(ctx, x, -53, 2); ctx.fillStyle = '#222'; ctx.fill(); }
    poly(ctx, [[0, -49], [13, -46], [0, -45]]); fs(ctx, '#f28a2c', '#b25a10', 1);
    rect(ctx, -15, -64, 30, 4); fs(ctx, '#2b2b2b'); rect(ctx, -10, -78, 20, 15); fs(ctx, '#2b2b2b');
    rect(ctx, -10, -67, 20, 3); fs(ctx, '#e74c3c');
    for (const y of [-26, -16]) { circ(ctx, 0, y, 2); ctx.fillStyle = '#333'; ctx.fill(); }
  },
  penguin(ctx) {
    shadow(ctx, 30);
    const p = (x, y, s) => {
      ell(ctx, x - 6 * s, y, 6 * s, 2.5 * s); ell(ctx, x + 6 * s, y, 6 * s, 2.5 * s); ctx.fillStyle = '#f39a2c'; ctx.fill();
      ell(ctx, x, y - 24 * s, 16 * s, 24 * s); fs(ctx, '#2d3440', '#12161d', 2);
      ell(ctx, x, y - 19 * s, 10.5 * s, 17 * s); ctx.fillStyle = '#fbfbfb'; ctx.fill();
      ell(ctx, x - 15 * s, y - 22 * s, 4 * s, 11 * s, .35); fs(ctx, '#2d3440');
      ell(ctx, x + 15 * s, y - 22 * s, 4 * s, 11 * s, -.35); fs(ctx, '#2d3440');
      for (const dx of [-5, 5]) { circ(ctx, x + dx * s, y - 36 * s, 3 * s); ctx.fillStyle = '#fff'; ctx.fill(); circ(ctx, x + dx * s + .6, y - 36 * s, 1.6 * s); ctx.fillStyle = '#111'; ctx.fill(); }
      poly(ctx, [[x - 4 * s, y - 31 * s], [x + 4 * s, y - 31 * s], [x, y - 26 * s]]); fs(ctx, '#f39a2c');
      ell(ctx, x - 9 * s, y - 29 * s, 3 * s, 1.6 * s); ctx.fillStyle = 'rgba(255,140,160,.6)'; ctx.fill();
    };
    p(16, -8, .72); p(-8, 2, 1);
  },
};

// ---------- 建築 ----------
const BUILDING = {
  tent(ctx) {
    shadow(ctx, 38, 13, 6);
    poly(ctx, [[30, 0], [46, -10], [16, -66], [0, -56]]); fs(ctx, '#d9823d', '#9b5420');
    poly(ctx, [[-30, 0], [30, 0], [0, -56]]); fs(ctx, '#f4a259', '#b86b2a');
    for (const x of [-15, 15]) { ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(x, 0); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; ctx.stroke(); }
    poly(ctx, [[-10, 0], [10, 0], [0, -30]]); fs(ctx, '#6b3d1d', '#3e220f', 1.5);
    ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(-4, -64); ctx.moveTo(16, -66); ctx.lineTo(13, -73); fs(ctx, null, '#6b3d1d', 3);
  },
  well(ctx) {
    shadow(ctx, 32);
    ctx.beginPath(); ctx.moveTo(-22, -20); ctx.lineTo(-22, -4); ctx.ellipse(0, -4, 22, 8, 0, Math.PI, 0, true); ctx.lineTo(22, -20); ctx.closePath();
    fs(ctx, hgrad(ctx, -22, 22, [[0, '#c9ced6'], [1, '#8f96a1']]), '#5f656e');
    ctx.strokeStyle = 'rgba(60,64,70,.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-22, -12); ctx.lineTo(22, -12); for (const x of [-12, 4, 16]) { ctx.moveTo(x, -20); ctx.lineTo(x, -12); } for (const x of [-18, -4, 10]) { ctx.moveTo(x, -12); ctx.lineTo(x, -4); } ctx.stroke();
    ell(ctx, 0, -20, 22, 8); fs(ctx, '#d6dbe2', '#5f656e');
    ell(ctx, 0, -20, 16, 5.5); ctx.fillStyle = '#2a5f86'; ctx.fill();
    for (const x of [-19, 15]) { rect(ctx, x, -62, 4, 42); fs(ctx, '#8b5a2b', '#5e3a1a', 1.5); }
    poly(ctx, [[-30, -56], [30, -56], [22, -72], [-22, -72]]); fs(ctx, '#c0533e', '#7d2f22');
    ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(0, -38); fs(ctx, null, '#6b4a2a', 1.5);
    rrect(ctx, -5, -40, 10, 9, 2); fs(ctx, '#9b6a3a', '#5e3a1a', 1.5);
  },
  house(ctx) {
    shadow(ctx, 44, 15, 4);
    poly(ctx, [[12, 0], [34, -11], [34, -49], [12, -38]]); fs(ctx, '#ead1a0', '#a98552');
    poly(ctx, [[18, -22], [28, -27], [28, -37], [18, -32]]); fs(ctx, '#8fd3ff', '#5e4630', 1.8);
    rect(ctx, -32, -38, 44, 38); fs(ctx, '#fff2d4', '#b08d55');
    poly(ctx, [[-32, -38], [12, -38], [-10, -62]]); fs(ctx, '#fff2d4', '#b08d55');
    poly(ctx, [[-10, -62], [12, -73], [37, -48], [14, -37]]); fs(ctx, '#e2574c', '#9b332b');
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2;
    for (const t of [.33, .66]) { ctx.beginPath(); ctx.moveTo(-10 + 24 * t, -62 + 25 * t); ctx.lineTo(12 + 25 * t, -73 + 25 * t); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-35, -36); ctx.lineTo(-10, -64); ctx.lineTo(15, -36); fs(ctx, null, '#c2453b', 5);
    rect(ctx, 20, -80, 7, 14); fs(ctx, '#b5523b', '#7a3020', 1.8);
    rrect(ctx, -22, -21, 11, 21, [5, 5, 0, 0]); fs(ctx, '#8b5a2b', '#5e3a1a', 1.8);
    circ(ctx, -13.5, -10, 1.3); ctx.fillStyle = '#ffd54a'; ctx.fill();
    rect(ctx, -4, -31, 11, 11); fs(ctx, '#8fd3ff', '#5e4630', 1.8);
    ctx.beginPath(); ctx.moveTo(1.5, -31); ctx.lineTo(1.5, -20); ctx.moveTo(-4, -25.5); ctx.lineTo(7, -25.5); fs(ctx, null, '#5e4630', 1.3);
    circ(ctx, -10, -48, 4); fs(ctx, '#8fd3ff', '#5e4630', 1.5);
    for (const x of [-30, -20]) { ell(ctx, x, -1, 6, 4); ctx.fillStyle = '#4fae46'; ctx.fill(); }
  },
  windmill(ctx) {
    shadow(ctx, 36);
    const tower = [[-18, 0], [18, 0], [11, -66], [-11, -66]];
    poly(ctx, tower); fs(ctx, '#f3e3c3', '#a8875a');
    poly(ctx, [[0, 0], [18, 0], [11, -66], [0, -66]]); ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fill();
    ctx.strokeStyle = 'rgba(150,110,60,.35)'; ctx.lineWidth = 1.5;
    for (const y of [-20, -40]) { const w = 18 - (7 * -y / 66); ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(w, y); ctx.stroke(); }
    rrect(ctx, -6, -16, 12, 16, [6, 6, 0, 0]); fs(ctx, '#7a4a22', '#4a2a10', 1.5);
    circ(ctx, 0, -44, 4.5); fs(ctx, '#8fd3ff', '#6b4a2a', 1.5);
    ctx.beginPath(); ctx.moveTo(-15, -64); ctx.quadraticCurveTo(-14, -86, 0, -88); ctx.quadraticCurveTo(14, -86, 15, -64); ctx.closePath(); fs(ctx, '#d9534f', '#8f2c28');
    ctx.save(); ctx.translate(0, -72);
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate(.4 + i * Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(52, 0); fs(ctx, null, '#6b4a2a', 3);
      rect(ctx, 12, 1, 40, 11); fs(ctx, '#fffaf0', '#8a6a40', 1.6);
      ctx.beginPath(); for (const x of [22, 32, 42]) { ctx.moveTo(x, 1); ctx.lineTo(x, 12); } ctx.moveTo(12, 6.5); ctx.lineTo(52, 6.5); fs(ctx, null, 'rgba(138,106,64,.6)', 1);
      ctx.restore();
    }
    circ(ctx, 0, 0, 5); fs(ctx, '#6b4a2a', '#3e2a10', 1.5);
    ctx.restore();
  },
  fountain(ctx) {
    shadow(ctx, 44, 15, 0, 4);
    ell(ctx, 0, 0, 40, 15); fs(ctx, '#9aa1ab', '#636a74');
    rect(ctx, -40, -10, 80, 10); ctx.fillStyle = hgrad(ctx, -40, 40, [[0, '#cfd4db'], [1, '#9aa1ab']]); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-40, -10); ctx.lineTo(-40, 0); ctx.moveTo(40, -10); ctx.lineTo(40, 0); fs(ctx, null, '#636a74');
    ell(ctx, 0, -10, 40, 15); fs(ctx, '#dfe3e8', '#636a74');
    ell(ctx, 0, -10, 32, 11); ctx.fillStyle = vgrad(ctx, -20, 0, '#4aaee6', '#8fdcf7'); ctx.fill();
    rect(ctx, -4, -36, 8, 26); fs(ctx, '#cfd4db', '#636a74', 2);
    ell(ctx, 0, -36, 13, 5); fs(ctx, '#dfe3e8', '#636a74', 2);
    ctx.strokeStyle = 'rgba(190,235,255,.95)'; ctx.lineWidth = 3;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -44); ctx.quadraticCurveTo(s * 14, -60, s * 22, -14); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(0, -54); ctx.stroke();
    for (const [x, y] of [[-14, -48], [12, -52], [-24, -20], [24, -22], [4, -58]]) { circ(ctx, x, y, 2); ctx.fillStyle = '#d8f4ff'; ctx.fill(); }
  },
  lighthouse(ctx) {
    shadow(ctx, 36);
    ell(ctx, 0, -2, 30, 10); fs(ctx, '#9aa0a8', '#646a73');
    const tower = [[-17, -2], [17, -2], [10, -98], [-10, -98]];
    poly(ctx, tower); ctx.fillStyle = '#fbfbf7'; ctx.fill();
    ctx.save(); poly(ctx, tower); ctx.clip();
    ctx.fillStyle = '#e2483d'; ctx.fillRect(-20, -38, 40, 18); ctx.fillRect(-20, -76, 40, 18);
    ctx.fillStyle = 'rgba(0,0,0,.1)'; ctx.fillRect(0, -100, 20, 100);
    ctx.restore();
    poly(ctx, tower); fs(ctx, null, '#7a3a30');
    rrect(ctx, -5, -16, 10, 14, [5, 5, 0, 0]); fs(ctx, '#6b3d1d', '#3e220f', 1.5);
    rect(ctx, -3, -54, 6, 8); fs(ctx, '#8fd3ff', '#5e4630', 1.4);
    const g = ctx.createRadialGradient(0, -110, 2, 0, -110, 42); g.addColorStop(0, 'rgba(255,240,150,.75)'); g.addColorStop(1, 'rgba(255,240,150,0)');
    circ(ctx, 0, -110, 42); ctx.fillStyle = g; ctx.fill();
    rect(ctx, -15, -104, 30, 6); fs(ctx, '#3d4450', '#22262e', 1.5);
    rect(ctx, -9, -120, 18, 16); fs(ctx, '#ffe680', '#6a5a2a', 2);
    ctx.beginPath(); ctx.moveTo(-3, -120); ctx.lineTo(-3, -104); ctx.moveTo(3, -120); ctx.lineTo(3, -104); fs(ctx, null, '#6a5a2a', 1.2);
    poly(ctx, [[-13, -119], [13, -119], [0, -136]]); fs(ctx, '#e2483d', '#8a2e27');
    circ(ctx, 0, -138, 3); fs(ctx, '#ffd54a', '#a07a10', 1);
  },
  torii(ctx) {
    shadow(ctx, 44);
    for (const x of [-30, 22]) {
      rect(ctx, x, -64, 8, 64); fs(ctx, hgrad(ctx, x, x + 8, [[0, '#f0614b'], [1, '#c23a26']]), '#8c2414', 2);
      rect(ctx, x - 1.5, -7, 11, 7); fs(ctx, '#2b2b2b');
    }
    rect(ctx, -38, -52, 76, 7); fs(ctx, '#e04b35', '#8c2414', 2);
    rect(ctx, -3, -64, 6, 12); fs(ctx, '#e04b35', '#8c2414', 1.5);
    ctx.beginPath(); ctx.moveTo(-45, -68); ctx.quadraticCurveTo(0, -60, 45, -68); ctx.lineTo(44, -61); ctx.quadraticCurveTo(0, -53, -44, -61); ctx.closePath(); fs(ctx, '#e04b35', '#8c2414', 2);
    ctx.beginPath(); ctx.moveTo(-53, -82); ctx.quadraticCurveTo(0, -70, 53, -82); ctx.lineTo(48, -73); ctx.quadraticCurveTo(0, -64, -48, -73); ctx.closePath(); fs(ctx, '#2b2b2b', '#111', 2);
    rect(ctx, -7, -64, 14, 10); fs(ctx, '#f6e7b8', '#8c6a20', 1.2);
  },
  academy(ctx) {
    shadow(ctx, 56, 16, 0, 4);
    rect(ctx, -52, -8, 104, 8); fs(ctx, '#d9d4c8', '#8f887a', 2);
    rect(ctx, -47, -14, 94, 6); fs(ctx, '#ebe6da', '#8f887a', 2);
    rect(ctx, -40, -58, 80, 44); fs(ctx, '#cdb98f', '#8f7a52', 2);
    rrect(ctx, -10, -40, 20, 26, [10, 10, 0, 0]); fs(ctx, '#7a4a22', '#4a2a10', 1.8);
    for (const x of [-36, -22, 22, 36]) {
      rect(ctx, x - 4.5, -56, 9, 42); fs(ctx, hgrad(ctx, x - 4.5, x + 4.5, [[0, '#fffdf6'], [.6, '#f3ecda'], [1, '#d9cfb6']]), '#a89a7a', 1.6);
      rect(ctx, x - 6.5, -59, 13, 4); fs(ctx, '#f6f0e0', '#a89a7a', 1.4);
    }
    rect(ctx, -48, -67, 96, 9); fs(ctx, '#f4ecda', '#a89a7a', 2);
    poly(ctx, [[-52, -67], [52, -67], [0, -94]]); fs(ctx, '#f8f1e2', '#a89a7a');
    circ(ctx, 0, -77, 7); fs(ctx, '#f2c14e', '#a77d12', 1.8);
    poly(ctx, [[-4, -80], [4, -80], [4, -74], [0, -76], [-4, -74]]); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -94); ctx.lineTo(0, -108); fs(ctx, null, '#5a5a5a', 2.5);
    poly(ctx, [[1, -108], [18, -104], [1, -99]]); fs(ctx, '#3f8fd8', '#1f4f8c', 1.5);
  },
  castle(ctx) {
    shadow(ctx, 60, 18, 0, 4);
    const stone = '#d3d7de', stroke = '#7f8693';
    rect(ctx, -18, -88, 36, 56); fs(ctx, hgrad(ctx, -18, 18, [[0, '#e3e6eb'], [1, '#b9bec7']]), stroke);
    rect(ctx, -4, -76, 8, 12); fs(ctx, '#3d4450');
    poly(ctx, [[-23, -86], [23, -86], [0, -122]]); fs(ctx, hgrad(ctx, -23, 23, [[0, '#6b95e6'], [1, '#3a62b5']]), '#24467f');
    ctx.beginPath(); ctx.moveTo(0, -122); ctx.lineTo(0, -138); fs(ctx, null, '#555', 2);
    poly(ctx, [[1, -138], [16, -134], [1, -129]]); fs(ctx, '#e74c3c', '#9e2a1c', 1.2);
    rect(ctx, -40, -38, 80, 38); fs(ctx, hgrad(ctx, -40, 40, [[0, '#dde0e6'], [1, '#b8bdc6']]), stroke);
    for (let x = -40; x < 40; x += 12) { rect(ctx, x, -45, 7, 7); fs(ctx, stone, stroke, 1.6); }
    ctx.strokeStyle = 'rgba(120,126,138,.45)'; ctx.lineWidth = 1.4; ctx.beginPath();
    for (const [x, y] of [[-34, -28], [-20, -16], [20, -26], [28, -12], [-30, -8], [10, -32]]) { ctx.moveTo(x, y); ctx.lineTo(x + 9, y); }
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-11, -16); ctx.arc(0, -16, 11, Math.PI, 0); ctx.lineTo(11, 0); ctx.closePath(); fs(ctx, '#5b3a22', '#2e1d10', 2);
    ctx.beginPath(); for (const x of [-6, 0, 6]) { ctx.moveTo(x, -25); ctx.lineTo(x, 0); } ctx.moveTo(-11, -12); ctx.lineTo(11, -12); fs(ctx, null, 'rgba(30,20,10,.7)', 1.4);
    for (const [x0, dark] of [[-54, false], [32, true]]) {
      rect(ctx, x0, -64, 22, 64); fs(ctx, hgrad(ctx, x0, x0 + 22, [[0, dark ? '#cdd1d8' : '#e6e9ee'], [1, dark ? '#a3a9b3' : '#bfc4cc']]), stroke);
      rect(ctx, x0 + 8, -46, 6, 12); fs(ctx, '#3d4450');
      poly(ctx, [[x0 - 4, -62], [x0 + 26, -62], [x0 + 11, -96]]); fs(ctx, hgrad(ctx, x0 - 4, x0 + 26, [[0, '#6b95e6'], [1, '#3a62b5']]), '#24467f');
    }
  },
  trophy(ctx) {
    shadow(ctx, 32);
    poly(ctx, [[-22, 0], [22, 0], [22, -22], [-22, -22]]); fs(ctx, hgrad(ctx, -22, 22, [[0, '#f1ede4'], [1, '#bdb5a5']]), '#8a8170');
    ell(ctx, 0, -22, 22, 6); fs(ctx, '#f8f5ee', '#8a8170', 2);
    const gold = hgrad(ctx, -24, 24, [[0, '#fff2a8'], [.45, '#f4c430'], [1, '#b98300']]);
    poly(ctx, [[-14, -24], [14, -24], [9, -36], [-9, -36]]); fs(ctx, gold, '#8a5f00', 2);
    rect(ctx, -4, -50, 8, 15); fs(ctx, gold, '#8a5f00', 2);
    ctx.lineWidth = 5; ctx.strokeStyle = '#d9a400';
    ctx.beginPath(); ctx.arc(-22, -70, 10, Math.PI * .5, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(22, -70, 10, -Math.PI * .5, Math.PI * .5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-24, -84); ctx.lineTo(24, -84); ctx.quadraticCurveTo(24, -52, 0, -48); ctx.quadraticCurveTo(-24, -52, -24, -84); ctx.closePath(); fs(ctx, gold, '#8a5f00', 2.5);
    ell(ctx, 0, -84, 24, 6); fs(ctx, '#fff3b0', '#8a5f00', 2);
    star(ctx, 0, -66, 9, 4); fs(ctx, '#fffbe6', '#c79400', 1.2);
    for (const [x, y, s] of [[-32, -92, 5], [30, -96, 4], [34, -44, 3.5], [-34, -40, 3]]) { star(ctx, x, y, s, s * .3, 4); ctx.fillStyle = '#fff6b0'; ctx.fill(); }
  },
};

// ================= 更多植物 =================
function fruitTree(ctx, color, outline, fruit, fruitStroke, trunkCol = '#8b5a2b', r = 4.2) {
  roundTree(ctx, color, outline, trunkCol);
  for (const [x, y] of [[-14, -58], [10, -66], [17, -46], [-19, -40], [2, -44], [-4, -72], [22, -58]]) {
    circ(ctx, x, y, r); fs(ctx, fruit, fruitStroke, 1.3);
    circ(ctx, x - r * .35, y - r * .35, r * .35); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill();
  }
}
function stem(ctx, x0, y0, x1, y1, col = '#4f9e36', lw = 2.5) {
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 + 3, (y0 + y1) / 2, x1, y1); fs(ctx, null, col, lw);
}
function leaf(ctx, x, y, len, ang, col = '#5cb83c', stroke = '#3a7f25', w = .38) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len / 2, -len * w, len, 0); ctx.quadraticCurveTo(len / 2, len * w, 0, 0); ctx.closePath();
  fs(ctx, col, stroke, 1.4);
  ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(len * .85, 0); fs(ctx, null, 'rgba(255,255,255,.35)', 1);
  ctx.restore();
}
function petalFlower(ctx, x, y, r, n, col, center = '#ffcf3a', stroke = null) {
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n;
    ell(ctx, x + Math.cos(a) * r * .9, y + Math.sin(a) * r * .9, r * .75, r * .42, a); fs(ctx, col, stroke || shade(col, -.25), 1.1);
  }
  circ(ctx, x, y, r * .5); fs(ctx, center, shade(center, -.3), 1);
}
function pot(ctx, w = 16, h = 14, col = '#d0794a') {
  poly(ctx, [[-w, -h], [w, -h], [w * .75, 0], [-w * .75, 0]]); fs(ctx, col, shade(col, -.35), 2);
  rect(ctx, -w - 2, -h - 4, w * 2 + 4, 5); fs(ctx, shade(col, .1), shade(col, -.35), 2);
}

const PLANTS = {
  birch(ctx) {
    shadow(ctx, 26);
    poly(ctx, [[-5, 0], [5, 0], [4, -46], [-4, -46]]); fs(ctx, '#f4f1ea', '#9c958a', 2);
    ctx.fillStyle = '#4a4540';
    for (const [x, y, w] of [[-5, -10, 5], [1, -20, 4], [-5, -30, 4], [0, -40, 4]]) ctx.fillRect(x, y, w, 2.2);
    blob(ctx, [[0, -74, 16], [-11, -60, 14], [11, -62, 14], [0, -52, 15]], '#a3d95c', '#5f9a2e');
  },
  willow(ctx) {
    shadow(ctx, 36);
    trunk(ctx, 34, 6, '#7a5230');
    blob(ctx, [[0, -62, 24], [-17, -52, 18], [17, -52, 18]], '#8cc65a', '#4f8a30');
    ctx.lineCap = 'round';
    for (let x = -34; x <= 34; x += 7) {
      ctx.beginPath(); ctx.moveTo(x * .7, -50); ctx.quadraticCurveTo(x * 1.05, -36, x * 1.05, -16 + Math.abs(x) * .25);
      fs(ctx, null, x % 2 ? '#6fae45' : '#83c255', 3);
    }
  },
  ginkgo: ctx => roundTree(ctx, '#f6c93a', '#bf8e10', '#7a5230', [[-12, -56, '#ffe48a'], [10, -66, '#ffe48a'], [16, -46, '#e8a90f'], [-18, -42, '#e8a90f']]),
  jacaranda: ctx => roundTree(ctx, '#a98be0', '#6c4fb0', '#6b4a35', [[-12, -58, '#d8c8f7'], [12, -66, '#d8c8f7'], [18, -46, '#8a6ad0'], [-18, -42, '#d8c8f7'], [2, -46, '#8a6ad0']]),
  goldenshower(ctx) {
    roundTree(ctx, '#6bbf4a', '#3e7f2a', '#7a5230');
    for (const [x, y] of [[-20, -38], [-8, -34], [6, -36], [18, -38], [-14, -50], [12, -52], [0, -58]]) {
      ell(ctx, x, y + 6, 3.6, 8); fs(ctx, '#ffd83a', '#c99a00', 1.2);
    }
  },
  kapok(ctx) {
    shadow(ctx, 30);
    trunk(ctx, 56, 6, '#8a7560');
    ctx.lineCap = 'round';
    for (const [x0, y0, x1, y1] of [[0, -40, -24, -54], [0, -48, 22, -62], [0, -56, -12, -72], [0, -56, 10, -78], [-14, -50, -30, -46]]) {
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); fs(ctx, null, '#7a6550', 3.5);
    }
    for (const [x, y] of [[-24, -56], [22, -64], [-12, -74], [10, -80], [-30, -48], [4, -66], [-4, -50], [14, -50]]) petalFlower(ctx, x, y, 5, 5, '#e8452f', '#ffd23f');
  },
  apple: ctx => fruitTree(ctx, '#62b84a', '#357a2a', '#e53935', '#9e1b1b'),
  orange: ctx => fruitTree(ctx, '#3f9a3a', '#23662a', '#ff9a1f', '#c46a00', '#6e4a2a', 4.6),
  peach: ctx => roundTree(ctx, '#ff8fb0', '#d0567c', '#6e4436', [[-12, -58, '#fff'], [12, -66, '#ff5c8a'], [18, -46, '#fff'], [-18, -42, '#ff5c8a'], [3, -42, '#fff'], [-4, -74, '#ff5c8a']]),
  cypress(ctx) {
    shadow(ctx, 18);
    rect(ctx, -3, -12, 6, 12); fs(ctx, '#7a4a22', '#4a2a10', 1.5);
    ctx.beginPath(); ctx.moveTo(0, -108); ctx.quadraticCurveTo(19, -64, 12, -12); ctx.lineTo(-12, -12); ctx.quadraticCurveTo(-19, -64, 0, -108); ctx.closePath();
    fs(ctx, hgrad(ctx, -16, 16, [[0, '#4aa06a'], [.5, '#2f7d4f'], [1, '#1f5c39']]), '#174a2d', 2.5);
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2;
    for (const y of [-80, -60, -40]) { ctx.beginPath(); ctx.moveTo(-8, y); ctx.quadraticCurveTo(-2, y - 6, 4, y); ctx.stroke(); }
  },
  baobab(ctx) {
    shadow(ctx, 30);
    poly(ctx, [[-15, 0], [15, 0], [11, -52], [-11, -52]]); fs(ctx, hgrad(ctx, -15, 15, [[0, '#c29a6e'], [1, '#8c6a46']]), '#5e452c', 2.5);
    ctx.beginPath(); for (const x of [-7, 0, 7]) { ctx.moveTo(x, -6); ctx.lineTo(x * .8, -46); } fs(ctx, null, 'rgba(70,50,30,.35)', 1.5);
    ctx.lineCap = 'round';
    for (const [x1, y1] of [[-24, -64], [-8, -70], [10, -70], [24, -62]]) { ctx.beginPath(); ctx.moveTo(x1 * .3, -52); ctx.lineTo(x1, y1); fs(ctx, null, '#8c6a46', 4); }
    for (const [x, y] of [[-24, -68], [-8, -74], [10, -74], [24, -66]]) { ell(ctx, x, y, 11, 6); fs(ctx, '#6bbf4a', '#3e7f2a', 2); }
  },
  banana(ctx) {
    shadow(ctx, 30);
    rect(ctx, -5, -50, 10, 50); fs(ctx, hgrad(ctx, -5, 5, [[0, '#a9bd5a'], [1, '#7f9440']]), '#5a6b2a', 2);
    for (const [a, l] of [[Math.PI * 1.12, 40], [Math.PI * 1.4, 38], [Math.PI * 1.62, 38], [Math.PI * 1.88, 40], [Math.PI * .95, 34], [Math.PI * .1, 34]]) {
      ctx.save(); ctx.translate(0, -50); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(l * .5, -14, l, 6); ctx.quadraticCurveTo(l * .5, 8, 0, 0); ctx.closePath();
      fs(ctx, '#7ccf4f', '#3f8a2a', 1.8);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(l * .5, -4, l, 6); fs(ctx, null, 'rgba(255,255,255,.4)', 1.2);
      ctx.restore();
    }
    for (const [x, y] of [[7, -44], [11, -40], [7, -38], [11, -34], [7, -32]]) { ctx.beginPath(); ctx.ellipse(x, y, 6, 2.4, -.5, 0, Math.PI * 2); fs(ctx, '#ffd83a', '#b88d00', 1.1); }
  },
  bamboo(ctx) {
    shadow(ctx, 30);
    for (const [x, h, c] of [[-16, 82, '#5fae3f'], [-5, 100, '#6dbb45'], [6, 88, '#62b342'], [17, 74, '#74c24c']]) {
      rect(ctx, x - 2.8, -h, 5.6, h); fs(ctx, c, '#3a7a22', 1.6);
      ctx.strokeStyle = '#3a7a22'; ctx.lineWidth = 1.6;
      for (let y = -12; y > -h; y -= 14) { ctx.beginPath(); ctx.moveTo(x - 3.5, y); ctx.lineTo(x + 3.5, y); ctx.stroke(); }
      for (let y = -h + 8; y < -20; y += 22) { leaf(ctx, x + 2, y, 14, -.5, '#7fcf52', '#3f8a2a'); leaf(ctx, x - 2, y + 7, 12, Math.PI + .5, '#7fcf52', '#3f8a2a'); }
    }
  },
  tea(ctx) {
    shadow(ctx, 40);
    for (const [y, xs] of [[-18, [-20, 0, 20]], [-6, [-28, -8, 12, 30]]]) {
      for (const x of xs) blob(ctx, [[x, y, 10], [x - 6, y + 2, 8], [x + 6, y + 2, 8]], '#3f8f3a', '#245c22', 2);
    }
    for (const [x, y] of [[-22, -26], [0, -27], [20, -26], [-28, -14], [-8, -15], [12, -15], [30, -14]]) { leaf(ctx, x - 3, y, 6, -.6, '#8ad65c', '#4f9a35'); }
  },
  cactus(ctx) {
    shadow(ctx, 24);
    ell(ctx, 0, -1, 16, 5); ctx.fillStyle = '#e9d29a'; ctx.fill();
    const path = () => { ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, -60); ctx.moveTo(0, -24); ctx.lineTo(-17, -24); ctx.lineTo(-17, -44); ctx.moveTo(0, -34); ctx.lineTo(15, -34); ctx.lineTo(15, -50); };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    path(); fs(ctx, null, '#2e6b2e', 17); path(); fs(ctx, null, '#4caf50', 12);
    path(); ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 2; ctx.stroke();
    petalFlower(ctx, 0, -64, 4, 6, '#ff7aa8', '#ffd23f');
  },
  succulent(ctx) {
    shadow(ctx, 22);
    pot(ctx, 15, 14, '#d0794a');
    for (const [r, n, c] of [[14, 8, '#7fbf8f'], [9, 6, '#95d3a3'], [4.5, 5, '#b4e5bd']]) {
      for (let i = 0; i < n; i++) {
        const a = i * Math.PI * 2 / n + r;
        ctx.save(); ctx.translate(0, -22); ctx.scale(1, .6); ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(r * .5, -r * .5, r * 1.3, 0); ctx.quadraticCurveTo(r * .5, r * .5, 0, 0);
        fs(ctx, c, '#4a8a5a', 1.2); ctx.restore();
      }
    }
    circ(ctx, 0, -22, 2); ctx.fillStyle = '#f39ab8'; ctx.fill();
  },
  sunflower(ctx) {
    shadow(ctx, 26);
    for (const [x, h] of [[-12, 60], [4, 78], [16, 54]]) {
      stem(ctx, x * .4, 0, x, -h, '#4f9e36', 3);
      leaf(ctx, x * .6, -h * .45, 14, -.4, '#5cb83c', '#3a7f25'); leaf(ctx, x * .6, -h * .3, 12, Math.PI + .4, '#5cb83c', '#3a7f25');
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ell(ctx, x + Math.cos(a) * 9, -h + Math.sin(a) * 9, 5, 2.6, a); fs(ctx, '#ffcf26', '#d69a00', 1); }
      circ(ctx, x, -h, 6.5); fs(ctx, '#7a4a22', '#4a2a10', 1.4);
      circ(ctx, x - 2, -h - 2, 1.5); ctx.fillStyle = '#a0703a'; ctx.fill();
    }
  },
  tulip(ctx) {
    shadow(ctx, 26);
    const cols = [['#e8453c', '#9e1f18'], ['#ffd23f', '#c49400'], ['#ff8fb5', '#c9557e'], ['#9b6ad6', '#5d3a9a'], ['#ff8a3d', '#c25a10']];
    [[-18, -28], [-8, -36], [4, -30], [14, -38], [22, -26]].forEach(([x, y], i) => {
      stem(ctx, x, 0, x, y); leaf(ctx, x, -8, 11, -1.1 + (i % 2) * 2.2 - .0, '#5cb83c', '#3a7f25');
      const [c, s] = cols[i];
      ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.quadraticCurveTo(x - 7, y - 11, x - 3.5, y - 13); ctx.lineTo(x, y - 9); ctx.lineTo(x + 3.5, y - 13); ctx.quadraticCurveTo(x + 7, y - 11, x + 6, y); ctx.quadraticCurveTo(x, y + 4, x - 6, y);
      fs(ctx, c, s, 1.6);
    });
  },
  rose(ctx) {
    shadow(ctx, 30);
    blob(ctx, [[-14, -16, 13], [14, -16, 13], [0, -26, 15], [0, -12, 13]], '#3f8f3a', '#245c22');
    for (const [x, y] of [[-14, -22], [8, -32], [16, -16], [-4, -14], [-2, -34], [-20, -10]]) {
      circ(ctx, x, y, 5); fs(ctx, '#e53950', '#8f1a2c', 1.3);
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 1.5); fs(ctx, null, '#8f1a2c', 1.1);
    }
  },
  hydrangea(ctx) {
    shadow(ctx, 32);
    blob(ctx, [[-14, -14, 12], [14, -14, 12], [0, -20, 14]], '#4f9a45', '#2f6a2a');
    for (const [x, y, c] of [[-16, -24, '#7d9cf0'], [2, -32, '#a38be6'], [18, -22, '#7d9cf0'], [-2, -16, '#b49ae8']]) {
      circ(ctx, x, y, 10); fs(ctx, c, shade(c, -.3), 1.6);
      for (const [dx, dy] of [[-4, -3], [3, -4], [0, 2], [5, 2], [-5, 3]]) { circ(ctx, x + dx, y + dy, 1.6); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill(); }
    }
  },
  hibiscus(ctx) {
    shadow(ctx, 30);
    blob(ctx, [[-14, -16, 13], [14, -16, 13], [0, -28, 15], [0, -12, 13]], '#4aa041', '#2a6a28');
    for (const [x, y] of [[-12, -26], [12, -30], [2, -14]]) {
      petalFlower(ctx, x, y, 7, 5, '#ff3b5c', '#ffe066', '#b3122e');
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 5, y - 6); fs(ctx, null, '#ffe066', 1.6);
    }
  },
  daisy(ctx) {
    shadow(ctx, 30);
    for (const [x, y] of [[-20, -6], [-8, -12], [6, -8], [18, -12], [-14, 2], [12, 0], [0, -2], [26, -2]]) {
      stem(ctx, x, y + 6, x, y, '#4f9e36', 1.8);
      petalFlower(ctx, x, y - 2, 4, 8, '#ffffff', '#ffcf3a', '#c9c3b5');
    }
  },
  fern(ctx) {
    shadow(ctx, 30);
    for (const a of [-2.6, -2.2, -1.85, -1.55, -1.25, -.9, -.5]) {
      const L = 40, ex = Math.cos(a) * L, ey = Math.sin(a) * L * .9;
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(ex * .5, ey - 10, ex, ey + 4); fs(ctx, null, '#3f8a2a', 2);
      for (let t = .2; t < 1; t += .14) {
        const px = ex * t, py = -4 + (ey + 8) * t - Math.sin(t * Math.PI) * 10 * (1 - t);
        ell(ctx, px, py, 4.5 * (1 - t * .6), 2, a + 1.4); ctx.fillStyle = '#5cb83c'; ctx.fill();
        ell(ctx, px, py, 4.5 * (1 - t * .6), 2, a - 1.4); ctx.fill();
      }
    }
  },
  monstera(ctx) {
    shadow(ctx, 28);
    pot(ctx, 15, 16, '#e8e2d6');
    for (const [x, y, a, s] of [[-14, -48, -.5, 1], [12, -54, .4, 1.1], [0, -36, 0, .9]]) {
      stem(ctx, 0, -18, x, y + 8, '#3f8a2a', 2.5);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.bezierCurveTo(-22, 6, -18, -16, 0, -14); ctx.bezierCurveTo(18, -16, 22, 6, 0, 14); ctx.closePath();
      fs(ctx, '#2f8f4a', '#1c5c2f', 2);
      ctx.strokeStyle = '#e8f3e0'; ctx.lineWidth = 2.2;
      for (const [x1, y1, x2, y2] of [[-15, -4, -7, -2], [-15, 4, -6, 3], [15, -4, 7, -2], [15, 4, 6, 3]]) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
      ctx.restore();
    }
  },
  bonsai(ctx) {
    shadow(ctx, 30);
    rect(ctx, -22, -12, 44, 12); fs(ctx, '#4a6fa5', '#2c4670', 2);
    rect(ctx, -25, -15, 50, 4); fs(ctx, '#5b82bb', '#2c4670', 1.6);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.bezierCurveTo(-10, -26, 14, -34, 0, -48); ctx.moveTo(4, -32); ctx.quadraticCurveTo(16, -36, 22, -44);
    fs(ctx, null, '#5e3a1a', 9); ctx.stroke(); ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 6; ctx.stroke();
    for (const [x, y, rx] of [[0, -54, 18], [22, -48, 12], [-14, -42, 12]]) { ell(ctx, x, y, rx, 7); fs(ctx, '#3f8f3a', '#245c22', 2); ell(ctx, x - 3, y - 2, rx * .6, 3); ctx.fillStyle = '#6cc25a'; ctx.fill(); }
  },
  reeds(ctx) {
    shadow(ctx, 22);
    for (const [x, h, b] of [[-14, 52, -4], [-6, 64, 2], [2, 58, 6], [10, 70, 10], [18, 50, 14]]) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x, -h * .6, x + b * .5, -h); fs(ctx, null, '#6f9a3a', 2.2);
      ell(ctx, x + b * .5, -h + 4, 3.2, 8, b * .02); fs(ctx, '#8a5a32', '#5e3a1a', 1.2);
    }
    for (const [x, a] of [[-10, -1.2], [6, -1.9], [14, -1.1]]) leaf(ctx, x, -6, 18, a, '#7fae4a', '#4f7a2a', .22);
  },
  lotus(ctx) {
    ell(ctx, 0, -2, 36, 14); ctx.fillStyle = vgrad(ctx, -14, 12, '#3a9bd6', '#76d4f3'); ctx.fill(); ctx.strokeStyle = '#2c7fb3'; ctx.lineWidth = 2; ctx.stroke();
    for (const [x, y, r] of [[-18, 0, 9], [16, 2, 8], [-4, 6, 7]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.ellipse(x, y, r, r * .5, 0, .4, Math.PI * 2 - .4); ctx.closePath(); fs(ctx, '#4caf50', '#2e7d32', 1.4); }
    for (const [a, l, c] of [[-1.2, 13, '#ffb6cf'], [-1.9, 13, '#ffb6cf'], [-.6, 11, '#ff9fc2'], [-2.5, 11, '#ff9fc2'], [-1.57, 15, '#ffd0e0']]) {
      ctx.save(); ctx.translate(4, -8); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(l * .5, -5, l, 0); ctx.quadraticCurveTo(l * .5, 5, 0, 0); fs(ctx, c, '#d0567c', 1.2); ctx.restore();
    }
    circ(ctx, 4, -9, 3); fs(ctx, '#ffd23f', '#c99a00', 1);
  },
  topiary(ctx) {
    shadow(ctx, 22);
    pot(ctx, 13, 14, '#c9a06b');
    rect(ctx, -2, -60, 4, 46); fs(ctx, '#7a4a22');
    for (const [y, r] of [[-26, 12], [-48, 10], [-66, 8]]) blob(ctx, [[0, y, r]], '#3f9a45', '#24622a', 2.5);
  },
  xmastree(ctx) {
    pineTree(ctx, false);
    for (const [x, y, c] of [[-20, -16, '#e53935'], [14, -18, '#ffd23f'], [-8, -36, '#3f8fd8'], [12, -40, '#e53935'], [-4, -58, '#ffd23f'], [22, -14, '#3f8fd8'], [0, -24, '#e86ba5']]) {
      circ(ctx, x, y, 3.6); fs(ctx, c, shade(c, -.4), 1.2);
    }
    ctx.beginPath(); ctx.moveTo(-28, -22); ctx.quadraticCurveTo(0, -12, 28, -28); ctx.moveTo(-22, -44); ctx.quadraticCurveTo(0, -36, 22, -48); fs(ctx, null, '#ffd23f', 2);
    star(ctx, 0, -92, 9, 4); fs(ctx, '#ffd23f', '#c08a00', 1.5);
  },
};

const DECOR2 = {
  scarecrow(ctx) {
    shadow(ctx, 22);
    rect(ctx, -2, -60, 4, 60); fs(ctx, '#8b5a2b', '#5e3a1a', 1.5);
    rect(ctx, -26, -48, 52, 4); fs(ctx, '#8b5a2b', '#5e3a1a', 1.5);
    poly(ctx, [[-16, -50], [16, -50], [13, -20], [-13, -20]]); fs(ctx, '#4a78d0', '#24467f', 2);
    rect(ctx, -6, -46, 4, 6); fs(ctx, '#e74c3c'); rect(ctx, 4, -34, 5, 5); fs(ctx, '#ffd23f');
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 24, -46); ctx.lineTo(s * 30, -40); ctx.moveTo(s * 24, -46); ctx.lineTo(s * 31, -46); fs(ctx, null, '#e0b84a', 2); }
    circ(ctx, 0, -60, 11); fs(ctx, '#f2dca8', '#a8875a', 2);
    for (const x of [-4, 4]) { circ(ctx, x, -62, 1.6); ctx.fillStyle = '#333'; ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, -58, 4, .2, Math.PI - .2); fs(ctx, null, '#a0522d', 1.4);
    ell(ctx, 0, -70, 18, 4); fs(ctx, '#d9a441', '#8a6420', 1.6);
    ctx.beginPath(); ctx.moveTo(-9, -70); ctx.quadraticCurveTo(-8, -84, 0, -84); ctx.quadraticCurveTo(8, -84, 9, -70); fs(ctx, '#e0b84a', '#8a6420', 1.6);
  },
  fence(ctx) {
    shadow(ctx, 40, 8);
    for (const x of [-36, -18, 0, 18, 36]) {
      poly(ctx, [[x - 4, 0], [x + 4, 0], [x + 4, -26], [x, -31], [x - 4, -26]]); fs(ctx, '#f4e3c3', '#a8875a', 1.8);
    }
    for (const y of [-20, -9]) { rect(ctx, -40, y, 80, 4); fs(ctx, '#e8d2a6', '#a8875a', 1.5); }
  },
  haybale(ctx) {
    shadow(ctx, 32);
    for (const [x, y] of [[-14, 0], [14, 0], [0, -20]]) {
      rrect(ctx, x - 16, y - 18, 32, 18, 5); fs(ctx, '#f0cf6a', '#b0882a', 2);
      ctx.beginPath(); for (const dx of [-8, 0, 8]) { ctx.moveTo(x + dx, y - 16); ctx.lineTo(x + dx + 2, y - 2); } fs(ctx, null, 'rgba(160,120,30,.45)', 1.2);
      ctx.beginPath(); ctx.moveTo(x - 16, y - 9); ctx.lineTo(x + 16, y - 9); fs(ctx, null, '#c0392b', 1.6);
    }
  },
};

// ================= 動物（面向右，基準點在腳底中央） =================
function eye(ctx, x, y, r = 2.3) {
  circ(ctx, x, y, r); ctx.fillStyle = '#22252b'; ctx.fill();
  circ(ctx, x + r * .35, y - r * .35, r * .38); ctx.fillStyle = '#fff'; ctx.fill();
}
function blush(ctx, x, y) { ell(ctx, x, y, 3.2, 2); ctx.fillStyle = 'rgba(255,120,140,.45)'; ctx.fill(); }
function quad(ctx, o) {
  const B = o.body, S = o.stroke || shade(B, -.35), H = o.head || B, legH = o.legH ?? 12, by = -(legH + (o.ry ?? 13));
  shadow(ctx, 26, 8);
  // 尾巴
  if (o.tail === 'curly') { ctx.beginPath(); ctx.arc(-25, by - 2, 4, Math.PI * .2, Math.PI * 1.8); fs(ctx, null, S, 2.4); }
  else if (o.tail === 'long') { ctx.beginPath(); ctx.moveTo(-22, by - 4); ctx.quadraticCurveTo(-34, by + 4, -30, by + 18); fs(ctx, null, o.mane || S, 5); }
  else if (o.tail === 'fluff') { circ(ctx, -24, by - 3, 5); fs(ctx, o.tailCol || '#fff', S, 1.6); }
  else if (o.tail) { ctx.beginPath(); ctx.moveTo(-22, by - 2); ctx.quadraticCurveTo(-30, by + 4, -28, by + 12); fs(ctx, null, S, 2); circ(ctx, -28, by + 13, 2.6); ctx.fillStyle = o.mane || S; ctx.fill(); }
  // 腳
  const legs = [[-15, shade(B, -.18)], [8, shade(B, -.18)], [-9, B], [14, B]];
  for (const [x, c] of legs) {
    rrect(ctx, x - 3.5, -legH - 4, 7, legH + 4, 3); fs(ctx, o.legCol || c, S, 1.6);
    rect(ctx, x - 3.5, -3, 7, 3); ctx.fillStyle = o.hoof || shade(o.legCol || c, -.4); ctx.fill();
  }
  // 身體
  if (o.wool) blob(ctx, [[-14, by, 11], [-2, by - 4, 12], [10, by, 11], [-4, by + 5, 11], [6, by + 4, 10], [-16, by + 4, 9]], B, S, 2);
  else if (o.boxy) { rrect(ctx, -24, by - o.ry, 46, o.ry * 2, o.ry); fs(ctx, B, S, 2.2); }
  else { ell(ctx, -2, by, o.rx ?? 22, o.ry ?? 13); fs(ctx, B, S, 2.2); }
  if (o.belly) { ell(ctx, 0, by + (o.ry ?? 13) * .45, 13, 5); ctx.fillStyle = o.belly; ctx.fill(); }
  if (o.spots) for (const [x, y, rx, ry] of o.spots) { ell(ctx, x, by + y, rx, ry, .3); ctx.fillStyle = o.spotCol; ctx.fill(); }
  // 頸 / 頭
  const hx = o.hx ?? 18, hy = by + (o.hy ?? -12), hr = o.hr ?? 12;
  if (o.neck) { poly(ctx, [[hx - 12, by - 4], [hx - 2, by - 6], [hx + 2, hy + 4], [hx - 8, hy + 4]]); fs(ctx, B, S, 2); }
  if (o.mane) { ctx.beginPath(); ctx.moveTo(hx - 10, hy - 8); ctx.quadraticCurveTo(hx - 20, hy + 6, hx - 14, by - 2); fs(ctx, null, o.mane, 6); }
  // 耳朵
  const ear = (x, y, flip) => {
    if (o.ears === 'floppy') { ell(ctx, x + flip * 5, y + 4, 7, 3.5, flip * .5); fs(ctx, o.earCol || H, S, 1.6); }
    else if (o.ears === 'round') { circ(ctx, x, y, 5); fs(ctx, o.earCol || H, S, 1.6); circ(ctx, x, y, 2.4); ctx.fillStyle = o.earIn || 'rgba(255,170,180,.8)'; ctx.fill(); }
    else if (o.ears === 'small') { circ(ctx, x, y + 2, 3); fs(ctx, o.earCol || H, S, 1.4); }
    else { poly(ctx, [[x - 5, y + 4], [x + 5, y + 4], [x + flip * 1, y - 8]]); fs(ctx, o.earCol || H, S, 1.6); poly(ctx, [[x - 2.4, y + 3], [x + 2.4, y + 3], [x + flip * .5, y - 3]]); ctx.fillStyle = 'rgba(255,160,170,.8)'; ctx.fill(); }
  };
  ear(hx - 7, hy - hr + 2, -1);
  if (o.horns === 'antler') { ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hx - 3, hy - hr + 2); ctx.lineTo(hx - 6, hy - hr - 12); ctx.moveTo(hx - 5, hy - hr - 6); ctx.lineTo(hx - 11, hy - hr - 9); ctx.moveTo(hx + 4, hy - hr + 2); ctx.lineTo(hx + 7, hy - hr - 11); ctx.moveTo(hx + 6, hy - hr - 5); ctx.lineTo(hx + 12, hy - hr - 8); fs(ctx, null, '#8a6a46', 2.6); }
  else if (o.horns === 'curl') { ctx.beginPath(); ctx.arc(hx - 4, hy - hr + 1, 5, Math.PI, Math.PI * 2.2); fs(ctx, null, '#a39a8a', 3.2); }
  else if (o.horns) { for (const dx of [-5, 5]) { poly(ctx, [[hx + dx - 2.5, hy - hr + 3], [hx + dx + 2.5, hy - hr + 3], [hx + dx + dx * .3, hy - hr - 5]]); fs(ctx, '#f6ead0', '#a8875a', 1.3); } }
  if (o.boxyHead) { rrect(ctx, hx - hr, hy - hr * .85, hr * 2.1, hr * 1.7, hr * .6); fs(ctx, H, S, 2.2); }
  else { ell(ctx, hx, hy, hr * (o.headW || 1), hr); fs(ctx, H, S, 2.2); }
  if (o.headPatch) { ell(ctx, hx - 4, hy - 4, 5, 4, .4); ctx.fillStyle = o.spotCol; ctx.fill(); }
  ear(hx + 7, hy - hr + 2, 1);
  if (o.wool) blob(ctx, [[hx - 4, hy - hr + 2, 5], [hx + 3, hy - hr + 1, 5]], B, S, 1.6);
  // 臉
  if (o.snout) { ell(ctx, hx + hr * .55, hy + hr * .3, o.snoutW || 7, o.snoutH || 5.5); fs(ctx, o.snout, shade(o.snout, -.3), 1.6); for (const d of [-2, 2]) { circ(ctx, hx + hr * .55 + d, hy + hr * .3, 1.1); ctx.fillStyle = shade(o.snout, -.5); ctx.fill(); } }
  eye(ctx, hx + 1, hy - 3); eye(ctx, hx + 9, hy - 3, 2);
  blush(ctx, hx - 3, hy + 4);
  if (o.beard) { poly(ctx, [[hx + 4, hy + hr - 2], [hx + 10, hy + hr - 2], [hx + 6, hy + hr + 7]]); fs(ctx, '#f6f1e6', '#a39a8a', 1.2); }
  if (o.bell) { circ(ctx, hx - 6, hy + hr + 2, 3.5); fs(ctx, '#ffd23f', '#a07a10', 1.2); }
  if (o.extra) o.extra(ctx, hx, hy, hr);
}
function bird(ctx, o) {
  shadow(ctx, 18, 6);
  for (const x of [-4, 4]) { ctx.beginPath(); ctx.moveTo(x, -10); ctx.lineTo(x, 0); ctx.lineTo(x + 4, 0); fs(ctx, null, '#f39a2c', 2); }
  if (o.tail) { poly(ctx, [[-14, -22], [-24, -34], [-20, -18]]); fs(ctx, o.tailCol, shade(o.tailCol, -.4), 1.6); }
  ell(ctx, -2, -20, 16, 12); fs(ctx, o.body, shade(o.body, -.3), 2);
  ell(ctx, -5, -20, 8, 5, -.3); fs(ctx, shade(o.body, -.08), shade(o.body, -.3), 1.4);
  circ(ctx, 9, -34, 9.5); fs(ctx, o.body, shade(o.body, -.3), 2);
  if (o.comb) { for (const [x, y] of [[6, -44], [10, -45], [14, -43]]) { circ(ctx, x, y, 3); fs(ctx, '#e8453c', '#9e1f18', 1); } ell(ctx, 16, -27, 2, 3.2); ctx.fillStyle = '#e8453c'; ctx.fill(); }
  if (o.flat) { ell(ctx, 19, -32, 7, 3); fs(ctx, '#f39a2c', '#b8640f', 1.3); }
  else { poly(ctx, [[16, -36], [24, -33], [16, -30]]); fs(ctx, '#f6b733', '#b8800f', 1.2); }
  eye(ctx, 11, -37, 2);
  blush(ctx, 7, -31);
}
const ANIMAL_DRAW = {
  chicken: ctx => bird(ctx, { body: '#ffffff', comb: true, tail: true, tailCol: '#f2f2f2' }),
  duck: ctx => bird(ctx, { body: '#ffd84d', flat: true }),
  rabbit(ctx) {
    shadow(ctx, 18, 6);
    ell(ctx, -2, -14, 14, 12); fs(ctx, '#f7f3ee', '#b9ada0', 2);
    circ(ctx, -15, -12, 5); fs(ctx, '#fff', '#b9ada0', 1.4);
    for (const [x, a] of [[2, -.15], [9, .2]]) {
      ctx.save(); ctx.translate(x, -36); ctx.rotate(a);
      ell(ctx, 0, -12, 4.5, 13); fs(ctx, '#f7f3ee', '#b9ada0', 1.8); ell(ctx, 0, -12, 2, 9); ctx.fillStyle = '#ffb3c1'; ctx.fill(); ctx.restore();
    }
    circ(ctx, 6, -30, 11); fs(ctx, '#f7f3ee', '#b9ada0', 2);
    eye(ctx, 8, -32); eye(ctx, 14, -32, 1.8); blush(ctx, 4, -26);
    circ(ctx, 16, -27, 1.6); ctx.fillStyle = '#ff8fa3'; ctx.fill();
    ell(ctx, 2, -4, 5, 3); fs(ctx, '#fff', '#b9ada0', 1.2);
  },
  sheep: ctx => quad(ctx, { body: '#f7f4ec', stroke: '#b5ab98', head: '#4a4546', ears: 'floppy', earCol: '#4a4546', legCol: '#4a4546', wool: true, tail: 'fluff', hr: 10 }),
  goat: ctx => quad(ctx, { body: '#ece6da', stroke: '#9d9483', ears: 'floppy', horns: 'curl', beard: true, tail: 'fluff', tailCol: '#ece6da', hr: 11, rx: 20 }),
  pig: ctx => quad(ctx, { body: '#ffb8c6', stroke: '#d0738a', ears: 'pointy', snout: '#ff95ab', snoutW: 6, snoutH: 5, tail: 'curly', legH: 8, rx: 22, ry: 14, hr: 13 }),
  cow: ctx => quad(ctx, { body: '#ffffff', stroke: '#8c8c8c', ears: 'floppy', horns: true, snout: '#f6b7b0', snoutW: 8, spots: [[-12, -4, 7, 5], [4, 3, 6, 4], [-4, -8, 4, 3]], spotCol: '#3a3a3a', headPatch: true, bell: true, tail: true, mane: '#3a3a3a', hoof: '#555', hr: 13 }),
  horse: ctx => quad(ctx, { body: '#b47a45', stroke: '#6e4420', ears: 'pointy', mane: '#5a3418', tail: 'long', legH: 18, headW: 1.15, hy: -18, hx: 20, neck: true, snout: '#d9aa7a', snoutW: 6, hr: 11, belly: '#c99060' }),
  deer: ctx => quad(ctx, { body: '#c98a4a', stroke: '#7a4f22', ears: 'pointy', horns: 'antler', tail: 'fluff', tailCol: '#fff', legH: 16, spots: [[-14, -5, 2.4, 2], [-6, -8, 2.4, 2], [2, -6, 2.4, 2], [-10, 0, 2.2, 1.8], [-1, -1, 2.2, 1.8]], spotCol: '#fff6e8', belly: '#f2d6b0', hr: 11 }),
  alpaca: ctx => quad(ctx, { body: '#f5ead2', stroke: '#b3a07a', ears: 'pointy', wool: true, neck: true, hy: -24, hx: 16, hr: 10, tail: 'fluff', tailCol: '#f5ead2', legH: 14, extra: (c, hx, hy, hr) => blob(c, [[hx - 2, hy - hr, 5], [hx + 4, hy - hr - 1, 4.5]], '#f5ead2', '#b3a07a', 1.4) }),
  capybara: ctx => quad(ctx, {
    body: '#a8774a', stroke: '#6a4626', ears: 'small', boxy: true, boxyHead: true, ry: 12, legH: 6, hr: 11, hx: 18, hy: -8,
    extra: (c, hx, hy, hr) => { circ(c, hx - 2, hy - hr - 4, 5.5); fs(c, '#ffb020', '#c47a00', 1.4); leaf(c, hx - 1, hy - hr - 9, 6, -.6, '#5cb83c', '#3a7f25'); },
  }),
  panda(ctx) {
    shadow(ctx, 24, 8);
    ell(ctx, 0, -18, 19, 17); fs(ctx, '#ffffff', '#9a9a9a', 2);
    for (const [x, y, rx, ry, a] of [[-14, -4, 8, 6, 0], [14, -4, 8, 6, 0], [-16, -22, 6, 9, .5], [14, -22, 6, 9, -.6]]) { ell(ctx, x, y, rx, ry, a); fs(ctx, '#2b2d33', '#111', 1.4); }
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(18, -10); ctx.lineTo(24, -44); fs(ctx, null, '#4f9e36', 4);
    leaf(ctx, 24, -42, 10, -.4, '#7fcf52', '#3f8a2a');
    for (const x of [-11, 11]) { circ(ctx, x, -54, 6); fs(ctx, '#2b2d33', '#111', 1.4); }
    circ(ctx, 0, -42, 15); fs(ctx, '#ffffff', '#9a9a9a', 2);
    for (const x of [-6, 6]) { ell(ctx, x, -44, 4.5, 5.5, x > 0 ? -.4 : .4); ctx.fillStyle = '#2b2d33'; ctx.fill(); eye(ctx, x + (x > 0 ? .6 : -.6), -44, 1.6); }
    ell(ctx, 0, -37, 2.6, 1.8); ctx.fillStyle = '#2b2d33'; ctx.fill();
    blush(ctx, -9, -36); blush(ctx, 9, -36);
  },
};
export function drawAnimal(ctx, id) {
  const f = ANIMAL_DRAW[id]; if (!f) return;
  ctx.save(); ctx.translate(0, 10); ctx.scale(1.55, 1.55); f(ctx); ctx.restore();
}

// ================= 作物（整片農田） =================
function cropPlant(ctx, id, stage, x, y) {
  if (stage === 0) { ell(ctx, x, y + 1, 5, 2.4); ctx.fillStyle = '#7a4a22'; ctx.fill(); leaf(ctx, x, y, 5, -2, '#7fcf52', '#3f8a2a'); leaf(ctx, x, y, 5, -1.1, '#7fcf52', '#3f8a2a'); return; }
  if (stage === 1) { for (const a of [-2.4, -1.57, -.7]) leaf(ctx, x, y, 8, a, '#6cc244', '#3a7f25'); return; }
  const ripe = stage === 3;
  switch (id) {
    case 'wheat':
      for (const dx of [-3, 0, 3]) {
        ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.lineTo(x + dx * 1.6, y - 18); fs(ctx, null, ripe ? '#c9a030' : '#7fb04a', 1.6);
        ell(ctx, x + dx * 1.7, y - 21, 2.4, 5, dx * .08); fs(ctx, ripe ? '#f2c74a' : '#a7d36a', ripe ? '#b08a1a' : '#5f9a2e', 1);
      }
      break;
    case 'carrot':
      if (ripe) { poly(ctx, [[x - 4, y - 2], [x + 4, y - 2], [x, y + 6]]); fs(ctx, '#ff8a1f', '#c45a00', 1.2); }
      for (const a of [-2.1, -1.57, -1.05]) leaf(ctx, x, y - 2, 12, a, '#5cb83c', '#2f6a20', .25);
      break;
    case 'cabbage':
      circ(ctx, x, y - 6, ripe ? 9 : 6.5); fs(ctx, ripe ? '#b8e08a' : '#8fd06a', '#4f8a30', 1.5);
      for (const a of [-2.6, -.5]) leaf(ctx, x, y - 4, 10, a, '#7cc25a', '#3f7f25', .5);
      ctx.beginPath(); ctx.arc(x, y - 6, 4, Math.PI, Math.PI * 1.9); fs(ctx, null, '#6aa84a', 1.2);
      break;
    case 'corn':
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 30); fs(ctx, null, '#5f9a2e', 2.5);
      leaf(ctx, x, y - 10, 12, -.5, '#6cc244', '#3a7f25', .25); leaf(ctx, x, y - 18, 12, Math.PI + .5, '#6cc244', '#3a7f25', .25);
      ell(ctx, x + 3, y - 20, 3.2, 7, .2); fs(ctx, ripe ? '#ffd23f' : '#b9dc7a', ripe ? '#c99a00' : '#6a9a3a', 1.2);
      if (ripe) { ctx.beginPath(); ctx.moveTo(x + 3, y - 13); ctx.quadraticCurveTo(x + 8, y - 16, x + 5, y - 26); fs(ctx, null, '#7cc25a', 2); }
      break;
    case 'strawberry':
      for (const a of [-2.5, -1.57, -.6]) leaf(ctx, x, y, 8, a, '#4caf50', '#2e7d32', .5);
      for (const dx of [-4, 4]) {
        ctx.beginPath(); ctx.moveTo(x + dx - 3, y - 4); ctx.quadraticCurveTo(x + dx, y + 5, x + dx + 3, y - 4); ctx.closePath();
        fs(ctx, ripe ? '#e8303f' : '#cfe6a0', ripe ? '#9e1b1b' : '#7aa04a', 1.1);
        if (ripe) { circ(ctx, x + dx, y - 1, .8); ctx.fillStyle = '#ffe680'; ctx.fill(); }
      }
      break;
    case 'shoot':
      for (const [dx, h] of [[-3, 12], [4, 9]]) { poly(ctx, [[x + dx - 4, y], [x + dx + 4, y], [x + dx, y - h * (ripe ? 1.3 : .9)]]); fs(ctx, ripe ? '#d9b46a' : '#b9c98a', '#8a6a2a', 1.3); }
      break;
    case 'pumpkin':
      leaf(ctx, x - 6, y - 2, 9, -2.2, '#5cb83c', '#2f6a20', .55);
      ell(ctx, x + 2, y - 4, ripe ? 9 : 6, ripe ? 6.5 : 4.5); fs(ctx, ripe ? '#ff8a1f' : '#9ccf5a', ripe ? '#b8560a' : '#5a8a2a', 1.4);
      ctx.beginPath(); ctx.moveTo(x + 2, y - 10); ctx.lineTo(x + 2, y + 1); fs(ctx, null, ripe ? '#c86a10' : '#6a9a3a', 1);
      ctx.beginPath(); ctx.moveTo(x + 2, y - 10); ctx.lineTo(x + 3, y - 13); fs(ctx, null, '#5a8a2a', 2);
      break;
    case 'watermelon':
      leaf(ctx, x - 6, y - 2, 9, -2.4, '#5cb83c', '#2f6a20', .55);
      ell(ctx, x + 2, y - 4, ripe ? 10 : 6.5, ripe ? 6.5 : 4.2); fs(ctx, ripe ? '#3f9a3a' : '#8fd06a', '#245c22', 1.4);
      ctx.strokeStyle = ripe ? '#1f5c1f' : '#5f9a3a'; ctx.lineWidth = 1.4;
      for (const dx of [-4, 0, 4]) { ctx.beginPath(); ctx.moveTo(x + 2 + dx, y - 9); ctx.quadraticCurveTo(x + 4 + dx, y - 4, x + 2 + dx, y + 1); ctx.stroke(); }
      break;
    case 'pineapple':
      ell(ctx, x, y - 6, 5, 7); fs(ctx, ripe ? '#f2b630' : '#a8c95a', ripe ? '#a87a10' : '#5a8a2a', 1.4);
      ctx.strokeStyle = 'rgba(120,80,0,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 4, y - 10); ctx.lineTo(x + 4, y - 2); ctx.moveTo(x + 4, y - 10); ctx.lineTo(x - 4, y - 2); ctx.stroke();
      for (const a of [-2.2, -1.9, -1.57, -1.25, -.95]) leaf(ctx, x, y - 12, 9, a, '#4caf50', '#2e7d32', .22);
      break;
  }
}
export function drawCrop(ctx, id, stage) {
  ctx.save(); hexPath(ctx, TOP_R - 6); ctx.clip();
  const pts = [];
  for (let row = -2; row <= 2; row++) for (let col = -3; col <= 3; col++) {
    const x = col * 24 + (row & 1 ? 12 : 0), y = row * 26;
    if (inHex(x, y, TOP_R * .8)) pts.push([x, y * SY + 6]);
  }
  const spread = ['pumpkin', 'watermelon'].includes(id) && stage >= 2;
  pts.forEach(([x, y], i) => { if (!spread || i % 2 === 0) cropPlant(ctx, id, stage, x, y); });
  ctx.restore();
}
// 倉庫用的單顆食物圖
export function drawFood(ctx, id) {
  ctx.save(); ctx.scale(2.6, 2.6);
  if (id === 'wheat') { for (const dx of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(dx * .3, 8); ctx.lineTo(dx, -6); fs(ctx, null, '#c9a030', 1.6); ell(ctx, dx * 1.05, -9, 2.6, 5.5, dx * .05); fs(ctx, '#f2c74a', '#b08a1a', 1); } rect(ctx, -4, 2, 8, 2.5); fs(ctx, '#c0392b'); }
  else if (id === 'carrot') { poly(ctx, [[-5, -4], [5, -4], [0, 12]]); fs(ctx, '#ff8a1f', '#c45a00', 1.3); for (const a of [-2.1, -1.57, -1.05]) leaf(ctx, 0, -4, 9, a, '#5cb83c', '#2f6a20', .25); }
  else cropPlant(ctx, id, 3, 0, 6);
  ctx.restore();
}

const OBJ_DRAW = { ...SCENERY, ...BUILDING, ...PLANTS, ...DECOR2 };
export function drawObject(ctx, id) {
  const f = OBJ_DRAW[id];
  if (!f) return;
  ctx.save(); ctx.translate(0, 8); ctx.scale(1.25, 1.25); f(ctx); ctx.restore();
}

// 地圖上的選取圖釘
export function drawPin(ctx) {
  ctx.beginPath(); ctx.moveTo(0, 24);
  ctx.bezierCurveTo(-6, 12, -20, 4, -20, -10); ctx.arc(0, -10, 20, Math.PI, 0); ctx.bezierCurveTo(20, 4, 6, 12, 0, 24); ctx.closePath();
  fs(ctx, '#12a594', '#0b6b60', 3.5);
  circ(ctx, 0, -10, 9); fs(ctx, '#ffffff', '#0b6b60', 2);
  circ(ctx, 0, -10, 4); ctx.fillStyle = '#12a594'; ctx.fill();
}
