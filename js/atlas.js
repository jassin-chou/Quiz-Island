// 12 × 9，單格 64 px。每列對應 assets/island.png 的一列，頭像另有 av- 前綴。
const rows = [
  'bush tree daisy tulip fern sunflower birch pine apple rose mushroom reeds',
  'cactus tea palm orange succulent hydrangea bamboo willow ginkgo maple snowpine hibiscus',
  'cypress banana monstera sakura peach lotus topiary goldenshower jacaranda kapok bonsai baobab',
  'xmastree flag rocks fence haybale scarecrow snowman penguin tent well house windmill',
  'fountain lighthouse torii academy castle trophy coins pin chicken rabbit duck sheep',
  'pig goat cow deer horse alpaca capybara panda wheat carrot cabbage corn',
  'strawberry shoot pumpkin watermelon pineapple library pencil compass book-x chart-column shopping-basket bell',
  'settings locate-fixed map hexagon sparkles heart chest scroll av-cat av-dog av-rabbit av-panda',
  'av-bird av-fish av-squirrel av-turtle av-snail av-bug av-rat av-ghost av-bot av-rocket av-crown av-flower-2',
];
const cells = new Map(rows.join(' ').split(' ').map((id, i) => [id, [i % 12 * 64, Math.floor(i / 12) * 64]]));
const sheet = new Image();
sheet.src = new URL('../assets/island.png', import.meta.url).href;
await sheet.decode();

// 地圖錨點為底部中心。
export function paint(ctx, id, x, y, size) {
  const pos = cells.get(id);
  if (!pos) return;
  ctx.drawImage(sheet, ...pos, 64, 64, x - Math.round(size / 2), y - size, size, size);
}

// 選單、頭像和商店共用原尺寸圖示，讓瀏覽器只讀取一張圖集。
export function pixelIcon(id, size, cls = '') {
  const pos = cells.get(id);
  if (!pos) return null;
  const el = document.createElement('canvas');
  el.width = el.height = 64;
  el.className = 'ic pixel ' + cls;
  el.setAttribute('aria-hidden', 'true');
  el.style.setProperty('--size', size + 'px');
  const ctx = el.getContext('2d');
  ctx.drawImage(sheet, ...pos, 64, 64, 0, 0, 64, 64);
  return el;
}
