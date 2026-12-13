/* 世界编排：种子 → 区域 → 聚落 → 建筑 → 特殊场景 → 校验 → 一组可玩的格子地图。
   输出统一结构：
   { id, seed, era, region, season, economy, name, maps:[...], buildings:[...], validation:{...} }
   每张 map 都可直接喂给现有游戏的 EXTRA_MAPS 结构（grid/walkable/rooms/objects/portals）。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./seed.js'), require('./terrain.js'), require('./settlement.js'),
      require('./buildings.js'), require('./renderer.js'), require('./validator.js'), require('./caves.js'));
  } else {
    root.WGWorld = factory(root.WGSeed, root.WGTerrain, root.WGSettlement, root.WGBuildings, root.WGRenderer, root.WGValidator, root.WGCaves);
  }
})(typeof self === 'undefined' ? globalThis : self, function (Seed, Terrain, Settlement, Buildings, Renderer, Validator, Caves) {
  'use strict';

  const REQUIRED = {
    coastal: ['area', 'settlement'],
    mountain: ['area', 'settlement'],
    forest: ['area', 'settlement'],
    mining: ['area', 'settlement', 'cave'],
    farm: ['area', 'settlement'],
    manor: ['area', 'settlement'],
  };

  function generate(seedText, opt) {
    opt = opt || {};
    const world = Seed.parse(seedText);
    world.mythos = opt.mythos != null ? opt.mythos : world.mythos;

    // 1) 区域图
    const areaW = world.region === 'forest' ? 34 : 48, areaH = world.region === 'forest' ? 30 : 44;
    const terr = Terrain.generate(world, areaW, areaH);

    // 2) 聚落
    const st = Settlement.build(world);
    world.name = st.name;

    const maps = [];
    const buildings = [];

    // 3) 每栋建筑的内部
    for (const b of st.buildings) {
      const bld = Buildings.build({
        id: b.id, kind: b.kind, name: b.name,
        w: Math.max(12, b.w), h: Math.max(11, b.h),
        floors: /manor|inn|dorm|house|office/.test(b.kind) && b.w >= 14 ? 2 : 1,
        seed: world.raw,
      });
      b.interiorId = bld.id;
      buildings.push(bld);

      // 内部地图条目
      for (const f of bld.floors) {
        const walkable = [];
        for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
          const c = f.cells[y][x];
          if (c === 1 || c === 2 || c === 3) walkable.push(x + ',' + y);
        }
        const objs = (f.objects || []).map(o => ({
          x: o.x, y: o.y, w: o.w, h: o.h, type: o.type, name: o.name,
          blocksMovement: o.blocksMovement, blocksVision: o.blocksVision,
          searchable: o.searchable, container: o.container,
          availableActions: o.availableActions, room: o.room,
        }));
        // 家具占用的格子从 walkable 里去掉（挡路家具）
        const blocked = new Set();
        for (const o of objs) if (o.blocksMovement) {
          for (let j = o.y; j < o.y + o.h; j++) for (let i = o.x; i < o.x + o.w; i++) blocked.add(i + ',' + j);
        }
        const doors = [];
        for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (f.cells[y][x] === 2) doors.push({ x, y });

        maps.push({
          id: bld.id + (f.z === 0 ? '' : '-z' + f.z),
          name: bld.name + (f.z === 0 ? '' : f.z > 0 ? ` · ${f.z + 1} 层` : ' · 地下'),
          layer: 'interior',
          grid: Math.max(f.w, f.h),
          gridW: f.w, gridH: f.h,
          rooms: f.rooms.map(r => ({ name: r.name, x: r.x, y: r.y, w: r.w, h: r.h })),
          walkable: walkable.filter(k => !blocked.has(k)),
          wallEdges: [], doorCells: doors,
          objects: objs,
          portals: [],
          entry: bld.entry ? { x: bld.entry.x, y: bld.entry.y } : { x: 1, y: 1 },
          svg: Renderer.interior({ ...b, name: bld.name }, f),
        });
      }
    }

    // 4) 聚落地图条目
    const svg = Renderer.settlement(world, st);
    const walk = [];
    for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) {
      const c = st.cells[y][x];
      if (c === '.' || c === 'r') walk.push(x + ',' + y);
    }
    const stMap = {
      id: 'settlement', name: st.name + ' · 聚落', layer: 'settlement',
      grid: Math.max(st.w, st.h), gridW: st.w, gridH: st.h,
      rooms: st.buildings.map(b => ({ name: b.name, x: b.x, y: b.y, w: b.w, h: b.h })),
      walkable: walk, wallEdges: [], doorCells: st.buildings.map(b => b.door),
      objects: st.props.map(p => ({ x: p.x, y: p.y, w: 1, h: 1, type: p.type, name: p.type })),
      portals: st.buildings.map(b => ({ x: b.door.x, y: b.door.y, target: b.interiorId, label: b.name, kind: 'door' })),
      entry: st.buildings[0] ? { x: st.buildings[0].door.x, y: st.buildings[0].door.y } : { x: 2, y: 2 },
      svg,
    };
    maps.push(stMap);

    // 5) 区域图（宏观，不参与室内探索）
    const areaMap = {
      id: 'area', name: world.name + ' · 区域', layer: 'area',
      grid: Math.max(areaW, areaH), gridW: areaW, gridH: areaH,
      walkable: [], rooms: [], objects: [], portals: [],
      svg: Renderer.area(world, terr),
    };
    maps.push(areaMap);

    // 6) 特殊场景：矿区必生成矿洞，山地区域可能生成洞穴
    if (world.region === 'mining' || world.region === 'mountain') {
      const cave = Caves.build(world);
      if (cave) {
        maps.push({
          id: cave.id, name: cave.name, layer: 'cave',
          grid: Math.max(cave.w, cave.h), gridW: cave.w, gridH: cave.h,
          rooms: cave.rooms, walkable: cave.walkable, wallEdges: [], doorCells: [],
          objects: cave.objects, portals: cave.portals, entry: cave.entry,
          svg: cave.svg,
        });
      }
    }

    // 接入关系：聚落 ↔ 建筑，聚落 ↔ 矿洞
    for (const p of stMap.portals) {
      const t = maps.find(m => m.id === p.target);
      if (t) t.portals.push({ x: t.entry.x, y: t.entry.y, target: 'settlement', label: '出门', kind: 'door' });
    }
    const caveMap = maps.find(m => m.layer === 'cave');
    if (caveMap) {
      const gate = stMap.portals.find(p => /矿|卷扬|井/.test(p.label));
      if (gate) {
        gate.target = caveMap.id;
        caveMap.portals.push({ x: caveMap.entry.x, y: caveMap.entry.y, target: 'settlement', label: '回到地面', kind: 'stairs' });
      }
    }

    world.maps = maps;
    world.buildings = buildings;
    world.settlement = st;
    world.required = REQUIRED[world.region] || ['area', 'settlement'];
    world.requiredFeatures = opt.requiredFeatures || [];
    world.validation = Validator.checkWorld(world);
    return world;
  }

  return { generate };
});
