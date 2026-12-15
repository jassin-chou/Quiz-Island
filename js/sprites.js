// 每格以 2 個世界單位為一像素。所有地形、作物及特效都繪入固定解析度的快取。
import { paint } from './atlas.js';
export const SY = .72, HEX_R = 100;
export const SPRITE = { w: 240, h: 340, ox: 120, oy: 228 };

export function hexPath(ctx, radius, x = 0, y = 0) {
  const w = radius * Math.sqrt(3) / 2, h = radius * SY;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + w, y - h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x - w, y + h / 2);
  ctx.lineTo(x - w, y - h / 2);
  ctx.closePath();
}

function rng(seed) {
  let s = seed;
  return () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296;
}

function rect(ctx, color, x, y, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function stamp(ctx, rows, palette, x, y) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const color = palette[row[i]];
      if (color) rect(ctx, color, x + i, y + j);
    }
  });
}

const rock = ['..000..', '.01220.', '0122330', '0223330', '.00000.'];
const stone = ['#614338','#fff1cc','#b9b2a9','#786866'];
const shoot = ['.00...00.', '0210.0120', '012101210', '.0311130.', '..00300..', '....0....'];
const leaf = ['#214324','#91cd18','#eaff4e','#458c21'];
const blossom = ['..11..', '.1321.', '112211', '123321', '.1111.', '..4...'];
const flower = {
  meadow: [null,'#ffbf05','#f27b09','#ffffac','#4a8c12'],
  lavender: [null,'#9042c5','#fc967d','#f1ccff','#43831e'],
  bluebell: [null,'#4b71ea','#ffd357','#c2f7ff','#348938'],
};

// 外框、受光邊、暗邊、表面、紋理和高光
const grass = ['#17502e','#e0f854','#4c921e','#a0dc29','#81c424','#b8f443'];
const sand = ['#8c5222','#fff8bf','#e2a048','#ffda84','#ffc468','#ffed9e'];
const surfaces = {
  grass, sand, meadow: grass, lavender: grass, bluebell: grass,
  rock: ['#353347','#d4d1be','#6c6772','#a69f9c','#948d90','#c3beb4'],
  autumn: ['#78361d','#ffe082','#b36317','#ffa834','#f08c20','#ffca52'],
  snow: ['#426499','#fff','#93cdeb','#e4f7ff','#cae7ff','#fff'],
  sakura: ['#963d5b','#fff3e5','#e27b99','#ffbad0','#ffa1c1','#ffd4ce'],
  lake: ['#125864','#a5fff7','#1688b2','#28cbda','#1bb8ce','#77eee8'],
  farm: ['#1c5229','#cfeb46','#509915','#ba6032','#a04c29','#d98142'],
};
const edge = x => 36 - Math.round(Math.abs(x) * 18 / 43);
const inside = (x, y, inset = 0) => Math.abs(x) <= 43 - inset && Math.abs(y) <= edge(x) - inset;

