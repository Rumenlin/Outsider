// 1920 年代新英格兰海港小镇的补充场景；坐标以格为单位，1 格 = 1 米。
// 运行顺序：本脚本 → 地图库与 town-atlas 一起生效。检查房间不重叠、边界门洞连通、
// 物件与出入口可达，并且每张图恰好留下一个可取的照明点（照明测试的约束）。
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const file = path.join(require('node:path').resolve(__dirname,'..','..'), 'assets/maps/extra-maps.json'), rules = require('../../rules-engine');

const layouts = [
  // [id, 名称, 房间, 门洞, 物件, 分类]
  ['harbor-gazette', '暮港公报 · 排字房', [
    ['门厅', 1, 1, 5, 5], ['编务室', 6, 1, 6, 5], ['排字房', 12, 1, 7, 12],
    ['印刷间', 1, 6, 5, 7], ['纸库', 6, 6, 6, 7], ['装运院', 1, 13, 18, 6]],
    [[6, 3, 'v'], [12, 3, 'v'], [3, 6, 'h'], [6, 9, 'v'], [12, 9, 'v'], [3, 13, 'h', 2], [8, 13, 'h'], [15, 13, 'h', 2]],
    [[13, 2, 'file', '铅字架', '字盘按字号分格，缺了「讣」与「闻」两格，空格边缘还挂着新铅屑。'],
     [16, 5, 'desk', '排字台', '校样上有一行反着排的日子，正是灯塔第一次熄灭的那天。'],
     [3, 8, 'press', '轮转印刷机', '滚筒上沾着未干的油墨，压的却是明天的报头。'],
     [8, 7, 'box', '纸卷架', '最里侧一卷的标签写着「讣告栏 · 勿动」。'],
     [5, 15, 'box', '待发报捆', '捆绳的结法与码头卸货用的一模一样。']], '公共'],

  ['town-hall', '镇公所 · 户籍档案', [
    ['办事大厅', 1, 1, 9, 5], ['户籍档案', 10, 1, 9, 6], ['登记处', 1, 6, 9, 7],
    ['地契库', 10, 7, 9, 6], ['后院', 1, 13, 18, 6]],
    [[10, 3, 'v'], [5, 6, 'h'], [14, 7, 'h'], [10, 9, 'v'], [5, 13, 'h'], [14, 13, 'h']],
    [[2, 2, 'desk', '办事窗口', '窗口后的登记簿翻在三月，纸角被潮气泡起，一页被整张撕走。'],
     [12, 2, 'file', '户籍册架', '抽出一册，中间缺了整整一年的出生登记。'],
     [15, 5, 'desk', '登记台', '墨渍旁按着一枚太重的指印，指纹是螺旋形。'],
     [3, 8, 'file', '地契柜', '第 17 号抽屉的锁舌被人从里面拨开了。'],
     [16, 10, 'box', '封印抽屉', '抽屉里只剩半张印着镇徽的封条，另一半在别处。'],
     [6, 15, 'desk', '后院值房', '桌上摊着一张潮汐表，三次圈住同一个时辰。']], '公共'],

  ['fish-pier', '鱼行 · 冷藏库', [
    ['卸鱼台', 1, 1, 8, 6], ['竞拍厅', 9, 1, 10, 6], ['冷藏库', 1, 7, 8, 7],
    ['制冰间', 9, 7, 10, 7], ['后栈道', 1, 14, 18, 5]],
    [[9, 3, 'v'], [4, 7, 'h'], [13, 7, 'h'], [9, 10, 'v'], [4, 14, 'h'], [13, 14, 'h']],
    [[3, 2, 'pool', '卸鱼水槽', '水槽边的盐粒结成了细针，槽底沉着几片鳃状薄皮。'],
     [12, 2, 'desk', '竞拍台', '价目板背面用粉笔写着一串船名，最后一艘早已报废。'],
     [3, 9, 'ice', '冷藏货架', '货架最里侧的木箱贴着没有收货人的标签。'],
     [14, 9, 'wheel', '制冰机', '压力表的指针停在绿色区域之外，冰盘却冻得很实。'],
     [6, 16, 'boat', '靠岸小艇', '艇底积着海水，桨架上缠着青色海草。'],
     [13, 17, 'box', '待运鱼箱', '箱盖的钉子是新的，敲法却和仓库货箱一致。']], '海岸'],

  ['essex-burying', '埃塞克斯墓园', [
    ['门房', 1, 1, 6, 5], ['墓园小径', 7, 1, 12, 5], ['旧墓区', 1, 6, 9, 7],
    ['新土区', 10, 6, 9, 7], ['南墙草坡', 1, 13, 18, 6]],
    [[7, 3, 'v'], [3, 6, 'h'], [12, 6, 'h'], [10, 9, 'v'], [4, 13, 'h'], [14, 13, 'h']],
    [[2, 2, 'desk', '门房登记簿', '最近一页记着一场没有姓名的葬礼，签名栏空着。'],
     [12, 3, 'graves', '墓园石碑', '有几块碑的日期被凿掉了，凿痕新旧不一。'],
     [4, 8, 'graves', '家族墓地', '土是新的，草皮却铺得很旧，接缝处露着石灰。'],
     [15, 11, 'graves', '新土区', '一处的土比周围低一指，像被重新填过。'],
     [8, 16, 'graves', '南墙草坡', '草丛里散着几片树脂，闻着像棺材漆。'],
     [16, 15, 'box', '守夜人棚', '棚内灯油是满的，火却熄了，守夜人不在。']], '调查'],

  ['salt-marsh', '南沼 · 盐沼棚屋', [
    ['木栈道', 1, 1, 18, 4], ['盐草地', 1, 5, 10, 8], ['棚屋', 11, 5, 8, 8], ['泥滩', 1, 13, 18, 6]],
    [[5, 5, 'h'], [14, 5, 'h'], [11, 8, 'v'], [5, 13, 'h'], [14, 13, 'h']],
    [[14, 2, 'pier', '栈道尽头的浮标', '浮标的刻痕按潮位画了七道，最新一道比旧痕高半掌。'],
     [6, 7, 'pool', '盐沼水洼', '水面浮着一层发亮的膜，风吹不散。'],
     [3, 10, 'desk', '测潮表', '表上的墨迹被水汽晕开，日期停在退潮那天。'],
     [13, 7, 'desk', '棚屋木桌', '桌面刻着与报馆铅字同一套编号。'],
     [16, 10, 'box', '鱼篓', '篓底沉着几片带鳞的薄皮，边缘整齐。'],
     [6, 16, 'pool', '泥滩脚印', '脚印从栈道一直走到水边，没有回来的。']], '海岸']
];

