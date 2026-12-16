// catalog.js — 可購買的地形、植物、裝飾、建築、動物、作物（價格 / 解鎖等級可自行調整）
// g = 分類（建設面板的篩選標籤）
export const TERRAIN_GROUPS = [
  ['grass', '草原'], ['flower', '花田'], ['water', '水域'], ['road', '道路'],
  ['desert', '沙漠海岸'], ['mountain', '山地'], ['cold', '冰雪'], ['farm', '田園'], ['special', '奇幻'],
];
export const TERRAINS = {
  grass:         { name: '草地',       g: 'grass',    price: 0,   lv: 1 },
  clover:        { name: '三葉草地',   g: 'grass',    price: 10,  lv: 1 },
  lawn:          { name: '修剪草坪',   g: 'grass',    price: 10,  lv: 1 },
  tallgrass:     { name: '高草原',     g: 'grass',    price: 15,  lv: 1 },
  wildflower:    { name: '野花草原',   g: 'grass',    price: 20,  lv: 1 },
  moss:          { name: '苔蘚地',     g: 'grass',    price: 20,  lv: 2 },
  forest:        { name: '森林地',     g: 'grass',    price: 40,  lv: 3 },
  savanna:       { name: '莽原',       g: 'grass',    price: 30,  lv: 3 },
  mushroomland:  { name: '蘑菇林地',   g: 'grass',    price: 50,  lv: 5 },
  meadow:        { name: '金黃花田',   g: 'flower',   price: 30,  lv: 1 },
  rapeseed:      { name: '油菜花田',   g: 'flower',   price: 30,  lv: 1 },
  cosmos:        { name: '波斯菊花田', g: 'flower',   price: 35,  lv: 2 },
  lavender:      { name: '薰衣草田',   g: 'flower',   price: 40,  lv: 2 },
  tulipfield:    { name: '鬱金香花田', g: 'flower',   price: 45,  lv: 3 },
  bluebell:      { name: '藍鈴花田',   g: 'flower',   price: 40,  lv: 3 },
  sunflowerfield:{ name: '向日葵花田', g: 'flower',   price: 50,  lv: 4 },
  sakura:        { name: '櫻花地',     g: 'flower',   price: 80,  lv: 5 },
  river:         { name: '河流',       g: 'water',    price: 20,  lv: 1, link: 'water' },
  pond:          { name: '池塘',       g: 'water',    price: 30,  lv: 1 },
  shallows:      { name: '淺灘',       g: 'water',    price: 25,  lv: 1 },
  bridge:        { name: '木橋',       g: 'water',    price: 40,  lv: 2, link: 'both' },
  lake:          { name: '小湖泊',     g: 'water',    price: 60,  lv: 3 },
  swamp:         { name: '沼澤',       g: 'water',    price: 35,  lv: 3 },
  canal:         { name: '運河',       g: 'water',    price: 50,  lv: 4, link: 'water' },
  mangrove:      { name: '紅樹林',     g: 'water',    price: 55,  lv: 4 },
  tidepool:      { name: '潮池',       g: 'water',    price: 45,  lv: 4 },
  hotspring:     { name: '溫泉',       g: 'water',    price: 90,  lv: 6 },
  reef:          { name: '珊瑚礁',     g: 'water',    price: 80,  lv: 6 },
  icelake:       { name: '冰湖',       g: 'water',    price: 70,  lv: 5 },
  path:          { name: '泥土小徑',   g: 'road',     price: 10,  lv: 1, link: 'road' },
  road:          { name: '石板路',     g: 'road',     price: 25,  lv: 2, link: 'road' },
  plaza:         { name: '石磚廣場',   g: 'road',     price: 30,  lv: 2 },
  boardwalk:     { name: '水上木棧道', g: 'road',     price: 40,  lv: 3, link: 'road' },
  brickplaza:    { name: '紅磚廣場',   g: 'road',     price: 40,  lv: 3 },
  zengarden:     { name: '枯山水',     g: 'road',     price: 80,  lv: 6 },
  sand:          { name: '沙灘',       g: 'desert',   price: 20,  lv: 1 },
  pebbles:       { name: '礫石灘',     g: 'desert',   price: 20,  lv: 1 },
  dunes:         { name: '沙丘',       g: 'desert',   price: 30,  lv: 2 },
  saltflat:      { name: '鹽田',       g: 'desert',   price: 40,  lv: 3 },
  oasis:         { name: '綠洲',       g: 'desert',   price: 60,  lv: 4 },
  mesa:          { name: '紅岩台地',   g: 'desert',   price: 60,  lv: 5 },
  rock:          { name: '岩地',       g: 'mountain', price: 10,  lv: 1 },
  hill:          { name: '丘陵',       g: 'mountain', price: 30,  lv: 2 },
  mountain:      { name: '高山',       g: 'mountain', price: 70,  lv: 4 },
  volcano:       { name: '火山',       g: 'mountain', price: 120, lv: 7 },
  snow:          { name: '雪原',       g: 'cold',     price: 60,  lv: 4 },
  tundra:        { name: '凍原',       g: 'cold',     price: 50,  lv: 4 },
  glacier:       { name: '冰川',       g: 'cold',     price: 80,  lv: 6 },
  farm:          { name: '農田',       g: 'farm',     price: 20,  lv: 1 },
  wheatfield:    { name: '金色麥田',   g: 'farm',     price: 35,  lv: 2 },
  paddy:         { name: '水稻田',     g: 'farm',     price: 40,  lv: 2 },
  teafield:      { name: '茶園',       g: 'farm',     price: 45,  lv: 3 },
  vineyard:      { name: '葡萄園',     g: 'farm',     price: 55,  lv: 4 },
  autumn:        { name: '楓紅大地',   g: 'farm',     price: 60,  lv: 4 },
  redleaf:       { name: '紅葉林地',   g: 'farm',     price: 70,  lv: 5 },
  crystal:       { name: '水晶地',     g: 'special',  price: 150, lv: 8 },
  lava:          { name: '熔岩地',     g: 'special',  price: 120, lv: 8 },
  cloud:         { name: '雲海',       g: 'special',  price: 200, lv: 10 },
};

