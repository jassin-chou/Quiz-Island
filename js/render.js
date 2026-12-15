// render.js — 六角格島嶼的 Canvas 繪製、拖曳、縮放、點選
import { SY, HEX_R, drawSprite, hexPath } from './sprites.js';
import { paint } from './atlas.js';
import { animalView, cropStage } from './farm.js';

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

// 海面的碎光與浪尖採低解析度拼接，移動時維持整數像素。
function makeWaterPattern() {
  const c = document.createElement('canvas');
  c.width = 192; c.height = 144;
  const ctx = c.getContext('2d');
  let seed = 43;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = i % 2 ? '#04799c18' : '#60ffee18';
    ctx.fillRect(Math.floor(random() * 192), Math.floor(random() * 144), 2 + Math.floor(random() * 9), 1 + Math.floor(random() * 3));
  }
  for (let y = 0; y < 144; y += 24) {
    for (let x = 0; x < 192; x += 48) {
      const a = x + Math.floor(random() * 20), b = y + 4 + Math.floor(random() * 14);
      const bright = random() < .23;
      ctx.fillStyle = bright ? '#66e8f1' : '#51d8df90';
      for (let j = 0; j < 7; j++) {
        ctx.fillRect(a + j * 3, b + Math.abs(j - 3), 4, 1 + (j === 3 ? 1 : 0));
      }
      if (bright) {
        ctx.fillStyle = '#c9fffc';
        ctx.fillRect(a + 9, b, 4, 1); ctx.fillRect(a + 12, b + 1, 4, 1);
        ctx.fillRect(a + 20, b + 4, 5, 1);
      }
    }
  }
  return c;
}

// 浪花從地塊下方露出，內部接縫會被其他地塊蓋住。
function shore(phase) {
  const c = document.createElement('canvas');
  c.width = 108; c.height = 100;
  const x = c.getContext('2d');
  x.translate(54, 50);
  for (let i = -49; i <= 49; i++) {
    const wave = Math.round(1.25 * Math.sin(i * .34 + phase) + .8 * Math.sin(i * .6 - phase));
    const edge = Math.round(36 - Math.abs(i) * .415);
    const top = -edge - 2 - wave, low = edge + 15 + wave;
    x.fillStyle = '#25dbe1a8'; x.fillRect(i, top - 3, 1, low - top + 7);
    if (Math.abs(i) < 47 + wave) {
      x.fillStyle = '#a0faff'; x.fillRect(i, top, 1, low - top + 1);
      x.fillStyle = '#e6ffff';
      x.fillRect(i, low - 1, 1, 2);
      if ((i + 56 + phase) % 17 < 7) x.fillRect(i, low + 3, 1, 1);
    }
  }
  return c;
}
const surf = Array.from({ length: 8 }, (_, i) => shore(i * Math.PI / 4));

const TALL = { castle: 200, lighthouse: 190, academy: 160, windmill: 160, trophy: 150, torii: 130, palm: 130, flag: 135 };
const pinHeight = o => !o ? 60 : (TALL[o] || 120);
const easeOutBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

