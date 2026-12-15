// render.js — 六角格島嶼的 Canvas 繪製、拖曳、縮放、點選
import { SY, HEX_R, SPRITE, drawTerrain, drawObject, drawPin, hexPath } from './sprites.js';

const SQ3 = Math.sqrt(3);
export const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export const key = (q, r) => q + ',' + r;
export const parseKey = k => k.split(',').map(Number);
export const hexDist = (q, r) => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;

export function hexToWorld(q, r) { return [HEX_R * SQ3 * (q + r / 2), HEX_R * 1.5 * r * SY]; }
export function worldToHex(x, y) {
  const yy = y / SY;
  const q = (SQ3 / 3 * x - yy / 3) / HEX_R, r = (2 / 3 * yy) / HEX_R;
  let s = -q - r, rq = Math.round(q), rr = Math.round(r), rs = Math.round(s);
  const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  return [rq, rr];
}
export function frontier(tiles) {
  const set = new Set();
  for (const k in tiles) {
    const [q, r] = parseKey(k);
    for (const [dq, dr] of DIRS) { const nk = key(q + dq, r + dr); if (!tiles[nk]) set.add(nk); }
  }
  return [...set];
}
export function isFrontier(tiles, k) {
  if (tiles[k]) return false;
  const [q, r] = parseKey(k);
  return DIRS.some(([dq, dr]) => tiles[key(q + dq, r + dr)]);
}
const variantOf = (q, r) => (((q * 73856093) ^ (r * 19349663)) >>> 0) % 3;

class SpriteCache {
  constructor() { this.map = new Map(); this.scale = 0; }
  get(kind, id, variant, scale) {
    if (scale !== this.scale) { this.map.clear(); this.scale = scale; }
    const k = kind + ':' + id + ':' + variant;
    let c = this.map.get(k);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.ceil(SPRITE.w * scale); c.height = Math.ceil(SPRITE.h * scale);
      const x = c.getContext('2d');
      x.scale(scale, scale); x.translate(SPRITE.ox, SPRITE.oy);
      if (kind === 't') drawTerrain(x, id, variant); else drawObject(x, id);
      this.map.set(k, c);
    }
    return c;
  }
}

function makeWaterPattern() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  x.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const px = rnd() * S, py = rnd() * S, w = 18 + rnd() * 40, a = .18 + rnd() * .25;
    x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = 2 + rnd() * 3;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + w / 2, py + oy - 8, px + ox + w, py + oy); x.stroke();
    }
  }
  return c;
}

const TALL = { castle: 200, lighthouse: 190, academy: 160, windmill: 160, trophy: 150, torii: 130, palm: 130, flag: 135 };
const pinHeight = o => !o ? 60 : (TALL[o] || 120);
const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

