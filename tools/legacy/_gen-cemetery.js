/* 埃塞克斯墓园 —— 36×36 格（有效区 36×32，最南 4 行为围栏外荒坡）。
   与其它场景不同，墓园不是矩形房间拼起来的：它由小径网络 + 墓区块 + 围栏 + 建筑占位构成，
   所以单独写生成器。布局与每座墓碑的姓名/生卒/墓志铭/埋葬内容/土壤状态全部由种子决定，
   同一 seed 必然复现，换 seed 就是另一座墓园。
   运行：node _gen-cemetery.js  （可加 CEMETERY_SEED=xxx） */
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const file = path.join(require('node:path').resolve(__dirname,'..','..'), 'assets/maps/extra-maps.json');

const SEED = process.env.CEMETERY_SEED || 'MH-1926-837291';
const G = 36, S = 50, PX = G * S;
const VALID_H = 32;                 // 有效区行数；32..35 是围栏外荒坡

/* ---------- 种子随机 ---------- */
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(hash(SEED));
const pick = arr => arr[Math.floor(rnd() * arr.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));

/* ---------- 网格 ---------- */
// grass 草地 / path 碎石径 / plot 墓区草坪 / tomb 墓碑 / tree 树 / building 建筑 / fence 围栏 / void 围栏外
const g = Array.from({ length: G }, () => Array(G).fill('grass'));
const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < G && y < G) g[y][x] = v; };
const get = (x, y) => (x >= 0 && y >= 0 && x < G && y < G ? g[y][x] : 'void');

// 围栏外荒坡
for (let y = VALID_H; y < G; y++) for (let x = 0; x < G; x++) set(x, y, 'void');

// 围栏：矩形 x 1..34, y 1..31
const FENCE = { x0: 1, y0: 1, x1: 34, y1: 31 };
for (let x = FENCE.x0; x <= FENCE.x1; x++) { set(x, FENCE.y0, 'fence'); set(x, FENCE.y1, 'fence'); }
for (let y = FENCE.y0; y <= FENCE.y1; y++) { set(FENCE.x0, y, 'fence'); set(FENCE.x1, y, 'fence'); }

// 小径：井字 + 外圈环道
const paths = [];
function pave(x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { set(x, y, 'path'); paths.push([x, y]); }
}
pave(2, 2, 33, 3);        // 北环道
pave(2, 29, 33, 30);      // 南环道
pave(2, 2, 3, 30);        // 西环道
pave(32, 2, 33, 30);      // 东环道
pave(17, 4, 18, 28);      // 主径（南北）
pave(4, 9, 31, 10);       // 横径一
pave(4, 20, 31, 21);      // 横径二
// 大门：南侧正中开口
for (let x = 16; x <= 19; x++) set(x, FENCE.y1, 'path');
pave(16, 31, 19, 31);

/* ---------- 墓区块 ---------- */
// 六个墓区，从北到南、从旧到新
const plots = [
  { id: 'A', name: '北区 · 早期墓群', x0: 4, y0: 4, x1: 16, y1: 8, era: 'old', soil: 'old' },
  { id: 'B', name: '东北区 · 商人墓区', x0: 19, y0: 4, x1: 31, y1: 8, era: 'mid', soil: 'old' },
  { id: 'C', name: '中西区 · 教区墓群', x0: 4, y0: 11, x1: 16, y1: 19, era: 'mid', soil: 'mid' },
  { id: 'D', name: '中东区 · 家族墓区', x0: 19, y0: 11, x1: 31, y1: 19, era: 'rich', soil: 'mid' },
  { id: 'E', name: '西南区 · 新坟', x0: 4, y0: 22, x1: 16, y1: 28, era: 'new', soil: 'new' },
  { id: 'F', name: '东南区 · 无名墓', x0: 19, y0: 22, x1: 25, y1: 28, era: 'poor', soil: 'new' },
];
for (const p of plots) for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) set(x, y, 'plot');

/* ---------- 建筑占位（进入后是独立地图） ---------- */
const buildings = [
  { id: 'gravekeeper-cottage', name: '守墓人小屋', x0: 4, y0: 25, x1: 8, y1: 28, door: [8, 27], roof: '#3a3a30' },
  { id: 'grave-toolshed', name: '墓园工具棚', x0: 12, y0: 26, x1: 15, y1: 28, door: [12, 27], roof: '#33392f' },
  { id: 'family-mausoleum', name: '家族陵墓', x0: 26, y0: 22, x1: 31, y1: 28, door: [26, 25], roof: '#3c3d3a' },
];
for (const b of buildings) for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) set(x, y, 'building');
// 建筑门口留一格路，保证可达
for (const b of buildings) { const [dx, dy] = b.door; set(dx, dy, 'path'); }

