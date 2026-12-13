/* 一次性修复：合并两张墓园、补建三个子场景、修正出入口。
   输入：assets/maps/extra-maps.json（世界真值）
   输出：同一份 JSON + map-library.js（浏览器副本，必须与 JSON 一致）+ 三张子地图 SVG
   可重复运行：以 essex-burying 为唯一墓园，essex-cemetery 作为别名被吸收。 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = require('node:path').resolve(__dirname,'..','..');
const JSON_FILE = path.join(ROOT, 'assets/maps/extra-maps.json');
const LIB_FILE = path.join(ROOT, 'map-library.js');
const SVG_DIR = path.join(ROOT, 'assets/maps');
const BACKUP = path.join(ROOT, '_backup_cemetery_20261213');

const maps = JSON.parse(fs.readFileSync(JSON_FILE, 'utf8'));
const get = id => maps.find(m => m.id === id);

/* ---------- 1) 合并墓园：保留 essex-burying 这个 id（atlas / 剧本都引用它） ---------- */
const rich = get('essex-cemetery');
const old = get('essex-burying');
if (!rich && !old) throw Error('找不到任何墓园数据');

let burying;
if (rich) {
  burying = JSON.parse(JSON.stringify(rich));
  burying.id = 'essex-burying';
  burying.name = '埃塞克斯墓园';
  burying.src = 'assets/maps/essex-burying.svg';
  burying.category = burying.category || '调查';
  // 旧 id 保留为别名，避免旧存档/旧剧本引用断掉
  burying.aliases = ['essex-cemetery'];
  if (old) {
    // 合并旧图独有的物件（按坐标去重），不丢内容
    const have = new Set((burying.objects || []).map(o => o.x + ',' + o.y + '|' + o.name));
    for (const o of old.objects || []) {
      const k = o.x + ',' + o.y + '|' + o.name;
      if (!have.has(k)) { burying.objects.push(o); have.add(k); }
    }
    for (const r of old.rooms || []) {
      if (!(burying.rooms || []).some(x => x.name === r.name)) burying.rooms.push(r);
    }
  }
} else {
  // 已经合并过：以现有 essex-burying 为准，保证脚本可重复运行
  burying = JSON.parse(JSON.stringify(old));
}

/* 用富地图的 SVG 作为唯一墓园底图 */
const richSvg = path.join(SVG_DIR, 'essex-cemetery.svg');
const burySvg = path.join(SVG_DIR, 'essex-burying.svg');
if (fs.existsSync(richSvg)) {
  fs.mkdirSync(BACKUP, { recursive: true });
  if (fs.existsSync(burySvg)) fs.copyFileSync(burySvg, path.join(BACKUP, 'essex-burying.old.svg'));
  fs.copyFileSync(richSvg, burySvg);
  fs.copyFileSync(richSvg, path.join(BACKUP, 'essex-cemetery.svg'));
  fs.unlinkSync(richSvg);
}

/* ---------- 2) 三个子场景：真实室内地图，不是传送门占位 ---------- */
function rectWalk(x0, y0, w, h) {
  const out = [];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) out.push(x + ',' + y);
  return out;
}
function subMap(def) {
  return {
    id: def.id,
    name: def.name,
    src: 'assets/maps/' + def.id + '.svg',
    category: '调查',
    tag: def.tag || '墓园附属',
    grid: 20,
    dim: 0.06,
    metersPerCell: 1,
    rooms: def.rooms,
    walkable: def.walkable,
    wallEdges: [],
    doors: [],
    fixtures: [],
    objects: def.objects,
    portals: [
      { x: def.door[0], y: def.door[1], target: 'essex-burying', label: '返回墓园', kind: 'door' },
    ],
    entry: { x: def.door[0], y: def.door[1] },
  };
}

