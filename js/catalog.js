// catalog.js — 可購買的地形、景觀、建築（價格 / 解鎖等級可自行調整）
export const TERRAINS = {
  grass:    { name: '草地',     price: 0,  lv: 1 },
  rock:     { name: '岩地',     price: 10, lv: 1 },
  sand:     { name: '沙灘',     price: 20, lv: 1 },
  meadow:   { name: '金黃花田', price: 30, lv: 1 },
  farm:     { name: '農田',     price: 30, lv: 2 },
  lavender: { name: '薰衣草田', price: 40, lv: 2 },
  bluebell: { name: '藍鈴花田', price: 40, lv: 3 },
  lake:     { name: '小湖泊',   price: 60, lv: 3 },
  autumn:   { name: '楓紅大地', price: 60, lv: 4 },
  snow:     { name: '雪原',     price: 60, lv: 4 },
  sakura:   { name: '櫻花地',   price: 80, lv: 5 },
};

// cat: scenery = 景觀, building = 建築
export const OBJECTS = {
  flag:     { name: '旗幟',     cat: 'scenery',  price: 10,  lv: 1 },
  rocks:    { name: '石堆',     cat: 'scenery',  price: 10,  lv: 1 },
  bush:     { name: '花叢',     cat: 'scenery',  price: 15,  lv: 1 },
  tree:     { name: '大樹',     cat: 'scenery',  price: 20,  lv: 1 },
  pine:     { name: '松樹',     cat: 'scenery',  price: 25,  lv: 2 },
  mushroom: { name: '蘑菇',     cat: 'scenery',  price: 30,  lv: 2 },
  palm:     { name: '椰子樹',   cat: 'scenery',  price: 35,  lv: 3 },
  snowpine: { name: '雪松',     cat: 'scenery',  price: 40,  lv: 4 },
  maple:    { name: '楓樹',     cat: 'scenery',  price: 45,  lv: 4 },
  snowman:  { name: '雪人',     cat: 'scenery',  price: 50,  lv: 4 },
  sakura:   { name: '櫻花樹',   cat: 'scenery',  price: 60,  lv: 5 },
  penguin:  { name: '企鵝',     cat: 'scenery',  price: 70,  lv: 6 },
  tent:     { name: '帳篷',     cat: 'building', price: 40,  lv: 1 },
  well:     { name: '水井',     cat: 'building', price: 60,  lv: 2 },
  house:    { name: '小屋',     cat: 'building', price: 100, lv: 2 },
  windmill: { name: '風車',     cat: 'building', price: 160, lv: 3 },
  fountain: { name: '噴水池',   cat: 'building', price: 180, lv: 4 },
  lighthouse:{ name: '燈塔',    cat: 'building', price: 240, lv: 5 },
  torii:    { name: '鳥居',     cat: 'building', price: 260, lv: 6 },
  academy:  { name: '知識學院', cat: 'building', price: 350, lv: 7 },
  castle:   { name: '城堡',     cat: 'building', price: 500, lv: 8 },
  trophy:   { name: '金獎盃',   cat: 'building', price: 800, lv: 10 },
};

export function prosperity(tiles) {
  let p = 0;
  for (const k in tiles) {
    const t = tiles[k];
    p += 10 + (TERRAINS[t.t]?.price || 0) + (t.o ? OBJECTS[t.o]?.price || 0 : 0);
  }
  return p;
}

export function unlocksAt(lv) {
  return [
    ...Object.values(TERRAINS).filter(x => x.lv === lv).map(x => x.name),
    ...Object.values(OBJECTS).filter(x => x.lv === lv).map(x => x.name),
  ];
}
