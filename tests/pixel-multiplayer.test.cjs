/* 多人分头行动、切图返回状态保留、物件状态保存
   —— 直接测世界状态层，不依赖浏览器。 */
const assert = require('node:assert/strict');
const S = require('../pixel-engine/session.js');

const world = { seed: 'COC-1926-TEST', era: '1926', region: 'essex', worldTime: 9 * 60 };
const s = S.createSession(world);
s.actorId = 'player_01';

for (const e of [
  { entityId: 'player_01', ownerId: 'u1', mapId: 'forest-house', x: 10, y: 10, kind: 'pc' },
  { entityId: 'player_02', ownerId: 'u2', mapId: 'forest-house', x: 12, y: 10, kind: 'pc' },
  { entityId: 'player_03', ownerId: 'u3', mapId: 'forest', x: 40, y: 40, kind: 'pc' },
  { entityId: 'npc_housekeeper', mapId: 'forest-house', x: 8, y: 12, kind: 'npc' },
]) S.addEntity(s, e);

/* ---- 1. 分头行动：三个人在三张图，互不影响 ---- */
assert.equal(S.entitiesOn(s, 'forest-house').length, 3);
assert.equal(S.entitiesOn(s, 'forest').length, 1);
assert.equal(S.entitiesOn(s, 'basement').length, 0);

/* ---- 2. A 进地下室：B 留在住宅、C 留在森林、NPC 不动 ---- */
S.switchMap(s, 'player_01', 'basement', { x: 2, y: 11 });
assert.equal(S.getEntity(s, 'player_01').mapId, 'basement');
assert.deepEqual(
  [S.getEntity(s, 'player_02').mapId, S.getEntity(s, 'player_02').x, S.getEntity(s, 'player_02').y],
  ['forest-house', 12, 10]);
assert.equal(S.getEntity(s, 'player_03').mapId, 'forest');
assert.deepEqual([S.getEntity(s, 'npc_housekeeper').x, S.getEntity(s, 'npc_housekeeper').y], [8, 12]);

/* ---- 3. 已开启的门、已搜过的容器、已拿走的物品，来回一趟都保持 ---- */
S.setPropState(s, 'forest-house', 'forest-house:14,9', { open: true });
S.markSearched(s, 'forest-house', 'forest-house:6,6', 'player_01');
S.markLooted(s, 'forest-house', 'forest-house:6,6', 'revolver');

S.switchMap(s, 'player_01', 'forest-house', { x: 10, y: 11 });
assert.equal(S.getPropState(s, 'forest-house', 'forest-house:14,9').open, true);
assert.equal(S.isSearched(s, 'forest-house', 'forest-house:6,6'), true);
assert.equal(S.isLooted(s, 'forest-house', 'forest-house:6,6'), true);

/* ---- 4. 每个实体字段齐全 ---- */
for (const e of Object.values(s.entities)) {
  for (const k of ['entityId', 'ownerId', 'mapId', 'x', 'y', 'direction', 'currentAction', 'visibility']) {
    assert.ok(k in e, e.entityId + ' 缺少 ' + k);
  }
}

/* ---- 5. 存档往返：位置、门、容器、痕迹全部还原 ---- */
S.addTrace(s, 'forest-house', { x: 3, y: 4, kind: 'blood' });
const snap = S.serialize(s);
const r = S.restore(JSON.parse(JSON.stringify(snap)));
assert.equal(S.getEntity(r, 'player_01').mapId, 'forest-house');
assert.equal(S.getEntity(r, 'player_02').x, 12);
assert.equal(S.getEntity(r, 'player_03').mapId, 'forest');
assert.equal(S.getPropState(r, 'forest-house', 'forest-house:14,9').open, true);
assert.equal(S.isLooted(r, 'forest-house', 'forest-house:6,6'), true);
assert.equal(r.maps['forest-house'].traces.length, 1);
assert.equal(r.era, '1926');
assert.equal(r.seed, 'COC-1926-TEST');

/* ---- 6. 普通移动不推进世界时间；只有剧情推进 ---- */
const t0 = S.getEntity(r, 'player_01').mapId;
S.moveEntity(r, 'player_01', 9, 11);
assert.equal(r.worldTime, 9 * 60);
assert.equal(S.getEntity(r, 'player_01').mapId, t0);
S.advanceClock(r, 30);
assert.equal(r.worldTime, 9 * 60 + 30);

/* ---- 7. 重复实体、缺字段必须报错，而不是悄悄生成 ---- */
assert.throws(() => S.addEntity(s, { entityId: 'player_01', mapId: 'forest-house', x: 1, y: 1 }), /重复/);
assert.throws(() => S.addEntity(s, { entityId: 'x', x: 1, y: 1 }), /mapId/);
assert.throws(() => S.switchMap(s, 'nobody', 'forest'), /未知实体/);

console.log('pixel multiplayer / state persistence passed');
