/* 世界状态层（不画像素、不掷骰、不判定）
   职责：记录「世界里已经发生的事实」——谁在哪张图、站在哪、门开没开、
        哪个柜子搜过、哪件东西被拿走、地上有没有脚印。
   约束：
   1. 实体必须属于某张地图；切换地图只改这一个实体的 mapId，其他实体原地不动。
   2. 物件状态按地图分开存，离开再回来不会复原。
   3. 搜索/拾取是幂等的：同一物件第二次请求直接拒绝，避免重复发物。
   4. 本模块不生成角色、不决定 NPC 行为、不生成怪物、不改时间。
   5. 可被 node 直接 require，供测试与服务器复用。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PXSession = factory();
})(typeof self === 'undefined' ? globalThis : self, function () {
  'use strict';

  const META_DEFAULTS = {
    era: '1926', region: 'essex', season: 'autumn', weather: 'overcast',
    worldTime: 9 * 60, economy: 'postwar', industry: 'harbor', electricity: 'partial',
    scriptId: null,
  };

  /* 世界参数只能由世界创建系统给出。缺项时保留空值并标记来源，
     绝不在这里随机——随机年代属于开发调试模式。 */
  function createSession(world) {
    const w = world || {};
    const meta = {};
    for (const k in META_DEFAULTS) {
      meta[k] = w[k] != null ? w[k] : META_DEFAULTS[k];
    }
    return {
      version: 1,
      source: w.seed ? 'world' : 'empty',
      seed: w.seed || null,
      ...meta,
      entities: {},     // entityId -> Entity
      maps: {},         // mapId -> { id, props:{}, traces:[], visited:null, tod }
      actorId: w.actorId || null,
      activeMap: null,
      clockAdvanced: 0,
    };
  }

  /* ---------------- 实体 ---------------- */
  function normalize(e) {
    if (!e || !e.entityId) throw Error('实体缺少 entityId');
    if (!e.mapId) throw Error('实体 ' + e.entityId + ' 缺少 mapId');
    if (!Number.isInteger(e.x) || !Number.isInteger(e.y)) throw Error('实体 ' + e.entityId + ' 坐标非法');
    return {
      entityId: String(e.entityId),
      ownerId: e.ownerId == null ? null : String(e.ownerId),
      mapId: String(e.mapId),
      x: e.x, y: e.y,
      direction: e.direction || e.dir || 'down',
      currentAction: e.currentAction || 'idle',
      visibility: e.visibility || 'party',   // party | gm | public
      kind: e.kind || 'pc',                  // pc | npc | monster
      label: e.label || '',
      role: e.role || '',
      outfit: e.outfit || null,
      lantern: !!e.lantern,
      // 服务端给的移动目标；客户端只做动画插值，不自行决定去哪
      target: e.target && Number.isInteger(e.target.x) ? { x: e.target.x, y: e.target.y } : null,
    };
  }

  function addEntity(s, def) {
    const e = normalize(def);
    if (s.entities[e.entityId]) throw Error('实体重复：' + e.entityId);
    s.entities[e.entityId] = e;
    if (!s.maps[e.mapId]) ensureMap(s, e.mapId);
    return e;
  }

  function removeEntity(s, id) {
    if (!s.entities[id]) return false;
    delete s.entities[id];
    if (s.actorId === id) s.actorId = null;
    return true;
  }

  function getEntity(s, id) { return s.entities[id] || null; }

  function entitiesOn(s, mapId) {
    const out = [];
    for (const id in s.entities) if (s.entities[id].mapId === mapId) out.push(s.entities[id]);
    return out;
  }

  function ownEntity(s, ownerId) {
    for (const id in s.entities) if (s.entities[id].ownerId === ownerId) return s.entities[id];
    return null;
  }

  /* 只改自己的位置。其他玩家由他们自己的客户端/服务器改。 */
  function moveEntity(s, id, x, y, dir) {
    const e = s.entities[id];
    if (!e) return false;
    if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
    e.x = x; e.y = y;
    if (dir) e.direction = dir;
    e.target = null;
    return true;
  }

  /* 服务器广播的移动目标：只记录目的地，客户端插值播放 */
  function setTarget(s, id, x, y, dir) {
    const e = s.entities[id];
    if (!e || !Number.isInteger(x) || !Number.isInteger(y)) return false;
    e.target = { x, y };
    if (dir) e.direction = dir;
    e.currentAction = 'walk';
    return true;
  }

  /* 切图：只移动指定的这一个实体。其他图上的实体、NPC、怪物、门、容器全部保留。 */
  function switchMap(s, id, mapId, spawn) {
    const e = s.entities[id];
    if (!e) throw Error('未知实体：' + id);
    if (!mapId) throw Error('缺少目标地图');
    ensureMap(s, mapId);
    e.mapId = String(mapId);
    if (spawn && Number.isInteger(spawn.x) && Number.isInteger(spawn.y)) {
      e.x = spawn.x; e.y = spawn.y;
    }
    e.target = null;
    e.currentAction = 'idle';
    s.activeMap = String(mapId);
    return e;
  }

  function setAction(s, id, action) {
    const e = s.entities[id];
    if (!e) return false;
    e.currentAction = action || 'idle';
    return true;
  }

  /* ---------------- 地图状态 ---------------- */
  function ensureMap(s, mapId) {
    const id = String(mapId);
    if (!s.maps[id]) s.maps[id] = { id, props: {}, traces: [], visited: null, tod: null };
    return s.maps[id];
  }

  const propKey = (p) => {
    if (typeof p === 'string') return p;
    if (p.id) return p.id;
    return (p.type || p.name || 'obj') + '@' + p.x + ',' + p.y;
  };

  function getPropState(s, mapId, key) {
    const m = s.maps[mapId];
    return (m && m.props[propKey(key)]) || null;
  }

  /* 合并式写入；id 缺省时按 type@x,y 归一，保证重进地图还能对上 */
  function setPropState(s, mapId, key, patch) {
    const m = ensureMap(s, mapId);
    const k = propKey(key);
    m.props[k] = Object.assign({}, m.props[k] || {}, patch || {});
    return m.props[k];
  }

  /* 幂等：已经搜过就返回 false，调用方不能再发一次奖励 */
  function markSearched(s, mapId, key, by) {
    const k = propKey(key);
    const st = getPropState(s, mapId, k);
    if (st && st.searched) return false;
    setPropState(s, mapId, k, { searched: true, searchedBy: by || null });
    return true;
  }

  /* 幂等：已经拿走就返回 false */
  function markLooted(s, mapId, key, itemId) {
    const k = propKey(key);
    const st = getPropState(s, mapId, k);
    if (st && st.looted) return false;
    setPropState(s, mapId, k, { looted: true, item: itemId || null });
    return true;
  }

  function isSearched(s, mapId, key) {
    const st = getPropState(s, mapId, key);
    return !!(st && st.searched);
  }
  function isLooted(s, mapId, key) {
    const st = getPropState(s, mapId, key);
    return !!(st && st.looted);
  }

  /* 痕迹（剧情证据）：只允许由剧本/主持人写入，且同一 id 不重复 */
  function addTrace(s, mapId, trace) {
    const m = ensureMap(s, mapId);
    if (!trace || !Number.isInteger(trace.x) || !Number.isInteger(trace.y)) return null;
    const id = trace.id || ('t' + (m.traces.length + 1));
    if (m.traces.some(t => t.id === id)) return null;
    m.traces.push({ id, x: trace.x, y: trace.y, kind: trace.kind || 'print', by: trace.by || null });
    return id;
  }

  function removeTrace(s, mapId, id) {
    const m = s.maps[mapId];
    if (!m) return false;
    const n = m.traces.length;
    m.traces = m.traces.filter(t => t.id !== id);
    return m.traces.length !== n;
  }

  /* 世界时间只能由剧情推进；普通移动不推进 */
  function advanceClock(s, minutes) {
    const n = Math.max(0, Math.round(minutes || 0));
    if (!n) return s.worldTime;
    s.worldTime = (s.worldTime + n) % 1440;
    s.clockAdvanced += n;
    return s.worldTime;
  }

  /* ---------------- 存档 ---------------- */
  function serialize(s) {
    const maps = {};
    for (const id in s.maps) {
      const m = s.maps[id];
      maps[id] = {
        id: m.id,
        props: JSON.parse(JSON.stringify(m.props)),
        traces: JSON.parse(JSON.stringify(m.traces)),
        tod: m.tod,
      };
    }
    return {
      version: s.version, seed: s.seed, era: s.era, region: s.region, season: s.season,
      weather: s.weather, worldTime: s.worldTime, economy: s.economy, industry: s.industry,
      electricity: s.electricity, scriptId: s.scriptId,
      actorId: s.actorId, activeMap: s.activeMap,
      entities: JSON.parse(JSON.stringify(s.entities)),
      maps,
    };
  }

  function restore(data) {
    if (!data || !data.entities) throw Error('存档缺少实体表');
    const s = createSession(data);
    s.actorId = data.actorId || null;
    s.activeMap = data.activeMap || null;
    for (const id in data.entities) {
      const e = data.entities[id];
      s.entities[id] = normalize(e);
      // 保留运行时字段（target 等）
      if (e.target) s.entities[id].target = e.target;
    }
    for (const id in data.maps || {}) {
      const m = data.maps[id];
      s.maps[id] = {
        id, props: JSON.parse(JSON.stringify(m.props || {})),
        traces: JSON.parse(JSON.stringify(m.traces || [])), visited: null, tod: m.tod || null,
      };
    }
    return s;
  }

  return {
    createSession, addEntity, removeEntity, getEntity, entitiesOn, ownEntity,
    moveEntity, setTarget, switchMap, setAction,
    ensureMap, getPropState, setPropState, markSearched, markLooted, isSearched, isLooted,
    addTrace, removeTrace, advanceClock, serialize, restore, propKey,
  };
});