// 每区一条支径：从北侧主路进来，走两格拐一下，再到底 —— 网格地图上的蜿蜒
const spurs = [];
for (const p of plots) {
  const xc = p.x0 + (rnd() < 0.5 ? 2 : 6);
  const knee = p.y0 + 2;
  const turn = rnd() < 0.5 ? 1 : -1;
  const seg = [[xc, p.y0], [xc, knee], [xc + turn, knee], [xc + turn, p.y1]];
  for (let i = 0; i < seg.length - 1; i++) {
    const [ax, ay] = seg[i], [bx, by] = seg[i + 1];
    const dx = Math.sign(bx - ax), dy = Math.sign(by - ay);
    let cx2 = ax, cy2 = ay;
    while (true) {
      if (get(cx2, cy2) === 'building') break;
      set(cx2, cy2, 'path'); spurs.push([cx2, cy2]);
      if (cx2 === bx && cy2 === by) break;
      cx2 += dx; cy2 += dy;
    }
  }
}



/* ---------- 中央纪念雕像 ---------- */
const STATUE = { x: 17, y: 15 };
for (let y = STATUE.y - 1; y <= STATUE.y + 1; y++) for (let x = STATUE.x - 1; x <= STATUE.x + 2; x++) set(x, y, 'path');
set(STATUE.x, STATUE.y, 'statue'); set(STATUE.x + 1, STATUE.y, 'statue');

/* ---------- 墓碑数据 ---------- */
const SURNAMES = ['Ashworth', 'Corliss', 'Darrow', 'Eldridge', 'Fenwick', 'Gorse', 'Halloway', 'Ivers', 'Kettle',
  'Loomis', 'Marsh', 'Noyes', 'Olmsted', 'Pike', 'Quimby', 'Rooke', 'Salter', 'Thayer', 'Underhill', 'Vose',
  'Whitlock', 'Yarrow', 'Bracegirdle', 'Cutler', 'Dunmore', 'Easty', 'Fayerweather', 'Giddings'];
const GIVEN_M = ['Abel', 'Bartholomew', 'Caleb', 'Elias', 'Ezra', 'Gideon', 'Horace', 'Isaac', 'Josiah', 'Levi',
  'Malachi', 'Nathaniel', 'Obadiah', 'Reuben', 'Silas', 'Thaddeus', 'Walter', 'Amos'];
const GIVEN_F = ['Abigail', 'Bess', 'Clarissa', 'Dorcas', 'Eunice', 'Hannah', 'Irene', 'Lavinia', 'Mehitable',
  'Prudence', 'Rebecca', 'Submit', 'Tabitha', 'Wilhelmina', 'Mercy', 'Lydia'];
const EPITAPHS = [
  '长眠于此，等候海那边的号声。',
  '她一生未曾离开这条街。',
  '风把名字磨平了一半，余下的仍认得。',
  '死于海，尸身未还，此为衣冠。',
  '他数过港里每一根桅杆。',
  '安息吧，账已经清了。',
  '此处无碑文，只有一双鞋印。',
  '主啊，他欠的债比刻得下的多。',
  '三个孩子先他而去。',
  '石匠把年份刻错了，没有人来改。',
  '她在冬夜点灯，直到灯油尽了。',
  '回来的人不是他。',
  '没有遗言，只有一把钥匙。',
];
const BURIAL = [
  '棺木完好，钉子是新的。',
  '棺木朽坏，骨骸与登记簿上的年龄相符。',
  '棺内空无一物，底板有拖拽的划痕。',
  '棺中多出一具小号骨骸，未见于登记。',
  '棺木里灌满了石灰，没有遗体。',
  '棺盖从内侧被顶开过。',
  '遗骨顺序错乱，像是后来重新拼的。',
  '棺内只有衣物与一块压舱石。',
];
const SOIL = {
  old: ['土已板结，草根缠住碑座。', '表层结着薄薄一层苔，踩上去发滑。'],
  mid: ['土色发暗，去年翻过。', '碑前的土被踩实了，边上长着新草。'],
  new: ['土色浅而松，边缘还没被雨打平。', '新翻的土堆得比周围高，草籽还没发芽。'],
};
const stones = [];
let lotNo = 0;
for (const p of plots) {
  for (let y = p.y0; y <= p.y1; y++) {
    for (let x = p.x0; x <= p.x1; x++) {
      if (get(x, y) !== 'plot') continue;
      // 碑位：横向每 3 格、纵向每 2 格，再随机留空 —— 空地代表没有碑或碑已倒
      const rowOk = (y - p.y0) % 2 === 0;
      const colOk = (x - p.x0) % 2 === 1;
      if (!rowOk || !colOk) continue;
      if (rnd() < 0.13) continue;
      // 家族墓区碑更疏、更大
      if (p.era === 'rich' && rnd() < 0.22) continue;
      const shape = p.era === 'rich'
        ? pick(['obelisk', 'cross', 'tablet'])
        : p.era === 'poor'
          ? pick(['flat', 'flat', 'tablet'])
          : pick(['round', 'round', 'tablet', 'cross', 'flat']);
      const male = rnd() < 0.55;
      const surname = pick(SURNAMES);
      const given = male ? pick(GIVEN_M) : pick(GIVEN_F);
      const death = p.era === 'old' ? int(1810, 1860) : p.era === 'mid' ? int(1861, 1905) : int(1906, 1926);
      const age = int(2, 86);
      const soilState = pick(SOIL[p.soil]);
      lotNo++;
      stones.push({
        lot: 'L' + String(lotNo).padStart(3, '0'),
        plot: p.id,
        x, y, shape,
        name: `${given} ${surname}`,
        born: death - age,
        died: death,
        age,
        epitaph: pick(EPITAPHS),
        buried: pick(BURIAL),
        soil: soilState,
        // 异常留给剧本层；默认全部为 null，表示"这座墓是正常的"
        anomaly: null,
      });
      set(x, y, 'tomb');
    }
  }
}