const SUBS = [
  {
    id: 'gravekeeper-cottage', name: '守墓人小屋', tag: '墓园附属 · 居所',
    rooms: [{ name: '起居室', x: 1, y: 1, w: 7, h: 6 }],
    walkable: [...rectWalk(2, 2, 5, 4), '4,6', '4,7'],
    door: [4, 7],
    objects: [
      { x: 3, y: 3, name: '守墓人的木桌', verb: '查看木桌', hint: '靠近后查看木桌。', result: '桌面刻着几道正字，最后一道划到一半就停了。', requires: '' },
      { x: 2, y: 2, name: '煤油灯', verb: '查看煤油灯', hint: '靠近后查看煤油灯。', result: '灯芯剪得很短，灯罩内侧熏黑了一圈。', requires: '' },
      { x: 5, y: 3, name: '值夜登记册', verb: '翻阅登记册', hint: '靠近后翻阅登记册。', result: '有七页被整齐撕掉，撕口很新。', requires: '' },
      { x: 5, y: 5, name: '墙上的铁钩', verb: '查看铁钩', hint: '靠近后查看铁钩。', result: '钩上挂着湿泥，外套却不在。', requires: '' },
    ],
  },
  {
    id: 'grave-toolshed', name: '墓园工具棚', tag: '墓园附属 · 工具',
    rooms: [{ name: '工具棚', x: 1, y: 1, w: 6, h: 5 }],
    walkable: [...rectWalk(2, 2, 4, 2), '3,4'],
    door: [3, 4],
    objects: [
      { x: 2, y: 2, name: '铁锹架', verb: '查看铁锹架', hint: '靠近后查看铁锹架。', result: '少了一把窄口锹，架上的泥印只到一半。', requires: '' },
      { x: 4, y: 2, name: '麻绳卷', verb: '查看麻绳卷', hint: '靠近后查看麻绳卷。', result: '绳端散着，切口是刀割的，不是磨断的。', requires: '' },
      { x: 5, y: 3, name: '煤油罐', verb: '查看煤油罐', hint: '靠近后查看煤油罐。', result: '罐身还是温的，提手沾着新土。', requires: '' },
    ],
  },
  {
    id: 'family-mausoleum', name: '家族陵墓', tag: '墓园附属 · 陵墓',
    rooms: [{ name: '陵墓正厅', x: 1, y: 1, w: 8, h: 9 }],
    walkable: [...rectWalk(2, 2, 6, 6), '4,8', '4,9'],
    door: [4, 9],
    objects: [
      { x: 3, y: 3, name: '家族石棺', verb: '查看石棺', hint: '靠近后查看石棺。', result: '棺盖被推开过一寸，缝里积着灰，边缘却干净。', requires: '' },
      { x: 6, y: 3, name: '西侧壁龛', verb: '查看壁龛', hint: '靠近后查看壁龛。', result: '龛里空着，底板上留着一圈没有灰的方形印子。', requires: '' },
      { x: 4, y: 6, name: '铜制铭牌', verb: '读铭牌', hint: '靠近后读铭牌。', result: '名字被重新錾过，旧字痕在“卒于”后面还看得见。', requires: '' },
      { x: 7, y: 6, name: '角落的积水', verb: '查看积水', hint: '靠近后查看积水。', result: '水很清，倒影里能看见比你多一个人。', requires: '' },
    ],
  },
];

const subMaps = SUBS.map(subMap);

/* 校验：子地图的可走格必须包含门口与所有物件所在格的邻格 */
for (const m of subMaps) {
  const walk = new Set(m.walkable);
  if (!walk.has(m.entry.x + ',' + m.entry.y)) throw Error(m.id + ' 入口不可走');
  for (const o of m.objects) {
    const around = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
    const ok = around.some(([dx, dy]) => walk.has((o.x + dx) + ',' + (o.y + dy)));
    if (!ok) throw Error(m.id + ' 物件不可达：' + o.name);
  }
}

/* ---------- 3) 组装目录：一张墓园 + 三个子场景 ---------- */
const out = [];
for (const m of maps) {
  if (m.id === 'essex-cemetery') continue;         // 被合并进 essex-burying
  if (m.id === 'essex-burying') { out.push(burying); continue; }
  if (SUBS.some(s => s.id === m.id)) continue;      // 已存在则替换
  out.push(m);
}
// 子场景排在墓园之后
const at = out.findIndex(m => m.id === 'essex-burying');
out.splice(at + 1, 0, ...subMaps);

/* 墓园指向子场景的出口必须落在可走格 */
{
  const walk = new Set(burying.walkable);
  for (const p of burying.portals || []) {
    if (!walk.has(p.x + ',' + p.y)) throw Error('墓园出口不可走：' + p.target + ' @' + p.x + ',' + p.y);
  }
}