// 自動相連：河流/運河/木橋會連向水域，小徑/石板路/木棧道/木橋會連向道路與廣場
export const WATER_LINK = new Set(['river', 'canal', 'bridge', 'lake', 'pond', 'swamp', 'shallows', 'reef', 'tidepool', 'mangrove', 'hotspring', 'icelake', 'oasis', 'paddy', 'boardwalk']);
export const ROAD_LINK = new Set(['path', 'road', 'boardwalk', 'bridge', 'plaza', 'brickplaza']);

// cat: plant = 植物, decor = 裝飾, building = 建築
export const OBJECTS = {
  // 植物
  bush:        { name: '花叢',     cat: 'plant', price: 15,  lv: 1 },
  tree:        { name: '大樹',     cat: 'plant', price: 20,  lv: 1 },
  daisy:       { name: '雛菊',     cat: 'plant', price: 15,  lv: 1 },
  tulip:       { name: '鬱金香',   cat: 'plant', price: 20,  lv: 1 },
  fern:        { name: '蕨類',     cat: 'plant', price: 15,  lv: 1 },
  sunflower:   { name: '向日葵',   cat: 'plant', price: 25,  lv: 1 },
  birch:       { name: '白樺樹',   cat: 'plant', price: 25,  lv: 1 },
  pine:        { name: '松樹',     cat: 'plant', price: 25,  lv: 2 },
  apple:       { name: '蘋果樹',   cat: 'plant', price: 35,  lv: 2 },
  rose:        { name: '玫瑰叢',   cat: 'plant', price: 30,  lv: 2 },
  mushroom:    { name: '蘑菇',     cat: 'plant', price: 30,  lv: 2 },
  reeds:       { name: '蘆葦',     cat: 'plant', price: 20,  lv: 2 },
  cactus:      { name: '仙人掌',   cat: 'plant', price: 30,  lv: 2 },
  tea:         { name: '茶樹',     cat: 'plant', price: 35,  lv: 2 },
  palm:        { name: '椰子樹',   cat: 'plant', price: 35,  lv: 3 },
  orange:      { name: '橘子樹',   cat: 'plant', price: 40,  lv: 3 },
  succulent:   { name: '多肉植物', cat: 'plant', price: 30,  lv: 3 },
  hydrangea:   { name: '繡球花',   cat: 'plant', price: 40,  lv: 3 },
  bamboo:      { name: '竹林',     cat: 'plant', price: 40,  lv: 3 },
  willow:      { name: '垂柳',     cat: 'plant', price: 45,  lv: 3 },
  ginkgo:      { name: '銀杏',     cat: 'plant', price: 45,  lv: 4 },
  maple:       { name: '楓樹',     cat: 'plant', price: 45,  lv: 4 },
  snowpine:    { name: '雪松',     cat: 'plant', price: 40,  lv: 4 },
  hibiscus:    { name: '扶桑花',   cat: 'plant', price: 40,  lv: 4 },
  cypress:     { name: '柏樹',     cat: 'plant', price: 40,  lv: 4 },
  banana:      { name: '香蕉樹',   cat: 'plant', price: 50,  lv: 4 },
  monstera:    { name: '龜背芋',   cat: 'plant', price: 50,  lv: 5 },
  sakura:      { name: '櫻花樹',   cat: 'plant', price: 60,  lv: 5 },
  peach:       { name: '桃花樹',   cat: 'plant', price: 60,  lv: 5 },
  lotus:       { name: '荷花池',   cat: 'plant', price: 60,  lv: 5 },
  topiary:     { name: '造型樹',   cat: 'plant', price: 55,  lv: 6 },
  goldenshower:{ name: '阿勃勒',   cat: 'plant', price: 70,  lv: 6 },
  jacaranda:   { name: '藍花楹',   cat: 'plant', price: 70,  lv: 6 },
  kapok:       { name: '木棉花',   cat: 'plant', price: 70,  lv: 7 },
  bonsai:      { name: '盆栽',     cat: 'plant', price: 80,  lv: 7 },
  baobab:      { name: '猴麵包樹', cat: 'plant', price: 90,  lv: 8 },
  xmastree:    { name: '聖誕樹',   cat: 'plant', price: 100, lv: 8 },
  // 裝飾
  flag:        { name: '旗幟',     cat: 'decor', price: 10,  lv: 1 },
  rocks:       { name: '石堆',     cat: 'decor', price: 10,  lv: 1 },
  fence:       { name: '木柵欄',   cat: 'decor', price: 15,  lv: 1 },
  haybale:     { name: '乾草堆',   cat: 'decor', price: 20,  lv: 1 },
  scarecrow:   { name: '稻草人',   cat: 'decor', price: 30,  lv: 2 },
  snowman:     { name: '雪人',     cat: 'decor', price: 50,  lv: 4 },
  penguin:     { name: '企鵝雕像', cat: 'decor', price: 70,  lv: 6 },
  // 建築
  tent:        { name: '帳篷',     cat: 'building', price: 40,  lv: 1 },
  well:        { name: '水井',     cat: 'building', price: 60,  lv: 2 },
  house:       { name: '小屋',     cat: 'building', price: 100, lv: 2 },
  windmill:    { name: '風車',     cat: 'building', price: 160, lv: 3 },
  fountain:    { name: '噴水池',   cat: 'building', price: 180, lv: 4 },
  lighthouse:  { name: '燈塔',     cat: 'building', price: 240, lv: 5 },
  torii:       { name: '鳥居',     cat: 'building', price: 260, lv: 6 },
  academy:     { name: '知識學院', cat: 'building', price: 350, lv: 7 },
  castle:      { name: '城堡',     cat: 'building', price: 500, lv: 8 },
  trophy:      { name: '金獎盃',   cat: 'building', price: 800, lv: 10 },
};