/* ---------- 树与灌木：沿路缘与围栏内侧，形成视线遮挡 ---------- */
const trees = [];
for (let i = 0; i < 46; i++) {
  const x = int(2, 33), y = int(2, 30);
  if (get(x, y) !== 'grass') continue;
  const nearPath = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => get(x + dx, y + dy) === 'path');
  if (!nearPath && rnd() < 0.55) continue;
  trees.push({ x, y, kind: rnd() < 0.3 ? 'bush' : 'dead', r: rnd() });
  set(x, y, 'tree');
}

/* ---------- 路灯：沿主径的铸铁灯 ---------- */
const lampsAt = [[16, 6], [19, 12], [16, 19], [19, 26]].filter(([x, y]) => get(x, y) === 'path');

/* ---------- SVG ---------- */
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PX}" height="${PX}" viewBox="0 0 ${PX} ${PX}">`;
svg += `<defs>
<pattern id="grassTex" width="30" height="30" patternUnits="userSpaceOnUse">
<path d="M0 29H30" stroke="#2b3a30" stroke-opacity=".3" stroke-width="1"/>
<path d="M9 0V30M21 0V30" stroke="#212e28" stroke-opacity=".26" stroke-width="1"/></pattern>
<pattern id="gravel" width="22" height="22" patternUnits="userSpaceOnUse">
<circle cx="5" cy="6" r="1.7" fill="#7b7b66" fill-opacity=".5"/><circle cx="15" cy="11" r="1.3" fill="#5f604f" fill-opacity=".45"/>
<circle cx="9" cy="17" r="1.5" fill="#8b8a70" fill-opacity=".38"/><path d="M17 3l2 2" stroke="#6c6d59" stroke-opacity=".4" stroke-width="1"/></pattern>
<pattern id="plotTex" width="34" height="34" patternUnits="userSpaceOnUse">
<path d="M0 33H34" stroke="#2c382c" stroke-opacity=".5" stroke-width="1"/>
<path d="M0 9q9 5 17 0t17 0" fill="none" stroke="#263323" stroke-opacity=".5" stroke-width="1.2"/></pattern>
<radialGradient id="lampGlow"><stop stop-color="#ffd9a0" stop-opacity=".5"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient>
<linearGradient id="roofG" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#454a3e"/><stop offset="1" stop-color="#2e332a"/></linearGradient>
</defs>`;
svg += `<rect width="${PX}" height="${PX}" fill="#0d1512"/>`;
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;

/* 草地（围栏内） */
svg += rect(0, 0, PX, VALID_H * S, '#1e2a22');
svg += rect(0, 0, PX, VALID_H * S, 'url(#grassTex)');
// 零散草丛笔触
for (let i = 0; i < 900; i++) {
  const x = rnd() * PX, y = rnd() * VALID_H * S;
  const l = 3 + rnd() * 5;
  svg += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}q1 ${-l / 2} ${(rnd() * 3 - 1.5).toFixed(1)} ${-l}" stroke="#2f3d30" stroke-width="1.2" stroke-opacity=".5" fill="none"/>`;
}

/* 围栏外荒坡 */
svg += rect(0, VALID_H * S, PX, (G - VALID_H) * S, '#18211a');
for (let i = 0; i < 420; i++) {
  const x = rnd() * PX, y = VALID_H * S + rnd() * (G - VALID_H) * S;
  svg += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l${(rnd() * 7 - 3.5).toFixed(0)} -${(7 + rnd() * 9).toFixed(0)}" stroke="#2a3529" stroke-width="1.5" stroke-opacity=".55"/>`;
}
for (let i = 0; i < 26; i++) {
  const x = rnd() * PX, y = VALID_H * S + rnd() * (G - VALID_H) * S;
  svg += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(3 + rnd() * 7).toFixed(0)}" ry="${(2 + rnd() * 4).toFixed(0)}" fill="#26312a" fill-opacity=".8"/>`;
}