// [a, b, 分钟, 路名, a 坐标 x, y, b 坐标 x, y]
const links = [
  ['town-square', 'harbor-gazette', 4, '主街 · 报馆侧门', 6, 4, 3, 2],
  ['town-square', 'town-hall', 3, '镇政厅 · 办事窗口', 12, 4, 3, 2],
  ['town-square', 'fish-pier', 9, '码头路 · 鱼行正门', 12, 12, 5, 3],
  ['harbor-warehouse', 'fish-pier', 3, '滨水路 · 鱼行后门', 4, 3, 16, 16],
  ['town-square', 'essex-burying', 12, '教堂街 · 墓园门', 15, 9, 4, 3],
  ['old-chapel', 'essex-burying', 2, '教堂后门 · 墓园小径', 3, 8, 16, 4],
  ['town-square', 'salt-marsh', 15, '南沼道 · 木栈道', 6, 12, 3, 2],
  ['fish-pier', 'salt-marsh', 6, '鱼行后门 · 沼边栈道', 10, 16, 17, 2]
];

const maps = JSON.parse(fs.readFileSync(file)).filter(m => !layouts.some(([id]) => id === m.id));
for (const m of maps) m.portals = m.portals.filter(p => !layouts.some(([id]) => id === p.target));
const svgById = {};

