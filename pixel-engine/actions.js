/* 行动通道：像素层只负责「发起结构化请求」和「播放结算结果」。
   严禁在这里掷骰、判距离、判权限、判冲突、发物品——这些属于原有调查系统
   （exploration.js / rules-engine.js / 服务器 field.js）。

   请求格式固定：
     { action:'search', actorId:'player_01', mapId:'forest_house', targetId:'desk_01', x, y, at }
   结算结果只接受宿主返回的 changes，像素层不自行补配音效之外的任何事实。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PXActions = factory();
})(typeof self === 'undefined' ? globalThis : self, function () {
  'use strict';

  const ACTIONS = ['search', 'inspect', 'open', 'close', 'travel', 'talk', 'use'];
  const INFLIGHT = new Set();

  function buildRequest(action, actor, mapId, target, extra) {
    if (ACTIONS.indexOf(action) < 0) throw Error('未知行动：' + action);
    if (!actor || !actor.entityId) throw Error('缺少行动者');
    const req = {
      action,
      actorId: actor.entityId,
      ownerId: actor.ownerId || null,
      mapId: String(mapId),
      x: actor.x, y: actor.y,
      at: Date.now(),
    };
    if (target) {
      req.targetId = target.id || (target.type + '@' + target.x + ',' + target.y);
      req.targetX = target.x; req.targetY = target.y;
      req.targetType = target.type || null;
      req.targetName = target.name || null;
    }
    if (extra) Object.assign(req, extra);
    return req;
  }

  /* 只做「本客户端是否有权替这个角色行动」这一层防护；
     距离、行动顺序、技能、奖励骰、物品归属全部交给宿主。 */
  function canActAs(session, actorId, mapId) {
    if (!session) return { ok: false, reason: 'no-session' };
    const e = session.entities[actorId];
    if (!e) return { ok: false, reason: 'unknown-actor' };
    if (e.mapId !== mapId) return { ok: false, reason: 'actor-elsewhere' };
    if (e.currentAction === 'busy') return { ok: false, reason: 'busy' };
    if (session.actorId && e.ownerId && session.actorId !== e.entityId) {
      // session.actorId 是本机操控的角色；不允许代其他玩家行动
      const mine = session.entities[session.actorId];
      if (mine && mine.ownerId && mine.ownerId !== e.ownerId) return { ok: false, reason: 'not-owner' };
    }
    return { ok: true };
  }

  function createGateway(host, opts) {
    const o = opts || {};
    const H = host || null;
    return {
      mode: o.demo ? 'demo' : (H && typeof H.send === 'function' ? 'host' : 'unbound'),
      demo: !!o.demo,
      host: H,
      /* 返回 { ok, status, message, result }；status: done | rejected | offline | demo | pending */
      async send(session, action, target, extra) {
        const actor = session && session.entities[session.actorId];
        if (!actor) return { ok: false, status: 'offline', message: '没有受控角色。' };
        if (extra?.actorId != null && extra.actorId !== actor.entityId)
          return { ok:false, status:'rejected', message:'角色已切换，请重新选择行动。' };
        const guard = canActAs(session, actor.entityId, actor.mapId);
        if (!guard.ok) return { ok: false, status: 'rejected', message: '这个行动不属于你。' };
        const req = buildRequest(action, actor, actor.mapId, target, extra);
        const key = req.actorId + '|' + req.mapId + '|' + req.action + '|' + (req.targetId || '');
        if (INFLIGHT.has(key)) return { ok: false, status: 'pending', message: '上一条行动还在结算。' };
        if (!H) {
          return { ok: false, status: 'offline', message: '未连接调查系统，本次点击没有结算。' };
        }
        INFLIGHT.add(key);
        try {
          const res = await H.send(req);
          return res || { ok: false, status: 'rejected', message: '调查系统没有返回结果。' };
        } catch (e) {
          return { ok: false, status: 'rejected', message: String(e && e.message || e) };
        } finally {
          INFLIGHT.delete(key);
        }
      },
      reset() { INFLIGHT.clear(); },
    };
  }

  /* 把宿主返回的 changes 落到会话上。只认白名单字段，避免宿主意外改写世界参数。 */
  function applyResult(session, mapId, result) {
    if (!session || !result || !result.ok || !result.changes) return [];
    const c = result.changes;
    const applied = [];
    for (const obj of c.objects || []) {
      if (!obj || !obj.targetId) continue;
      session.maps[mapId] = session.maps[mapId] || { id: mapId, props: {}, traces: [], visited: null, tod: null };
      session.maps[mapId].props[obj.targetId] = Object.assign(
        {}, session.maps[mapId].props[obj.targetId] || {}, obj.patch || {});
      applied.push(obj.targetId);
    }
    for (const t of c.traces || []) {
      if (!t || !Number.isInteger(t.x) || !Number.isInteger(t.y)) continue;
      const m = session.maps[mapId];
      const id = t.id || ('t' + (m.traces.length + 1));
      if (m.traces.some(x => x.id === id)) continue;
      m.traces.push({ id, x: t.x, y: t.y, kind: t.kind || 'print', by: t.by || null });
      applied.push('trace:' + id);
    }
    return applied;
  }

  return { ACTIONS, buildRequest, canActAs, createGateway, applyResult };
});