/* 墓区底 */
for (const p of plots) {
  const bx = p.x0 * S, by = p.y0 * S, bw = (p.x1 - p.x0 + 1) * S, bh = (p.y1 - p.y0 + 1) * S;
  svg += rect(bx, by, bw, bh, p.era === 'new' ? '#28321f' : p.era === 'old' ? '#1f2b21' : '#232f24');
  svg += rect(bx, by, bw, bh, 'url(#plotTex)');
  // 新坟区土色更浅，整片看得出"翻过"
  if (p.era === 'new') {
    for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) {
      if (get(x, y) !== 'tomb' && rnd() < 0.3) svg += rect(x * S + 5 + rnd() * 12, y * S + 10 + rnd() * 10, 16 + rnd() * 22, 9 + rnd() * 14, '#4d4a36', 'fill-opacity=".26" rx="3"');
    }
  }
  svg += rect(bx + 1, by + 1, bw - 2, bh - 2, 'none', 'stroke="#384a37" stroke-width="2"');
}

/* 小径：碎石 + 路缘 */
for (const [x, y] of paths) {
  svg += rect(x * S, y * S, S, S, '#4a4b3a');
  svg += rect(x * S, y * S, S, S, 'url(#gravel)');
}
// 主径铺一条石板中线，让南北主轴读得出来
for (let y = 4; y <= 28; y++) svg += rect(17 * S + 14, y * S, S * 2 - 28, S, '#5a5a46', 'fill-opacity=".55" rx="4"');
for (const [x, y] of paths) {
  const cx = x * S, cy = y * S;
  if (get(x, y - 1) !== 'path') svg += `<path d="M${cx} ${cy}h${S}" stroke="#22241b" stroke-width="3"/>`;
  if (get(x, y + 1) !== 'path') svg += `<path d="M${cx} ${cy + S}h${S}" stroke="#22241b" stroke-width="3"/>`;
  if (get(x - 1, y) !== 'path') svg += `<path d="M${cx} ${cy}v${S}" stroke="#22241b" stroke-width="3"/>`;
  if (get(x + 1, y) !== 'path') svg += `<path d="M${cx + S} ${cy}v${S}" stroke="#22241b" stroke-width="3"/>`;
}

/* 碑列：每行碑前的一条浅土带，让"排"读得出来 */
for (const p of plots) {
  const rows = [...new Set(stones.filter(s => s.plot === p.id).map(s => s.y))].sort((a, b) => a - b);
  for (const y of rows) {
    const bx = p.x0 * S, bw = (p.x1 - p.x0 + 1) * S;
    svg += rect(bx + 6, y * S + 16, bw - 12, S - 26, p.era === 'new' ? '#4a452f' : '#2b3628', 'fill-opacity=".55" rx="3"');
  }
}

/* 墓碑 */
function tombShape(st) {
  const cx = st.x * S + S / 2, by = st.y * S + S - 9;
  const base = st.shape === 'flat' ? '#68736b' : '#7d8880';
  const shade = `<ellipse cx="${cx + 2}" cy="${by + 3}" rx="16" ry="5" fill="#0b1310" fill-opacity=".6"/>`;
  if (st.shape === 'cross') {
    return shade + `<path d="M${cx - 3.5} ${by}V${by - 27}M${cx - 11} ${by - 19}h22" stroke="${base}" stroke-width="7" stroke-linecap="square"/>` +
      `<path d="M${cx - 3.5} ${by - 2}V${by - 25}" stroke="#a3ada3" stroke-width="2" stroke-opacity=".7"/>`;
  }
  if (st.shape === 'obelisk') {
    return shade + `<path d="M${cx - 8} ${by}V${by - 27}L${cx} ${by - 37}L${cx + 8} ${by - 27}V${by}Z" fill="${base}" stroke="#9aa598" stroke-width="1.2"/>` +
      `<path d="M${cx - 8} ${by}V${by - 27}L${cx} ${by - 37}" fill="none" stroke="#b7c1b4" stroke-width="1.6" stroke-opacity=".7"/>`;
  }
  if (st.shape === 'flat') {
    return `<rect x="${cx - 14}" y="${by - 7}" width="28" height="8" rx="2" fill="${base}" stroke="#9aa598" stroke-width="1"/>` +
      `<rect x="${cx - 11}" y="${by - 6}" width="22" height="3" fill="#a7b1a5" fill-opacity=".45"/>`;
  }
  if (st.shape === 'tablet') {
    return shade + `<rect x="${cx - 10}" y="${by - 24}" width="20" height="24" rx="2" fill="${base}" stroke="#9aa598" stroke-width="1.2"/>` +
      `<path d="M${cx - 6} ${by - 19}h12M${cx - 6} ${by - 15}h12M${cx - 6} ${by - 11}h8" stroke="#59645c" stroke-width="1.6"/>`;
  }
  return shade + `<path d="M${cx - 9} ${by}V${by - 19}a9 9 0 0 1 18 0V${by}Z" fill="${base}" stroke="#9aa598" stroke-width="1.2"/>` +
    `<path d="M${cx - 5} ${by - 12}h10M${cx - 5} ${by - 8}h7" stroke="#59645c" stroke-width="1.5"/>`;
}
for (const st of stones) svg += tombShape(st);