export class World {
  constructor(canvas, opts) {
    this.c = canvas; this.ctx = canvas.getContext('2d'); this.opts = opts;
    this.cam = { x: 0, y: 0, z: .55 }; this.camTarget = null;
    this.sel = null; this.anims = new Map(); this.floats = [];
    this.cache = new SpriteCache(); this.pointers = new Map();
    this.waterCanvas = makeWaterPattern(); this.water = null;
    this.bind(); this.resize();
    addEventListener('resize', () => this.resize());
    requestAnimationFrame(t => this.loop(t));
  }
  resize() {
    const r = this.c.getBoundingClientRect();
    this.dpr = Math.min(devicePixelRatio || 1, 2); this.w = r.width; this.h = r.height;
    this.c.width = Math.round(r.width * this.dpr); this.c.height = Math.round(r.height * this.dpr);
    this.water = this.ctx.createPattern(this.waterCanvas, 'repeat');
  }
  screenToWorld(sx, sy) { return [(sx - this.w / 2) / this.cam.z + this.cam.x, (sy - this.h / 2) / this.cam.z + this.cam.y]; }
  zoomAt(sx, sy, z) {
    z = Math.max(.18, Math.min(1.6, z));
    const [wx, wy] = this.screenToWorld(sx, sy);
    this.cam.z = z; this.cam.x = wx - (sx - this.w / 2) / z; this.cam.y = wy - (sy - this.h / 2) / z;
    this.camTarget = null;
  }
  focus(k, z, screenDy = 0) {
    const [q, r] = parseKey(k); const [x, y] = hexToWorld(q, r);
    const zz = z ?? this.cam.z;
    this.camTarget = { x, y: y - 20 + screenDy / zz, z: zz };
  }
  fit(animate = true) {
    const tiles = this.opts.getTiles(); let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const k in tiles) { const [x, y] = hexToWorld(...parseKey(k)); minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    if (minX === Infinity) return;
    const pad = 260, bw = maxX - minX + pad * 1.4, bh = maxY - minY + pad * 1.6;
    const z = Math.max(.22, Math.min(.9, Math.min(this.w / bw, (this.h - 180) / bh)));
    const t = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 - 30, z };
    if (animate) this.camTarget = t; else Object.assign(this.cam, t);
  }
  pop(k, kind = 't') { this.anims.set(kind + ':' + k, performance.now()); }
  floatText(k, text, color = '#fff', coin = false) { this.floats.push({ k, text, color, coin, t0: performance.now() }); }

  bind() {
    const c = this.c; let drag = null, pinch = null;
    c.addEventListener('pointerdown', e => {
      c.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) drag = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y, moved: false };
      else if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.cam.z }; if (drag) drag.moved = true;
      }
      this.camTarget = null;
    });
    c.addEventListener('pointermove', e => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && this.pointers.size >= 2) {
        const [a, b] = [...this.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        this.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, pinch.z * d / pinch.d);
      } else if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > 6) drag.moved = true;
        if (drag.moved) { this.cam.x = drag.cx - dx / this.cam.z; this.cam.y = drag.cy - dy / this.cam.z; c.style.cursor = 'grabbing'; }
      }
    });
    const end = e => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) pinch = null;
      if (this.pointers.size === 0) {
        if (drag && !drag.moved && e.type === 'pointerup') {
          const r = c.getBoundingClientRect();
          const [wx, wy] = this.screenToWorld(e.clientX - r.left, e.clientY - r.top);
          const [q, r2] = worldToHex(wx, wy);
          this.opts.onTap && this.opts.onTap(q, r2);
        }
        drag = null; c.style.cursor = '';
      }
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', e => {
      e.preventDefault();
      const r = c.getBoundingClientRect();
      this.zoomAt(e.clientX - r.left, e.clientY - r.top, this.cam.z * Math.exp(-e.deltaY * .0015));
    }, { passive: false });
  }

  loop(t) {
    requestAnimationFrame(tt => this.loop(tt));
    if (document.hidden) return;
    if (this.camTarget) {
      const k = .14, ct = this.camTarget;
      this.cam.x += (ct.x - this.cam.x) * k; this.cam.y += (ct.y - this.cam.y) * k; this.cam.z += (ct.z - this.cam.z) * k;
      if (Math.abs(ct.x - this.cam.x) < .5 && Math.abs(ct.y - this.cam.y) < .5 && Math.abs(ct.z - this.cam.z) < .002) this.camTarget = null;
    }
    this.draw(t);
  }

  draw(t) {
    const { ctx, w, h, cam } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // 海洋
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#72dbe6'); g.addColorStop(1, '#37bdd2');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (const [sp, a, sc] of [[.018, .55, 1], [-.011, .35, 1.7]]) {
      ctx.save(); ctx.globalAlpha = a; ctx.scale(sc, sc);
      const ox = ((-cam.x * cam.z * .5 + t * sp) / sc) % 256, oy = ((-cam.y * cam.z * .5 + t * sp * .6) / sc) % 256;
      ctx.translate(ox - 256, oy - 256); ctx.fillStyle = this.water; ctx.fillRect(0, 0, w / sc + 512, h / sc + 512);
      ctx.restore();
    }
    // 世界座標
    ctx.translate(w / 2, h / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
    const tiles = this.opts.getTiles();
    const list = Object.keys(tiles).map(k => { const [q, r] = parseKey(k); const [x, y] = hexToWorld(q, r); return { k, q, r, x, y, tile: tiles[k] }; })
      .sort((a, b) => a.y - b.y || a.x - b.x);
    // 淺灘
    for (const [R, a] of [[142, .16], [122, .26]]) {
      ctx.beginPath(); for (const it of list) hexPath(ctx, R, it.x, it.y + 16, false);
      ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fill('nonzero');
    }
    // 可開拓海域
    if (this.opts.showFrontier && this.opts.showFrontier()) {
      const pulse = .35 + .2 * Math.sin(t / 500);
      ctx.save(); ctx.setLineDash([14, 10]); ctx.lineWidth = 4;
      for (const k of frontier(tiles)) {
        const [q, r] = parseKey(k); const [x, y] = hexToWorld(q, r);
        hexPath(ctx, 84, x, y); ctx.strokeStyle = `rgba(255,255,255,${pulse})`; ctx.stroke();
        if (k === this.sel) { ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fill(); }
      }
      ctx.restore();
    }
    // 地塊
    const scale = Math.min(2.5, Math.pow(2, Math.ceil(Math.log2(cam.z * this.dpr) * 3) / 3));
    const now = performance.now();
    for (const it of list) {
      const at = this.anims.get('t:' + it.k), ao = this.anims.get('o:' + it.k);
      let s = 1, dy = 0, so = 1;
      if (at) { const p = (now - at) / 500; if (p >= 1) this.anims.delete('t:' + it.k); else { s = Math.max(0.01, easeOutBack(p)); dy = (1 - p) * -40; } }
      if (ao) { const p = (now - ao) / 450; if (p >= 1) this.anims.delete('o:' + it.k); else so = Math.max(0.01, easeOutBack(p)); }
      ctx.save(); ctx.translate(it.x, it.y + dy); if (s !== 1) ctx.scale(s, s);
      ctx.drawImage(this.cache.get('t', it.tile.t, variantOf(it.q, it.r), scale), -SPRITE.ox, -SPRITE.oy, SPRITE.w, SPRITE.h);
      if (this.sel === it.k) this.drawRing(ctx, t);
      if (it.tile.o) {
        if (so !== 1) ctx.scale(so, so);
        ctx.drawImage(this.cache.get('o', it.tile.o, 0, scale), -SPRITE.ox, -SPRITE.oy, SPRITE.w, SPRITE.h);
      }
      ctx.restore();
    }
    // 選取圖釘
    if (this.sel) {
      const [q, r] = parseKey(this.sel); const [x, y] = hexToWorld(q, r);
      if (!tiles[this.sel]) { ctx.save(); ctx.translate(x, y); this.drawRing(ctx, t); ctx.restore(); }
      const ps = Math.max(1, .55 / cam.z);
      ctx.save(); ctx.translate(x, y - pinHeight(tiles[this.sel]?.o) + Math.sin(t / 260) * 7); ctx.scale(ps, ps); drawPin(ctx); ctx.restore();
    }
    // 浮動文字
    this.floats = this.floats.filter(f => now - f.t0 < 1400);
    for (const f of this.floats) {
      const p = (now - f.t0) / 1400; const [q, r] = parseKey(f.k); const [x, y] = hexToWorld(q, r);
      const fsz = 20 / cam.z;
      ctx.save(); ctx.globalAlpha = 1 - p * p; ctx.font = `900 ${fsz}px system-ui, sans-serif`; ctx.textAlign = 'center';
      const ty = y - 60 - p * 90;
      let tx = x;
      if (f.coin) { // 金幣圖示
        const w = ctx.measureText(f.text).width, r = fsz * .45; tx = x - r - fsz * .1;
        const cx = tx + w / 2 + fsz * .25 + r, cy = ty - fsz * .35;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        const g = ctx.createRadialGradient(cx - r * .3, cy - r * .3, 1, cx, cy, r); g.addColorStop(0, '#fff3a0'); g.addColorStop(1, '#f0b400');
        ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = fsz / 9; ctx.strokeStyle = '#a06c00'; ctx.stroke();
        ctx.fillStyle = '#a06c00'; ctx.font = `900 ${fsz * .6}px system-ui, sans-serif`; ctx.textBaseline = 'middle'; ctx.fillText('$', cx, cy + fsz * .03);
        ctx.font = `900 ${fsz}px system-ui, sans-serif`; ctx.textBaseline = 'alphabetic';
      }
      ctx.lineWidth = fsz / 5; ctx.strokeStyle = 'rgba(60,30,0,.8)'; ctx.strokeText(f.text, tx, ty);
      ctx.fillStyle = f.color; ctx.fillText(f.text, tx, ty); ctx.restore();
    }
  }
  drawRing(ctx, t) {
    const a = .7 + .3 * Math.sin(t / 200);
    ctx.save();
    hexPath(ctx, 86); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 6; ctx.shadowColor = '#fff6a0'; ctx.shadowBlur = 16; ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.ellipse(0, 0, 34, 34 * SY, 0, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of [[-46, 0, -26, 0], [26, 0, 46, 0], [0, -32, 0, -18], [0, 18, 0, 32]]) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }
    ctx.stroke(); ctx.restore();
  }
}

// 小縮圖（商店用）
const thumbCache = new Map();
export function thumb(terrain, obj, size = 64) {
  const k = terrain + '|' + (obj || '') + '|' + size;
  let url = thumbCache.get(k);
  if (!url) {
    const d = 2, c = document.createElement('canvas'); c.width = c.height = size * d;
    const x = c.getContext('2d'); const s = size * d / 250;
    x.translate(size * d / 2, size * d * (obj ? .7 : .5)); x.scale(s, s);
    if (terrain) drawTerrain(x, terrain, 0);
    if (obj) drawObject(x, obj);
    url = c.toDataURL(); thumbCache.set(k, url);
  }
  const img = new Image(); img.src = url; img.width = size; img.height = size; img.alt = ''; img.draggable = false;
  return img;
}
