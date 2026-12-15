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

export function drawTerrain(ctx, id, variant = 0) {
  const st = TSTYLE[id] || TSTYLE.grass;
  prism(ctx, st);
  const rnd = rng(variant * 977 + id.charCodeAt(0) * 31 + id.length);
  (DECOR[id] || DECOR.grass)(ctx, rnd);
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

const OBJ_DRAW = { ...SCENERY, ...BUILDING };
export function drawObject(ctx, id) {
  const f = OBJ_DRAW[id];
  if (!f) return;
  ctx.save(); ctx.translate(0, 8); ctx.scale(1.25, 1.25); f(ctx); ctx.restore();
}

// 地圖上的選取圖釘
export function drawPin(ctx) {
  ctx.beginPath(); ctx.moveTo(0, 24);
  ctx.bezierCurveTo(-6, 12, -20, 4, -20, -10); ctx.arc(0, -10, 20, Math.PI, 0); ctx.bezierCurveTo(20, 4, 6, 12, 0, 24); ctx.closePath();
  fs(ctx, '#ef4a3c', '#a0231a', 3.5);
  circ(ctx, 0, -10, 10); fs(ctx, '#ffd54a', '#c08a00', 2);
  star(ctx, 0, -10, 6, 2.6); ctx.fillStyle = '#e8473b'; ctx.fill();
}