export class World {
  constructor(canvas, opts) {
    this.c = canvas; this.ctx = canvas.getContext('2d'); this.opts = opts;
    this.cam = { x: 0, y: 0, z: .55 }; this.camTarget = null;
    this.sel = null; this.anims = new Map(); this.floats = [];
    this.reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    this.pointers = new Map();
    this.waterCanvas = makeWaterPattern(); this.water = null;
    this.bind(); this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
    requestAnimationFrame(t => this.loop(t));
  }
  resize() {
    const r = this.c.getBoundingClientRect();
    this.dpr = Math.min(devicePixelRatio || 1, 2); this.w = r.width; this.h = r.height;
    this.c.width = Math.round(r.width * this.dpr); this.c.height = Math.round(r.height * this.dpr);
    this.lastFrame = 0;
    this.ctx.imageSmoothingEnabled = false;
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
    const bw = maxX - minX + 280, bh = maxY - minY + 260;
    const z = Math.max(.22, Math.min(1.35, this.w / bw, (this.h - Math.min(182, this.h * .32)) / bh));
    const t = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 - 12, z };
    if (animate) this.camTarget = t;
    else { this.camTarget = null; Object.assign(this.cam, t); }
  }
  pop(k, kind = 't') { if (!this.reduceMotion.matches) this.anims.set(kind + ':' + k, performance.now()); }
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
      const k = this.reduceMotion.matches ? 1 : .14, ct = this.camTarget;
      this.cam.x += (ct.x - this.cam.x) * k; this.cam.y += (ct.y - this.cam.y) * k; this.cam.z += (ct.z - this.cam.z) * k;
      if (Math.abs(ct.x - this.cam.x) < .5 && Math.abs(ct.y - this.cam.y) < .5 && Math.abs(ct.z - this.cam.z) < .002) this.camTarget = null;
    }
    if (this.lastFrame && t - this.lastFrame < 1000 / 24 && !this.camTarget && !this.pointers.size && !this.anims.size && !this.floats.length) return;
    this.lastFrame = t;
    this.draw(this.reduceMotion.matches ? 0 : t);
  }

  draw(t) {
    const { ctx, w, h, cam } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0099b5'); g.addColorStop(.56, '#00b5c3'); g.addColorStop(1, '#049bb4');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.scale(2, 2);
    const ox = Math.floor(-cam.x * cam.z * .24 + t / 190) % 192;
    const oy = Math.floor(-cam.y * cam.z * .24 + t / 490) % 144;
    ctx.translate(ox, oy);
    ctx.fillStyle = this.water; ctx.fillRect(-ox, -oy, w / 2, h / 2);
    ctx.restore();
    // 世界座標
    ctx.translate(w / 2, h / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
    const tiles = this.opts.getTiles();
    const list = Object.keys(tiles).map(k => { const [q, r] = parseKey(k); const [x, y] = hexToWorld(q, r); return { k, q, r, x, y, tile: tiles[k] }; })
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const foam = surf[Math.floor(t / 165) % surf.length];
    for (const it of list) ctx.drawImage(foam, it.x - 108, it.y - 100, 216, 200);
    // 可開拓海域
    if (this.opts.showFrontier && this.opts.showFrontier()) {
      const pulse = .34 + .08 * Math.sin(t / 500);
      ctx.save(); ctx.setLineDash([11, 8]); ctx.lineWidth = 3;
      for (const k of frontier(tiles)) {
        const [q, r] = parseKey(k); const [x, y] = hexToWorld(q, r);
        hexPath(ctx, 84, x, y); ctx.strokeStyle = `rgba(255,255,255,${pulse})`; ctx.stroke();
        if (k === this.sel) { ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fill(); }
      }
      ctx.restore();
    }
    // 地塊
    const now = performance.now();
    const bubbles = [];
    for (const it of list) {
      const at = this.anims.get('t:' + it.k), ao = this.anims.get('o:' + it.k), aa = this.anims.get('a:' + it.k);
      let s = 1, dy = 0, so = 1, sa = 1;
      if (aa) { const p = (now - aa) / 450; if (p >= 1) this.anims.delete('a:' + it.k); else sa = Math.max(0.01, easeOutBack(p)); }
      if (at) { const p = (now - at) / 500; if (p >= 1) this.anims.delete('t:' + it.k); else { s = Math.max(0.01, easeOutBack(p)); dy = (1 - p) * -40; } }
      if (ao) { const p = (now - ao) / 450; if (p >= 1) this.anims.delete('o:' + it.k); else so = Math.max(0.01, easeOutBack(p)); }
      ctx.save(); ctx.translate(it.x, it.y + dy); if (s !== 1) ctx.scale(s, s);
      drawSprite(ctx, 't', it.tile.t, variantOf(it.q, it.r) + (it.tile.c ? 3 : 0));
      const wall = Date.now();
      let cst = -1;
      if (it.tile.c) { cst = cropStage(it.tile.c, wall); drawSprite(ctx, 'c', it.tile.c.id, cst); }
      if (this.sel === it.k) this.drawRing(ctx, t);
      if (it.tile.o) {
        ctx.save(); if (it.tile.a) ctx.translate(-17, -4); if (so !== 1) ctx.scale(so, so);
        drawSprite(ctx, 'o', it.tile.o, 0);
        ctx.restore();
      }
      let av = null;
      if (it.tile.a) {
        av = animalView(it.tile.a, wall);
        const ox = it.tile.o ? 40 : 0, oy = it.tile.o ? 21 : 8, sc = it.tile.o ? .88 : 1;
        const hop = av.hungry || this.reduceMotion.matches ? 0 : Math.abs(Math.sin(t / 260 + it.q * 1.7 + it.r)) * 5;
        ctx.save(); ctx.translate(ox, oy - hop); ctx.scale(sc * sa, sc * sa);
        drawSprite(ctx, 'a', it.tile.a.id, 0);
        ctx.restore();
      }
      ctx.restore();
      if (cst === 3) bubbles.push([it.x - (it.tile.a ? 34 : 0), it.y - 75 + dy, 'ripe']);
      if (av && (av.hungry || av.ready) && this.opts.showFrontier && (this.opts.showFrontier() || av.hungry)) bubbles.push([it.x + (it.tile.o ? 38 : 0), it.y - (it.tile.o ? 56 : 74) + dy, av.hungry ? 'hungry' : 'ready']);
    }
    for (const [x, y, kind] of bubbles) this.drawBubble(ctx, x, y + Math.sin(t / 300 + x) * 3, kind);
    // 選取圖釘
    if (this.sel) {
      const [q, r] = parseKey(this.sel); const [x, y] = hexToWorld(q, r);
      if (!tiles[this.sel]) { ctx.save(); ctx.translate(x, y); this.drawRing(ctx, t); ctx.restore(); }
      const ps = Math.max(1, .54 / cam.z);
      ctx.save(); ctx.translate(x, y - pinHeight(tiles[this.sel]?.o) + Math.sin(t / 260) * 7); ctx.scale(ps, ps); paint(ctx, 'pin', 0, 24, 56); ctx.restore();
    }
    // 浮動文字
    this.floats = this.floats.filter(f => now - f.t0 < 1400);
    for (const f of this.floats) {
      const p = (now - f.t0) / 1400; const [q, r] = parseKey(f.k); const [x, y] = hexToWorld(q, r);
      const fsz = 20 / cam.z;
      ctx.save(); ctx.globalAlpha = 1 - p * p; ctx.font = `${fsz}px Cubic, system-ui, sans-serif`; ctx.textAlign = 'center';
      const ty = y - 60 - p * 90;
      let tx = x;
      if (f.coin) { // 金幣圖示
        const w = ctx.measureText(f.text).width, r = fsz * .45; tx = x - r - fsz * .1;
        const cx = tx + w / 2 + fsz * .25 + r, cy = ty - fsz * .35;
        paint(ctx, 'coins', cx, cy + r, r * 2);
      }
      ctx.lineWidth = fsz / 5; ctx.strokeStyle = 'rgba(60,30,0,.8)'; ctx.strokeText(f.text, tx, ty);
      ctx.fillStyle = f.color; ctx.fillText(f.text, tx, ty); ctx.restore();
    }
  }
  drawBubble(ctx, x, y, kind) {
    const scale = Math.max(1, .68 / this.cam.z);
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    for (const inset of [0, 3]) {
      const r = 17 - inset;
      ctx.fillStyle = inset ? '#fff9de' : '#713e1c';
      ctx.fillRect(-r + 4, -r, r * 2 - 8, r * 2);
      ctx.fillRect(-r, 4 - r, r * 2, r * 2 - 8);
      ctx.fillRect(-5, r, 10, 3); ctx.fillRect(-2, r + 3, 4, 3);
    }
    if (kind === 'hungry') {
      ctx.fillStyle = '#7b3217'; ctx.fillRect(-10, -1, 20, 6); ctx.fillRect(-7, 5, 14, 4);
      ctx.fillStyle = '#e59142'; ctx.fillRect(-8, 1, 16, 3);
      ctx.fillStyle = '#d93b25'; ctx.fillRect(-2, -12, 4, 6); ctx.fillRect(-2, -5, 4, 2);
    } else paint(ctx, kind === 'ready' ? 'coins' : 'sparkles', 0, 11, 23);
    ctx.restore();
  }
  drawRing(ctx, t) {
    ctx.save();
    hexPath(ctx, 93); ctx.lineWidth = 9; ctx.strokeStyle = '#ad5625'; ctx.stroke();
    ctx.globalAlpha = .92 + .08 * Math.sin(t / 200);
    ctx.strokeStyle = '#fffce5'; ctx.lineWidth = 6; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 34, 34 * SY, 0, 0, Math.PI * 2);
    ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#fffce5';
    for (const n of [-1, 1]) {
      ctx.fillRect(n * 36 - 9, -2, 18, 4); ctx.fillRect(-2, n * 25 - 7, 4, 14);
    }
    ctx.restore();
  }
}