/* 树与灌木 */
for (const t of trees) {
  const cx = t.x * S + S / 2, cy = t.y * S + S / 2;
  if (t.kind === 'bush') {
    svg += `<ellipse cx="${cx + 1}" cy="${cy + 8}" rx="${13 + t.r * 5}" ry="${4 + t.r * 2}" fill="#0b1310" fill-opacity=".5"/>`;
    svg += `<ellipse cx="${cx}" cy="${cy + 5}" rx="${12 + t.r * 5}" ry="${8 + t.r * 3}" fill="#1d2c1f"/>`;
    svg += `<ellipse cx="${cx - 3}" cy="${cy + 3}" rx="${8 + t.r * 4}" ry="${6 + t.r * 2}" fill="#26361f" fill-opacity=".9"/>`;
  } else {
    svg += `<ellipse cx="${cx}" cy="${cy + 16}" rx="17" ry="5" fill="#0a1210" fill-opacity=".55"/>`;
    svg += `<path d="M${cx} ${cy + 15}V${cy - 9}" stroke="#332d22" stroke-width="5.5"/>`;
    svg += `<path d="M${cx - 2} ${cy + 15}V${cy - 9}" stroke="#4a4232" stroke-width="1.6" stroke-opacity=".8"/>`;
    const arms = 4 + Math.floor(t.r * 3);
    for (let i = 0; i < arms; i++) {
      const a = -Math.PI / 2 + (i - arms / 2) * 0.5 + t.r * 0.5;
      const len = 13 + t.r * 11;
      const ex = cx + Math.cos(a) * len, ey = cy - 7 + Math.sin(a) * len;
      svg += `<path d="M${cx} ${cy - 5}L${ex.toFixed(1)} ${ey.toFixed(1)}" stroke="#332d22" stroke-width="2.6" stroke-linecap="round"/>`;
      svg += `<path d="M${ex.toFixed(1)} ${ey.toFixed(1)}l${(Math.cos(a + 0.5) * 6).toFixed(1)} ${(Math.sin(a + 0.5) * 6).toFixed(1)}" stroke="#332d22" stroke-width="1.6" stroke-linecap="round"/>`;
    }
  }
}

/* 建筑 */
for (const b of buildings) {
  const x = b.x0 * S, y = b.y0 * S, w = (b.x1 - b.x0 + 1) * S, h = (b.y1 - b.y0 + 1) * S;
  svg += rect(x + 6, y + 8, w - 10, h - 10, '#0a110e', 'fill-opacity=".55"');
  svg += rect(x + 5, y + 5, w - 10, h - 10, 'url(#roofG)', 'stroke="#6b7264" stroke-width="2.5"');
  // 屋顶屋脊与坡面
  svg += `<path d="M${x + 5} ${y + h / 2}H${x + w - 5}" stroke="#20261f" stroke-width="3"/>`;
  svg += rect(x + 11, y + 11, w - 22, h - 22, 'none', 'stroke="#4f5648" stroke-width="2"');
  for (let k = 1; k < 5; k++) {
    const yy = y + 5 + (h - 10) * k / 5;
    svg += `<path d="M${x + 5} ${yy}H${x + w - 5}" stroke="#3a4036" stroke-width="1" stroke-opacity=".55"/>`;
  }
  // 门
  const [dx, dy] = b.door;
  svg += rect(dx * S + 14, dy * S + 12, S - 28, S - 18, '#0f1611');
  svg += rect(dx * S + 14, dy * S + 12, S - 28, S - 18, 'none', 'stroke="#8a7d5e" stroke-width="1.8"');
  svg += `<text x="${x + w / 2}" y="${y + h / 2 + 6}" text-anchor="middle" font-family="Microsoft YaHei,sans-serif" font-size="20" fill="#dce6d8" stroke="#0b120e" stroke-width="5" paint-order="stroke" letter-spacing="1">${esc(b.name)}</text>`;
}