for (const [id, name, plan, openings, props, category] of layouts) {
  const rooms = plan.map(([name, x, y, w, h]) => ({ name, x, y, w, h }));
  const cells = new Map(), walls = new Set(), doors = [], fixtures = [], objects = [];

  let svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">'
    + '<defs><pattern id="floor" width="60" height="32" patternUnits="userSpaceOnUse">'
    + '<path d="M0 0H60M0 16H60M30 0V16M0 16V32" stroke="#adcfbf" opacity=".09" fill="none"/></pattern>'
    + '<pattern id="boards" width="90" height="24" patternUnits="userSpaceOnUse">'
    + '<path d="M0 0H90M0 12H90M45 0V12M22 12V24M68 12V24" stroke="#c2b191" opacity=".12" fill="none"/></pattern></defs>'
    + '<rect width="1000" height="1000" fill="#101e21"/>';
  const rect = (x, y, w, h, c) => svg += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>';
  const line = (d, c, w) => svg += '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '"/>';
  const label = (x, y, text, size) => svg += '<text x="' + x + '" y="' + y + '" font-family="Microsoft YaHei,sans-serif" font-size="' + size + '" text-anchor="middle" fill="#cfdbd5" stroke="#122023" stroke-width="4" paint-order="stroke">' + text + '</text>';

  const outdoor = /墓园|沼/.test(name), wooden = /鱼行|沼|公报/.test(name);
  const palettes = outdoor ? ['#243128', '#2a3830', '#1f2b25'] : ['#243335', '#2b3c3d', '#202f32'];

  for (let i = 0; i < rooms.length; i++) {
    const { x, y, w, h } = rooms[i];
    rect(x * 50, y * 50, w * 50, h * 50, palettes[i % 3]);
    rect(x * 50, y * 50, w * 50, h * 50, wooden ? 'url(#boards)' : 'url(#floor)');
    for (let a = x; a < x + w; a++) for (let b = y; b < y + h; b++) {
      const k = a + ',' + b;
      assert(!cells.has(k), id + ' 房间重叠 ' + k);
      cells.set(k, rooms[i]);
      if (outdoor && (a * 7 + b * 11) % 9 < 3) {          // 草地与泥地的细碎笔触
        const u = a * 50 + (a * 37 + b * 61) % 40, v = b * 50 + (a * 53 + b * 29) % 38;
        line('M' + u + ' ' + v + 'l4 -6 5 3 -3 6Z', '#4c5a4a', 1.4);
      }
    }
    for (let a = x; a < x + w; a++) for (const b of [y, y + h]) walls.add('h:' + b + ':' + a);
    for (let b = y; b < y + h; b++) for (const a of [x, x + w]) walls.add('v:' + a + ':' + b);
  }

  for (const [x, y, axis, n] of openings) {
    const hor = axis === 'h';
    const from = cells.get((hor ? x : x - 1) + ',' + (hor ? y - 1 : y)).name;
    const to = cells.get(x + ',' + y).name;
    for (let i = 0; i < (n || 1); i++) {
      const edge = axis + ':' + (hor ? y : x) + ':' + ((hor ? x : y) + i);
      assert(walls.delete(edge), id + ' 门洞不在墙上 ' + edge);
      if (!n) doors.push({ edge, from, to });
    }
  }

  for (const e of walls) {
    const [ax, b, a] = e.split(':'), h = ax === 'h';
    const d = 'M' + (h ? a : b) * 50 + ' ' + (h ? b : a) * 50 + (h ? 'h50' : 'v50');
    line(d, '#10191c', 9);
    line(d, /沼|鱼行/.test(name) ? '#94a79b' : '#a6bdbb', 3);
  }

  const art = {
    wheel: '<circle r="22" fill="#3b4b48" stroke="#bd9561" stroke-width="5"/><path d="M-19 0H19M0 -19V19M-14 -14L14 14M14 -14L-14 14" stroke="#b38c60" stroke-width="4"/><circle r="6" fill="#d0ac77"/>',
    desk: '<rect x="-24" y="-16" width="48" height="32" fill="#815c42" stroke="#bc966c"/><path d="M-16 -10l20 2 -2 18 -20 -2Z" fill="#d3c4a0"/><circle cx="14" r="6" fill="#202e2c"/>',
    box: '<path d="M-20 -18H20V18H-20Z" fill="#694c35" stroke="#c3976a"/><path d="M-19 -17L19 17M19 -17L-19 17" stroke="#bd976c" stroke-width="4"/>',
    pool: '<ellipse rx="23" ry="19" fill="#163439" stroke="#638280" stroke-width="4"/>',
    file: '<path d="M-22 -20H22V20H-22Z" fill="#5c5344" stroke="#b09677"/><path d="M-16 -11H16M-16 0H16M-16 11H16" stroke="#a68f70" stroke-width="2.4"/><circle cx="0" cy="-11" r="2" fill="#d8c9a5"/>',
    press: '<path d="M-22 -6H22V18H-22Z" fill="#3f4a49" stroke="#9aa9a3"/><circle cx="0" cy="-14" r="13" fill="#2b3534" stroke="#a8b6ad" stroke-width="3"/><path d="M-13 -14H13M0 -27V-1" stroke="#8d9a93" stroke-width="3"/><path d="M-22 18H22" stroke="#6d7a74" stroke-width="5"/>',
    ice: '<path d="M-21 8H-3V-2H-21Z" fill="#8fc3c6" stroke="#cfe6e1"/><path d="M-1 12H18V1H-1Z" fill="#7fb2b6" stroke="#c6ddd8"/><path d="M-14 -10H5V-20H-14Z" fill="#9acdd0" stroke="#dcefeb"/>',
    graves: '<path d="M-19 18V-2q0-9 9-9t9 9v20Z" fill="#6c7370" stroke="#b9c2ba"/><path d="M4 18V4q0-8 8-8t8 8v14Z" fill="#5f6663" stroke="#aab4ac"/><path d="M-13 2h6M8 10h8" stroke="#8f988f" stroke-width="2"/>',
    boat: '<path d="M-23 4q23 14 46 0l-6 10q-17 8-34 0Z" fill="#6b5340" stroke="#c3a077"/><path d="M-6 2V-18M-6 -18l17 11" stroke="#a8907a" stroke-width="3"/>',
    pier: '<path d="M-22 6H22M-22 14H22" stroke="#7a6448" stroke-width="5"/><path d="M-14 6V26M6 6V26" stroke="#6b5842" stroke-width="4"/><path d="M-22 6H22" stroke="#a88a60" stroke-width="2"/>'
  };

  for (const [x, y, kind, title, result] of props) {
    assert(cells.has(x + ',' + y), id + ' 物件越界 ' + title);
    assert(art[kind], id + ' 缺少图元 ' + kind);
    fixtures.push({ x, y, w: 1, h: 1, kind: title });
    svg += '<g transform="translate(' + (x * 50 + 25) + ' ' + (y * 50 + 25) + ')">' + art[kind] + '</g>';
    const [dx, dy] = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1]]
      .find(([a, b]) => cells.get((x + a) + ',' + (y + b)) === cells.get(x + ',' + y)
        && !props.some(([u, v]) => u === x + a && v === y + b));
    assert(dx !== undefined, id + ' 物件周围没有空位 ' + title);
    objects.push({ x: x + dx, y: y + dy, name: title, verb: '查看' + title, hint: '靠近后查看' + title + '。', result, requires: '' });
  }
  for (const p of fixtures) cells.delete(p.x + ',' + p.y);

  label(500, 976, name + '  ·  1 米 / 格', 22);
  svgById[id] = svg + '</svg>';
  maps.push({
    id, name, src: 'assets/maps/' + id + '.svg', category, tag: 'COC', grid: 20,
    dim: .06, metersPerCell: 1, rooms, walkable: [...cells.keys()], wallEdges: [...walls],
    doors, fixtures, objects, portals: []
  });
}

