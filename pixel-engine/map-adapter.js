/* 地图数据适配：把正式世界的真实地图记录（assets/maps/extra-maps.json）
   转成像素渲染层认识的格数据。

   原则：
   1. 可走格 = 世界事实。像素层不新增、不删除任何可通行区域。
   2. 非可走格一律 solid；只有贴着可走格的立面才画成墙，避免整张图变成迷宫。
   3. 地图上的 objects 是「可调查点」，不是装饰。像素层只给它们一个可见标记，
      真正的内容（verb / hint / result）原样保留，交给调查系统。
   4. 出入口坐标原样搬运，不做“看起来更好”的挪位。
   5. 不生成怪物、不生成角色、不修改年代与时间。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PXMapAdapter = factory();
})(typeof self === 'undefined' ? globalThis : self, function () {
  'use strict';

  /* 与 scenes.js 的 MATS 顺序保持一致；优先用运行时模块，避免两份真值 */
  const FALLBACK_MATS = ['soil', 'dirt', 'grass', 'moss', 'gravel', 'cobble', 'flag', 'wood',
    'woodold', 'carpet', 'stone', 'water', 'waterdeep', 'mud', 'sand', 'cave', 'bone', 'ash', 'dirtfloor', 'snow', 'iron'];
  const FALLBACK_WALLS = ['stone', 'brick', 'wood', 'plaster', 'cave', 'iron', 'hedge'];

  function mods() {
    const G = typeof globalThis !== 'undefined' ? globalThis : {};
    const S = G.PXScenes || (typeof require === 'function' ? safeRequire('./scenes.js') : null);
    const P = G.PXProps || (typeof require === 'function' ? safeRequire('./props.js') : null);
    return {
      MATS: (S && S.MATS) || FALLBACK_MATS,
      MI: (S && S.MI) || index(FALLBACK_MATS),
      WALLS: (S && S.WALLS) || FALLBACK_WALLS,
      WI: (S && S.WI) || index(FALLBACK_WALLS),
      props: P || null,
    };
  }
  function safeRequire(p) { try { return require(p); } catch (e) { return null; } }
  function index(arr) { const o = {}; arr.forEach((v, i) => { o[v] = i; }); return o; }

  /* ---------- 按名字挑一个能读出来的像素件 ---------- */
  function propType(name, verb, type) {
    const s = (name || '') + ' ' + (verb || '') + ' ' + (type || '');
    const has = (...k) => k.some(x => s.indexOf(x) >= 0);
    if (has('碑', '墓', '坟')) {
      if (has('方尖')) return 'grave2';
      if (has('十字')) return 'grave1';
      if (has('雕像', '纪念')) return 'statue';
      return 'grave0';
    }
    if (has('雕像')) return 'statue';
    if (has('棺')) return 'sarcophagus';
    if (has('祭台', '石台', '神龛', '龛')) return 'altar';
    if (has('长椅', '长凳', '座椅')) return 'bench';
    if (has('桌', '台', '案')) return has('排字', '工作', '操作', '登记', '竞拍') ? 'workbench' : 'table';
    if (has('架', '架子上', '书架', '货架')) return 'shelf';
    if (has('柜', '橱')) return 'cabinet';
    if (has('抽屉')) return 'dresser';
    if (has('箱', '匣', '篓', '捆')) return 'crate';
    if (has('桶', '水槽', '水洼')) return 'barrel';
    if (has('钟', '表', '铃')) return 'clock';
    if (has('钢琴', '风琴')) return 'piano';
    if (has('留声机', '放映机', '印刷机', '绞盘', '泵', '机', '轮', '透镜', '阀', '栅')) return 'plaque';
    if (has('脚印', '泥滩')) return 'plaque';
    if (has('梯', '台阶')) return 'plaque';
    if (has('门')) return 'plaque';
    return 'plaque';
  }

  /* 材质：只从「地图类别 + 可走密度 + 是否有墓地」推断，不用随机数 */
  function palette(meta, walk, w, h) {
    const cat = meta.category || '';
    const density = walk.size / Math.max(1, w * h);
    const lots = meta.lots || (meta.graves && meta.graves.length) || 0;
    if (cat === '地下') return { ground: 'flag', wall: 'stone', outside: false, ambient: 0.08 };
    if (lots) return { ground: 'grass', wall: 'hedge', outside: true, ambient: 0.30 };
    if (density > 0.55) return { ground: cat === '冒险' ? 'stone' : 'wood', wall: cat === '冒险' ? 'stone' : 'plaster', outside: false, ambient: 0.10 };
    if (cat === '海岸') return { ground: 'sand', wall: 'plaster', outside: true, ambient: 0.40 };
    if (cat === '住宅') return { ground: 'wood', wall: 'plaster', outside: false, ambient: 0.12 };
    return { ground: 'cobble', wall: 'brick', outside: true, ambient: 0.34 };
  }

  function bounds(meta) {
    let mx = 0, my = 0;
    for (const c of meta.walkable || []) {
      const [x, y] = String(c).split(',').map(Number);
      if (Number.isFinite(x)) mx = Math.max(mx, x);
      if (Number.isFinite(y)) my = Math.max(my, y);
    }
    for (const o of meta.objects || []) { mx = Math.max(mx, o.x); my = Math.max(my, o.y); }
    for (const p of meta.portals || []) { mx = Math.max(mx, p.x); my = Math.max(my, p.y); }
    return { w: mx + 2, h: my + 2 };
  }

  /* 一张真实地图 → 一份像素地图。meta 结构见 extra-maps.json */
  function adaptMap(meta, opt) {
    if (!meta || !meta.id) throw Error('地图缺少 id');
    const M = mods();
    const o = opt || {};
    const { w, h } = bounds(meta);
    const walk = new Set((meta.walkable || []).map(String));
    const pal = palette(meta, walk, w, h);

    const map = {
      id: meta.id,
      name: meta.name || meta.id,
      source: 'world',
      w, h,
      ground: new Uint8Array(w * h),
      gvar: new Uint8Array(w * h),
      wall: new Uint8Array(w * h),
      wallMat: new Uint8Array(w * h),
      solid: new Uint8Array(w * h).fill(1),
      props: [],
      portals: [],
      lights: [],
      graves: [],
      traces: [],
      rooms: (meta.rooms || []).map(r => ({ ...r })),
      spawn: meta.entry ? { x: meta.entry.x, y: meta.entry.y } : null,
      tod: meta.tod || null,
      ambient: pal.ambient,
      outside: pal.outside,
      worldCategory: meta.category || '',
    };

    const gi = M.MI[pal.ground] != null ? M.MI[pal.ground] : 0;
    const wi = M.WI[pal.wall] != null ? M.WI[pal.wall] : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = x + ',' + y;
      const ok = walk.has(k);
      const i = y * w + x;
      map.ground[i] = gi;
      map.gvar[i] = (x * 5 + y * 3) & 3;
      map.solid[i] = ok ? 0 : 1;
      if (ok) continue;
      // 只给贴着可走格的立面画墙；内部实心块留黑，避免整张图变迷宫
      const near = walk.has((x + 1) + ',' + y) || walk.has((x - 1) + ',' + y)
        || walk.has(x + ',' + (y + 1)) || walk.has(x + ',' + (y - 1));
      if (near) { map.wall[i] = 1; map.wallMat[i] = wi; }
    }

    /* 建筑：用真实 buildings 矩形上“屋顶/室内地板”，
       否则室内不可走格会被画成草地，看起来像空围墙而不是房子。 */
    const roofIdx = M.MI[pal.outside ? 'woodold' : 'wood'] != null ? M.MI[pal.outside ? 'woodold' : 'wood'] : gi;
    const floorIdx = M.MI['wood'] != null ? M.MI['wood'] : gi;
    for (const b of meta.buildings || []) {
      const bw = b.w || 0, bh = b.h || 0;
      if (bw <= 0 || bh <= 0) continue;
      const door = Array.isArray(b.door) ? b.door : null;
      for (let y = b.y; y < b.y + bh; y++) for (let x = b.x; x < b.x + bw; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const i = y * w + x;
        const isDoor = door && door[0] === x && door[1] === y;
        if (isDoor) { map.ground[i] = floorIdx; map.solid[i] = 0; map.wall[i] = 0; continue; }
        map.ground[i] = walk.has(x + ',' + y) ? floorIdx : roofIdx;
        map.wall[i] = 1;
        map.wallMat[i] = wi;
        if (!walk.has(x + ',' + y)) map.solid[i] = 1;
      }
    }

    /* 可调查点：原样保留数据，只换一个像素外壳 */
    for (const obj of meta.objects || []) {
      if (!Number.isInteger(obj.x) || !Number.isInteger(obj.y)) continue;
      const type = o.propTypes === false ? 'plaque' : propType(obj.name, obj.verb, obj.type);
      map.props.push({
        id: meta.id + ':' + obj.x + ',' + obj.y,
        type,
        x: obj.x, y: obj.y, w: 1, h: 1,
        name: obj.name,
        verb: obj.verb || ('查看' + (obj.name || '')),
        hint: obj.hint || '',
        result: obj.result || '',
        requires: obj.requires || '',
        block: false,              // 可走格不能被家具堵死，交互按相邻格判定
        searchable: true,
        worldObject: true,
        data: obj,
      });
    }

    for (const p of meta.portals || []) {
      map.portals.push({
        x: p.x, y: p.y, to: p.target, label: p.label || p.target,
        kind: p.kind || 'door', locked: !!p.locked,
      });
    }

    if (!map.spawn) {
      const first = (meta.walkable || [])[0];
      if (first) { const [x, y] = first.split(',').map(Number); map.spawn = { x, y }; }
      else map.spawn = { x: 1, y: 1 };
    }
    return map;
  }

  function adaptCatalog(catalog, opt) {
    const out = {};
    for (const meta of catalog || []) out[meta.id] = adaptMap(meta, opt);
    return out;
  }

  /* 出入口自检：目标存在、双向、坐标可走、落点可站。返回问题列表，不抛错。 */
  function checkLinks(catalog) {
    const byId = new Map((catalog || []).map(m => [m.id, m]));
    const problems = [];
    for (const m of catalog || []) {
      const walk = new Set((m.walkable || []).map(String));
      for (const p of m.portals || []) {
        const k = p.x + ',' + p.y;
        if (!walk.has(k)) problems.push({ map: m.id, kind: 'portal-not-walkable', at: k, target: p.target });
        const t = byId.get(p.target);
        if (!t) { problems.push({ map: m.id, kind: 'missing-target', target: p.target }); continue; }
        const back = (t.portals || []).find(q => q.target === m.id);
        if (!back) problems.push({ map: m.id, kind: 'one-way', target: p.target });
        else if (!new Set((t.walkable || []).map(String)).has(back.x + ',' + back.y)) {
          problems.push({ map: m.id, kind: 'back-not-walkable', target: p.target });
        }
      }
    }
    return problems;
  }

  return { adaptMap, adaptCatalog, checkLinks, propType, bounds, palette };
});