/* 中央纪念雕像 */
{
  const cx = (STATUE.x + 1) * S, cy = STATUE.y * S + S / 2;
  svg += `<circle cx="${cx + 2}" cy="${cy + 4}" r="${S * 1.62}" fill="#0b1310" fill-opacity=".45"/>`;
  svg += `<circle cx="${cx}" cy="${cy}" r="${S * 1.6}" fill="#2a332a" stroke="#4c5748" stroke-width="2"/>`;
  svg += `<circle cx="${cx}" cy="${cy}" r="${S * 1.2}" fill="#323c31" stroke="#5b6656" stroke-width="1.6"/>`;
  svg += `<rect x="${cx - 11}" y="${cy - 8}" width="22" height="12" fill="#4a5548" stroke="#8d9788" stroke-width="1.2"/>`;
  svg += `<rect x="${cx - 8}" y="${cy - 30}" width="16" height="23" fill="#5d6859" stroke="#9aa494" stroke-width="1.2"/>`;
  svg += `<path d="M${cx - 8} ${cy - 30}q8 -15 16 0Z" fill="#6b7566" stroke="#a3ad9c" stroke-width="1"/>`;
  svg += `<path d="M${cx - 6} ${cy - 19}h12" stroke="#39443a" stroke-width="2"/>`;
  svg += `<path d="M${cx + 12} ${cy - 34}v26" stroke="#8d9788" stroke-width="2.4"/>`;
  svg += `<circle cx="${cx + 12}" cy="${cy - 36}" r="3" fill="#8d9788"/>`;
}

/* 铁艺围栏 */
{
  const x0 = FENCE.x0 * S, y0 = FENCE.y0 * S, x1 = (FENCE.x1 + 1) * S, y1 = (FENCE.y1 + 1) * S;
  svg += rect(x0 - 3, y0 - 3, x1 - x0 + 6, 7, '#161f1c');
  svg += rect(x0 - 3, y1 - 4, x1 - x0 + 6, 7, '#161f1c');
  svg += rect(x0 - 3, y0 - 3, 7, y1 - y0 + 6, '#161f1c');
  svg += rect(x1 - 4, y0 - 3, 7, y1 - y0 + 6, '#161f1c');
  // 竖栏杆：每半格一根
  for (let px2 = x0; px2 <= x1; px2 += S / 2) {
    if (get(Math.round(px2 / S), FENCE.y1) === 'path' && Math.round(px2 / S) >= 15 && Math.round(px2 / S) <= 20) continue;
    svg += `<path d="M${px2.toFixed(0)} ${y0}V${y0 + 36}" stroke="#93a7a3" stroke-width="2"/>`;
    svg += `<circle cx="${px2.toFixed(0)}" cy="${y0 + 2}" r="2.2" fill="#93a7a3"/>`;
    svg += `<path d="M${px2.toFixed(0)} ${y1}V${y1 - 36}" stroke="#93a7a3" stroke-width="2"/>`;
  }
  for (let py = y0; py <= y1; py += S / 2) {
    svg += `<path d="M${x0} ${py.toFixed(0)}H${x0 + 36}" stroke="#93a7a3" stroke-width="2"/>`;
    svg += `<path d="M${x1} ${py.toFixed(0)}H${x1 - 36}" stroke="#93a7a3" stroke-width="2"/>`;
  }
  // 两道横杆
  svg += `<path d="M${x0} ${y0 + 12}H${x1}M${x0} ${y0 + 28}H${x1}" stroke="#8fa4a0" stroke-width="3" stroke-opacity=".9"/>`;
  svg += `<path d="M${x0} ${y1 - 12}H${x1}M${x0} ${y1 - 28}H${x1}" stroke="#8fa4a0" stroke-width="3" stroke-opacity=".9"/>`;
  // 大门：两根石柱 + 敞开的铁扇
  svg += rect(15 * S + 8, y1 - 18, 14, 22, '#59645f');
  svg += rect(20 * S - 22, y1 - 18, 14, 22, '#59645f');
  svg += `<path d="M${15 * S + 20} ${y1}V${y1 - 44}" stroke="#93a7a3" stroke-width="3"/>`;
  svg += `<path d="M${20 * S - 20} ${y1}V${y1 - 44}" stroke="#93a7a3" stroke-width="3"/>`;
  svg += `<path d="M${15 * S + 20} ${y1 - 40}h${-S * 0.9}" stroke="#93a7a3" stroke-width="2.4" stroke-opacity=".9"/>`;
  svg += `<path d="M${20 * S - 20} ${y1 - 40}h${S * 0.9}" stroke="#93a7a3" stroke-width="2.4" stroke-opacity=".9"/>`;
}

