/* 建筑内部：走廊式 / 大厅式 / 隔间式三种布局。
   刻意不用纯 BSP —— BSP 很容易切出"必须穿过卧室才能到厨房"的房间。
   走廊式保证每间房都开向走廊，卧室永远不是过道。
   坐标以格为单位，cells: 0 墙 1 地板 2 门 3 楼梯 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./furniture.js'), require('./seed.js'));
  else root.WGBuildings = factory(root.WGFurniture, root.WGSeed);
})(typeof self === 'undefined' ? globalThis : self, function (F, Seed) {
  'use strict';

  const POOLS = {
    house: ['玄关', '客厅', '餐厅', '厨房', '储藏室', '主卧', '次卧', '卫生间', '书房', '儿童房', '盥洗室'],
    manor: ['门厅', '宴会厅', '书房', '图书室', '主卧', '客房', '厨房', '仆人区', '酒窖', '私人礼拜堂', '吸烟室', '画廊', '储藏室'],
    warehouse: ['装卸区', '库区', '库区', '办公室', '维修间', '值班室'],
    office: ['办公室', '账房', '会议室', '档案室', '值班室', '资料室'],
    church: ['门厅', '礼拜大厅', '圣器室', '祈祷室', '钟楼'],
    farmhouse: ['玄关', '客厅', '厨房', '主卧', '次卧', '储藏室', '农具棚'],
    cabin: ['起居室', '卧室', '厨房', '储藏室', '柴房'],
    clinic: ['候诊厅', '诊室', '药房', '医务室', '病房', '值班室'],
    station: ['售票厅', '候车厅', '值班室', '行李房', '办公室'],
    dorm: ['宿舍', '更衣室', '盥洗室', '休息室', '工具间'],
    morgue: ['停尸房', '解剖室', '登记处', '储藏室', '值班室'],
    archive: ['办事大厅', '档案室', '资料室', '办公室', '登记处'],
    inn: ['前厅', '餐厅', '厨房', '酒窖', '客房', '储藏室'],
    lighthouse: ['门厅', '值班室', '储藏室', '机房'],
  };

  const LAYOUT = {
    house: 'corridor', manor: 'corridor', farmhouse: 'corridor', cabin: 'corridor', inn: 'corridor',
    warehouse: 'hall', church: 'hall', farm_barn: 'hall',
    office: 'corridor', clinic: 'corridor', dorm: 'corridor', morgue: 'corridor', archive: 'corridor', station: 'hall',
    lighthouse: 'tower', mine_office: 'corridor',
  };

  function blank(w, h) {
    return Array.from({ length: h }, () => new Uint8Array(w));
  }

  function rect(cells, x, y, w, h, v) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (j >= 0 && j < cells.length && i >= 0 && i < cells[0].length) cells[j][i] = v;
    }
  }

  // 沿长边开一条走廊，两侧排出房间
  function planCorridor(w, h, r, opt) {
    const horizontal = w >= h;
    const cw = horizontal ? 2 : Math.max(2, Math.round(w * 0.18));
    const ch = horizontal ? Math.max(2, Math.round(h * 0.18)) : 2;
    const corridor = horizontal
      ? { x: 1, y: Math.floor(h / 2) - Math.floor(ch / 2), w: w - 2, h: ch, axis: 'h' }
      : { x: Math.floor(w / 2) - Math.floor(cw / 2), y: 1, w: cw, h: h - 2, axis: 'v' };
    const rooms = [];
    if (horizontal) {
      const topH = corridor.y - 1, botY = corridor.y + corridor.h;
      const botH = h - 1 - botY;
      rooms.push(...splitRow(1, w - 2, 1, topH, r, 'top'));
      rooms.push(...splitRow(1, w - 2, botY, botH, r, 'bottom'));
    } else {
      const leftW = corridor.x - 1, rightX = corridor.x + corridor.w;
      const rightW = w - 1 - rightX;
      rooms.push(...splitCol(1, h - 2, 1, leftW, r, 'left'));
      rooms.push(...splitCol(1, h - 2, rightX, rightW, r, 'right'));
    }
    return { corridor, rooms };
  }

  function splitRow(x, w, y, h, r, side) {
    if (h < 3) return [];
    const out = [];
    let cur = x;
    while (cur < x + w) {
      const remain = x + w - cur;
      const minW = 4;
      if (remain < minW) break;
      let rw = Math.min(remain, minW + Math.floor(r() * 5));
      if (remain - rw < minW) rw = remain;
      out.push({ x: cur, y, w: rw, h, side });
      cur += rw;
    }
    return out;
  }

  function splitCol(y, h, x, w, r, side) {
    if (w < 3) return [];
    const out = [];
    let cur = y;
    while (cur < y + h) {
      const remain = y + h - cur;
      const minH = 4;
      if (remain < minH) break;
      let rh = Math.min(remain, minH + Math.floor(r() * 5));
      if (remain - rh < minH) rh = remain;
      out.push({ x, y: cur, w, h: rh, side });
      cur += rh;
    }
    return out;
  }

  // 大厅式：一个大空间 + 周边小室
  function planHall(w, h, r) {
    const inset = 3;
    const hall = { x: inset, y: inset - 1, w: w - inset * 2, h: h - inset * 2 + 1, axis: 'hall' };
    const rooms = [];
    // 上一排小室
    let cur = 1;
    while (cur < w - 1) {
      const remain = w - 1 - cur;
      const rw = Math.min(remain, 4 + Math.floor(r() * 4));
      if (remain - rw < 4) break;
      rooms.push({ x: cur, y: 1, w: rw, h: Math.max(2, hall.y - 1), side: 'top' });
      cur += rw;
    }
    // 侧室
    rooms.push({ x: 1, y: hall.y, w: Math.max(2, hall.x - 1), h: Math.min(6, hall.h), side: 'left' });
    rooms.push({ x: hall.x + hall.w, y: hall.y, w: Math.max(2, w - 1 - (hall.x + hall.w)), h: Math.min(6, hall.h), side: 'right' });
    return { corridor: hall, rooms: rooms.filter(v => v.w >= 2 && v.h >= 2) };
  }

  // 塔楼式：环形楼梯 + 每层一间
  function planTower(w, h) {
    const corridor = { x: Math.floor(w / 2) - 1, y: Math.floor(h / 2) - 1, w: 2, h: 2, axis: 'core' };
    const rooms = [
      { x: 1, y: 1, w: Math.max(3, corridor.x - 1), h: Math.max(3, corridor.y - 1), side: 'nw' },
      { x: corridor.x + 2, y: 1, w: Math.max(3, w - 2 - (corridor.x + 2)), h: Math.max(3, corridor.y - 1), side: 'ne' },
    ];
    return { corridor, rooms: rooms.filter(v => v.w >= 2 && v.h >= 2) };
  }

  function buildFloor(plan, w, h, rng, names, z, stairAt) {
    const cells = blank(w, h);
    // 外墙
    for (let x = 0; x < w; x++) { cells[0][x] = 0; cells[h - 1][x] = 0; }
    for (let y = 0; y < h; y++) { cells[y][0] = 0; cells[y][w - 1] = 0; }
    // 内部铺地
    rect(cells, 1, 1, w - 2, h - 2, 1);
    const c = plan.corridor;
    rect(cells, c.x, c.y, c.w, c.h, 1);

    const rooms = [];
    let ni = 0;
    const used = new Set();
    for (const r of plan.rooms) {
      if (r.x < 1 || r.y < 1 || r.x + r.w > w - 1 || r.y + r.h > h - 1) continue;
      let name = names[ni] || '储藏室';
      if (used.has(name) && /^(主卧|厨房|客厅|门厅|玄关|礼拜大厅|停尸房|解剖室)$/.test(name)) {
        name = names.find(n => !used.has(n)) || '储藏室';
      }
      ni++; used.add(name);
      rooms.push({ name, x: r.x, y: r.y, w: r.w, h: r.h, doors: [], z });
    }

    // 开门：每间房与走廊中心之间找一个公共边
    for (const rm of rooms) {
      const d = doorBetween(rm, c);
      if (d) {
        cells[d.y][d.x] = 2;
        rm.doors.push({ x: d.x, y: d.y, to: '走廊' });
      }
    }

    // 走廊命名 + 楼梯
    rooms.unshift({ name: '走廊', x: c.x, y: c.y, w: c.w, h: c.h, doors: [], z, corridor: true });
    const stairs = [];
    if (stairAt) {
      cells[stairAt.y][stairAt.x] = 3;
      stairs.push({ x: stairAt.x, y: stairAt.y, z });
    }
    return { z, w, h, cells, rooms, stairs };
  }

  // 两个矩形共边上取一格
  function doorBetween(a, b) {
    const ax2 = a.x + a.w, ay2 = a.y + a.h;
    const bx2 = b.x + b.w, by2 = b.y + b.h;
    // 竖直共边
    if (a.x === bx2 || b.x === ax2) {
      const ax = a.x === bx2 ? a.x : ax2;
      const lo = Math.max(a.y, b.y) + 1, hi = Math.min(ay2, by2) - 1;
      if (hi >= lo) return { x: ax, y: Math.floor((lo + hi) / 2) };
    }
    if (a.y === by2 || b.y === ay2) {
      const ay = a.y === by2 ? a.y : ay2;
      const lo = Math.max(a.x, b.x) + 1, hi = Math.min(ax2, bx2) - 1;
      if (hi >= lo) return { x: Math.floor((lo + hi) / 2), y: ay };
    }
    return null;
  }

  function placeFurniture(floor, rng, kind) {
    const objs = [];
    const taken = new Set();
    for (const rm of floor.rooms) {
      if (rm.corridor) continue;
      const kit = F.kitFor(rm.name);
      const n = 1 + Math.floor(rng() * Math.min(3, kit.length));
      for (let i = 0; i < n; i++) {
        const type = kit[Math.floor(rng() * kit.length)];
        const d = F.TYPES[type];
        if (!d) continue;
        // 留出房间四周一格，避免家具贴墙挡门
        const maxX = rm.x + rm.w - d.w - 1, maxY = rm.y + rm.h - d.h - 1;
        if (maxX < rm.x + 1 || maxY < rm.y + 1) continue;
        let placed = null;
        for (let t = 0; t < 12 && !placed; t++) {
          const x = rm.x + 1 + Math.floor(rng() * (maxX - rm.x));
          const y = rm.y + 1 + Math.floor(rng() * (maxY - rm.y));
          let ok = true;
          for (let j = y; j < y + d.h && ok; j++) for (let i2 = x; i2 < x + d.w; i2++) {
            if (taken.has(i2 + ',' + j)) { ok = false; break; }
            if (floor.cells[j] && floor.cells[j][i2] === 2) { ok = false; break; } // 别堵门
          }
          if (ok) placed = { x, y };
        }
        if (!placed) continue;
        for (let j = placed.y; j < placed.y + d.h; j++) for (let i2 = placed.x; i2 < placed.x + d.w; i2++) taken.add(i2 + ',' + j);
        objs.push(F.make(type, placed.x, placed.y, { room: rm.name }));
      }
    }
    return objs;
  }

  /* 生成一栋建筑的内部。
     opt: { id, kind, w, h, floors, seed, name } */
  function build(opt) {
    const rng = Seed.stream(opt.seed + '|' + opt.id, 'rooms');
    const w = opt.w, h = opt.h;
    const kind = opt.kind || 'house';
    const style = LAYOUT[kind] || 'corridor';
    const names = (POOLS[kind] || POOLS.house).slice();
    // 房间池按种子打乱，避免所有房子同一顺序
    for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }

    const plan = style === 'hall' ? planHall(w, h, rng) : style === 'tower' ? planTower(w, h) : planCorridor(w, h, rng);

    // 楼梯位置：走廊末端
    const c = plan.corridor;
    const stairAt = c.axis === 'h'
      ? { x: c.x + c.w - 1, y: c.y }
      : c.axis === 'v' ? { x: c.x, y: c.y + c.h - 1 } : { x: c.x, y: c.y };

    const floorCount = opt.floors || 1;
    const floors = [];
    for (let z = 0; z < floorCount; z++) {
      // 上层沿用同一楼梯坐标，保证上下对应
      const f = buildFloor(plan, w, h, rng, names.slice(), z, z < floorCount - 1 ? stairAt : null);
      f.objects = placeFurniture(f, rng, kind);
      floors.push(f);
    }
    // 底层入口：走廊一端开在外墙上
    const entryCand = c.axis === 'h'
      ? { x: c.x + Math.floor(c.w / 2), y: c.y + c.h - 1 }
      : { x: c.x, y: c.y + Math.floor(c.h / 2) };
    const entry = pickEntry(floors[0], entryCand);
    if (entry) floors[0].cells[entry.y][entry.x] = 1;

    return {
      id: opt.id, name: opt.name || '建筑', kind, style,
      w, h, floors, entry: entry ? { ...entry, z: 0 } : null,
      stairColumn: floorCount > 1 ? stairAt : null,
    };
  }

  // 入口尽量落在走廊最靠近外墙的格上
  function pickEntry(floor, near) {
    let best = null, bd = 1e9;
    for (let y = 1; y < floor.h - 1; y++) for (let x = 1; x < floor.w - 1; x++) {
      if (floor.cells[y][x] !== 1) continue;
      const onEdge = x === 1 || y === 1 || x === floor.w - 2 || y === floor.h - 2;
      if (!onEdge) continue;
      const d = Math.abs(x - near.x) + Math.abs(y - near.y);
      if (d < bd) { bd = d; best = { x, y }; }
    }
    return best;
  }

  return { build, POOLS, LAYOUT };
});
