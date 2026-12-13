/* 结构化调查请求：请求形状、权限、未接入不结算、重复搜索与重复领取 */
const assert = require('node:assert/strict');
const S = require('../pixel-engine/session.js');
const A = require('../pixel-engine/actions.js');

const s = S.createSession({ seed: 'X' });
s.actorId = 'player_01';
S.addEntity(s, { entityId: 'player_01', ownerId: 'u1', mapId: 'forest-house', x: 10, y: 10 });
S.addEntity(s, { entityId: 'player_02', ownerId: 'u2', mapId: 'forest-house', x: 14, y: 10 });
const actor = () => s.entities[s.actorId];
const desk = { id: 'forest-house:11,10', type: 'desk', x: 11, y: 10, name: '书桌' };

/* ---- 1. 请求必须带全 actor / map / target，且不含判定结果 ---- */
const req = A.buildRequest('search', actor(), 'forest-house', desk);
assert.equal(req.action, 'search');
assert.equal(req.actorId, 'player_01');
assert.equal(req.mapId, 'forest-house');
assert.equal(req.targetId, 'forest-house:11,10');
assert.equal(req.x, 10); assert.equal(req.y, 10);
assert.ok(!('result' in req) && !('roll' in req) && !('dc' in req), '客户端不得自带判定结果');
assert.throws(() => A.buildRequest('dance', actor(), 'forest-house', desk), /未知行动/);

/* ---- 2. 未接入调查系统：只回 offline，绝不本地编造结果 ---- */
(async () => {
  const gw = A.createGateway(null);
  assert.equal(gw.mode, 'unbound');
  const res = await gw.send(s, 'search', desk);
  assert.equal(res.ok, false);
  assert.equal(res.status, 'offline');
  assert.equal(res.changes, undefined);
  assert.equal(S.isSearched(s, 'forest-house', desk.id), false, '离线不得标记为已搜索');

  /* ---- 3. 替其他玩家行动必须被拦下 ---- */
  s.actorId = 'player_02';
  const gw2 = A.createGateway({ send: async () => ({ ok: true }) });
  const denied = await gw2.send(s, 'search', desk, { actorId: 'player_01' });
  assert.equal(denied.ok, false);
  assert.equal(denied.status, 'rejected');
  s.actorId = 'player_01';

  /* ---- 4. 接入宿主：请求原样送达，结果由宿主给 ---- */
  let seen = null;
  const host = {
    send(r) {
      seen = r;
      return { ok: true, status: 'done', message: '侦查成功，抽屉里有一叠信。', changes: { objects: [{ targetId: r.targetId, patch: { searched: true, open: true } }] } };
    },
  };
  const gw3 = A.createGateway(host);
  assert.equal(gw3.mode, 'host');
  const ok = await gw3.send(s, 'search', desk);
  assert.equal(ok.ok, true);
  assert.equal(seen.action, 'search');
  assert.equal(seen.targetId, desk.id);
  assert.equal(seen.mapId, 'forest-house');
  assert.ok(seen.at > 0);

  A.applyResult(s, 'forest-house', ok);
  assert.equal(S.isSearched(s, 'forest-house', desk.id), true, '宿主确认后才写入已搜索');
  assert.equal(S.getPropState(s, 'forest-house', desk.id).open, true);

  /* ---- 5. 重复搜索：状态层幂等，第二次拿不到奖励 ---- */
  let rewards = 0;
  const host2 = {
    send(r) {
      // 模拟一个没做好幂等的宿主：像素层仍然要挡住重复入账
      const first = S.markLooted(s, r.mapId, r.targetId, '信件');
      if (first) rewards++;
      return { ok: true, status: 'done', message: first ? '拿到信件。' : '已经空了。', changes: {} };
    },
  };
  const gw4 = A.createGateway(host2);
  await gw4.send(s, 'search', desk);
  await gw4.send(s, 'search', desk);
  assert.equal(rewards, 1, '物品不能重复发放');
  assert.equal(S.isLooted(s, 'forest-house', desk.id), true);

  /* ---- 6. 同一条行动在结算中不重复发送 ---- */
  let calls = 0;
  const slow = { send: r => new Promise(res => { calls++; setTimeout(() => res({ ok: true, status: 'done', message: 'ok', changes: {} }), 60); }) };
  const gw5 = A.createGateway(slow);
  const p1 = gw5.send(s, 'search', desk);
  const p2 = await gw5.send(s, 'search', desk);
  assert.equal(p2.status, 'pending');
  await p1;
  assert.equal(calls, 1, '并发重复点击只应送达一次');
  gw5.reset();

  console.log('pixel actions / idempotency passed');
})().catch(e => { console.error(e); process.exitCode = 1; });