/* 路灯 */
for (const [x, y] of lampsAt) {
  const cx = x * S + S / 2, cy = y * S + S / 2;
  svg += `<circle cx="${cx}" cy="${cy}" r="40" fill="url(#lampGlow)"/>`;
  svg += `<ellipse cx="${cx}" cy="${cy + 13}" rx="9" ry="3" fill="#0b1310" fill-opacity=".6"/>`;
  svg += `<path d="M${cx} ${cy + 13}V${cy - 10}" stroke="#2c3a36" stroke-width="3.4"/>`;
  svg += `<rect x="${cx - 6}" y="${cy - 21}" width="12" height="13" rx="2" fill="#c9a86a" stroke="#8d7444" stroke-width="1"/>`;
  svg += `<path d="M${cx - 8} ${cy - 21}h16l-4 -7h-8Z" fill="#2c3a36"/>`;
  svg += `<circle cx="${cx}" cy="${cy - 28}" r="2" fill="#2c3a36"/>`;
}

/* 标题 */
svg += `<text x="${PX / 2}" y="${PX - 20}" text-anchor="middle" font-family="Microsoft YaHei,sans-serif" font-size="26" letter-spacing="5" fill="#c7d6c9" stroke="#0a110d" stroke-width="6" paint-order="stroke">埃塞克斯墓园 · 36×32 格 · 南侧为围栏外荒坡</text>`;
svg += `<text x="${PX / 2}" y="${PX - 50}" text-anchor="middle" font-family="Microsoft YaHei,sans-serif" font-size="15" letter-spacing="2" fill="#7d9488">seed ${esc(SEED)}　·　${stones.length} 座碑</text>`;
svg += `</svg>`;

/* ---------- 可行走格 ---------- */
const walkable = [];
const cells = new Map();
for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
  const t = g[y][x];
  const ok = t === 'grass' || t === 'path' || t === 'plot';
  if (ok) { walkable.push(x + ',' + y); cells.set(x + ',' + y, true); }
}

/* ---------- 连通性：从大门洪水填充，确认所有 portal 与 object 可达 ---------- */
function reachable(from) {
  const seen = new Set([from.x + ',' + from.y]);
  const q = [from];
  while (q.length) {
    const { x, y } = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = (x + dx) + ',' + (y + dy);
      if (cells.has(k) && !seen.has(k)) { seen.add(k); q.push({ x: x + dx, y: y + dy }); }
    }
  }
  return seen;
}
const E = { x: 17, y: 31 };
const reach = reachable(E);
for (const b of buildings) {
  const k = b.door[0] + ',' + b.door[1];
  assert(reach.has(k), '建筑门口不可达 ' + b.name + ' ' + k);
}
assert(reach.has(STATUE.x + ',' + (STATUE.y + 1)), '雕像前不可达');
// 不能被围栏切断的死区：抽样检查每个墓区中心
for (const p of plots) {
  const cx = Math.floor((p.x0 + p.x1) / 2), cy = Math.floor((p.y0 + p.y1) / 2);
  const found = [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => reach.has((cx + dx) + ',' + (cy + dy))).some(Boolean);
  assert(found, '墓区不可达 ' + p.name);
}