// 商店以獨立物件展示，土地面板與農場仍顯示實際地塊組合。
const thumbs = new Map();
export function thumb(terrain, obj, size = 64, extra = {}) {
  const { animal, food, crop, stage = 3 } = extra;
  const k = [terrain, obj, animal, crop, stage, food].join('|');
  if (!thumbs.has(k)) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    if (!terrain) {
      ctx.fillStyle = '#73441c52';
      ctx.fillRect(23, 114, 82, 5); ctx.fillRect(29, 111, 70, 3); ctx.fillRect(29, 119, 70, 3);
      paint(ctx, food || obj || animal, 64, 117, 114);
    } else {
      const tall = !!obj;
      ctx.translate(64, tall ? 79 : 58);
      const scale = tall ? .48 : .66;
      ctx.scale(scale, scale);
      drawSprite(ctx, 't', terrain, crop ? 3 : 0);
      if (crop) drawSprite(ctx, 'c', crop, stage);
      if (obj) drawSprite(ctx, 'o', obj);
      if (animal) {
        if (obj) { ctx.translate(40, 21); ctx.scale(.8, .8); }
        drawSprite(ctx, 'a', animal);
      }
    }
    thumbs.set(k, c.toDataURL());
  }
  const img = new Image(size, size);
  img.src = thumbs.get(k); img.className = 'sprite'; img.alt = ''; img.draggable = false;
  return img;
}
