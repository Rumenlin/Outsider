/* 聚落层：把建筑摆到地形上，画真实轮廓、街道、围墙、小径。
   布局方式按区域区分，不是同一套网格换名字：
   - coastal / mining：主干道 + 十字街，街区切地块
   - mountain：一条盘山主道，建筑沿等高线错落，不排齐
   - forest：只有一条林间小径和两三栋屋
   - farm：一条乡道串起主宅、谷仓、马厩、畜栏
   - manor：围墙内一栋主楼 + 庭院 + 马厩 + 私家礼拜堂 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./seed.js'));
  else root.WGSettlement = factory(root.WGSeed);
})(typeof self === 'undefined' ? globalThis : self, function (Seed) {
  'use strict';

  const SPECS = {
    coastal: {
      w: 64, h: 56, road: 'grid',
      plan: [
        ['码头仓库', 'warehouse', 18, 13], ['鱼市', 'warehouse', 16, 11], ['海员酒馆', 'inn', 14, 12],
        ['警察分局', 'office', 14, 10], ['乡镇诊所', 'clinic', 15, 11], ['镇公所 · 户籍档案', 'archive', 16, 11],
        ['圣马可教堂', 'church', 12, 16], ['殡仪馆', 'morgue', 14, 10], ['灯塔看守人住宅', 'house', 11, 10],
        ['渔民住宅', 'house', 12, 10], ['渔民住宅', 'house', 12, 10], ['船匠家', 'house', 13, 10],
        ['寄宿屋', 'inn', 14, 11], ['海员之家', 'dorm', 14, 10],
      ],
      props: [['well', 1], ['lamppost', 10], ['bench', 3], ['statue', 1]],
    },
    mountain: {
      w: 56, h: 48, road: 'switchback',
      plan: [
        ['小教堂', 'church', 11, 14], ['杂货铺', 'inn', 13, 11], ['村长宅', 'manor', 16, 13],
        ['猎人小屋', 'cabin', 11, 9], ['山间旅馆', 'inn', 15, 12], ['村民住宅', 'house', 11, 9],
        ['村民住宅', 'house', 11, 9], ['村民住宅', 'house', 12, 9], ['林场工棚', 'cabin', 12, 9],
      ],
      props: [['well', 1], ['lamppost', 3], ['stump', 8], ['log', 5]],
    },
    forest: {
      w: 28, h: 24, road: 'trail',
      plan: [['主人小屋', 'cabin', 10, 9], ['工具棚', 'cabin', 7, 6], ['柴房', 'cabin', 6, 5]],
      props: [['well', 1], ['stump', 6], ['log', 5], ['bush', 14]],
    },
    mining: {
      w: 64, h: 56, road: 'grid',
      plan: [
        ['矿业公司办公室', 'office', 16, 11], ['工人宿舍', 'dorm', 18, 11], ['矿石仓库', 'warehouse', 18, 12],
        ['矿区诊所', 'clinic', 14, 10], ['卷扬站', 'warehouse', 14, 12], ['矿工住宅', 'house', 11, 9],
        ['矿工住宅', 'house', 11, 9], ['矿工住宅', 'house', 11, 9], ['铁路货站', 'station', 16, 11],
        ['矿工酒馆', 'inn', 13, 10],
      ],
      props: [['well', 1], ['lamppost', 8], ['crates', 3], ['minecart', 2]],
    },
    farm: {
      w: 44, h: 38, road: 'lane',
      plan: [
        ['主住宅', 'farmhouse', 15, 12], ['谷仓', 'farm_barn', 16, 13], ['马厩', 'farm_barn', 13, 10],
        ['农具棚', 'cabin', 8, 7], ['工人住所', 'cabin', 9, 8], ['风车磨坊', 'warehouse', 9, 9],
      ],
      props: [['well', 1], ['trough', 2], ['stump', 4], ['hay', 6], ['tree', 10]],
    },
    manor: {
      w: 60, h: 52, road: 'drive', wall: true,
      plan: [
        ['主楼', 'manor', 22, 16], ['马厩', 'farm_barn', 12, 9], ['门房', 'house', 8, 7],
        ['私人礼拜堂', 'church', 9, 11], ['园丁小屋', 'cabin', 8, 6],
      ],
      props: [['statue', 2], ['well', 1], ['bench', 4], ['bush', 12], ['lamppost', 6]],
    },
  };

  const MIN = { warehouse: [12, 9], church: [9, 12], manor: [14, 12], inn: [10, 9], office: [9, 8],
    clinic: [10, 9], archive: [10, 9], morgue: [9, 8], dorm: [10, 9], house: [9, 8], cabin: [6, 5],
    farm_barn: [10, 9], station: [11, 9], farmhouse: [10, 9], lighthouse: [7, 8] };

  function blank(w, h, ch) { return Array.from({ length: h }, () => new Array(w).fill(ch === undefined ? '.' : ch)); }

  function build(world) {
    const S = SPECS[world.region] || SPECS.coastal;
    const rng = Seed.stream(world.raw, 'settle');
    const w = S.w, h = S.h;
    const g = blank(w, h, '.');

    // 外围：水/林带，把聚落围出一个可读的边界
    for (let x = 0; x < w; x++) { g[0][x] = 't'; g[h - 1][x] = 't'; }
    for (let y = 0; y < h; y++) { g[y][0] = 't'; g[y][w - 1] = 't'; }

    const roads = [];
    const paint = (x, y, ch) => { if (x > 0 && y > 0 && x < w - 1 && y < h - 1) g[y][x] = ch; };
    const roadRect = (x, y, rw, rh) => {
      for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) { paint(i, j, 'r'); roads.push([i, j]); }
    };

    if (S.road === 'grid') {
      roadRect(2, Math.floor(h / 2) - 1, w - 4, 3);
      roadRect(Math.floor(w / 2) - 1, 2, 3, h - 4);
      roadRect(2, Math.floor(h * 0.24), w - 4, 2);
      roadRect(2, Math.floor(h * 0.74), w - 4, 2);
    } else if (S.road === 'switchback') {
      // 盘山：三段折线，每段水平、层间用短竖段连接
      const segs = [[3, Math.floor(h * 0.22), w - 6], [3, Math.floor(h * 0.48), w - 10], [7, Math.floor(h * 0.72), w - 12]];
      for (let i = 0; i < segs.length; i++) {
        const [sx, sy, sw] = segs[i];
        roadRect(sx, sy, sw, 2);
        if (i < segs.length - 1) {
          const nx = i % 2 === 0 ? sx + sw - 3 : sx;
          roadRect(nx, sy + 2, 2, segs[i + 1][1] - sy - 2);
        }
      }
    } else if (S.road === 'trail') {
      let x = Math.floor(w * 0.15), y = h - 3;
      while (y > 3) {
        paint(x, y, 'r'); paint(x + 1, y, 'r'); roads.push([x, y], [x + 1, y]);
        y--; if (rng() < 0.35) x += rng() < 0.5 ? 1 : -1;
        x = Math.max(3, Math.min(w - 5, x));
      }
      roadRect(3, 3, 4, 2);
    } else if (S.road === 'lane') {
      roadRect(2, Math.floor(h / 2), w - 4, 2);
      roadRect(Math.floor(w * 0.3), 3, 2, h - 6);
    } else { // drive
      roadRect(2, h - 6, w - 4, 2);
      roadRect(Math.floor(w / 2) - 2, 6, 4, h - 10);
    }

    // 围墙（庄园）
    const wall = [];
    if (S.wall) {
      const m = 3;
      for (let x = m; x < w - m; x++) { if (g[m][x] === '.') { g[m][x] = 'f'; wall.push([x, m]); } }
      for (let y = m; y < h - m; y++) { if (g[y][m] === '.') { g[y][m] = 'f'; wall.push([m, y]); } }
      for (let x = m; x < w - m; x++) { if (g[h - m - 1][x] === '.') { g[h - m - 1][x] = 'f'; wall.push([x, h - m - 1]); } }
      for (let y = m; y < h - m; y++) { if (g[y][w - m - 1] === '.') { g[y][w - m - 1] = 'f'; wall.push([w - m - 1, y]); } }
      // 大门开在南墙正中
      const gx = Math.floor(w / 2);
      g[h - m - 1][gx] = 'r'; g[h - m - 1][gx + 1] = 'r';
    }

    // 地块：在有路的地方两侧找空地放建筑
    const occ = blank(w, h, 0);
    const buildings = [];
    const markOcc = (x, y, bw, bh) => { for (let j = y - 1; j < y + bh + 1; j++) for (let i = x - 1; i < x + bw + 1; i++) if (i >= 0 && j >= 0 && i < w && j < h) occ[j][i] = 1; };
    const free = (x, y, bw, bh) => {
      if (x < 2 || y < 2 || x + bw > w - 2 || y + bh > h - 2) return false;
      // 占地内不能有路/水/墙/树；外扩一格只用来防重叠（建筑可以紧贴街道）
      for (let j = y - 1; j < y + bh + 1; j++) for (let i = x - 1; i < x + bw + 1; i++) {
        if (i < 0 || j < 0 || i >= w || j >= h) return false;
        if (occ[j][i]) return false;
        const c = g[j][i];
        const inside = i >= x && i < x + bw && j >= y && j < y + bh;
        if (inside && (c === "r" || c === "f" || c === "t" || c === "w")) return false;
      }
      return true;
    };
    const roadNear = (x, y, bw, bh) => {
      const r = 3;
      for (let j = y - r; j < y + bh + r; j++) for (let i = x - r; i < x + bw + r; i++) {
        if (i > 0 && j > 0 && i < w && j < h && g[j][i] === 'r') return { x: i, y: j };
      }
      return null;
    };

    const plan = S.plan.slice();
    for (const [name, kind, bw0, bh0] of plan) {
      const min = MIN[kind] || [8, 7];
      let placed = false;
      for (let attempt = 0; attempt < 240 && !placed; attempt++) {
        const bw = Math.max(min[0], bw0 + Math.floor(rng() * 3) - 1);
        const bh = Math.max(min[1], bh0 + Math.floor(rng() * 3) - 1);
        const x = 2 + Math.floor(rng() * (w - 4 - bw));
        const y = 2 + Math.floor(rng() * (h - 4 - bh));
        if (!free(x, y, bw, bh)) continue;
        const near = roadNear(x, y, bw, bh);
        if (!near) continue;
        // 门口朝最近的道路
        const door = doorFacing(x, y, bw, bh, near);
        if (!door) continue;
        // 从门到道路连一条小径
        connectPath(g, door, near, w, h);
        markOcc(x, y, bw, bh);
        buildings.push({
          id: 'b-' + buildings.length,
          name: name,
          kind,
          x, y, w: bw, h: bh,
          door,
          interiorId: 'in-' + buildings.length,
          facing: door.side,
        });
        placed = true;
      }
    }

    // 公共物件
    const props = [];
    const propTypes = S.props;
    for (const [type, count] of propTypes) {
      for (let i = 0; i < count; i++) {
        for (let t = 0; t < 80; t++) {
          const x = 3 + Math.floor(rng() * (w - 6)), y = 3 + Math.floor(rng() * (h - 6));
          if (occ[y][x] || g[y][x] === 'r' || g[y][x] === 'f' || g[y][x] === 't') continue;
          // 物件四周要有空地，别卡在墙角
          if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx] === '.')) continue;
          occ[y][x] = 1; props.push({ type, x, y });
          break;
        }
      }
    }

    // 树木：沿边界内侧与空地稀疏散布
    for (let i = 0; i < Math.round(w * h * 0.02); i++) {
      const x = 1 + Math.floor(rng() * (w - 2)), y = 1 + Math.floor(rng() * (h - 2));
      if (occ[y][x] || g[y][x] !== '.') continue;
      g[y][x] = 't'; occ[y][x] = 1;
    }

    return { id: 'settlement', name: settlementName(world), w, h, cells: g, roads, buildings, props, wall, spec: S };
  }

  function doorFacing(x, y, bw, bh, near) {
    const cx = x + Math.floor(bw / 2), cy = y + Math.floor(bh / 2);
    const dx = near.x - cx, dy = near.y - cy;
    if (Math.abs(dx) > Math.abs(dy)) {
      return dx > 0 ? { x: x + bw - 1, y: cy, side: 'e' } : { x, y: cy, side: 'w' };
    }
    return dy > 0 ? { x: cx, y: y + bh - 1, side: 's' } : { x: cx, y, side: 'n' };
  }

  // 用 L 形小径把门口接到路上
  function connectPath(g, door, near, w, h) {
    let x = door.x, y = door.y;
    let guard = 0;
    while (guard++ < 80) {
      if (g[y][x] === 'r') return;
      if (g[y][x] !== 'f') g[y][x] = 'r';
      if (x !== near.x) x += Math.sign(near.x - x);
      else if (y !== near.y) y += Math.sign(near.y - y);
      else return;
      x = Math.max(1, Math.min(w - 2, x)); y = Math.max(1, Math.min(h - 2, y));
    }
  }

  const NAMES = {
    coastal: ['雾港', '盐角镇', '老码头', '灰鲸湾', '黑礁'],
    mountain: ['松坳', '石垭村', '冷泉坳', '鹰嘴岭'],
    forest: ['鹿径', '无灯林', '伐木人坎'],
    mining: ['深井镇', '煤渣谷', '三号坑', '灰岩'],
    farm: ['橡树坡', '二十亩', '磨坊岔'],
    manor: ['阿什福德庄园', '黑池庄园', '厄舍别业'],
  };
  function settlementName(world) {
    const list = NAMES[world.region] || NAMES.coastal;
    return list[Seed.hash(world.raw) % list.length];
  }

  return { build, SPECS };
});