for (const [a, b, t, label, x, y, u, v] of links) {
  for (const [src, target, i, j] of [[a, b, x, y], [b, a, u, v]]) {
    const m = maps.find(p => p.id === src);
    assert(m.walkable.includes(i + ',' + j), src + ' 出入口不在可行走格 ' + i + ',' + j);
    assert(![...(m.objects || []), ...m.portals].some(p => p.x === i && p.y === j), src + ' 出入口被占用 ' + i + ',' + j);
    m.portals.push({ target, x: i, y: j, label: maps.find(p => p.id === target).name + ' · ' + label, kind: /梯|栈/.test(label) ? 'stairs' : 'door' });
    if (layouts.some(([id]) => id === src)) m.entry ||= { x: i, y: j };
  }
}

// 连通性：新场景内任意物件与出入口之间必须有路
for (const m of maps.filter(m => svgById[m.id])) {
  for (const p of [...(m.objects || []), ...m.portals])
    for (const q of m.portals)
      assert(rules.route(m, p, q, m.portals.filter(v => v !== p && v !== q)), m.id + ' ' + p.name);
  fs.writeFileSync(path.join(require('node:path').resolve(__dirname,'..','..'), m.src), svgById[m.id]);
}

fs.writeFileSync(file, JSON.stringify(maps, null, 2));
fs.writeFileSync(path.join(require('node:path').resolve(__dirname,'..','..'), 'map-library.js'), 'window.EXTRA_MAPS = ' + JSON.stringify(maps, null, 2) + ';\n');
console.log('maps', maps.length, 'new', Object.keys(svgById).length);