/* ---------- 可调查物件 ---------- */
const objects = [];
// 每区一个抽样点：给出该区三座碑文与土壤
for (const p of plots) {
  const inPlot = stones.filter(s => s.plot === p.id);
  if (!inPlot.length) continue;
  const spot = inPlot.reduce((a, b) => (Math.abs(a.x - (p.x0 + p.x1) / 2) + Math.abs(a.y - (p.y0 + p.y1) / 2) <=
    Math.abs(b.x - (p.x0 + p.x1) / 2) + Math.abs(b.y - (p.y0 + p.y1) / 2) ? a : b));
  // 找一个紧邻的小径格放热点
  const near = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: spot.x + dx, y: spot.y + dy }))
    .find(q => reach.has(q.x + ',' + q.y) && !stringsBusy(q));
  if (!near) continue;
  const sample = inPlot.slice(0, 9);
  const lines = sample.slice(0, 3).map(s => `${s.name}　${s.born}–${s.died}（${s.age} 岁）　「${s.epitaph}」`).join('\n');
  objects.push({
    x: near.x, y: near.y,
    name: p.name + '（抽样）',
    verb: '查看' + p.name,
    hint: '沿着碑列核对姓名与年份。',
    result: `这一区共有 ${inPlot.length} 座碑。\n${lines}\n\n土壤：${pick(SOIL[p.soil])}`,
    requires: '',
  });
}
function stringsBusy(q) {
  return objects.some(o => o.x === q.x && o.y === q.y) || buildings.some(b => b.door[0] === q.x && b.door[1] === q.y);
}
// 雕像
objects.push({
  x: STATUE.x, y: STATUE.y + 1,
  name: '纪念雕像', verb: '查看纪念雕像',
  hint: '基座上刻着建园年份与捐资人。', requires: '',
  result: '基座刻着「一八六一年建，捐资者之名已磨平」。雕像面朝海，脚下摆着几束干掉的花。碑阴有一行小字：为无名者留位。',
});
// 新坟里的一座特殊墓（剧本挂钩，但默认只给正常描述）
{
  const fresh = stones.filter(s => s.plot === 'E').sort((a, b) => b.died - a.died)[0];
  if (fresh) {
    const near = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => ({ x: fresh.x + dx, y: fresh.y + dy }))
      .find(q => reach.has(q.x + ',' + q.y) && !stringsBusy(q));
    if (near) objects.push({
      x: near.x, y: near.y,
      name: '最新的一座坟', verb: '查看新坟',
      hint: '土还没被雨打平。', requires: '',
      result: `墓碑是临时木牌：${fresh.name}，${fresh.died} 年 ${int(1, 12)} 月。土色浅而松，边缘还留着铁锹的齿痕。${fresh.soil}`,
    });
  }
}
// 工具棚 / 小屋 / 陵墓门口：给一句环境描述（进入靠 portal）
for (const b of buildings) {
  objects.push({
    x: b.door[0], y: b.door[1],
    name: b.name + '门口', verb: '打量' + b.name,
    hint: '门在另一侧。', requires: '',
    result: b.id === 'gravekeeper-cottage'
      ? '窗里有灯，登记簿摊在桌上。门框上钉着一块小木牌：守墓人当值。'
      : b.id === 'grave-toolshed'
        ? '门上挂着新锁，锁梁上有新鲜的划痕。门缝里透出石灰和铁锈的味道。'
        : '石门半掩，门楣刻着家族姓氏。台阶上有一层薄土，被人踩出两道印子。',
  });
}

/* ---------- portal ---------- */
const portals = [
  { x: 17, y: 31, target: 'old-chapel', label: '旧礼拜堂 · 教堂后门', kind: 'door' },
  { x: 18, y: 31, target: 'town-square', label: '暮港 · 教堂街', kind: 'door' },
  { x: 26, y: 25, target: 'family-mausoleum', label: '家族陵墓 · 石门', kind: 'stairs' },
  { x: 8, y: 27, target: 'gravekeeper-cottage', label: '守墓人小屋 · 正门', kind: 'door' },
  { x: 12, y: 27, target: 'grave-toolshed', label: '墓园工具棚 · 门', kind: 'door' },
];
for (const p of portals) assert(reach.has(p.x + ',' + p.y), 'portal 不可达 ' + p.label);

/* ---------- 写文件 ---------- */
const maps = JSON.parse(fs.readFileSync(file));
const id = 'essex-cemetery';
const entry = { id, name: '埃塞克斯墓园', src: 'assets/maps/' + id + '.svg', category: '调查', tag: 'COC', grid: G, dim: .06, metersPerCell: 1,
  seed: SEED, rooms: plots.map(p => ({ name: p.name, x: p.x0, y: p.y0, w: p.x1 - p.x0 + 1, h: p.y1 - p.y0 + 1 })),
  walkable, wallEdges: [], doors: [], fixtures: [], objects, portals, entry: { x: 17, y: 31 },
  buildings: buildings.map(b => ({ id: b.id, name: b.name, x: b.x0, y: b.y0, w: b.x1 - b.x0 + 1, h: b.y1 - b.y0 + 1, door: b.door })),
  lamps: lampsAt.map(([x, y]) => ({ x, y })), lots: stones.length };
const idx = maps.findIndex(m => m.id === id);
if (idx >= 0) maps[idx] = entry; else maps.push(entry);

fs.writeFileSync(path.join(require('node:path').resolve(__dirname,'..','..'), entry.src), svg);
fs.writeFileSync(file, JSON.stringify(maps, null, 2));
fs.writeFileSync(path.join(require('node:path').resolve(__dirname,'..','..'), 'map-library.js'), 'window.EXTRA_MAPS = ' + JSON.stringify(maps, null, 2) + ';\n');

// 墓碑数据库：独立文件，供剧本按 lot 引用
fs.writeFileSync(path.join(require('node:path').resolve(__dirname,'..','..'), 'assets/maps/cemetery-lots.json'), JSON.stringify({
  seed: SEED, cemetery: id, generatedAt: '2026-12-13', plots: plots.map(p => ({ id: p.id, name: p.name, era: p.era })),
  lots: stones,
}, null, 2));

console.log(`墓园已生成：${stones.length} 座碑 / ${walkable.length} 可行走格 / seed ${SEED}`);
