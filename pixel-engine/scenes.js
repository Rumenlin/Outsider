/* 场景生成：数据与美术分离。
   地图 = { w,h, ground, wall, props, portals, lights, spawn, ambient, graves }
   ground 存材质名索引进 MATS；wall: 0 空 / 1 墙 / 2 门洞 / 3 窗
   所有坐标是格坐标，渲染层再乘 32。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root.PX);
  else root.PXScenes = factory(root.PX);
})(typeof self === 'undefined' ? globalThis : self, function (PX) {
  'use strict';
  const { rng, fbm } = PX;

  const MATS = ['soil', 'dirt', 'grass', 'moss', 'gravel', 'cobble', 'flag', 'wood',
    'woodold', 'carpet', 'stone', 'water', 'waterdeep', 'mud', 'sand', 'cave', 'bone', 'ash', 'dirtfloor', 'snow', 'iron'];
  const MI = {};
  MATS.forEach((m, i) => { MI[m] = i; });

  /* ---------- 地图容器 ---------- */
  function NewMap(w, h, fill) {
    const m = {
      w, h,
      ground: new Uint8Array(w * h).fill(MI[fill || 'soil']),
      gvar: new Uint8Array(w * h),
      wall: new Uint8Array(w * h),
      wallMat: new Uint8Array(w * h),   // 索引到 WALLS
      props: [],
      portals: [],
      lights: [],
      graves: [],
      spawn: { x: (w / 2) | 0, y: (h - 2) | 0 },
      ambient: 0.12,
      outside: true,
    };
    return m;
  }
  const WALLS = ['stone', 'brick', 'wood', 'plaster', 'cave', 'iron', 'hedge'];
  const WI = {}; WALLS.forEach((m, i) => { WI[m] = i; });

  const inb = (m, x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h;
  function set(m, x, y, mat, gv) {
    if (!inb(m, x, y)) return;
    m.ground[y * m.w + x] = MI[mat];
    m.gvar[y * m.w + x] = gv == null ? ((x * 7 + y * 13) % 4) : gv;
  }
  function get(m, x, y) { return inb(m, x, y) ? MATS[m.ground[y * m.w + x]] : null; }
  function fill(m, x, y, w, h, mat) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(m, i, j, mat);
  }
  function wallRect(m, x, y, w, h, mat) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (!inb(m, i, j)) continue;
      const edge = i === x || j === y || i === x + w - 1 || j === y + h - 1;
      if (edge) { m.wall[j * m.w + i] = 1; m.wallMat[j * m.w + i] = WI[mat] || 0; }
    }
  }
  function wallLine(m, x, y, len, dir, mat) {
    for (let k = 0; k < len; k++) {
      const i = dir === 'h' ? x + k : x, j = dir === 'h' ? y : y + k;
      if (!inb(m, i, j)) continue;
      m.wall[j * m.w + i] = 1; m.wallMat[j * m.w + i] = WI[mat] || 0;
    }
  }
  function door(m, x, y, opt) {
    m.wall[y * m.w + x] = 2;
    const d = Object.assign({ type: 'door', x, y, w: 1, h: 1, block: false, door: true, state: { open: false, locked: false }, name: '门' }, opt || {});
    m.props.push(d);
    return d;
  }
  function add(m, type, x, y, opt) {
    const p = Object.assign({ type, x, y, w: 1, h: 1 }, opt || {});
    m.props.push(p);
    return p;
  }
  function light(m, x, y, r, opt) {
    m.lights.push(Object.assign({ x, y, r: r || 4, warm: true, level: 0.8 }, opt || {}));
  }
  function portal(m, x, y, to, label, opt) {
    /* 出入口必须在图内、且不能压在墙上——否则玩家点不到、也走不回来。
       旧场景里常把出口写在 y = H（图外一行），这里统一收进图内并找最近空地。 */
    let px = x, py = y;
    if (!inb(m, px, py)) {
      px = Math.max(0, Math.min(m.w - 1, px));
      py = Math.max(0, Math.min(m.h - 1, py));
    }
    if (m.wall[py * m.w + px] === 1) {
      let best = null, bd = 1e9;
      for (let r = 1; r <= 6 && !best; r++) {
        for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
          if (Math.abs(i) !== r && Math.abs(j) !== r) continue;
          const nx = px + i, ny = py + j;
          if (!inb(m, nx, ny) || m.wall[ny * m.w + nx]) continue;
          const d = Math.hypot(i, j);
          if (d < bd) { bd = d; best = [nx, ny]; }
        }
      }
      if (best) { px = best[0]; py = best[1]; }
    }
    m.portals.push(Object.assign({ x: px, y: py, to, label }, opt || {}));
  }

  /* ---------- 名字池（1920 年代新英格兰） ---------- */
  const FIRST = ['Abigail', 'Ezra', 'Silas', 'Martha', 'Josiah', 'Prudence', 'Elias', 'Cordelia',
    'Obadiah', 'Hester', 'Amos', 'Lavinia', 'Thaddeus', 'Mehitable', 'Gideon', 'Ruth',
    'Barnabas', 'Dorcas', 'Ichabod', 'Tabitha', 'Reuben', 'Submit', 'Caleb', 'Mercy'];
  const LAST = ['Ashcombe', 'Blackwood', 'Corbitt', 'Dunwich', 'Eldridge', 'Fenwick', 'Garrick',
    'Halloway', 'Ivers', 'Kingsley', 'Lockwood', 'Marsh', 'Northrup', 'Oldham', 'Penhallow',
    'Quimby', 'Redfern', 'Sawyer', 'Thorne', 'Underhill', 'Vane', 'Whateley', 'Yarrow', 'Zebulon'];
  const EPITAPH = ['安眠于此', '蒙主宠召', '其名永志', '静待重逢', '魂归大海', '尘归尘',
    '长眠不醒', '遗爱人间', '', '', ''];

  /* =========================================================
     一、森林（80×80）
     密集林冠 + 一条蜿蜒小径 + 溪流木桥 + 林间空地 + 小屋
     ========================================================= */
  function forest(seed) {
    const S = seed + '|forest';
    const r = rng(S);
    const W = 80, H = 80;
    const m = NewMap(W, H, 'moss');
    m.outside = true;
    m.ambient = 0.16;

    // 地面基底：斑驳的林地
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const n = Math.sin(x * 0.31 + Math.cos(y * 0.17) * 2) * 0.5 + Math.cos(y * 0.27 - x * 0.11) * 0.5;
      const t = (n + 1) / 2;
      set(m, x, y, t < 0.35 ? 'moss' : t < 0.62 ? 'grass' : t < 0.82 ? 'soil' : 'moss', (x + y * 3) % 4);
    }

    // 溪流：从西侧 y≈52 蜿蜒到东侧
    const streamY = [];
    for (let x = 0; x < W; x++) {
      const y = Math.round(52 + Math.sin(x * 0.13) * 4 + Math.sin(x * 0.05 + 1) * 3);
      streamY.push(y);
      for (let k = 0; k < 3; k++) set(m, x, y + k, k === 0 ? 'water' : 'waterdeep', (x + k) % 4);
      // 岸边泥
      set(m, x, y - 1, 'mud'); set(m, x, y + 3, 'mud');
    }
    // 溪流阻挡：把水格记为 blocking prop（用不可见的 water 标记）
    for (let x = 0; x < W; x++) {
      for (let k = 0; k < 3; k++) m.props.push({ type: 'water', x, y: streamY[x] + k, w: 1, h: 1, block: true, flat: true, name: '溪水' });
    }

    // 木桥（小径跨溪处）
    const bridgeX = 38;
    for (let k = 0; k < 3; k++) {
      m.props = m.props.filter(p => !(p.type === 'water' && p.x >= bridgeX - 1 && p.x <= bridgeX + 1 && p.y === streamY[bridgeX] + k));
      set(m, bridgeX - 1, streamY[bridgeX] + k, 'woodold');
      set(m, bridgeX, streamY[bridgeX] + k, 'woodold');
      set(m, bridgeX + 1, streamY[bridgeX] + k, 'woodold');
    }
    add(m, 'bridge', bridgeX - 1, streamY[bridgeX], { w: 3, h: 3, block: false, flat: true, name: '木桥' });

    // 主径：从南到北，S 形，宽度 2
    const pathPt = [];
    for (let y = H - 3; y >= 8; y--) {
      const t = (H - 3 - y) / (H - 11);
      const x = Math.round(40 + Math.sin(t * 5.2) * 7 + Math.sin(t * 2.1) * 3);
      pathPt.push([x, y]);
    }
    for (const [x, y] of pathPt) {
      set(m, x, y, 'dirt'); set(m, x + 1, y, 'dirt');
      // 路径边缘略脏
      if (r() < 0.5) set(m, x - 1, y, 'mud');
      if (r() < 0.5) set(m, x + 2, y, 'mud');
    }

    // 林间空地（小屋前）
    const cw = 13, ch = 11, cx0 = 33, cy0 = 16;
    for (let y = cy0; y < cy0 + ch; y++) for (let x = cx0; x < cx0 + cw; x++) {
      if (r() < 0.8) set(m, x, y, r() < 0.3 ? 'grass' : 'dirt');
    }

    // 小屋（8×6 外墙）
    const hx = 36, hy = 20, hw = 7, hh = 5;
    fill(m, hx, hy, hw, hh, 'woodold');
    wallRect(m, hx, hy, hw, hh, 'wood');
    // 前门（南墙中间）
    const doorX = hx + 3, doorY = hy + hh - 1;
    m.wall[doorY * W + doorX] = 0;
    add(m, 'cabinDoor', doorX, doorY, { w: 1, h: 1, block: false, name: '小屋木门', door: true, state: { open: true, locked: false } });
    portal(m, doorX, doorY + 1, 'cabin', '进入林间小屋');
    // 窗（北墙两扇、东西各一扇）
    [[hx + 1, hy], [hx + 5, hy]].forEach(([x, y]) => { m.wall[y * W + x] = 3; });
    // 门廊台阶
    set(m, doorX, doorY + 1, 'woodold');
    add(m, 'porch', doorX - 1, doorY + 1, { w: 3, h: 1, block: false, flat: true, name: '门廊' });

    // 屋顶（比墙外扩一格，形成屋檐）
    m.roofs = [{ x: hx - 1, y: hy - 1, w: hw + 2, h: hh + 2, mat: 'shingle' }];

    // 柴房（东侧小棚）
    m.roofs.push({ x: 47, y: 22, w: 6, h: 5, mat: 'thatch' });
    fill(m, 48, 23, 4, 3, 'dirtfloor');
    wallRect(m, 48, 23, 4, 3, 'wood');
    m.wall[(23 + 2) * W + 49] = 0;
    add(m, 'shedDoor', 49, 25, { w: 1, h: 1, block: false, name: '柴房门' });

    // 水井
    add(m, 'well', 31, 24, { w: 1, h: 1, block: true, name: '石砌水井', searchable: true });

    // 树：按密度铺，避开小径/空地/建筑
    const occupied = new Set();
    const blocked = (x, y) => {
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return true;
      const g = get(m, x, y);
      if (g === 'water' || g === 'waterdeep' || g === 'woodold') return true;
      if (x >= cx0 && x < cx0 + cw && y >= cy0 && y < cy0 + ch) return true;
      if (x >= hx - 2 && x <= hx + hw + 1 && y >= hy - 2 && y <= hy + hh + 1) return true;
      if (x >= 46 && x <= 53 && y >= 21 && y <= 27) return true;
      if (occupied.has(x + ',' + y)) return true;
      // 小径周围留空
      for (const [px, py] of pathPt) if (Math.abs(px - x) <= 2 && Math.abs(py - y) <= 1) return true;
      return false;
    };
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (blocked(x, y)) continue;
      // 密度噪声：成片密林 + 林间空隙
      const d = Math.sin(x * 0.23 + 1.7) * Math.cos(y * 0.19 - 0.6) * 0.5 + 0.5;
      const p = 0.13 + d * 0.42;
      if (r() > p) continue;
      // 与已有树留出间距，避免糊成一团
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        if (occupied.has((x + dx) + ',' + (y + dy))) { near = true; break; }
      }
      if (near && r() < 0.55) continue;
      occupied.add(x + ',' + y);
      const roll = r();
      const type = roll < 0.32 ? 'pine' : roll < 0.44 ? 'pineS' : roll < 0.72 ? 'tree' : roll < 0.88 ? 'treeS' : 'treeL';
      add(m, type, x, y, { w: 1, h: 1, block: true, vision: true, edge: true, name: '树木' });
    }

    // 林下细节：灌木、蕨、蘑菇、倒木、树桩、岩石
    for (let k = 0; k < 150; k++) {
      const x = 2 + ((r() * (W - 4)) | 0), y = 2 + ((r() * (H - 4)) | 0);
      if (blocked(x, y)) continue;
      const g = get(m, x, y);
      if (g === 'water' || g === 'waterdeep') continue;
      const t = r();
      if (t < 0.4) add(m, 'fern', x, y, { block: false, name: '蕨类' });
      else if (t < 0.62) add(m, 'bush', x, y, { block: true, vision: true, name: '灌木' });
      else if (t < 0.74) add(m, 'mushroom', x, y, { block: false, name: '蘑菇' });
      else if (t < 0.86) add(m, 'rock', x, y, { block: true, vision: true, name: '岩石' });
      else if (t < 0.94) add(m, 'stump', x, y, { block: true, name: '树桩' });
      else add(m, 'log', x, y, { block: true, name: '倒木' });
    }

    // 小屋门口两盏提灯（可读的暖色焦点）
    add(m, 'wallLamp', doorX - 1, doorY, { block: false, name: '门廊灯' });
    light(m, doorX - 1, doorY, 4.5, { warm: true, level: 0.8 });

    m.spawn = { x: 40, y: 27 };
    m.name = '黑松林 · 林间小屋';
    m.region = 'forest';
    return m;
  }

  /* =========================================================
     二、林间小屋（24×16）
     ========================================================= */
  function cabin(seed) {
    const r = rng(seed + '|cabin');
    const W = 24, H = 16;
    const m = NewMap(W, H, 'woodold');
    m.outside = false;
    m.ambient = 0.10;

    // 地板：主厅旧木地板，厨房石地，卧室新一点的木地板
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      set(m, x, y, y < 7 ? 'wood' : 'woodold', (x * 3 + y) % 4);
    }
    fill(m, 1, 1, 8, 6, 'wood');
    fill(m, 16, 1, 7, 5, 'flag');
    fill(m, 16, 10, 7, 5, 'wood');

    // 外墙（石基木墙）
    wallRect(m, 0, 0, W, H, 'wood');

    // 内隔墙
    wallLine(m, 9, 1, 5, 'v', 'plaster');     // 客厅 / 厨房
    wallLine(m, 15, 1, 5, 'v', 'plaster');    // 厨房 / 卧室
    wallLine(m, 10, 7, 6, 'h', 'plaster');    // 客厅 / 卧室隔断

    // 门洞
    [[9, 4], [15, 4], [11, 7], [13, 7]].forEach(([x, y]) => { m.wall[y * W + x] = 0; });

    // 大门（南），通往森林
    const dx = 11, dy = H - 1;
    m.wall[dy * W + dx] = 0;
    m.wall[dy * W + dx + 1] = 0;
    add(m, 'cabinDoor', dx, dy, { w: 2, h: 1, block: false, door: true, name: '小屋正门', state: { open: false, locked: false } });
    portal(m, dx, dy + 1, 'forest', '返回林间小径');

    // 窗
    [[3, 0], [6, 0], [18, 0], [21, 0], [0, 11], [W - 1, 12]].forEach(([x, y]) => {
      if (inb(m, x, y)) m.wall[y * W + x] = 3;
    });

    /* --- 客厅 --- */
    add(m, 'fireplace', 1, 1, { w: 2, h: 1, block: true, vision: true, name: '石砌壁炉', searchable: true });
    light(m, 2, 2, 5.2, { warm: true, level: 0.95 });
    add(m, 'rug', 3, 3, { w: 4, h: 3, block: false, flat: true, name: '旧地毯' });
    add(m, 'sofa', 3, 2, { w: 2, h: 1, block: true, name: '破旧沙发' });
    add(m, 'chair', 6, 3, { block: false, name: '扶手椅' });
    add(m, 'table', 4, 5, { w: 2, h: 1, block: true, name: '矮茶几', searchable: true });
    add(m, 'clock', 7, 1, { w: 1, h: 1, block: true, name: '落地钟', searchable: true });
    add(m, 'candle', 5, 5, { block: false, name: '蜡烛' });
    light(m, 5, 5, 3.2, { warm: true, level: 0.55 });

    /* --- 厨房 --- */
    add(m, 'stove', 17, 1, { block: true, name: '铸铁炉灶', searchable: true });
    add(m, 'cabinet', 20, 1, { block: true, name: '碗橱', searchable: true });
    add(m, 'table', 18, 3, { w: 2, h: 1, block: true, name: '厨房餐桌', searchable: true });
    add(m, 'chair', 17, 4, { block: false, name: '木椅' });
    add(m, 'chair', 20, 4, { block: false, name: '木椅' });
    add(m, 'barrel', 22, 2, { block: true, name: '腌菜桶', searchable: true });
    add(m, 'shelf', 22, 4, { block: true, name: '碗架' });
    add(m, 'wallLamp', 16, 1, { block: false, name: '壁灯' });
    light(m, 16, 2, 4.0, { warm: true, level: 0.7 });

    /* --- 卧室 --- */
    add(m, 'bedD', 16, 10, { w: 2, h: 2, block: true, name: '双人床', searchable: true });
    add(m, 'nightstand', 18, 10, { block: true, name: '床头柜', searchable: true });
    add(m, 'wardrobe', 21, 10, { block: true, vision: true, name: '衣柜', searchable: true });
    add(m, 'dresser', 21, 13, { block: true, name: '梳妆台', searchable: true });
    add(m, 'candle', 18, 11, { block: false, name: '床头烛台' });
    light(m, 18, 11, 3.0, { warm: true, level: 0.5 });

    /* --- 书房角落 --- */
    add(m, 'desk', 1, 9, { w: 2, h: 1, block: true, name: '旧橡木书桌', searchable: true, container: true });
    add(m, 'bookshelf', 1, 11, { block: true, vision: true, name: '书架', searchable: true, container: true });
    add(m, 'bookshelf', 2, 11, { block: true, vision: true, name: '书架', searchable: true });
    add(m, 'typewriter', 2, 9, { block: false, name: '打字机', searchable: true });
    add(m, 'oilLamp', 3, 9, { block: false, name: '煤油灯' });
    light(m, 3, 9, 4.0, { warm: true, level: 0.75 });

    /* --- 地窖口 --- */
    add(m, 'hatch', 6, 13, { block: false, name: '地板暗门', searchable: true, locked: true });
    portal(m, 6, 13, 'cellar', '掀开地板暗门，下到地窖', { locked: true });

    m.spawn = { x: 11, y: 13 };
    m.name = '林间小屋';
    m.region = 'cabin';
    return m;
  }

  /* =========================================================
     三、镇立墓园（48×40）
     ========================================================= */
  function cemetery(seed) {
    const r = rng(seed + '|cemetery');
    const W = 48, H = 40;
    const m = NewMap(W, H, 'grass');
    m.outside = true;
    m.ambient = 0.15;

    // 地面：草地为主，夹杂泥土与苔
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const n = Math.sin(x * 0.21 + 2) * Math.cos(y * 0.25 - 1) * 0.5 + 0.5;
      set(m, x, y, n < 0.3 ? 'moss' : n < 0.72 ? 'grass' : 'soil', (x + y) % 4);
    }

    // 铁艺围墙（外圈）
    wallRect(m, 0, 0, W, H, 'iron');
    // 石基座：围墙内侧
    for (let x = 1; x < W - 1; x++) { if (m.wall[1 * W + x]) continue; }
    // 正门（南墙中央）
    const gx = 23, gy = H - 1;
    m.wall[gy * W + gx] = 0; m.wall[gy * W + gx + 1] = 0;
    add(m, 'fenceGate', gx, gy, { w: 2, h: 1, block: false, name: '墓园正门', door: true, state: { open: true, locked: false } });
    portal(m, gx, gy + 1, 'forest', '沿小径返回森林');

    // 北侧：旧礼拜堂 / 陵墓入口
    const tx = 20, ty = 2, tw = 9, th = 6;
    m.roofs = [{ x: tx - 1, y: ty - 1, w: tw + 2, h: th + 2, mat: 'slate' }];
    fill(m, tx, ty, tw, th, 'flag');
    wallRect(m, tx, ty, tw, th, 'stone');
    m.wall[(ty + th - 1) * W + tx + 4] = 0;
    add(m, 'tombDoor', tx + 4, ty + th - 1, { w: 1, h: 1, block: false, door: true, name: '家族陵墓铁门', state: { open: false, locked: true } });
    portal(m, tx + 4, ty + th, 'tomb', '进入家族陵墓', { locked: true, key: 'tombKey' });

    // 主径：南门 → 北面陵墓
    for (let y = gy - 1; y > ty + th; y--) {
      const t = (gy - 1 - y) / (gy - ty - th);
      const x = Math.round(23 + Math.sin(t * 3.4) * 5);
      set(m, x, y, 'gravel'); set(m, x + 1, y, 'gravel');
      set(m, x - 1, y, 'soil'); set(m, x + 2, y, 'soil');
    }
    // 东西横径
    for (let x = 5; x < W - 5; x++) {
      const y = 20 + Math.round(Math.sin(x * 0.18) * 2);
      set(m, x, y, 'gravel'); set(m, x, y + 1, 'gravel');
    }

    /* --- 墓区（四个，年代与形制不同） --- */
    const plots = [
      { x: 4, y: 8, w: 12, h: 10, era: 'old', density: 0.86, styles: [0, 0, 1, 3] },   // 老墓区（西）
      { x: 32, y: 8, w: 12, h: 10, era: 'rich', density: 0.62, styles: [2, 2, 1, 0] }, // 富裕家族（东）
      { x: 5, y: 24, w: 13, h: 11, era: 'normal', density: 0.9, styles: [0, 3, 1, 3] },// 普通墓区（西南）
      { x: 29, y: 24, w: 14, h: 11, era: 'new', density: 0.78, styles: [3, 3, 0, 3] }, // 新墓区（东南）
    ];

    let gid = 0;
    for (const p of plots) {
      // 墓区边界：矮石缘
      for (let x = p.x; x < p.x + p.w; x++) { set(m, x, p.y, 'gravel'); set(m, x, p.y + p.h - 1, 'gravel'); }
      for (let y = p.y; y < p.y + p.h; y++) { set(m, p.x, y, 'gravel'); set(m, p.x + p.w - 1, y, 'gravel'); }

      // 区内一条支径（南北向，切分碑列）
      const spurX = p.x + Math.floor(p.w * (0.35 + r() * 0.3));
      for (let y = p.y + 1; y < p.y + p.h - 1; y++) { set(m, spurX, y, 'gravel'); }

      // 碑列：每两行一排，行内每两列一座
      for (let y = p.y + 2; y < p.y + p.h - 2; y += 2) {
        for (let x = p.x + 2; x < p.x + p.w - 2; x += 2) {
          if (Math.abs(x - spurX) < 1) continue;
          if (r() > p.density) continue;
          // 朝向：大部分朝东（面向主径），少数歪斜
          const tilt = r();
          const style = p.styles[(r() * p.styles.length) | 0];
          const soilRoll = r();
          const soil = p.era === 'new' && soilRoll < 0.35 ? 'fresh' : soilRoll < 0.08 ? 'disturbed' : soilRoll < 0.2 ? 'sunken' : 'settled';
          const gv = {
            id: 'g' + (++gid), x, y, style, soil,
            name: FIRST[(r() * FIRST.length) | 0] + ' ' + LAST[(r() * LAST.length) | 0],
            born: (1780 + ((r() * 120) | 0)) + '',
            died: (1840 + ((r() * 86) | 0)) + '',
            epitaph: EPITAPH[(r() * EPITAPH.length) | 0],
            tilt: tilt < 0.16 ? 1 : 0,
            actual: null, passage: null, disturbed: soil === 'disturbed',
          };
          m.graves.push(gv);
          add(m, 'grave' + style, x, y, {
            block: true, name: '墓碑', grave: gv, searchable: true,
            state: { tilt: gv.tilt, soil },
          });
          // 墓碑前的一小块土（坟包）
          set(m, x, y + 1, soil === 'fresh' ? 'mud' : 'soil');
        }
      }
    }

    // 新墓区：土更松、有新翻的痕迹（具体异常由剧本决定，这里只做视觉）
    for (const g_ of m.graves) {
      if (g_.soil === 'fresh') set(m, g_.x, g_.y + 1, 'mud');
    }

    /* --- 建筑：守墓人小屋（西北）、工具棚（东北） --- */
    m.roofs = [{ x: 2, y: 2, w: 10, h: 7, mat: 'slate' }];
    fill(m, 3, 3, 8, 5, 'dirtfloor');
    wallRect(m, 3, 3, 8, 5, 'plaster');
    m.wall[(3 + 4) * W + 6] = 0;
    add(m, 'caretakerDoor', 6, 7, { block: false, door: true, name: '守墓人小屋的门' });
    add(m, 'wallLamp', 7, 7, { block: false, name: '门边灯' });
    light(m, 7, 7, 4.0, { warm: true, level: 0.7 });
    portal(m, 6, 8, 'caretaker', '敲门进入守墓人小屋');

    m.roofs.push({ x: 36, y: 2, w: 9, h: 7, mat: 'thatch' });
    fill(m, 37, 3, 7, 5, 'dirtfloor');
    wallRect(m, 37, 3, 7, 5, 'wood');
    m.wall[(3 + 4) * W + 40] = 0;
    add(m, 'shedDoor', 40, 7, { block: false, door: true, name: '工具棚门' });
    portal(m, 40, 8, 'toolshed', '推开工具棚的门');

    /* --- 环境细节 --- */
    // 枯树
    [[9, 12], [16, 26], [36, 33], [43, 13], [27, 6], [11, 33], [45, 22]].forEach(([x, y]) => {
      if (get(m, x, y) === 'gravel') return;
      add(m, 'deadTree', x, y, { block: true, name: '枯树' });
    });
    // 路灯（铁制，煤油）
    [[22, 33], [22, 14], [13, 20], [35, 21]].forEach(([x, y]) => {
      add(m, 'lampPost', x, y, { block: true, name: '铁制路灯' });
      light(m, x, y, 6.0, { warm: true, level: 0.85 });
    });
    // 长椅
    [[20, 26], [26, 26], [8, 20], [40, 20]].forEach(([x, y]) => add(m, 'bench', x, y, { w: 2, h: 1, block: true, name: '石长椅' }));
    // 纪念雕像（中央）
    add(m, 'statue', 24, 18, { block: true, vision: true, name: '纪念雕像', searchable: true });
    // 杂草与灌木
    for (let k = 0; k < 90; k++) {
      const x = 2 + ((r() * (W - 4)) | 0), y = 2 + ((r() * (H - 4)) | 0);
      if (m.wall[y * W + x]) continue;
      if (m.props.some(p => p.x === x && p.y === y)) continue;
      const gm = get(m, x, y);
      if (gm === 'gravel') continue;
      const t = r();
      if (t < 0.5) add(m, 'fern', x, y, { block: false, name: '杂草' });
      else if (t < 0.8) add(m, 'bush', x, y, { block: true, vision: true, name: '灌木' });
      else add(m, 'rubble', x, y, { block: true, name: '倒塌的石块' });
    }

    m.spawn = { x: 23, y: H - 2 };
    m.name = '镇立墓园';
    m.region = 'cemetery';
    return m;
  }

  /* =========================================================
     四、家族陵墓（22×16）
     ========================================================= */
  function tomb(seed) {
    const r = rng(seed + '|tomb');
    const W = 22, H = 16;
    const m = NewMap(W, H, 'flag');
    m.outside = false;
    m.ambient = 0.08;

    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      set(m, x, y, r() < 0.14 ? 'stone' : 'flag', (x * 5 + y * 3) % 4);
    }
    wallRect(m, 0, 0, W, H, 'stone');

    // 入口（南）
    const dx = 10, dy = H - 1;
    m.wall[dy * W + dx] = 0;
    add(m, 'tombDoor', dx, dy, { block: false, door: true, name: '陵墓铁门', state: { open: false, locked: true } });
    portal(m, dx, dy + 1, 'cemetery', '返回墓园', { locked: false });

    // 中央过道
    for (let y = 1; y < H - 1; y++) { set(m, 10, y, 'stone'); set(m, 11, y, 'stone'); }

    // 两侧石棺
    add(m, 'sarcophagus', 3, 4, { w: 1, h: 2, block: true, name: '石棺（阿什科姆家族）', searchable: true });
    add(m, 'sarcophagus', 17, 4, { w: 1, h: 2, block: true, name: '石棺（无名）', searchable: true });
    add(m, 'sarcophagus', 3, 11, { w: 1, h: 2, block: true, name: '石棺（孩童尺寸）', searchable: true });
    add(m, 'sarcophagus', 17, 11, { w: 1, h: 2, block: true, name: '空石棺', searchable: true, state: { empty: true } });

    // 壁龛（东西墙）
    for (let y = 3; y < H - 3; y += 3) {
      add(m, 'niche', 1, y, { block: true, name: '壁龛', searchable: true });
      add(m, 'niche', 20, y, { block: true, name: '壁龛', searchable: true });
    }

    // 北端祭台与铭文
    add(m, 'altar', 9, 1, { w: 2, h: 1, block: true, name: '家族祭台', searchable: true });
    add(m, 'candle', 9, 2, { block: false, name: '祭台蜡烛' });
    add(m, 'candle', 10, 2, { block: false, name: '祭台蜡烛' });
    light(m, 10, 2, 4.5, { warm: true, level: 0.75 });

    // 墙上的家族铭牌（用书架位的碑形？改用 niche + 说明）
    add(m, 'plaque', 6, 1, { block: false, name: '家族铭牌', searchable: true });

    // 密门（北墙，通向地下墓室）
    m.wall[0 * W + 10] = 2;
    add(m, 'secretDoor', 10, 0, { block: true, door: true, name: '石板密门', state: { open: false, locked: false, secret: true } });
    portal(m, 10, 1, 'crypt', '推开石板，进入地下墓室');

    // 火把
    add(m, 'wallLamp', 1, 1, { block: false, name: '壁灯' });
    light(m, 1, 1, 4.0, { warm: true, level: 0.6 });
    add(m, 'wallLamp', 20, 1, { block: false, name: '壁灯' });
    light(m, 20, 1, 4.0, { warm: true, level: 0.6 });

    // 碎石与尘土
    for (let k = 0; k < 26; k++) {
      const x = 2 + ((r() * (W - 4)) | 0), y = 2 + ((r() * (H - 4)) | 0);
      if (m.wall[y * W + x]) continue;
      if (m.props.some(p => p.x === x && p.y === y)) continue;
      add(m, 'rubble', x, y, { block: r() < 0.5, name: '碎石' });
    }

    m.spawn = { x: 10, y: H - 2 };
    m.name = '阿什科姆家族陵墓';
    m.region = 'tomb';
    return m;
  }

  /* =========================================================
     五、地下墓室（30×22）——不规则岩壁 + 棺木 + 水池 + 封闭石门
     ========================================================= */
  function crypt(seed) {
    const r = rng(seed + '|crypt');
    const W = 30, H = 22;
    const m = NewMap(W, H, 'cave');
    m.outside = false;
    m.ambient = 0.04;

    // 用椭圆 + 噪声挖出一个不规则洞厅
    const cxc = W / 2, cyc = H / 2 + 1, rx = 12.5, ry = 8.6;
    const solid = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const nx = (x - cxc) / rx, ny = (y - cyc) / ry;
      const n = Math.sin(x * 0.7) * 0.06 + Math.cos(y * 0.9) * 0.06 + Math.sin((x + y) * 0.4) * 0.04;
      solid[y * W + x] = nx * nx + ny * ny + n > 1 ? 1 : 0;
    }
    // 南侧通道（通向陵墓）
    for (let y = H - 6; y < H; y++) for (let x = 13; x < 17; x++) solid[y * W + x] = 0;
    // 北侧支洞
    for (let y = 1; y < 5; y++) for (let x = 8; x < 12; x++) solid[y * W + x] = 0;

    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (solid[y * W + x]) { m.wall[y * W + x] = 1; m.wallMat[y * W + x] = WI.cave; }
      else set(m, x, y, r() < 0.18 ? 'stone' : r() < 0.4 ? 'dirtfloor' : 'cave', (x * 3 + y * 7) % 4);
    }

    // 地面水洼
    const pool = (px, py, prx, pry) => {
      for (let y = py - pry; y <= py + pry; y++) for (let x = px - prx; x <= px + prx; x++) {
        if (!inb(m, x, y)) continue;
        if (m.wall[y * W + x]) continue;
        const t = ((x - px) / prx) ** 2 + ((y - py) / pry) ** 2;
        if (t < 1 && r() < 0.85) set(m, x, y, t < 0.45 ? 'water' : 'mud');
      }
    };
    pool(21, 15, 4, 2);
    pool(9, 14, 3, 2);

    // 水洼阻挡
    for (let i = 0; i < W * H; i++) {
      if (MATS[m.ground[i]] === 'water') {
        const x = i % W, y = (i / W) | 0;
        m.props.push({ type: 'pool', x, y, w: 1, h: 1, block: false, flat: true, name: '积水' });
      }
    }

    // 棺木与骨骸
    add(m, 'coffin', 6, 6, { w: 1, h: 2, block: true, name: '朽坏的木棺', searchable: true });
    add(m, 'coffin', 9, 5, { w: 1, h: 2, block: true, name: '木棺', searchable: true, state: { opened: true } });
    add(m, 'coffin', 22, 7, { w: 1, h: 2, block: true, name: '木棺', searchable: true });
    add(m, 'sarcophagus', 24, 12, { w: 1, h: 2, block: true, name: '石棺', searchable: true });
    add(m, 'bonePile', 7, 9, { block: false, name: '骨骸堆', searchable: true });
    add(m, 'bonePile', 20, 9, { block: false, name: '骨骸堆', searchable: true });
    add(m, 'bonePile', 12, 16, { block: false, name: '散落的遗骨', searchable: true });
    add(m, 'niche', 4, 12, { block: true, name: '石壁龛', searchable: true });
    add(m, 'niche', 25, 6, { block: true, name: '石壁龛', searchable: true });

    // 封闭石门（北侧支洞尽头，暂时不可通过 —— 第二阶段接盗墓地道）
    add(m, 'sealedDoor', 9, 1, { w: 2, h: 1, block: true, name: '封闭的石门', searchable: true });
    add(m, 'rubble', 10, 3, { block: false, name: '塌落的碎石' });

    // 火把（稀疏，营造大部分黑暗）
    add(m, 'wallLamp', 13, 14, { block: false, name: '墙上火把' });
    light(m, 13, 14, 4.6, { warm: true, level: 0.7 });
    add(m, 'wallLamp', 17, 8, { block: false, name: '墙上火把' });
    light(m, 17, 8, 3.6, { warm: true, level: 0.55 });

    // 通往陵墓的开口
    set(m, 14, H - 1, 'stone'); set(m, 15, H - 1, 'stone');
    portal(m, 14, H - 1, 'tomb', '返回家族陵墓');

    m.spawn = { x: 14, y: H - 3 };
    m.name = '地下墓室';
    m.region = 'crypt';
    return m;
  }

  /* =========================================================
     六、守墓人小屋（14×11）／工具棚（12×10）——墓园内可进入的小建筑
     ========================================================= */
  function caretaker(seed) {
    const r = rng(seed + '|caretaker');
    const W = 14, H = 11;
    const m = NewMap(W, H, 'woodold');
    m.outside = false; m.ambient = 0.10;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) set(m, x, y, r() < 0.3 ? 'wood' : 'woodold');
    wallRect(m, 0, 0, W, H, 'plaster');
    m.wall[(H - 1) * W + 6] = 0;
    add(m, 'caretakerDoor', 6, H - 1, { block: false, door: true, name: '门', state: { open: false } });
    portal(m, 6, H, 'cemetery', '返回墓园', {});

    add(m, 'bedS', 1, 1, { w: 1, h: 2, block: true, name: '窄床', searchable: true });
    add(m, 'desk', 4, 1, { w: 2, h: 1, block: true, name: '登记桌', searchable: true, container: true });
    add(m, 'chair', 5, 2, { block: false, name: '木椅' });
    add(m, 'bookshelf', 8, 1, { block: true, vision: true, name: '登记簿架', searchable: true, container: true });
    add(m, 'cabinet', 11, 1, { block: true, name: '钥匙柜', searchable: true, container: true, locked: true });
    add(m, 'shelf', 12, 4, { block: true, name: '工具架' });
    add(m, 'stove', 9, 7, { block: true, name: '小铁炉' });
    add(m, 'table', 5, 7, { w: 2, h: 1, block: true, name: '餐桌', searchable: true });
    add(m, 'oilLamp', 6, 7, { block: false, name: '煤油灯' });
    light(m, 6, 7, 4.2, { warm: true, level: 0.8 });
    add(m, 'rug', 3, 5, { w: 3, h: 2, block: false, flat: true, name: '旧地毯' });
    add(m, 'trunk', 12, 8, { block: true, name: '私人木箱', searchable: true, container: true });

    m.spawn = { x: 6, y: H - 2 };
    m.name = '守墓人小屋';
    m.region = 'caretaker';
    return m;
  }

  function toolshed(seed) {
    const r = rng(seed + '|shed');
    const W = 12, H = 10;
    const m = NewMap(W, H, 'dirtfloor');
    m.outside = false; m.ambient = 0.09;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) set(m, x, y, r() < 0.4 ? 'soil' : 'dirtfloor');
    wallRect(m, 0, 0, W, H, 'wood');
    m.wall[(H - 1) * W + 5] = 0;
    add(m, 'shedDoor', 5, H - 1, { block: false, door: true, name: '棚门', state: { open: true } });
    portal(m, 5, H, 'cemetery', '返回墓园', {});

    add(m, 'toolrack', 1, 1, { block: true, vision: true, name: '工具架（铁锹、锄头）', searchable: true });
    add(m, 'workbench', 4, 1, { w: 2, h: 1, block: true, name: '工作台', searchable: true });
    add(m, 'cart', 9, 1, { w: 1, h: 2, block: true, name: '手推车' });
    add(m, 'limeSack', 7, 4, { block: true, name: '石灰袋', searchable: true });
    add(m, 'barrel', 10, 5, { block: true, name: '麻绳桶', searchable: true });
    add(m, 'shelf', 1, 5, { block: true, name: '杂物架', searchable: true });
    add(m, 'crate', 3, 6, { block: true, name: '木箱', searchable: true, container: true });
    add(m, 'oilLamp', 6, 8, { block: false, name: '提灯' });
    light(m, 6, 8, 3.6, { warm: true, level: 0.7 });

    m.spawn = { x: 5, y: H - 2 };
    m.name = '墓园工具棚';
    m.region = 'toolshed';
    return m;
  }

  /* =========================================================
     森林住宅（48×36）—— 远距离战术视角验收场景
     一栋六房住宅（剖开屋顶，直接读室内）+ 工具棚 + 水井 + 林道 + 地窖入口
     房间邻接：门厅→客厅→{卧室,书房,厨房,储藏}，无明显穿房动线
     ========================================================= */
  /* ============================================================
     林间住宅（48×36）
     结构由种子驱动：矩形 / L 型 / T 型三种轮廓，房间面积与邻接、
     门窗位置、家具布置、水井与工具棚位置、道路走向全部随种子变化。
     房间不再沿墙摆家具，而是按「功能组」成组布置，并保留 2 格通道。
     ============================================================ */
  const FURN_SIZE = {
    bedD: [2, 2], bedS: [1, 2], wardrobe: [2, 1], dresser: [2, 1],
    porch: [3, 1], clothesline: [2, 1], sealedDoor: [2, 1],
  };
  const FUN = {  // 每件家具的交互语义
    bedD: ['双人床', { searchable: true }], bedS: ['单人床', { searchable: true }],
    nightstand: ['床头柜', { searchable: true, container: true }],
    wardrobe: ['衣柜', { searchable: true, vision: true }],
    dresser: ['梳妆台', { searchable: true, container: true }],
    desk: ['书桌', { searchable: true, container: true }],
    bookshelf: ['书架', { searchable: true, vision: true }],
    cabinet: ['橱柜', { searchable: true, container: true }],
    shelf: ['储物架', { searchable: true, vision: true }],
    crate: ['木箱', { searchable: true, container: true }],
    trunk: ['旅行箱', { searchable: true, container: true }],
    safe: ['保险柜', { searchable: true, container: true, locked: true }],
    stove: ['铸铁炉灶'], fireplace: ['壁炉', { searchable: true, vision: true }],
    fileCabinet: ['文件柜', { searchable: true, container: true }],
    coatRack: ['衣帽架', { searchable: true }],
    washstand: ['水盆架', { searchable: true }], workbench: ['工作台', { searchable: true }],
    toolrack: ['工具架', { searchable: true, vision: true }],
    well: ['石砌水井', { searchable: true }],
  };

  function forestHouse(seed) {
    const S = seed + '|fhouse';
    const r = rng(S);
    const W = 48, H = 36;
    const m = NewMap(W, H, 'moss');
    m.outside = true;
    m.tod = 'day';
    m.ambient = 0.42;
    m.name = '林间住宅';
    m.region = 'forest-house';

    /* ---------- 地表：fbm 咬合，避免大块矩形 ---------- */
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const n = fbm(x / 7.5, y / 7.5, 11, 4);
      const n2 = fbm(x / 3.0, y / 3.0, 29, 3);
      let mat = n < 0.40 ? 'moss' : n < 0.63 ? 'grass' : n < 0.80 ? 'soil' : 'moss';
      if (mat === 'grass' && n2 > 0.68) mat = 'moss';
      if (mat === 'soil' && n2 < 0.34) mat = 'dirt';
      set(m, x, y, mat, (x * 5 + y * 3) % 4);
    }

    /* ---------- 种子参数 ---------- */
    const variant = r() < 0.34 ? 'rect' : r() < 0.68 ? 'ell' : 'tee';
    const hx = 9 + ((r() * 3) | 0), hy = 6 + ((r() * 3) | 0);
    const shedEast = r() < 0.5;
    const wellEast = r() < 0.5;

    /* ---------- 轮廓：矩形并集（L 型加西翼，T 型加门斗） ---------- */
    const HW = 20, HH = 16;
    const bedW = 7 + ((r() * 2) | 0);
    const livingW = 7 + ((r() * 2) | 0);
    const hallW = 3;
    const frontX = hx + livingW + 1 + ((hallW - 1) >> 1);
    const frontY = hy + HH - 1;

    const shells = [{ x: hx, y: hy, w: HW, h: HH }];
    if (variant === 'ell') shells.push({ x: hx - 6, y: hy + 6, w: 6, h: 8 });   // 西翼（厨房/储藏）
    if (variant === 'tee') shells.push({ x: frontX - 2, y: hy + HH - 1, w: 5, h: 4 }); // 南门斗

    const inside = new Uint8Array(W * H);
    for (const sh of shells) {
      for (let j = sh.y; j < sh.y + sh.h; j++) for (let i = sh.x; i < sh.x + sh.w; i++) {
        if (inb(m, i, j)) inside[j * W + i] = 1;
      }
    }
    // 地板
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (inside[y * W + x]) set(m, x, y, 'wood', (x + y * 3) % 4);
    }

    /* 边界墙：只看「四邻是否在室内」→ L 型凹角、翼与主体接缝自动正确 */
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!inside[y * W + x]) continue;
      const out = !inb(m, x - 1, y) || !inside[y * W + x - 1]
        || !inb(m, x + 1, y) || !inside[y * W + x + 1]
        || !inb(m, x, y - 1) || !inside[(y - 1) * W + x]
        || !inb(m, x, y + 1) || !inside[(y + 1) * W + x];
      if (out) { m.wall[y * W + x] = 1; m.wallMat[y * W + x] = WI.clapboard; }
    }

    /* ---------- 房间（室内坐标，含用途标签） ---------- */
    const R = {
      bed:    { x: hx + 1, y: hy + 1, w: bedW - 1, h: 5, kind: 'bed' },
      study:  { x: hx + bedW + 1, y: hy + 1, w: HW - bedW - 2, h: 5, kind: 'study' },
      hall:   { x: hx + livingW + 1, y: hy + 10, w: hallW, h: 5, kind: 'hall' },
      living: { x: hx + 1, y: hy + 10, w: livingW - 1, h: 5, kind: 'living' },
      kitchen:{ x: hx + livingW + hallW + 2, y: hy + 10, w: HW - livingW - hallW - 3, h: 5, kind: 'kitchen' },
    };
    if (variant === 'ell') {
      // 西翼当厨房，主体右下角改储藏
      R.kitchen = { x: hx - 5, y: hy + 7, w: 4, h: 6, kind: 'kitchen' };
      R.pantry = { x: hx + livingW + hallW + 2, y: hy + 10, w: HW - livingW - hallW - 3, h: 5, kind: 'storage' };
    }
    // 地板材质分区（木地板要有色差，不能一片同色）
    for (const k in R) {
      const rm = R[k];
      const mat = k === 'hall' ? 'woodold' : k === 'kitchen' ? 'flag' : k === 'bed' ? 'woodold' : 'wood';
      for (let j = rm.y; j < rm.y + rm.h; j++) for (let i = rm.x; i < rm.x + rm.w; i++) {
        if (inb(m, i, j) && inside[j * W + i] && !m.wall[j * W + i]) set(m, i, j, mat, (i * 3 + j) % 4);
      }
    }

    /* ---------- 内墙 ---------- */
    const midN = hy + 6, midS = hy + 9;      // 北排|走廊、走廊|南排
    const wallAt = (x, y) => { if (inb(m, x, y) && inside[y * W + x]) { m.wall[y * W + x] = 1; m.wallMat[y * W + x] = WI.plaster; } };
    for (let x = hx + 1; x < hx + HW - 1; x++) { wallAt(x, midN); wallAt(x, midS); }
    for (let y = hy + 1; y < midN; y++) wallAt(hx + bedW, y);
    for (let y = hy + 10; y < hy + 15; y++) {
      wallAt(hx + livingW, y);
      wallAt(hx + livingW + hallW + 1, y);
    }
    if (variant === 'ell') for (let y = hy + 7; y < hy + 13; y++) {
      // 翼与主体之间的门洞开在走廊高度
      if (y === hy + 9) continue;
      wallAt(hx, y);
    }

    /* ---------- 门 ---------- */
    door(m, hx + 2 + ((r() * 2) | 0), midN, { name: '卧室门', state: { open: true } });
    door(m, hx + bedW + 2 + ((r() * 2) | 0), midN, { name: '书房门', state: { open: true } });
    door(m, hx + 2, midS, { name: '客厅门', state: { open: true } });
    door(m, hx + livingW + 2, midS, { name: '门厅门', state: { open: true } });
    if (variant !== 'ell') door(m, hx + livingW + hallW + 3, midS, { name: '厨房门', state: { open: true } });
    else door(m, hx, hy + 10, { name: '厨房门', state: { open: true } });
    door(m, frontX, frontY, { name: '宅门', state: { open: false } });

    /* ---------- 窗（只开在外墙） ---------- */
    const win = (x, y) => { if (inb(m, x, y) && m.wall[y * W + x] === 1) m.wall[y * W + x] = 3; };
    win(hx + 3, hy); win(hx + 6, hy); win(hx + 12, hy); win(hx + 16, hy);
    win(hx, hy + 3); win(hx, hy + 11);
    win(hx + HW - 1, hy + 3); win(hx + HW - 1, hy + 12);
    for (let x = hx + 3; x < hx + HW - 2; x += 4) win(x, frontY);

    /* ---------- 家具：功能组 + 通道 ---------- */
    const used = new Set();
    const markUsed = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) used.add(j * W + i); };
    const free = (x, y, w, h) => {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
        if (!inb(m, i, j) || m.wall[j * W + i] || used.has(j * W + i)) return false;
      }
      return true;
    };
    const P = (rm, type, dx, dy, opt) => {
      const sz = FURN_SIZE[type] || [1, 1];
      const x = rm.x + dx, y = rm.y + dy;
      if (x < rm.x || y < rm.y || x + sz[0] > rm.x + rm.w || y + sz[1] > rm.y + rm.h) return null;
      if (!free(x, y, sz[0], sz[1])) return null;
      const meta = FUN[type];
      const o = Object.assign({ w: sz[0], h: sz[1] }, opt || {});
      if (meta) { if (!o.name) o.name = meta[0]; Object.assign(o, meta[1]); }
      const p = add(m, type, x, y, o);
      markUsed(x, y, sz[0], sz[1]);
      return p;
    };
    const D = (rm, type, dx, dy, opt) => P(rm, type, dx, dy, Object.assign({ block: false }, opt || {}));

    /* 卧室：床靠北墙、床头柜贴床侧、衣柜/梳妆台同墙、地毯在床前、椅在窗下 */
    {
      const rm = R.bed;
      P(rm, 'bedD', 0, 0);
      P(rm, 'nightstand', 2, 0);
      P(rm, 'wardrobe', 3, 0);
      if (rm.w >= 7) P(rm, 'dresser', 5, 0);
      add(m, 'rug', rm.x + 1, rm.y + 2, { w: 3, h: 1, flat: true, name: '床边地毯' });
      P(rm, 'chair', rm.w - 1, 3, { block: false, name: '木椅' });
      if (r() < 0.6) P(rm, 'coatRack', rm.w - 1, 0);
      if (r() < 0.5) P(rm, 'trunk', 0, rm.h - 1, { name: '床尾箱' });
    }

    /* 书房：书桌贴北墙、椅在桌前、书架整排、文件柜、阅读角、废纸篓 */
    {
      const rm = R.study;
      P(rm, 'desk', 0, 0);
      P(rm, 'chair', 0, 1, { block: false, name: '书桌椅' });
      D(rm, 'wallMap', 1, 0);
      for (let i = 2; i < Math.min(rm.w - 1, 6); i++) P(rm, 'bookshelf', i, 0);
      P(rm, 'fileCabinet', rm.w - 1, 0);
      if (rm.w >= 8) {
        P(rm, 'table', 2, rm.h - 2, { name: '长桌' });
        D(rm, 'typewriter', 2, rm.h - 2, { name: '打字机', searchable: true });
        P(rm, 'chair', rm.w - 2, rm.h - 2, { block: false, name: '阅读椅' });
        D(rm, 'candle', 1, rm.h - 2, { name: '烛台' });
      }
      D(rm, 'wastebin', rm.w - 1, rm.h - 1);
      if (r() < 0.5) P(rm, 'safe', rm.w - 1, 1);
      D(rm, 'rug', 3, 2, { name: '书房地毯' });
    }

    /* 客厅：壁炉为视觉中心，沙发/扶手椅围茶几，钢琴靠墙 */
    {
      const rm = R.living;
      const fx = Math.min(rm.w - 2, 3);
      P(rm, 'fireplace', fx, 0);
      add(m, 'rug', rm.x + Math.max(0, fx - 1), rm.y + 1,
        { w: Math.min(4, rm.w), h: 3, flat: true, name: '会客地毯' });
      P(rm, 'sofa', 0, 1, { block: false, name: '沙发' });
      if (rm.w >= 7) P(rm, 'sofa', 1, 1, { block: false, name: '沙发' });
      P(rm, 'table', fx, 2, { name: '茶几' });
      D(rm, 'candle', fx, 2, { name: '茶几烛台' });
      P(rm, 'chair', fx - 1, 2, { block: false, name: '扶手椅' });
      if (fx + 1 < rm.w) P(rm, 'chair', fx + 1, 2, { block: false, name: '扶手椅' });
      P(rm, 'piano', 0, rm.h - 1);
      P(rm, 'bench', 1, rm.h - 1, { block: false, name: '琴凳' });
      P(rm, 'bookshelf', rm.w - 1, 0);
      P(rm, 'clock', rm.w - 1, 1);
      if (rm.w >= 7) P(rm, 'phone', rm.w - 1, rm.h - 1);
    }

    /* 门厅：正对大门的地垫、衣帽架、旅行箱 */
    {
      const rm = R.hall;
      P(rm, 'coatRack', rm.w - 1, 0);
      P(rm, 'trunk', 0, 0);
      add(m, 'rug', rm.x, rm.y + rm.h - 2, { w: Math.min(3, rm.w), h: 1, flat: true, name: '门厅地垫' });
      if (r() < 0.5) D(rm, 'candle', rm.w - 1, rm.h - 3, { name: '门厅烛台' });
    }

    /* 厨房：炉灶/操作台/水槽贴北墙，餐桌居中，柴火与水桶在角落 */
    {
      const rm = R.kitchen;
      P(rm, 'stove', 0, 0);
      P(rm, 'cabinet', 1, 0);
      if (rm.w >= 5) P(rm, 'washstand', 2, 0);
      if (rm.w >= 6) P(rm, 'cabinet', 3, 0);
      P(rm, 'shelf', 0, 1, { name: '壁挂炊具' });
      const tx = Math.max(1, Math.min(rm.w - 2, 2));
      P(rm, 'table', tx, rm.h - 3, { name: '餐桌' });
      D(rm, 'kettle', tx, rm.h - 3, { name: '水壶' });
      P(rm, 'chair', tx - 1, rm.h - 3, { block: false, name: '餐椅' });
      if (tx + 1 < rm.w) P(rm, 'chair', tx + 1, rm.h - 3, { block: false, name: '餐椅' });
      P(rm, 'woodpile', rm.w - 1, rm.h - 1, { name: '柴火' });
      D(rm, 'bucket', 0, rm.h - 1, { name: '水桶' });
      if (rm.w >= 6) P(rm, 'crate', rm.w - 1, rm.h - 3, { name: '蔬菜箱' });
    }

    /* 储藏（L 型时主体右下角） */
    if (R.pantry) {
      const rm = R.pantry;
      P(rm, 'shelf', 0, 0); P(rm, 'shelf', 1, 0);
      P(rm, 'crate', rm.w - 1, 0);
      P(rm, 'barrel', rm.w - 1, rm.h - 2);
      P(rm, 'crate', 0, rm.h - 2);
    }

    /* 室内照明 */
    const L = (rm, dx, dy, rr, lv) => rm && light(m, rm.x + dx, rm.y + dy, rr, { warm: true, level: lv });
    L(R.bed, 2, 2, 4.6, 0.9);
    L(R.study, 3, 2, 4.6, 0.9);
    L(R.living, 2, 2, 5.2, 0.95);
    L(R.hall, 1, 2, 3.6, 0.84);
    L(R.kitchen, 1, 2, 4.2, 0.88);

    /* 不铺整片屋顶：这是俯视战术图，多房间要同时可见。
       立体感交给「墙顶 + 立面 + 檐下投影」，屋顶仅在专门的室外视图里出现。 */

    /* ---------- 工具棚：东西随种子，但必须先过边界检查 ----------
       旧写法 `hx - 12` 在 hx=9 时会得到 -3，直接把棚子画到图外。
       现在先列候选位，再用 canPlace 逐个体检；都不行就收缩到院内。 */
    const SHED_W = 6, SHED_H = 5;
    const blockedAt = (x, y) => {
      if (!inb(m, x, y)) return true;
      if (m.wall[y * W + x]) return true;
      for (const p of m.props) {
        if (!p.block) continue;
        const pw = p.w || 1, ph = p.h || 1;
        if (x >= p.x && x < p.x + pw && y >= p.y && y < p.y + ph) return true;
      }
      return false;
    };
    const canPlace = (x, y, w, h) => {
      if (x < 1 || y < 1 || x + w > W - 1 || y + h > H - 1) return false;
      // 与住宅/门廊/地窖口保持 1 格间距，避免贴脸或压住门前
      if (x <= hx + HW && x + w >= hx - 1 && y <= frontY + 2 && y + h >= hy - 3) return false;
      if (x <= frontX + 2 && x + w >= frontX - 2 && y <= frontY + 3 && y + h >= frontY - 1) return false;
      for (let j = y - 1; j <= y + h; j++) for (let i = x - 1; i <= x + w; i++) {
        if (blockedAt(i, j)) return false;
      }
      return true;
    };
    const shedY0 = hy + 3 + ((r() * 3) | 0);
    const shedCand = [
      { x: hx + HW + 3, y: shedY0 },              // 东侧（总能放下）
      { x: Math.max(1, hx - SHED_W - 3), y: shedY0 }, // 西侧（贴边时自动内收）
      { x: Math.max(1, hx + 2), y: hy + HH + 7 },  // 南侧空地
      { x: Math.max(1, hx + HW - SHED_W), y: hy + HH + 7 },
    ];
    // 种子决定优先看哪一侧，但落点一定合法
    if (!shedEast) shedCand.reverse();
    let shedPos = shedCand.find(c => canPlace(c.x, c.y, SHED_W, SHED_H));
    if (!shedPos) {
      // 兜底：从院内向外扫一格一格找，保证不越界
      shedPos = null;
      for (let y = 1; y + SHED_H <= H - 1 && !shedPos; y++) {
        for (let x = 1; x + SHED_W <= W - 1; x++) {
          if (canPlace(x, y, SHED_W, SHED_H)) { shedPos = { x, y }; break; }
        }
      }
      if (!shedPos) throw Error('工具棚没有合法落点：' + S);
    }
    const shedX = shedPos.x, shedY = shedPos.y;
    const shedEastSide = shedX > hx + HW / 2;
    fill(m, shedX + 1, shedY + 1, 4, 3, 'dirtfloor');
    for (let j = shedY; j < shedY + 5; j++) for (let i = shedX; i < shedX + 6; i++) {
      const edge = i === shedX || j === shedY || i === shedX + 5 || j === shedY + 4;
      if (edge) { m.wall[j * W + i] = 1; m.wallMat[j * W + i] = WI.wood; }
      else set(m, i, j, 'dirtfloor');
    }
    door(m, shedX + 2, shedY + 4, { name: '工具棚门', state: { open: true } });
    const S2 = { x: shedX + 1, y: shedY + 1, w: 4, h: 3 };
    P(S2, 'workbench', 0, 0);
    P(S2, 'toolrack', 0, 1);
    P(S2, 'shelf', 2, 0);
    P(S2, 'crate', 2, 2);
    D(S2, 'sack', 1, 2, { name: '种子袋', searchable: true });
    light(m, shedX + 2, shedY + 2, 3.6, { warm: true, level: 0.72 });

    /* ---------- 庭院 ---------- */
    const yardY = hy + HH + 3;
    const wellX = wellEast ? hx + HW - 6 : hx + 4;
    add(m, 'well', wellX, yardY, { block: true, name: '石砌水井', searchable: true });
    light(m, wellX, yardY, 2.0, { warm: false, level: 0.45 });
    // 井边湿地
    for (let j = -1; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      if (!inb(m, wellX + i, yardY + j) || m.wall[(yardY + j) * W + wellX + i]) continue;
      if (r() < 0.6) set(m, wellX + i, yardY + j, 'mud', (i + j) % 4);
    }

    // 门廊与石阶
    add(m, 'porch', frontX - 1, frontY + 1, { w: 3, h: 1, flat: true, name: '门廊' });
    add(m, 'porchStep', frontX, frontY + 2, { flat: true, name: '门前石阶' });
    light(m, frontX, frontY + 1, 4.6, { warm: true, level: 0.8 });

    // 柴堆 / 劈柴墩 / 废木板
    const woodX = wellEast ? hx : hx + HW - 3;
    add(m, 'woodpile', woodX, yardY, { block: true, name: '柴堆' });
    add(m, 'woodpile', woodX + 1, yardY, { block: true, name: '柴堆' });
    add(m, 'choppingStump', woodX + 1, yardY + 2, { block: true, name: '劈柴墩' });
    add(m, 'plankPile', woodX + 2, yardY + 2, { block: false, name: '废木板' });

    // 雨水桶
    add(m, 'rainBarrel', hx + HW + 1, hy + 6, { block: true, name: '雨水桶' });
    add(m, 'bucket', hx + HW + 1, hy + 7, { block: false, name: '水桶' });

    // 晾衣绳
    const lineX = wellEast ? hx + 2 : hx + HW - 8;
    add(m, 'clothesline', lineX, yardY + 3, { w: 2, h: 1, flat: true, name: '晾衣绳' });
    add(m, 'clothesline', lineX, yardY + 4, { w: 2, h: 1, flat: true, name: '晾衣绳' });

    // 花坛 / 菜地 / 手推车 / 路牌
    add(m, 'flowerBed', frontX - 3, frontY + 3, { flat: true, name: '花坛' });
    add(m, 'flowerBed', frontX - 2, frontY + 3, { flat: true, name: '花坛' });
    add(m, 'gardenPlot', wellEast ? hx + HW - 4 : hx + 6, yardY + 4, { flat: true, name: '菜地' });
    add(m, 'gardenPlot', wellEast ? hx + HW - 3 : hx + 7, yardY + 4, { flat: true, name: '菜地' });
    add(m, 'wheelbarrow', wellEast ? hx + HW - 5 : hx + 5, yardY + 3, { block: true, name: '手推车' });
    add(m, 'signPost', frontX + 3, frontY + 3, { block: true, name: '木牌' });

    // 院门与篱笆
    const fenceY = Math.min(H - 3, frontY + 6);
    for (let x = frontX - 7; x <= frontX + 7; x++) {
      if (x === frontX) continue;
      add(m, 'fence', x, fenceY, { block: false, name: '木篱笆' });
    }
    add(m, 'fenceGate', frontX, fenceY, { block: false, name: '栅门' });

    // 地窖口
    const hatchX = hx + 2, hatchY = hy - 2;
    add(m, 'hatch', hatchX, hatchY, { block: false, name: '地窖门（铁扣）' });
    portal(m, hatchX, hatchY, 'basement', '下到地窖');

    /* ---------- 道路 ---------- */
    function trail(x0, y0, x1, y1, w0, w1, curve, sd) {
      const rr = rng(S + '|trail' + sd);
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      const nx = (y1 - y0) / len, ny = -(x1 - x0) / len;
      for (let t = 0; t <= 1.0001; t += 0.4 / len) {
        const w = w0 + (w1 - w0) * t;
        const bend = Math.sin(t * Math.PI) * curve;
        const cx = x0 + (x1 - x0) * t + nx * bend;
        const cy = y0 + (y1 - y0) * t + ny * bend;
        for (let o = -w; o <= w; o += 0.5) {
          const px2 = Math.round(cx + nx * o), py2 = Math.round(cy + ny * o);
          if (!inb(m, px2, py2) || m.wall[py2 * W + px2]) continue;
          const d = Math.abs(o);
          if (d <= w * 0.42) set(m, px2, py2, 'gravel', (px2 + py2) % 4);
          else if (d <= w * 0.82) set(m, px2, py2, 'dirt', (px2 * 3 + py2) % 4);
          else if (rr() < 0.5) set(m, px2, py2, 'mud', (px2 + py2 * 2) % 4);
        }
      }
    }
    trail(frontX + 1, H - 2, frontX, fenceY + 1, 1.7, 1.5, 1.9, 1);
    trail(frontX, fenceY + 1, frontX, frontY + 2, 1.4, 1.2, 0.7, 2);
    trail(frontX, frontY + 2, shedX + 2, shedY + SHED_H + 1, 1.2, 1.1, shedEastSide ? 1.7 : -1.7, 3);
    trail(shedX + 2, shedY + SHED_H + 1, shedX + 2, shedY + 4, 1.0, 1.0, 0.3, 4);

    // 踩踏痕
    for (let i = 0; i < 260; i++) {
      const x = 1 + ((r() * (W - 2)) | 0), y = 1 + ((r() * (H - 2)) | 0);
      if (m.wall[y * W + x]) continue;
      const g0 = MATS[m.ground[y * W + x]];
      if (g0 !== 'gravel' && g0 !== 'dirt') continue;
      const dx = (r() * 3 | 0) - 1, dy = (r() * 3 | 0) - 1;
      if (!inb(m, x + dx, y + dy) || m.wall[(y + dy) * W + x + dx]) continue;
      const g1 = MATS[m.ground[(y + dy) * W + x + dx]];
      if (g1 === 'grass' || g1 === 'moss') set(m, x + dx, y + dy, 'dirt');
    }

    /* ---------- 森林：开阔地→灌木→林缘→密林→深林 ---------- */
    const taken = new Set();
    for (const p of m.props) {
      for (let j = 0; j < (p.h || 1); j++) for (let i = 0; i < (p.w || 1); i++) taken.add((p.y + j) * W + (p.x + i));
    }
    const inHouse = (x, y, pad) => x >= hx - pad && x <= hx + HW - 1 + pad && y >= hy - pad && y <= frontY + pad;
    const inShedArea = (x, y) => x >= shedX - 2 && x <= shedX + 7 && y >= shedY - 2 && y <= shedY + 6;
    const inYardArea = (x, y) => x >= hx - 4 && x <= hx + HW + 4 && y >= hy + HH - 1 && y <= fenceY + 2;

    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const g = MATS[m.ground[y * W + x]];
      if (g === 'wood' || g === 'woodold' || g === 'flag' || g === 'dirtfloor' || g === 'gravel' || g === 'cobble') continue;
      if (inHouse(x, y, 2) || inShedArea(x, y) || inYardArea(x, y)) continue;
      if (taken.has(y * W + x) || m.wall[y * W + x]) continue;
      const dHouse = Math.min(Math.abs(x - (hx + HW / 2)), Math.abs(y - (hy + HH / 2)));
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      const clump = fbm(x / 5.5, y / 5.5, 71, 3);
      let p2 = 0.03 + Math.max(0, (dHouse - 9) / 24) * 0.5 + Math.max(0, (10 - edge) / 10) * 0.38;
      p2 *= 0.5 + clump * 1.05;
      if (r() > Math.min(0.93, p2)) continue;
      const roll = r();
      const type = roll < 0.10 ? 'spruce' : roll < 0.18 ? 'spruceS' : roll < 0.27 ? 'pine'
        : roll < 0.34 ? 'pineS' : roll < 0.44 ? 'birch' : roll < 0.54 ? 'maple'
        : roll < 0.63 ? 'elm' : roll < 0.74 ? 'beech' : roll < 0.84 ? 'tree'
        : roll < 0.90 ? 'treeS' : roll < 0.95 ? 'treeL' : 'deadTree';
      const pp = add(m, type, x, y, { block: true, vision: true, name: '树木' });
      taken.add(pp.y * W + pp.x);
    }

    for (let i = 0; i < 240; i++) {
      const x = 1 + ((r() * (W - 2)) | 0), y = 1 + ((r() * (H - 2)) | 0);
      if (taken.has(y * W + x) || m.wall[y * W + x]) continue;
      if (inHouse(x, y, 1) || inShedArea(x, y)) continue;
      const g = MATS[m.ground[y * W + x]];
      if (g === 'wood' || g === 'woodold' || g === 'flag' || g === 'dirtfloor' || g === 'cobble') continue;
      const t = r();
      const type = t < 0.20 ? 'bush' : t < 0.31 ? 'bush2' : t < 0.47 ? 'fern' : t < 0.60 ? 'rock'
        : t < 0.68 ? 'stump' : t < 0.78 ? 'log' : t < 0.84 ? 'logMoss'
        : t < 0.90 ? 'mushroom' : t < 0.95 ? 'flowers' : 'reed';
      const block = type === 'rock' || type === 'stump' || type === 'log' || type === 'logMoss';
      add(m, type, x, y, { block, name: { bush: '灌木', bush2: '矮灌木', fern: '蕨类', rock: '石块', stump: '树桩', log: '倒木', logMoss: '生苔倒木', mushroom: '蘑菇', flowers: '野花', reed: '芦苇' }[type] });
    }

    m.spawn = { x: frontX + 1, y: H - 3 };
    return m;
  }

  /* =========================================================
     地窖（20×14）—— 住宅下方的储藏品与不想被看见的东西
     ========================================================= */
  function basement(seed) {
    const r = rng(seed + '|basement');
    const W = 20, H = 14;
    const m = NewMap(W, H, 'dirtfloor');
    m.outside = false;
    m.ambient = 0.09;

    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      set(m, x, y, r() < 0.28 ? 'stone' : 'flag', (x * 3 + y) % 4);
      if (r() < 0.06) set(m, x, y, 'mud');   // 渗水
    }
    wallRect(m, 0, 0, W, H, 'stone');

    // 一道隔墙，把地窖分成前半（储物）与后半（锁着的里间）
    wallLine(m, 13, 1, 12, 'v', 'brick');
    door(m, 13, 7, { name: '里间木门', state: { open: false, locked: true } });

    const fun = (type, x, y, opt) => add(m, type, x, y, Object.assign({ block: true }, opt || {}));

    // 上行楼梯（回到住宅院子）
    add(m, 'stairsUp', 1, 11, { block: false, name: '上行的木梯' });
    add(m, 'wallLamp', 2, 1, { block: false, name: '入口壁灯' });
    light(m, 2, 1, 5.0, { warm: true, level: 0.86 });
    portal(m, 1, 11, 'forestHouse', '爬上楼梯');

    // 前半：储物
    fun('barrel', 3, 2, { name: '酒桶' });
    fun('barrel', 4, 2, { name: '酒桶' });
    fun('barrel', 5, 2, { name: '苹果酒桶' });
    fun('crate', 7, 2, { name: '木箱', searchable: true, container: true });
    fun('crate', 7, 3, { name: '木箱', searchable: true, container: true });
    fun('shelf', 9, 2, { name: '储物架', searchable: true, vision: true });
    fun('shelf', 10, 2, { name: '储物架', searchable: true, vision: true });
    fun('table', 4, 6, { name: '旧木桌', searchable: true });
    fun('chair', 4, 7, { name: '木凳' });
    fun('trunk', 11, 10, { name: '压着锁的旧箱', searchable: true, container: true, locked: true });
    fun('bonePile', 8, 10, { name: '一堆骨头', searchable: true });
    fun('rubble', 2, 8, { name: '塌落的碎石' });
    add(m, 'candle', 5, 5, { block: false, name: '半截蜡烛' });
    light(m, 5, 5, 3.6, { warm: true, level: 0.72 });

    // 后半：里间
    fun('coffin', 16, 2, { name: '一口窄棺', searchable: true });
    fun('altar', 16, 5, { name: '石台', searchable: true });
    fun('bonePile', 18, 9, { name: '骨堆', searchable: true });
    fun('niche', 18, 4, { name: '墙龛', searchable: true });
    add(m, 'oilLamp', 15, 11, { block: false, name: '将熄的油灯' });
    light(m, 15, 11, 3.0, { warm: true, level: 0.5 });

    m.spawn = { x: 2, y: 11 };
    m.name = '住宅地窖';
    m.region = 'basement';
    return m;
  }


  const BUILDERS = { forest, cabin, cemetery, tomb, crypt, caretaker, toolshed, forestHouse, basement };

  function build(id, seed) {
    const fn = BUILDERS[id];
    if (!fn) throw new Error('unknown scene ' + id);
    return fn(seed || 'COC-1926-846291');
  }

  /* ---------------- 场景自检 ----------------
     只查「能不能在游戏里正常用」，不评价美术：
     1. 建筑轮廓/屋檐/家具/楼梯/出入口是否全在图内；
     2. 门和可交互物件旁边是否有可站格（否则走过去也点不到）；
     3. 出生点与出入口是否落在可通行格；
     4. 地面/墙体数组长度是否与 w*h 一致。 */
  function validateMap(map, id) {
    const problems = [];
    const tag = id || map.id || 'map';
    const { w, h } = map;
    if (!(w > 0 && h > 0)) { problems.push(`${tag}: 尺寸非法 ${w}x${h}`); return problems; }
    for (const key of ['ground', 'gvar', 'wall', 'wallMat']) {
      if (!map[key] || map[key].length !== w * h) problems.push(`${tag}: ${key} 长度不符`);
    }
    const inBounds = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
    const wallAt = (x, y) => (inBounds(x, y) ? !!map.wall[y * w + x] : true);
    const solid = (x, y) => {
      if (!inBounds(x, y)) return true;
      if (map.solid) return !!map.solid[y * w + x];
      return wallAt(x, y);
    };
    const freeBeside = (x, y, pw, ph) => {
      for (let j = y; j < y + ph; j++) for (let i = x; i < x + pw; i++) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = i + dx, ny = j + dy;
          if (inBounds(nx, ny) && !solid(nx, ny)) return true;
        }
      }
      return false;
    };

    for (const p of map.props) {
      const pw = p.w || 1, ph = p.h || 1;
      if (!Number.isInteger(p.x) || !Number.isInteger(p.y)) {
        problems.push(`${tag}: 物件坐标非整数 ${p.type}`);
        continue;
      }
      if (p.x < 0 || p.y < 0 || p.x + pw > w || p.y + ph > h) {
        problems.push(`${tag}: 物件越界 ${p.type} @${p.x},${p.y} ${pw}x${ph}`);
      }
      // 门 / 容器：必须留出可站位置，否则永远点不到
      if ((p.door || p.container || p.searchable) && !freeBeside(p.x, p.y, pw, ph)) {
        problems.push(`${tag}: ${p.name || p.type} 周围没有可站格 @${p.x},${p.y}`);
      }
    }
    for (const pt of map.portals) {
      if (!inBounds(pt.x, pt.y)) problems.push(`${tag}: 出入口越界 ${pt.to} @${pt.x},${pt.y}`);
      else if (wallAt(pt.x, pt.y) && map.wall[pt.y * w + pt.x] === 1) {
        problems.push(`${tag}: 出入口压在墙上 ${pt.to} @${pt.x},${pt.y}`);
      }
    }
    if (map.spawn) {
      if (!inBounds(map.spawn.x, map.spawn.y)) problems.push(`${tag}: 出生点越界`);
      else if (solid(map.spawn.x, map.spawn.y)) problems.push(`${tag}: 出生点落在障碍上`);
    }
    for (const L of map.lights) {
      if (!inBounds(L.x, L.y)) problems.push(`${tag}: 光源越界 @${L.x},${L.y}`);
    }
    return problems;
  }

  return { build, BUILDERS, MATS, MI, WALLS, WI, validateMap };
});
