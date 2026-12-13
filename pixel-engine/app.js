/* 像素试玩入口：远距离战术地图视角
   —— 相机属于"观察世界的玩家"，不是跟着角色晃的第三人称镜头。
   比例基准：1 格 = 32 源像素；默认屏幕 24~36px/格（约 40~58 格横向可见）。
   调查员素材 32×48，默认屏显高约 36~46px，占地图区高度 4%~5%。 */
(function () {
  'use strict';
  const T = 32;
  const $ = s => document.querySelector(s);
  const cvs = $('#stage');
  const ctx = cvs.getContext('2d');
  const DPR = Math.min(2, window.devicePixelRatio || 1);

  /* 运行模式：
       live —— 正式。角色、NPC、怪物、年代、时间都由世界状态给出；
       demo —— 仅开发试玩（?demo=1），固定阵容 + 随机游荡 + 昼夜切换。
     像素引擎不生成正式世界的任何事实。 */
  const DEMO = !!(window.PXDemo && window.PXDemo.enabled());
  const Session = window.PXSession || null;
  const MapAdapter = window.PXMapAdapter || null;
  const Actions = window.PXActions || null;

  const state = {
    mode: DEMO ? 'demo' : 'live',
    seed: null,                 // 正式模式由世界创建系统提供，不再写死
    world: null,                // { seed, era, season, weather, worldTime, maps:{id:meta} }
    catalog: null,              // 真实地图目录（extra-maps.json）
    session: null,              // 世界状态层（entities / 每图物件与痕迹）
    gateway: null,              // 行动通道（宿主调查系统）
    maps: {},
    cur: null,
    curId: null,
    agents: [],
    me: null,
    log: [],
    hover: null,
    path: [],
    cam: { x: 0, y: 0, scale: 1, mode: 'explore', follow: false },
    layer: { light: true, grid: false, fog: false },
    tod: 'day',
    pending: null,
  };

  /* ================= 阻挡与寻路 ================= */
  function buildBlock(map) {
    const n = map.w * map.h;
    const b = new Uint8Array(n);
    for (let i = 0; i < n; i++) if (map.wall[i] === 1) b[i] = 1;
    for (const p of map.props) {
      if (!p.block) continue;
      if (p.door && p.state && p.state.open) continue;
      for (let j = 0; j < (p.h || 1); j++) for (let i = 0; i < (p.w || 1); i++) {
        const x = p.x + i, y = p.y + j;
        if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
        b[y * map.w + x] = 1;
      }
    }
    for (const pt of map.portals) {
      if (pt.x >= 0 && pt.y >= 0 && pt.x < map.w && pt.y < map.h) b[pt.y * map.w + pt.x] = 0;
    }
    // 关闭的门在寻路里算可通过（玩家点它会先走过去再开门），只有上锁的门是硬阻挡
    for (const p of map.props) {
      if (!p.door) continue;
      if (p.state && p.state.locked) continue;
      b[p.y * map.w + p.x] = 0;
    }
    map._block = b;
    return b;
  }
  const blocked = (map, x, y) => {
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) return true;
    if (!map._block) buildBlock(map);
    return !!map._block[y * map.w + x];
  };

  function findPath(map, sx, sy, tx, ty) {
    if (sx === tx && sy === ty) return [];
    if (blocked(map, tx, ty)) {
      const cand = [[tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1], [tx + 1, ty + 1], [tx - 1, ty - 1], [tx + 1, ty - 1], [tx - 1, ty + 1]];
      let best = null, bd = 1e9;
      for (const [x, y] of cand) {
        if (blocked(map, x, y)) continue;
        const d = Math.hypot(x - sx, y - sy);
        if (d < bd) { bd = d; best = [x, y]; }
      }
      if (!best) return null;
      [tx, ty] = best;
    }
    const W = map.w, H = map.h;
    const open = [[sx, sy]];
    const gScore = new Float32Array(W * H).fill(Infinity);
    const fScore = new Float32Array(W * H).fill(Infinity);
    const from = new Int32Array(W * H).fill(-1);
    const closed = new Uint8Array(W * H);
    gScore[sy * W + sx] = 0;
    fScore[sy * W + sx] = Math.hypot(tx - sx, ty - sy);
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    while (open.length) {
      let bi = 0;
      for (let k = 1; k < open.length; k++) {
        const [ax, ay] = open[k], [bx, by] = open[bi];
        if (fScore[ay * W + ax] < fScore[by * W + bx]) bi = k;
      }
      const [cx, cy] = open.splice(bi, 1)[0];
      const ci = cy * W + cx;
      if (cx === tx && cy === ty) {
        const out = [];
        let cur = ci;
        while (cur !== -1) { out.push([cur % W, (cur / W) | 0]); cur = from[cur]; }
        return out.reverse().slice(1);
      }
      closed[ci] = 1;
      for (const [dx, dy] of DIRS) {
        const nx = cx + dx, ny = cy + dy;
        if (blocked(map, nx, ny)) continue;
        if (dx && dy) { if (blocked(map, cx + dx, cy) || blocked(map, cx, cy + dy)) continue; }
        const ni = ny * W + nx;
        if (closed[ni]) continue;
        const cost = (dx && dy) ? 1.414 : 1;
        const ng = gScore[ci] + cost;
        if (ng < gScore[ni]) {
          gScore[ni] = ng;
          from[ni] = ci;
          fScore[ni] = ng + Math.hypot(tx - nx, ty - ny);
          if (!open.some(([ox, oy]) => ox === nx && oy === ny)) open.push([nx, ny]);
        }
      }
    }
    return null;
  }

  /* ================= 单位 ================= */
  /* 正式模式：实体全部来自 state.session（服务器/世界状态）。
     演示模式：才从 PXDemo.ROSTER 生成一次固定阵容。
     这里只做「会话实体 → 渲染实体」的转接，不决定谁是调查员、谁是怪物。 */
  function freeNear(m, x, y) {
    if (!blocked(m, x, y)) return { x, y };
    for (let r = 1; r <= 6; r++) {
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.abs(i) !== r && Math.abs(j) !== r) continue;
        if (!blocked(m, x + i, y + j)) return { x: x + i, y: y + j };
      }
    }
    return { x: m.spawn.x, y: m.spawn.y };
  }

  function newEntityId(prefix) {
    return prefix + '_' + Math.random().toString(36).slice(2, 8);
  }

  function makeSession(world) {
    const s = Session.createSession(world || {});
    state.session = s;
    return s;
  }

  /* 演示模式：只在第一次进入时生成一次，之后切换地图不会重来一遍 */
  function seedDemo(m) {
    if (state.mode !== 'demo' || state._demoSeeded) return;
    const s = state.session;
    state._demoSeeded = true;
    for (const def of PXDemo.ROSTER) {
      const p = freeNear(m, def.x, def.y);
      Session.addEntity(s, {
        entityId: def.id,
        ownerId: def.mine ? 'local' : null,
        mapId: state.curId,
        x: p.x, y: p.y,
        kind: def.monster ? 'monster' : (def.npc ? 'npc' : 'pc'),
        label: def.label, role: def.role,
        outfit: def.outfit, lantern: !!def.lantern,
        visibility: 'party',
      });
      const e = Session.getEntity(s, def.id);
      e._demoHome = { x: p.x, y: p.y };
      e._demoWait = 1 + Math.random() * 3;
      if (def.mine) s.actorId = def.id;
    }
  }

  /* 会话 → state.agents（仅当前地图）。其他地图的实体留在会话里，不销毁。 */
  function syncAgents() {
    const m = state.cur;
    if (!m || !state.session) { state.agents = []; state.me = null; return; }
    const keep = new Map(state.agents.map(a => [a.def.id, a]));
    const list = Session.entitiesOn(state.session, state.curId);
    state.agents = list.map(e => {
      let a = keep.get(e.entityId);
      const px = e.x * T, py = e.y * T;
      if (!a) {
        a = {
          def: { id: e.entityId, label: e.label, role: e.role, mine: e.entityId === state.session.actorId,
            npc: e.kind === 'npc', monster: e.kind === 'monster',
            outfit: e.outfit, lantern: e.lantern },
          ent: {
            kind: e.kind === 'monster' ? 'ghoul' : 'investigator',
            spriteOpt: { outfit: e.outfit, lantern: !!e.lantern },
            x: e.x, y: e.y, px, py,
            dir: e.direction || 'down', moving: false, animT: Math.random() * 3,
            ring: e.entityId === state.session.actorId,
          },
          path: [], wait: 0,
        };
      }
      a.def.mine = e.entityId === state.session.actorId;
      a.ent.ring = a.def.mine;
      a.ent.dir = e.direction || a.ent.dir;
      // 服务端给了目标就只播动画；客户端不自己选目的地
      a.target = e.target || null;
      if (!a.def.mine) { a.sx = e.x; a.sy = e.y; }
      const dx = e.x - a.ent.x, dy = e.y - a.ent.y;
      if (!a.def.mine && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
        // 瞬移（换图/传送）：直接落位，不做长距离补间
        a.ent.x = e.x; a.ent.y = e.y; a.ent.px = px; a.ent.py = py;
      }
      return a;
    });
    state.me = state.agents.find(a => a.def.mine) || null;
  }

  /* ================= 场景 ================= */
  /* 像素场景（演示用程序化地图）与真实世界地图走两条路：
     - 演示场景：PXScenes.build(id, seed)
     - 正式地图：MapAdapter.adaptMap(真实地图记录)，可走格与出入口原样搬运 */
  function findMeta(id) {
    if (!state.catalog) return null;
    if (Array.isArray(state.catalog)) return state.catalog.find(m => m.id === id) || null;
    return state.catalog[id] || null;
  }

  function getMap(id) {
    if (state.maps[id]) return state.maps[id];
    let m = null;
    if (PXScenes.BUILDERS[id]) {
      m = PXScenes.build(id, state.seed || 'COC-1926-846291');
    } else {
      const meta = findMeta(id);
      if (!meta) throw Error('没有这张地图：' + id);
      m = MapAdapter.adaptMap(meta);
    }
    m.id = id;
    m.visited = new Uint8Array(m.w * m.h).fill(state.layer.fog ? 0 : 1);
    buildBlock(m);
    m._opaque = PXLight.buildOpaque(m);
    reindex(m);
    state.maps[id] = m;
    return m;
  }

  /* 把会话里这张图已发生的物件状态贴回像素地图（门开合、抽屉、是否搜过） */
  function applyMapState(m) {
    const ms = state.session && state.session.maps[m.id];
    if (!ms) return;
    for (const p of m.props) {
      const st = p.id && ms.props[p.id];
      if (st) p.state = Object.assign({}, p.state || {}, st);
    }
    m.traces = (ms.traces || []).map(t => ({ ...t }));
    m._static = null;
  }

  function enter(id, spawn) {
    const m = getMap(id);
    state.curId = id;
    state.cur = m;
    if (!state.session) makeSession({ seed: state.seed });
    const s = state.session;
    s.activeMap = id;

    seedDemo(m);

    let meId = s.actorId;
    if (!meId && state.mode === 'demo') meId = 'p1';
    const me = meId ? Session.getEntity(s, meId) : null;

    if (me) {
      const sp = spawn || m.spawn;
      const p = freeNear(m, sp.x, sp.y);
      if (me.mapId !== id) Session.switchMap(s, meId, id, p);
      else if (me.x !== p.x || me.y !== p.y) Session.moveEntity(s, meId, p.x, p.y, me.direction);
    }

    applyMapState(m);
    syncAgents();

    if (state.me) setMode('explore', true);
    log('进入 ' + m.name);
    $('#scene').textContent = m.name;
    drawLayerChips(m);
    updateStatus();
  }


  /* 附近物件：默认不列全图清单。
     只列角色 8 格内、且玩家确实走到过（已探索）的物件，
     避免把「还没发现的暗门 / 隐藏抽屉」提前剧透给玩家。 */
  function drawLayerChips(m) {
    const host = $('#layer-list');
    if (!host || !state.me) return;
    const me = state.me.ent;
    const seen = m.visited;
    const list = [];
    const done = new Set();
    for (const p of m.props) {
      if (!p.name || p.secret) continue;
      const d = Math.abs(p.x - me.x) + Math.abs(p.y - me.y);
      if (d > 8) continue;
      if (seen && !seen[p.y * m.w + p.x]) continue;
      if (done.has(p.name + p.x + ',' + p.y)) continue;
      done.add(p.name + p.x + ',' + p.y);
      list.push([p.name, p, d]);
    }
    list.sort((a, b) => a[2] - b[2]);
    host.innerHTML = list.slice(0, 10).map(([n, p]) =>
      `<span class="chip" data-x="${p.x}" data-y="${p.y}">${n}</span>`).join('')
      || '<span class="chip" style="opacity:.5;cursor:default">附近没有可交互物件</span>';
    host.querySelectorAll('.chip[data-x]').forEach(el => {
      el.onclick = () => {
        state.cam.follow = false;
        centerOn(+el.dataset.x, +el.dataset.y, state.cam.scale);
        updateStatus();
      };
    });
  }

  function log(t) {
    state.log.push(t);
    if (state.log.length > 60) state.log.shift();
    $('#log').innerHTML = state.log.slice(-12).map(t => `<div>${t}</div>`).join('');
    $('#log').scrollTop = $('#log').scrollHeight;
  }

  function updateStatus() {
    const p = state.me ? state.me.ent : null;
    $('#pos').textContent = p ? `${p.x}, ${p.y}` : '-';
    $('#zoom').textContent = (T * state.cam.scale).toFixed(0) + 'px/格';
    const modeName = { fit: '全图', explore: '探索', zoom: '局部' }[state.cam.mode] || '';
    const el = $('#mode');
    if (el) el.textContent = modeName + (state.cam.follow ? ' · 跟随' : ' · 自由');
    // 附近物件随位置刷新（节流，避免每帧重建 DOM）
    if (state.cur && p) {
      const now = performance.now();
      if (!updateStatus._t || now - updateStatus._t > 260) {
        updateStatus._t = now;
        drawLayerChips(state.cur);
      }
    }
    document.querySelectorAll('[data-cam]').forEach(b => b.classList.toggle('on', b.dataset.cam === state.cam.mode && !state.cam.follow));
    const ft = $('#follow-btn');
    if (ft) ft.classList.toggle('on', state.cam.follow);
  }

  /* ================= 相机 ================= */
  // cam.scale = 每个源像素占多少 CSS 像素；屏幕格宽 = T * cam.scale
  const viewW = () => cvs.width / DPR;
  const viewH = () => cvs.height / DPR;

  function fitScale(m) {
    return Math.min(viewW() / (m.w * T), viewH() / (m.h * T));
  }

  /* 缩放量化（统一入口，渲染器与鼠标反算都用它产出的值）：
       放大（dev>=1）：量化成整数设备像素，1px 细节不打折；
       缩小（dev<1）：量化到 1/50 设备像素的细步长——不能用整数下限，
                     否则全图模式永远卡在 1×（32px/格）而把地图裁掉。
     返回值单位是 CSS px / 源像素。 */
  const MIN_SCALE = 0.05;
  /* 1/100 步长：既保留连续缩放手感（滚轮不会卡死在 1×），又让相邻两档
     的像素宽度差 <0.5px，配合像素坐标量化后肉眼看不出抖动。
     缩小方向用 floor，保证「全图」永远不会因为四舍五入而溢出视口。 */
  function devOf(scale) {
    const d = scale * DPR;
    // 一律向下取整：量化后的倍率永远不超过请求值，因此「全图」绝不溢出
    const v = Math.floor(d * 100 + 1e-4) / 100;
    return Math.max(MIN_SCALE * DPR, v);
  }
  function snapScale(s) {
    return devOf(s) / DPR;
  }
  // 默认：一格 32 CSS px（44 格 @1408 宽），正好落在 24~36px/格 的要求里
  function defaultScale(m) {
    const base = Math.min(fitScale(m), 32 / T);   // 不再把下限抬到 1×
    return snapScale(base);
  }

  function clampCam() {
    const m = state.cur;
    if (!m) return;
    const vw = viewW() / state.cam.scale, vh = viewH() / state.cam.scale;
    const mw = m.w * T, mh = m.h * T;
    if (mw <= vw) state.cam.x = (mw - vw) / 2;
    else state.cam.x = Math.max(0, Math.min(mw - vw, state.cam.x));
    if (mh <= vh) state.cam.y = (mh - vh) / 2;
    else state.cam.y = Math.max(0, Math.min(mh - vh, state.cam.y));
  }

  function centerOn(tx, ty, scale) {
    if (scale) state.cam.scale = scale;
    state.cam.x = tx * T + T / 2 - viewW() / (2 * state.cam.scale);
    state.cam.y = ty * T + T / 2 - viewH() / (2 * state.cam.scale);
    clampCam();
  }

  function setMode(mode, snap) {
    const m = state.cur;
    if (!m || !state.me) return;
    state.cam.mode = mode;
    if (mode === 'fit') {
      state.cam.follow = false;
      // 0.985 留一点边，再量化 → 保证整图完整可见（clampCam 会自动居中）
      state.cam.scale = snapScale(fitScale(m) * 0.985);
      clampCam();
    } else if (mode === 'explore') {
      state.cam.follow = false;
      state.cam.scale = defaultScale(m);
      if (snap === true) centerOn(state.me.ent.x, state.me.ent.y);
      else clampCam();
    } else if (mode === 'zoom') {
      state.cam.scale = snapScale(2);
      centerOn(state.me.ent.x, state.me.ent.y);
    }
    updateStatus();
  }

  function focusMe() {
    if (state.cam.mode === 'fit') state.cam.scale = defaultScale(state.cur);
    centerOn(state.me.ent.x, state.me.ent.y);
    updateStatus();
  }

  /* ================= 输入 ================= */
  let drag = null, moved = false;

  const toWorld = e => {
    const r = cvs.getBoundingClientRect();
    const k = cvs.width / r.width;
    return {
      x: state.cam.x + (e.clientX - r.left) * k / (state.cam.scale * DPR),
      y: state.cam.y + (e.clientY - r.top) * k / (state.cam.scale * DPR),
    };
  };

  cvs.addEventListener('mousedown', e => {
    if (e.button === 0 || e.button === 1) {
      drag = { x: e.clientX, y: e.clientY, cx: state.cam.x, cy: state.cam.y };
      moved = false;
      if (e.button === 1) e.preventDefault();
    }
  });

  window.addEventListener('mousemove', e => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      if (moved) {
        const r = cvs.getBoundingClientRect();
        state.cam.follow = false;   // 拖动即接管镜头
        state.cam.x = drag.cx - dx * (cvs.width / r.width) / (state.cam.scale * DPR);
        state.cam.y = drag.cy - dy * (cvs.height / r.height) / (state.cam.scale * DPR);
        clampCam();
        updateStatus();
      }
    }
    if (state.cur) {
      const w = toWorld(e);
      state.hover = hitTest(w.x, w.y);
      cvs.style.cursor = state.hover ? 'pointer' : 'grab';
    }
  });

  window.addEventListener('mouseup', e => {
    if (drag && !moved) onClick(e);
    drag = null;
  });

  cvs.addEventListener('wheel', e => {
    e.preventDefault();
    zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 1 / 1.12);
  }, { passive: false });

  function zoomAt(clientX, clientY, k) {
    if (!state.cur) return;
    const r = cvs.getBoundingClientRect();
    const before = state.cam.scale;
    const lo = fitScale(state.cur) * 0.92;   // 下限＝全图再小 8%，不再卡 1×
    const next = snapScale(Math.max(lo, Math.min(3, before * k)));
    // 以光标为锚点缩放：光标下的世界点保持不动
    const mx = (clientX - r.left) * (cvs.width / r.width) / (DPR * before);
    const my = (clientY - r.top) * (cvs.height / r.height) / (DPR * before);
    state.cam.x += mx * before - mx * next;
    state.cam.y += my * before - my * next;
    state.cam.scale = next;
    state.cam.mode = 'zoom';
    state.cam.follow = false;
    clampCam();
    updateStatus();
  }

  // 触屏：单指拖动、双指缩放
  let touch = null;
  cvs.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      touch = { mode: 'drag', x: t.clientX, y: t.clientY, cx: state.cam.x, cy: state.cam.y };
    } else if (e.touches.length === 2) {
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      touch = { mode: 'pinch', d, s: state.cam.scale };
    }
  }, { passive: true });
  cvs.addEventListener('touchmove', e => {
    if (!touch) return;
    if (touch.mode === 'drag' && e.touches.length === 1) {
      const t = e.touches[0];
      state.cam.x = touch.cx - (t.clientX - touch.x) / state.cam.scale;
      state.cam.y = touch.cy - (t.clientY - touch.y) / state.cam.scale;
      state.cam.follow = false;
      clampCam();
    } else if (touch.mode === 'pinch' && e.touches.length === 2) {
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      state.cam.scale = snapScale(Math.max(fitScale(state.cur) * 0.92, Math.min(3, touch.s * (d / touch.d))));
      state.cam.mode = 'zoom';
      clampCam();
    }
    e.preventDefault();
  }, { passive: false });
  cvs.addEventListener('touchend', () => { touch = null; }, { passive: true });

  window.addEventListener('keydown', e => {
    if (!state.me) return;
    const k = e.key.toLowerCase();
    const mv = { w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] }[k];
    if (mv) {
      const p = state.me.ent;
      const nx = p.x + mv[0], ny = p.y + mv[1];
      if (!blocked(state.cur, nx, ny)) { state.path = [[nx, ny]]; state.pending = null; }
      e.preventDefault();
    }
    if (k === 'f') { state.cam.follow = true; focusMe(); }
    if (k === 'g') { state.layer.grid = !state.layer.grid; $('#layer-grid').checked = state.layer.grid; }
    if (k === '0') setMode('fit');
    if (k === '1') setMode('explore');
    if (k === '2') setMode('zoom');
  });

  function hitTest(wx, wy) {
    const m = state.cur;
    const x = Math.floor(wx / T), y = Math.floor(wy / T);
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) return null;
    let best = null;
    for (const p of m.props) {
      const w = p.w || 1, h = p.h || 1;
      if (x >= p.x && x < p.x + w && y >= p.y && y < p.y + h) {
        if (!p.name) continue;
        if (!best || (p.interactive !== false && h * w > (best.w || 1) * (best.h || 1))) best = p;
      }
    }
    for (const pt of m.portals) if (pt.x === x && pt.y === y) return { portal: pt, x, y, w: 1, h: 1, name: pt.label };
    return best;
  }

  function onClick(e) {
    const w = toWorld(e);
    const x = Math.floor(w.x / T), y = Math.floor(w.y / T);
    const p = state.me.ent;
    if (!p) return;

    const hit = hitTest(w.x, w.y);
    const dist = Math.max(Math.abs(x - p.x), Math.abs(y - p.y));

    if (hit && hit.portal) {
      if (dist <= 1.8) { travel(hit.portal); return; }
      walkTo(x, y, () => travel(hit.portal));
      return;
    }
    if (hit && hit.name) {
      if (dist <= 1.8) { interact(hit); return; }
      walkTo(hit.x, hit.y, () => interact(hit));
      return;
    }
    walkTo(x, y);
  }

  function walkTo(x, y, then) {
    const p = state.me.ent;
    const path = findPath(state.cur, p.x, p.y, x, y);
    if (!path) { log('走不过去。'); return; }
    state.path = path;
    state.pending = then || null;
  }

  function travel(pt) {
    if (!pt || !pt.to) return;
    if (pt.locked) { log('门锁着。' + (pt.key ? '（需要钥匙）' : '')); return; }
    const target = pt.to;
    let m;
    try { m = getMap(target); } catch (e) { log('这条路走不通：目标地图不存在。'); return; }
    let sp = m.spawn;
    for (const back of m.portals) {
      if (back.to !== state.curId) continue;
      const cand = [[back.x, back.y + 1], [back.x, back.y - 1], [back.x + 1, back.y], [back.x - 1, back.y]];
      for (const [cx, cy] of cand) if (!blocked(m, cx, cy)) { sp = { x: cx, y: cy }; break; }
      if (blocked(m, back.x, back.y)) continue;
      if (sp === m.spawn) sp = { x: back.x, y: back.y };
    }
    const s = state.session;
    if (!s || !s.actorId) { log('没有受控角色，无法移动。'); return; }
    /* 只切换自己这一个实体；其他玩家、NPC、怪物都留在原图 */
    Session.switchMap(s, s.actorId, target, sp);
    enter(target, sp);
  }

  /* 门/窗这类物理状态：有宿主就等宿主确认；离线单人允许本地记录 */
  function toggleDoorLocal(p) {
    const m = state.cur, s = state.session;
    p.state = p.state || {};
    p.state.open = !p.state.open;
    if (s) Session.setPropState(s, state.curId, p.id, { open: p.state.open });
    invalidate(m);
    log(p.state.open ? '你推开了' + p.name + '。（离线本地记录）' : '你关上了' + p.name + '。（离线本地记录）');
  }

  /* 只读描述：把地图/物件里已经写好的文字念出来，不做任何判定 */
  function describe(p) {
    if (p.grave) {
      const g_ = p.grave;
      let t = `墓碑：${g_.name}，${g_.born}–${g_.died}。${g_.epitaph || '字迹已被风雨磨去。'}`;
      if (g_.soil === 'fresh') t += ' 碑前的土是新的，比周围的松。';
      if (g_.soil === 'disturbed') t += ' 坟土被翻动过，草皮盖得很潦草。';
      if (g_.soil === 'sunken') t += ' 坟土塌陷下去，像底下空了。';
      return t;
    }
    if (p.result) return p.result;
    if (p.hint) return p.hint;
    return p.name ? '你看了看' + p.name + '。' : '这里什么也没有。';
  }

  function isSearchVerb(p) {
    const s = (p.verb || '') + ' ' + (p.name || '');
    return /搜|翻|查|取|拿|搬|撬|拉开|打开|查阅|翻阅/.test(s);
  }

  /* 交互：一律先发结构化请求，由调查系统结算；像素层只播放结果。 */
  async function interact(p) {
    const m = state.cur;
    const s = state.session;
    if (!s || !s.actorId) { log('没有受控角色。'); return; }
    const isDoor = !!p.door;
    if (isDoor && p.state && p.state.locked) { log((p.name || '门') + '锁着。'); return; }
    if (p.grave) { log(describe(p)); return; }

    let action = 'inspect';
    if (isDoor) action = (p.state && p.state.open) ? 'close' : 'open';
    else if (p.worldObject || p.searchable) action = isSearchVerb(p) ? 'search' : 'inspect';

    const res = await state.gateway.send(s, action, p);
    if (res.status === 'pending') return;
    if (res.status === 'offline') {
      if (isDoor) { toggleDoorLocal(p); return; }
      log('（观察）' + describe(p));
      return;
    }
    if (!res.ok) { log(res.message || '这个行动没有通过。'); return; }
    Actions.applyResult(s, state.curId, res);
    applyMapState(m);
    invalidate(m);
    log(res.message || describe(p));
    drawLayerChips(m);
    updateStatus();
  }

  /* ================= 主循环 ================= */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.me) stepMe(dt);
    stepOthers(dt);
    render();
    requestAnimationFrame(frame);
  }

  function stepMe(dt) {
    const p = state.me.ent;
    if (state.path.length) {
      const [tx, ty] = state.path[0];
      const gox = tx * T, goy = ty * T;
      const dx = gox - p.px, dy = goy - p.py;
      const d = Math.hypot(dx, dy);
      const spd = T / 0.11;
      if (d < 2) {
        p.px = gox; p.py = goy; p.x = tx; p.y = ty;
        state.path.shift();
        // 位置事实写回会话（联机时由服务器复核，客户端不自行认定）
        if (state.session && state.session.actorId) {
          Session.moveEntity(state.session, state.session.actorId, tx, ty, p.dir);
        }
        if (!state.path.length) {
          p.moving = false;
          PXLight.markVisited(state.cur, p.x, p.y, 6);
          if (state.pending) { const f = state.pending; state.pending = null; f(); }
        }
      } else {
        p.px += (dx / d) * Math.min(d, spd * dt);
        p.py += (dy / d) * Math.min(d, spd * dt);
        p.moving = true;
        p.animT += dt;
        if (Math.abs(dx) > Math.abs(dy)) p.dir = dx > 0 ? 'right' : 'left';
        else p.dir = dy > 0 ? 'down' : 'up';
      }
    } else p.moving = false;

    if (state.cam.follow) {
      const tx = p.px + T / 2 - viewW() / (2 * state.cam.scale);
      const ty = p.py + T / 2 - viewH() / (2 * state.cam.scale);
      state.cam.x += (tx - state.cam.x) * 0.16;
      state.cam.y += (ty - state.cam.y) * 0.16;
      clampCam();
    }
  }

  /* NPC / 怪物：
       正式模式——只播服务器给的移动目标，绝不自己决定去哪、做什么；
       演示模式——固定阵容在家附近小范围游荡（仅为看动画）。 */
  function stepOthers(dt) {
    const s = state.session;
    for (const a of state.agents) {
      if (a.def.mine) continue;
      const e = a.ent;
      e.animT += dt;
      if (state.mode === 'demo') { demoWander(a, dt); continue; }
      const tgt = a.target;
      if (!tgt) { e.moving = false; continue; }
      const gx = tgt.x * T, gy = tgt.y * T;
      const dx = gx - e.px, dy = gy - e.py;
      const d = Math.hypot(dx, dy);
      const spd = T / 0.16;
      if (d < 1.5) {
        e.px = gx; e.py = gy; e.x = tgt.x; e.y = tgt.y;
        e.moving = false; a.target = null;
        if (s) Session.moveEntity(s, a.def.id, tgt.x, tgt.y);
      } else {
        e.px += (dx / d) * Math.min(d, spd * dt);
        e.py += (dy / d) * Math.min(d, spd * dt);
        e.moving = true;
        if (Math.abs(dx) > Math.abs(dy)) e.dir = dx > 0 ? 'right' : 'left';
        else e.dir = dy > 0 ? 'down' : 'up';
      }
    }
  }

  function demoWander(a, dt) {
    const s = state.session;
    const se = s && s.entities[a.def.id];
    if (!se) return;
    const e = a.ent;
    se._demoHome = se._demoHome || { x: e.x, y: e.y };
    if (se._demoWait == null) se._demoWait = 1 + Math.random() * 3;
    if (a.path && a.path.length) {
      const [tx, ty] = a.path[0];
      const dx = tx * T - e.px, dy = ty * T - e.py;
      const d = Math.hypot(dx, dy);
      const spd = T / (a.def.monster ? 0.3 : 0.17);
      if (d < 2) {
        e.px = tx * T; e.py = ty * T; e.x = tx; e.y = ty;
        a.path.shift();
        if (!a.path.length) e.moving = false;
      } else {
        e.px += (dx / d) * Math.min(d, spd * dt);
        e.py += (dy / d) * Math.min(d, spd * dt);
        e.moving = true;
        if (Math.abs(dx) > Math.abs(dy)) e.dir = dx > 0 ? 'right' : 'left';
        else e.dir = dy > 0 ? 'down' : 'up';
      }
      return;
    }
    e.moving = false;
    se._demoWait -= dt;
    if (se._demoWait > 0) return;
    se._demoWait = 2.5 + Math.random() * 5;
    const r = 2;
    const tx = se._demoHome.x + Math.floor(Math.random() * (r * 2 + 1)) - r;
    const ty = se._demoHome.y + Math.floor(Math.random() * (r * 2 + 1)) - r;
    if (!blocked(state.cur, tx, ty)) a.path = findPath(state.cur, e.x, e.y, tx, ty) || [];
  }

  function render() {
    const m = state.cur;
    if (!m || !state.me) return;
    if (state.layer.fog) PXLight.markVisited(m, state.me.ent.x, state.me.ent.y, 6);
    else if (!m._revealAll) { m.visited = new Uint8Array(m.w * m.h).fill(1); m._revealAll = true; }

    const lights = [];
    for (const L of m.lights) lights.push(L);
    if (state.layer.light) {
      const e = state.me.ent;
      lights.push({ x: e.x, y: e.y, r: 9.2, warm: true, level: 0.96 });
      lights.push({ x: e.x, y: e.y, r: 2.2, warm: false, level: 0.5 });
      // 其他调查员自带的灯：多人分头时能看见彼此的灯，而不是一片死黑
      for (const a of state.agents) {
        if (a.def.mine) continue;
        lights.push({ x: a.ent.x, y: a.ent.y, r: 5.2, warm: true, level: 0.58 });
      }
      if (m.outside && state.layer.fog) lights.push({ x: e.x, y: e.y, r: 24, warm: false, level: 0.22, nocast: true });
    }

    m.tod = state.tod;
    PXRender.setTime(state.tod);
    const ents = state.agents.map(a => a.ent);
    // dev 与 snapScale 同源；相机位置量化到 1/dev 个源像素，避免亚像素采样抖动
    const dev = devOf(state.cam.scale);
    const q = 1 / dev;
    const cam = {
      x: Math.round(state.cam.x / q) * q,
      y: Math.round(state.cam.y / q) * q,
      scale: dev,
    };
    PXRender.draw(ctx, m, cam, cvs.width, cvs.height, ents, {
      hover: state.hover && state.hover.name ? state.hover : null,
      path: state.path,
      lights,
      opaque: m._opaque,
    });

    if (state.layer.grid) {
      const s = state.cam.scale * DPR;
      ctx.setTransform(s, 0, 0, s, -state.cam.x * s, -state.cam.y * s);
      ctx.strokeStyle = 'rgba(200,164,92,0.055)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= m.w; x++) { ctx.beginPath(); ctx.moveTo(x * T, 0); ctx.lineTo(x * T, m.h * T); ctx.stroke(); }
      for (let y = 0; y <= m.h; y++) { ctx.beginPath(); ctx.moveTo(0, y * T); ctx.lineTo(m.w * T, y * T); ctx.stroke(); }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
  }

  /* ================= 尺寸 ================= */
  function resize() {
    const r = cvs.parentElement.getBoundingClientRect();
    cvs.width = Math.round(r.width * DPR);
    cvs.height = Math.round(r.height * DPR);
    cvs.style.width = r.width + 'px';
    cvs.style.height = r.height + 'px';
    clampCam();
  }
  /* 布局变化（折叠面板/沉浸）不能重置玩家正在看的视角：
     先记下视口中心对应的世界点，换完尺寸再把它放回中心。 */
  function relayout() {
    const m = state.cur;
    const cx = m ? state.cam.x + viewW() / (2 * state.cam.scale) : 0;
    const cy = m ? state.cam.y + viewH() / (2 * state.cam.scale) : 0;
    const sc = state.cam.scale;
    resize();
    if (m) {
      state.cam.scale = state.cam.mode === 'fit'
        ? snapScale(fitScale(m) * 0.985)
        : Math.min(sc, snapScale(fitScale(m)));
      state.cam.x = cx - viewW() / (2 * state.cam.scale);
      state.cam.y = cy - viewH() / (2 * state.cam.scale);
      clampCam();
    }
    updateStatus();
  }
  function togglePanel(side) {
    document.body.classList.toggle('hide-' + side);
    document.body.classList.remove('immersive');
    requestAnimationFrame(relayout);
    setTimeout(relayout, 60);
  }
  window.addEventListener('resize', () => {
    const m = state.cur;
    const mode = state.cam.mode;
    resize();
    if (m) {
      state.cam.scale = mode === 'fit' ? snapScale(fitScale(m) * 0.985) : defaultScale(m);
      clampCam();
    }
    updateStatus();
  });

  /* ================= 启动 ================= */
  function boot() {
    // 窄屏优先给地图：1366 这类笔记本上默认收起左栏，地图占满宽度
    if (window.innerWidth < 1520) document.body.classList.add('hide-left');
    resize();
    /* 种子/随机年代只属于开发调试：正式世界由世界创建系统给定 */
    const canTune = () => state.mode === 'demo' || document.body.classList.contains('gm');
    const seedInput = $('#seed');
    if (seedInput) {
      seedInput.value = state.seed || '';
      seedInput.addEventListener('change', e => {
        if (!canTune()) return;
        state.seed = e.target.value.trim() || 'COC-1926-846291';
        state.maps = {};
        makeSession({ seed: state.seed });
        state._demoSeeded = false;
        const first = state.mode === 'demo' ? 'forestHouse' : Object.keys(state.maps)[0];
        if (first) enter(first);
        $('#world-meta').textContent = describeSeed(state.seed);
      });
    }
    const randBtn = $('#rand');
    if (randBtn) randBtn.onclick = () => {
      if (!canTune()) return;
      const y = 1920 + Math.floor(Math.random() * 12);
      const rg = ['forest', 'coastal', 'mountain', 'mining'][Math.floor(Math.random() * 4)];
      state.seed = y + '-' + rg + '-' + (100000 + Math.floor(Math.random() * 899999));
      if (seedInput) seedInput.value = state.seed;
      state.maps = {};
      makeSession({ seed: state.seed });
      state._demoSeeded = false;
      if (state.mode === 'demo') enter('forestHouse');
      $('#world-meta').textContent = describeSeed(state.seed);
    };
    $('#layer-light').onchange = e => { state.layer.light = e.target.checked; };
    $('#layer-fog').onchange = e => {
      state.layer.fog = e.target.checked;
      // 开迷雾：清零可见记录；关迷雾：整图点亮
      for (const k in state.maps) {
        const mm = state.maps[k];
        mm._revealAll = false;
        mm.visited = new Uint8Array(mm.w * mm.h).fill(state.layer.fog ? 0 : 1);
      }
    };
    $('#layer-grid').onchange = e => { state.layer.grid = e.target.checked; };

    document.querySelectorAll('[data-cam]').forEach(el => {
      el.onclick = () => setMode(el.dataset.cam);
    });
    const bind = (sel, fn) => { const el = $(sel); if (el) el.onclick = fn; };
    bind('#tg-left', () => togglePanel('left'));
    bind('#tg-right', () => togglePanel('right'));
    bind('#edge-l', () => togglePanel('left'));
    bind('#edge-r', () => togglePanel('right'));
    bind('#tg-imm', () => {
      const on = document.body.classList.toggle('immersive');
      if (on) { document.body.classList.add('hide-left', 'hide-right'); }
      requestAnimationFrame(relayout); setTimeout(relayout, 60);
      $('#tg-imm').classList.toggle('on', on);
    });
    bind('#tg-gm', () => {
      const on = document.body.classList.toggle('gm');
      $('#tg-gm').classList.toggle('on', on);
    });
    document.querySelectorAll('[data-tod]').forEach(el => {
      el.onclick = () => {
        // 昼夜是世界参数：正式模式不接受界面切换
        if (state.mode !== 'demo' && !document.body.classList.contains('gm')) return;
        state.tod = el.dataset.tod;
        document.querySelectorAll('[data-tod]').forEach(o => o.classList.remove('on'));
        el.classList.add('on');
        for (const k in state.maps) { state.maps[k].tod = state.tod; }
      };
    });
    const fb = $('#follow-btn');
    if (fb) fb.onclick = () => {
      state.cam.follow = !state.cam.follow;
      if (state.cam.follow) focusMe();
      updateStatus();
    };
    $('#center').onclick = () => { state.cam.follow = true; focusMe(); };

    document.querySelectorAll('[data-map]').forEach(el => {
      el.onclick = () => {
        document.querySelectorAll('[data-map]').forEach(o => o.classList.remove('on'));
        el.classList.add('on');
        try { enter(el.dataset.map); } catch (e) { log('打不开这张地图：' + e.message); }
      };
    });
    document.body.classList.toggle('demo', DEMO);
    const note = $('#mode-note');
    if (note) note.textContent = DEMO ? '演示数据 · 仅开发试玩' : '正式模式 · 世界状态驱动';

    if (DEMO) {
      /* 开发试玩：固定种子 + 固定阵容 + 演示行动替身 */
      state.seed = 'COC-1926-846291';
      makeSession({ seed: state.seed, era: '1926' });
      state.gateway = Actions.createGateway(PXDemo.demoHost(), { demo: true });
      $('#world-meta').textContent = describeSeed(state.seed) + ' · 演示模式';
      enter('forestHouse');
    } else {
      /* 正式：不生成角色、不选年代、不跳场景，等世界状态 */
      state.gateway = Actions.createGateway(null);
      const meta = $('#world-meta');
      if (meta) meta.textContent = '等待世界状态…';
      log('正式模式：等待世界状态。角色、NPC、怪物、年代与时间都由世界与剧本提供。');
    }
    requestAnimationFrame(frame);
  }

  function describeSeed(s) {
    if (!s) return '未载入世界';
    const parts = String(s).split('-');
    const era = parts[0] || '1926';
    const region = { forest: '内陆林地', coastal: '沿海', mountain: '山区', mining: '矿区', farm: '农庄', manor: '庄园' }[parts[1]] || '内陆';
    return `${era} · ${region} · 种子 ${parts[2] || '—'}`;
  }

  window.addEventListener('load', boot);
  window.__px = state;
  function focusAt(x, y, scale) {
    centerOn(x, y, scale ? snapScale(scale) : undefined);
    updateStatus();
  }
  function setTime(t) {
    state.tod = t;
    document.querySelectorAll('[data-tod]').forEach(o => o.classList.toggle('on', o.dataset.tod === t));
    for (const k in state.maps) state.maps[k].tod = t;
  }
  /* 诊断/验收接口：只读相机与坐标链，供自动化测试核对
     「全图是否完整、点击是否落在同一格」。 */
  function camInfo() {
    const m = state.cur;
    if (!m) return null;
    const s = state.cam.scale, W = m.w * T, H = m.h * T;
    return {
      mode: state.cam.mode, scale: +s.toFixed(4), dev: devOf(s), pxPerCell: +(T * s).toFixed(2),
      camX: +state.cam.x.toFixed(2), camY: +state.cam.y.toFixed(2),
      mapW: m.w, mapH: m.h, worldW: W, worldH: H,
      viewW: +viewW().toFixed(1), viewH: +viewH().toFixed(1),
      // 世界坐标下的可视范围，用于判断是否被裁切
      left: state.cam.x, top: state.cam.y,
      right: state.cam.x + viewW() / s, bottom: state.cam.y + viewH() / s,
      fitsW: W * s <= viewW() + 0.5, fitsH: H * s <= viewH() + 0.5,
    };
  }
  function screenToCell(cx, cy) {
    const r = cvs.getBoundingClientRect();
    const w = toWorld({ clientX: cx, clientY: cy });
    return { x: Math.floor(w.x / T), y: Math.floor(w.y / T), wx: +w.x.toFixed(2), wy: +w.y.toFixed(2) };
  }
  window.__pxApi = { walkTo, interact, travel, setMode, focusMe, focusAt, setTime, hitTest, blocked,
    findPath, enter, zoomAt, camInfo, screenToCell, getState: () => state, T };

  /* ============================================================
     联机 / 存档适配层
     渲染层（PXRender）与逻辑层（这里）严格分离：
     外部系统只通过 MapAPI 改状态，不直接碰 canvas、相机或 PX 内部结构。
     多人联机时，每个玩家各自持有一份 camera，这里只管「世界状态」。
     ============================================================ */
  const objId = (m, p) => (m.id || 'map') + ':' + p.x + ',' + p.y;
  function reindex(m) {
    for (const p of m.props) if (!p.id) p.id = objId(m, p);
    return m;
  }
  function invalidate(m) {
    m._static = null;
    buildBlock(m);
    if (m._opaque) m._opaque = PXLight.buildOpaque(m);
  }
  function findEnt(pid) {
    if (pid === 'me' || pid === 'p1') return state.agents.find(a => a.def.mine);
    return state.agents.find(a => a.def.id === pid);
  }

  const MapAPI = {
    /* 载入一份世界定义：
       { seed, era, region, season, weather, worldTime, economy, industry, electricity,
         scriptId, maps:[真实地图记录], startMap, actorId, entities:[...], fog } */
    loadWorld(world) {
      if (!world) return false;
      state.world = world;
      state.catalog = world.maps || null;
      state.seed = world.seed || null;
      state.maps = {};
      state.tod = world.tod || 'day';
      if (world.fog != null) state.layer.fog = !!world.fog;
      makeSession({
        seed: world.seed, era: world.era, region: world.region, season: world.season,
        weather: world.weather, worldTime: world.worldTime, economy: world.economy,
        industry: world.industry, electricity: world.electricity, scriptId: world.scriptId,
        actorId: world.actorId || null,
      });
      state.session.actorId = world.actorId || null;
      for (const e of world.entities || []) {
        try { Session.addEntity(state.session, e); } catch (err) { /* 重复 id 忽略 */ }
      }
      if (!world.startMap) return false;
      try { enter(world.startMap); } catch (e) { log('世界起始地图无效：' + world.startMap); return false; }
      return !!state.cur;
    },

    /* 接入正式调查系统（服务器）。未接入时只观察，不结算。 */
    connectHost(host) {
      state.gateway = Actions.createGateway(host, { demo: false });
      return state.gateway.mode;
    },

    loadMap(id, spawn) {
      enter(id, spawn);
      return state.cur ? state.cur.id : null;
    },

    /* 只切换指定实体；其他玩家/NPC/怪物留在原图 */
    switchMap(entityId, mapId, spawn) {
      if (!state.session) return false;
      try { Session.switchMap(state.session, entityId, mapId, spawn); } catch (e) { return false; }
      if (entityId === state.session.actorId) enter(mapId, spawn);
      return true;
    },

    /* 服务器全量同步实体表：保留每张图已有的物件/痕迹状态 */
    setEntities(list) {
      if (!state.session) makeSession({});
      const s = state.session;
      const seen = new Set();
      for (const def of list || []) {
        try {
          if (s.entities[def.entityId]) {
            const e = s.entities[def.entityId];
            if (def.mapId) e.mapId = def.mapId;
            if (def.x != null) e.x = def.x;
            if (def.y != null) e.y = def.y;
            if (def.direction) e.direction = def.direction;
            if (def.currentAction) e.currentAction = def.currentAction;
            if (def.target !== undefined) e.target = def.target;
            if (def.label) e.label = def.label;
            if (def.kind) e.kind = def.kind;
            if (def.visibility) e.visibility = def.visibility;
          } else {
            Session.addEntity(s, def);
          }
          seen.add(def.entityId);
        } catch (err) { /* 非法实体跳过，不影响其他玩家 */ }
      }
      for (const id of Object.keys(s.entities)) {
        if (!seen.has(id) && id !== s.actorId) delete s.entities[id];
      }
      if (state.cur) { syncAgents(); render(); }
      return Object.keys(s.entities).length;
    },

    getEntities() {
      if (!state.session) return [];
      return Object.values(state.session.entities).map(e => ({ ...e, target: e.target ? { ...e.target } : null }));
    },

    /* 玩家位置（服务器广播） */
    setPlayerPosition(pid, x, y, dir) {
      const s = state.session;
      if (!s || !s.entities[pid] || !state.cur) return false;
      if (blocked(state.cur, x, y)) return false;
      Session.moveEntity(s, pid, x, y, dir);
      syncAgents();
      if (pid === s.actorId) { state.path = []; updateStatus(); }
      return true;
    },

    updateEntity(id, patch) {
      const s = state.session;
      if (!s || !s.entities[id] || !patch) return false;
      const e = s.entities[id];
      if (patch.target) e.target = { x: patch.target.x, y: patch.target.y };
      if (patch.x != null || patch.y != null) {
        e.x = patch.x != null ? patch.x : e.x;
        e.y = patch.y != null ? patch.y : e.y;
      }
      if (patch.direction) e.direction = patch.direction;
      if (patch.currentAction) e.currentAction = patch.currentAction;
      syncAgents();
      return true;
    },

    /* 物件状态：门、柜门、抽屉、蜡烛……统一落到会话，再贴回画面 */
    updateObject(id, patch) {
      const m = state.cur;
      if (!m || !state.session) return false;
      const p = m.props.find(o => o.id === id) || m.props.find(o => o.type === id);
      if (!p) return false;
      Session.setPropState(state.session, state.curId, p.id || id, patch || {});
      applyMapState(m);
      invalidate(m);
      return true;
    },

    setDoorState(doorId, st) {
      const m = state.cur;
      if (!m || !state.session) return false;
      const p = m.props.find(o => o.door && (o.id === doorId || (o.x + ',' + o.y) === doorId));
      if (!p) return false;
      const patch = typeof st === 'boolean' ? { open: st } : (st || {});
      Session.setPropState(state.session, state.curId, p.id, patch);
      applyMapState(m);
      invalidate(m);
      return true;
    },

    /* 视野：只影响本客户端显示，不写世界 */
    setVisibility(pid, cells) {
      const m = state.cur;
      if (!m) return false;
      if (!m.visited) m.visited = new Uint8Array(m.w * m.h);
      if (cells instanceof Uint8Array || Array.isArray(cells)) {
        if (cells.length === m.w * m.h) m.visited.set(cells);
        else { m.visited.fill(0); for (const i of cells) m.visited[i] = 1; }
      }
      return true;
    },

    /* 世界时间由剧情/服务器推进；这里只接收，不自己走表 */
    setWorldTime(t) {
      if (!state.session) return false;
      const n = Math.round(Number(t));
      if (!Number.isFinite(n)) return false;
      state.session.worldTime = ((n % 1440) + 1440) % 1440;
      return true;
    },

    /* 剧情痕迹：只有剧本/主持人能写 */
    addTrace(tr) {
      if (!state.session || !state.cur) return null;
      const id = Session.addTrace(state.session, state.curId, tr);
      if (id) applyMapState(state.cur);
      return id;
    },
    removeTrace(id) {
      if (!state.session || !state.cur) return false;
      const ok = Session.removeTrace(state.session, state.curId, id);
      if (ok) applyMapState(state.cur);
      return ok;
    },
    clearTraces() {
      if (!state.session || !state.cur) return;
      state.session.maps[state.curId].traces = [];
      applyMapState(state.cur);
    },

    /* 存档：世界参数 + 每图物件/痕迹 + 实体位置。像素不存。 */
    serializeMap(m) {
      if (!state.session) return null;
      const mm = m || state.cur;
      const data = Session.serialize(state.session);
      data.focus = mm ? mm.id : null;
      return data;
    },

    restoreMap(data) {
      if (!data || !data.entities) return false;
      const s = Session.restore(data);
      state.session = s;
      // 已建好的地图重新贴状态；没建的等 enter 时再贴
      for (const id in state.maps) {
        const mm = state.maps[id];
        if (s.maps[id]) {
          for (const p of mm.props) {
            const st = s.maps[id].props[p.id];
            if (st) p.state = Object.assign({}, p.state || {}, st);
          }
          mm.traces = (s.maps[id].traces || []).map(t => ({ ...t }));
          mm._static = null;
        }
      }
      if (s.actorId) {
        const me = s.entities[s.actorId];
        if (me && state.maps[me.mapId]) enter(me.mapId, { x: me.x, y: me.y });
        else if (me) { try { enter(me.mapId, { x: me.x, y: me.y }); } catch (e) { /* 地图缺失 */ } }
      }
      if (state.cur) invalidate(state.cur);
      updateStatus();
      return true;
    },

    /* 世界参数（只读）：像素层不得自行修改 */
    worldMeta() {
      const s = state.session;
      if (!s) return null;
      return {
        seed: s.seed, era: s.era, region: s.region, season: s.season, weather: s.weather,
        worldTime: s.worldTime, economy: s.economy, industry: s.industry,
        electricity: s.electricity, scriptId: s.scriptId,
      };
    },

    mode() { return state.mode; },
  };
  window.PXMapAPI = MapAPI;
})();