function terrain(ctx, id, variant) {
  const colors = surfaces[id] || grass;
  const rand = rng(12345 + variant * 847);
  const beach = id === 'sand';
  const cliff = beach ? ['#69371a','#b77133','#db9146','#ffbe5c'] : ['#442534','#713619','#a45127','#ce7630'];
  // 每列獨立計算表面與下方岩壁，六角格接縫在所有縮放比例保持一致。
  for (let x = -43; x <= 43; x++) {
    const h = edge(x), right = x >= 0, lip = 3 + Math.floor(rand() * 2);
    rect(ctx, cliff[0], x, h, 1, 13);
    if (Math.abs(x) < 43) {
      for (let i = lip; i < 11; i++) {
        const shade = i === lip || i >= 10 ? 1 : rand() < .65 ? 2 : right ? 1 : 3;
        rect(ctx, cliff[shade], x, h + i);
      }
      rect(ctx, colors[2], x, h, 1, lip);
    }
    rect(ctx, colors[0], x, -h, 1, h * 2 + 1);
    if (Math.abs(x) >= 42) continue;
    rect(ctx, colors[x < -39 ? 1 : 2], x, -h + 2, 1, h * 2 - 2);
    rect(ctx, colors[1], x, -h + 2, 1, 2);
    rect(ctx, colors[1], x, h - 3, 1, 1);
    if (Math.abs(x) <= 39) {
      rect(ctx, colors[3], x, 4 - h, 1, 2 * h - 7);
      if (id === 'farm') {
        for (let y = 4 - h; y <= h - 4; y++) {
          const band = (y + 34) % 10;
          const shade = band < 2 ? '#793923' : band < 4 ? '#934020' : band < 7 ? '#d67c39' : '#b55a2c';
          rect(ctx, shade, x, y);
        }
      }
    }
  }
  for (const x of [-35, -18, 9, 29]) {
    stamp(ctx, rock, stone, x - 3, edge(x) + 5);
  }
  for (let i = 0; i < 190; i++) {
    const x = Math.floor(rand() * 76) - 38, y = Math.floor(rand() * 60) - 30;
    if (inside(x, y, 6)) rect(ctx, rand() < .48 ? colors[4] : colors[5], x, y, rand() < .45 ? 2 : 1, 1);
  }
  if (beach) {
    stamp(ctx, ['.....00.....','....0120....','....0320....','.0001322000.','013332223210','.0123223210.','..01233320..','...0322320..','..032002320.','..120..0120.','..00....00..'], ['#a63621','#ff9251','#ee4a24','#ffd462'], -9,-18);
    stamp(ctx, ['...000000...','.0021313200.','021213131320','012123131210','.0122313210.','..01231320..','...0123210..','....00000...'], ['#b66753','#fffbe5','#ffced2','#f99097'], 12,7);
    for (const [x,y] of [[-31,-2],[-10,15],[-18,12]]) stamp(ctx, rock, stone, x, y);
  } else if (id === 'farm') {
    if (variant >= 3) return;
    for (let y = -20; y <= 20; y += 10) {
      for (let x = -30; x <= 30; x += 15) {
        if (inside(x, y, 7)) stamp(ctx, shoot, leaf, x - 4, y - 3);
      }
    }
  } else if (id === 'lake') {
    for (const [x,y] of [[-28,1],[-9,15],[10,-14],[-19,-9],[15,8]]) {
      rect(ctx,'#b5fffe',x,y,11); rect(ctx,'#ddffff',x+4,y-1,5); rect(ctx,'#22a5bd',x-1,y+1,13);
    }
  } else if (id === 'rock') {
    for (const [x,y] of [[-32,6],[-26,9],[-14,-18],[15,6],[24,-5]]) stamp(ctx, rock, stone, x, y);
  } else {
    if (id !== 'snow') {
      const blades = id === 'autumn' ? ['#bc5216','#ffe861'] : id === 'sakura' ? ['#df6780','#fff6eb'] : ['#459120','#ddfa54'];
      for (const [x,y] of [[-30,4],[20,-12],[-15,18],[17,13],[-12,-18],[26,2]]) {
        stamp(ctx, ['...0..1','1..0.0.','.0.0.0.','.0.00..'], blades, x + variant - 2, y);
      }
    }
    for (let y = -24; y <= 24; y += 8) {
      for (let x = -33; x <= 33; x += 9) {
        const px = x + Math.floor(rand() * 5), py = y + Math.floor(rand() * 4) - 1;
        if (!inside(px, py, 7)) continue;
        if (flower[id]) stamp(ctx, blossom, flower[id], px - 3, py - 3);
        else if (id === 'autumn' || id === 'sakura') {
          rect(ctx, id === 'autumn' ? '#e55413' : '#fff4f0', px, py, 3); rect(ctx, colors[1], px + 1, py - 1, 2);
        } else if (rand() < .22) stamp(ctx, ['.1.', '121', '.1.'], [null,'#fff9b7','#ffa823'],px,py);
      }
    }
  }
}

const sizes = {
  tulip: 49, sunflower: 61, daisy: 40, bush: 45, fern: 39, mushroom: 36,
  succulent: 33, bonsai: 39, rocks: 34, fence: 54, flag: 59, tree: 67, pine: 70,
  tent: 64, house: 70, castle: 81, windmill: 81, academy: 74, lighthouse: 85,
};
function shadow(ctx, width, y) {
  ctx.fillStyle = 'rgba(53,49,12,.28)';
  for (let i = -3; i <= 3; i++) {
    const dx = Math.round(width * Math.sqrt(1 - i * i / 14));
    ctx.fillRect(-dx, y + i, dx * 2, 1);
  }
}

function crop(ctx, id, stage) {
  if (stage === 0) {
    for (let y = -20; y <= 20; y += 10) {
      for (let x = -30; x <= 30; x += 15) {
        if (!inside(x,y,7)) continue;
        rect(ctx, '#6c3022', x - 2, y, 5, 2); rect(ctx, '#ffcf67', x - 1, y, 3);
      }
    }
    return;
  }
  const size = stage === 2 ? 16 : 22;
  for (const [x,y] of [[-11,-9],[11,-9],[-22,6],[0,6],[22,6],[-11,21],[11,21]]) {
    if (stage === 1) {
      ctx.save(); ctx.translate(x,y); ctx.scale(2,2); stamp(ctx, shoot, leaf,-4,-5); ctx.restore();
    } else paint(ctx, id, x, y, size);
  }
}

// 已快取的圖塊不會因為縮放、螢幕像素密度或視角移動而重新取樣。
const cache = new Map();
export function sprite(kind, id, variant = 0) {
  const key = [kind, id, variant].join(':');
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = SPRITE.w / 2; c.height = SPRITE.h / 2;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  x.translate(SPRITE.ox / 2, SPRITE.oy / 2);
  if (kind === 't') terrain(x, id, variant);
  else if (kind === 'c') crop(x, id, variant);
  else if (kind === 'a') {
    shadow(x, 15, 9); paint(x, id, 0, 10, id === 'chicken' ? 40 : 46);
  } else {
    const size = sizes[id] || 56;
    shadow(x, Math.round(size * .35), 10);
    paint(x, id, 0, 11, size);
  }
  cache.set(key, c);
  return c;
}

export function drawSprite(ctx, kind, id, variant) {
  ctx.drawImage(sprite(kind, id, variant), -SPRITE.ox, -SPRITE.oy, SPRITE.w, SPRITE.h);
}
