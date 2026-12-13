/* 生成后自检。任何一条不过就记录原因，CLI / 预览页会显示，不让坏地图进游戏。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WGValidator = factory();
})(typeof self === 'undefined' ? globalThis : self, function () {
  'use strict';

  function checkWorld(world) {
    const errors = [], warns = [];
    const maps = world.maps || [];
    const byId = new Map(maps.map(m => [m.id, m]));

    // 1) 必要地图存在
    for (const need of world.required || []) {
      if (!byId.has(need)) errors.push(`缺少必要地图 ${need}`);
    }

    for (const m of maps) {
      const walk = new Set(m.walkable || []);

      // 3) 出入口合法
      for (const p of m.portals || []) {
        if (!walk.has(p.x + ',' + p.y)) errors.push(`${m.id} 出入口不在可走格 ${p.x},${p.y}`);
        if (p.target && !byId.has(p.target)) errors.push(`${m.id} 出入口指向不存在的地图 ${p.target}`);
      }

      // 4/5) 连通性：从入口洪水填充，统计不可达格（区域图没有可走格，跳过）
      if (!walk.size) continue;
      const start = (m.entry && m.entry.x + ',' + m.entry.y) || [...walk][0];
      const seen = new Set([start]);
      const q = [start];
      while (q.length) {
        const [x, y] = q.shift().split(',').map(Number);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = (x + dx) + ',' + (y + dy);
          if (walk.has(k) && !seen.has(k)) { seen.add(k); q.push(k); }
        }
      }
      const lost = walk.size - seen.size;
      if (lost > 0) {
        // 小于 3 格视为装修死角，不算错
        if (lost > Math.max(3, walk.size * 0.02)) errors.push(`${m.id} 有 ${lost} 格不可达`);
        else warns.push(`${m.id} 有 ${lost} 格孤立死角`);
      }
      for (const p of m.portals || []) {
        if (!seen.has(p.x + ',' + p.y)) errors.push(`${m.id} 出入口不可达 ${p.label || p.target}`);
      }
      for (const o of m.objects || []) {
        if (!seen.has(o.x + ',' + o.y) && !(o.blocking)) warns.push(`${m.id} 物件 ${o.name} 前面没有可站位置`);
      }

      // 6/7) 家具重叠、堵门
      const occ = new Map();
      for (const o of m.objects || []) {
        const w = o.w || 1, h = o.h || 1;
        for (let j = o.y; j < o.y + h; j++) for (let i = o.x; i < o.x + w; i++) {
          const k = i + ',' + j;
          if (occ.has(k)) errors.push(`${m.id} 家具重叠 ${o.name} / ${occ.get(k)} @${k}`);
          occ.set(k, o.name);
          if (!walk.has(k) && !o.allowOnWall) warns.push(`${m.id} 家具压墙 ${o.name} @${k}`);
        }
        for (const d of m.doorCells || []) {
          if (d.x >= o.x && d.x < o.x + w && d.y >= o.y && d.y < o.y + h) errors.push(`${m.id} 门被家具堵住 ${o.name}`);
        }
      }

      // 11) 活动空间
      if (walk.size < 6) errors.push(`${m.id} 可走空间过小（${walk.size} 格）`);
    }

    // 2) 双向连接
    for (const m of maps) {
      for (const p of m.portals || []) {
        const t = byId.get(p.target);
        if (!t) continue;
        if (!(t.portals || []).some(q => q.target === m.id)) {
          warns.push(`${m.id} → ${p.target} 是单向的`);
        }
      }
    }

    // 8) 楼梯上下对应
    for (const b of world.buildings || []) {
      const col = b.stairColumn;
      if (!col) continue;
      for (const f of b.floors) {
        if (f.z === b.floors.length - 1) continue;
        const v = f.cells[col.y] ? f.cells[col.y][col.x] : 0;
        if (v !== 3) errors.push(`${b.name} 第 ${f.z + 1} 层楼梯缺失 @${col.x},${col.y}`);
      }
    }

    // 9) 建筑不压水/岩
    const st = world.settlement;
    if (st) {
      for (const b of st.buildings) {
        for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) {
          const c = st.cells[y] && st.cells[y][x];
          if (c === 'w' || c === 't') { warns.push(`${b.name} 压到 ${c === 'w' ? '水面' : '树'} ${x},${y}`); y = b.y + b.h; break; }
        }
      }
    }

    // 12) 必要物件
    const allObjects = maps.flatMap(m => m.objects || []);
    for (const need of world.requiredFeatures || []) {
      if (!allObjects.some(o => o.type === need)) warns.push(`脚本要求的地物未生成：${need}`);
    }

    return { ok: errors.length === 0, errors, warnings: warns };
  }

  return { checkWorld };
});