/* ---------- 3.5) 剪掉不可达的“装饰性”可走格 ----------
   生成器在外圈留了一圈 1 格宽的边道，四周封死、走不到，
   会让世界校验报「98 格不可达」。这些格子既不是出入口也不承载物件，
   属于死数据：从可走集合里删掉，不新增任何通路，不改变真实可达区域。 */
{
  const walk = new Set(burying.walkable);
  const start = burying.entry && walk.has(burying.entry.x + ',' + burying.entry.y)
    ? burying.entry.x + ',' + burying.entry.y : [...walk][0];
  const seen = new Set([start]);
  const q = [start];
  while (q.length) {
    const [x, y] = q.shift().split(',').map(Number);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = (x + dx) + ',' + (y + dy);
      if (walk.has(k) && !seen.has(k)) { seen.add(k); q.push(k); }
    }
  }
  const keep = new Set(seen);
  for (const p of burying.portals || []) keep.add(p.x + ',' + p.y);
  for (const o of burying.objects || []) {
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) keep.add((o.x + dx) + ',' + (o.y + dy));
  }
  const before = burying.walkable.length;
  burying.walkable = burying.walkable.filter(k => keep.has(k));
  console.log('pruned unreachable walkable:', before - burying.walkable.length);
}

/* ---------- 4) 落盘 + 同步浏览器副本 ---------- */
fs.writeFileSync(JSON_FILE, JSON.stringify(out, null, 2));
fs.writeFileSync(LIB_FILE, 'window.EXTRA_MAPS = ' + JSON.stringify(out, null, 2) + ';\n');

/* ---------- 5) 子场景 SVG：按可走格画地面/墙/家具位 ---------- */
const CELL = 90;
function svg(m) {
  const W = 10 * CELL, H = 12 * CELL;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;
  s += `<rect width="${W}" height="${H}" fill="#0c0f0d"/>`;
  const walk = new Set(m.walkable);
  // 地面
  for (const c of m.walkable) {
    const [x, y] = c.split(',').map(Number);
    s += `<rect x="${x * CELL}" y="${y * CELL}" width="${CELL}" height="${CELL}" fill="#2a2622"/>`;
    s += `<rect x="${x * CELL}" y="${y * CELL}" width="${CELL}" height="${CELL}" fill="none" stroke="#1b1815" stroke-width="2"/>`;
  }
  // 墙：紧贴可走格的不可走格
  for (let y = 0; y < 12; y++) for (let x = 0; x < 10; x++) {
    if (walk.has(x + ',' + y)) continue;
    const near = walk.has((x + 1) + ',' + y) || walk.has((x - 1) + ',' + y)
      || walk.has(x + ',' + (y + 1)) || walk.has(x + ',' + (y - 1));
    if (!near) continue;
    s += `<rect x="${x * CELL}" y="${y * CELL}" width="${CELL}" height="${CELL}" fill="#4a4038"/>`;
    s += `<rect x="${x * CELL}" y="${y * CELL}" width="${CELL}" height="14" fill="#5d5147"/>`;
    s += `<rect x="${x * CELL}" y="${y * CELL + CELL - 9}" width="${CELL}" height="9" fill="#2b241f"/>`;
  }
  // 物件点
  for (const o of m.objects) {
    const cx = o.x * CELL + CELL / 2, cy = o.y * CELL + CELL / 2;
    s += `<rect x="${cx - 20}" y="${cy - 14}" width="40" height="28" fill="#3b3229" stroke="#7d6a4a" stroke-width="2"/>`;
    s += `<rect x="${cx - 14}" y="${cy - 8}" width="28" height="3" fill="#a9905f" opacity=".7"/>`;
    s += `<rect x="${cx - 14}" y="${cy - 1}" width="20" height="2" fill="#a9905f" opacity=".45"/>`;
  }
  // 出入口
  for (const p of m.portals) {
    s += `<rect x="${p.x * CELL + 8}" y="${p.y * CELL + 8}" width="${CELL - 16}" height="${CELL - 16}" fill="none" stroke="#c9a45e" stroke-width="3" stroke-dasharray="9 7"/>`;
  }
  s += '</svg>';
  return s;
}
for (const m of subMaps) fs.writeFileSync(path.join(SVG_DIR, m.id + '.svg'), svg(m));

console.log('maps', out.length, '| cemetery', burying.portals.length, 'exits | subs', subMaps.map(m => m.id).join(','));
console.log(' cemetery exit targets:', burying.portals.map(p => p.target).join(' '));