// 作物：種在「農田」上，min = 成熟所需分鐘，yield = 收成數量（也就是食物）
export const CROPS = {
  wheat:      { name: '小麥',   seed: 5,  min: 20,  yield: 4, lv: 1 },
  carrot:     { name: '紅蘿蔔', seed: 8,  min: 40,  yield: 4, lv: 1 },
  cabbage:    { name: '高麗菜', seed: 10, min: 60,  yield: 3, lv: 2 },
  corn:       { name: '玉米',   seed: 12, min: 90,  yield: 4, lv: 2 },
  strawberry: { name: '草莓',   seed: 15, min: 120, yield: 5, lv: 3 },
  shoot:      { name: '竹筍',   seed: 15, min: 120, yield: 3, lv: 3 },
  pumpkin:    { name: '南瓜',   seed: 20, min: 180, yield: 3, lv: 4 },
  watermelon: { name: '西瓜',   seed: 25, min: 240, yield: 2, lv: 5 },
  pineapple:  { name: '鳳梨',   seed: 30, min: 300, yield: 3, lv: 6 },
};

// 動物：likes = 最愛的食物，rate = 吃飽時每小時產出的金幣（越貴產出越多，回本也越快）
export const ANIMALS = {
  chicken:  { name: '小雞',   price: 60,  lv: 1, likes: ['corn', 'wheat'],          rate: 4 },
  rabbit:   { name: '兔子',   price: 80,  lv: 1, likes: ['carrot', 'cabbage'],      rate: 5 },
  duck:     { name: '小鴨',   price: 80,  lv: 2, likes: ['wheat', 'cabbage'],       rate: 5 },
  sheep:    { name: '綿羊',   price: 120, lv: 2, likes: ['wheat', 'cabbage'],       rate: 8 },
  pig:      { name: '小豬',   price: 140, lv: 3, likes: ['pumpkin', 'corn', 'watermelon'], rate: 9 },
  goat:     { name: '山羊',   price: 140, lv: 3, likes: ['cabbage', 'carrot'],      rate: 9 },
  cow:      { name: '乳牛',   price: 200, lv: 4, likes: ['wheat', 'corn'],          rate: 14 },
  deer:     { name: '梅花鹿', price: 220, lv: 5, likes: ['carrot', 'strawberry'],   rate: 15 },
  horse:    { name: '小馬',   price: 260, lv: 5, likes: ['carrot', 'wheat'],        rate: 18 },
  alpaca:   { name: '羊駝',   price: 300, lv: 6, likes: ['wheat', 'strawberry'],    rate: 21 },
  capybara: { name: '水豚',   price: 320, lv: 7, likes: ['watermelon', 'pumpkin'],  rate: 23 },
  panda:    { name: '熊貓',   price: 400, lv: 3, likes: ['shoot'],                  rate: 30 },
};

export function prosperity(tiles) {
  let p = 0;
  for (const k in tiles) {
    const t = tiles[k];
    p += 10 + (TERRAINS[t.t]?.price || 0) + (t.o ? OBJECTS[t.o]?.price || 0 : 0) + (t.a ? ANIMALS[t.a.id]?.price || 0 : 0);
  }
  return p;
}

export function unlocksAt(lv) {
  return [TERRAINS, OBJECTS, ANIMALS, CROPS].flatMap(c => Object.values(c).filter(x => x.lv === lv).map(x => x.name));
}
