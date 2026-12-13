/* 演示数据（仅开发/试玩）
   固定四名调查员、两名 NPC、一只食尸鬼，只允许在明确打开演示模式时出现：
     · URL 带 ?demo=1
     · 或 window.PX_DEMO === true
     · 或 localStorage['px.demo'] === '1'
   正式运行：不加载本文件的任何角色、不生成任何怪物、不随机年代、不随机跳场景。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PXDemo = factory();
})(typeof self === 'undefined' ? globalThis : self, function () {
  'use strict';

  const ROSTER = [
    { id: 'p1', label: '艾略特', role: '私家侦探', outfit: 'detective_m', x: 22, y: 27, mine: true, lantern: true },
    { id: 'p2', label: '霍尔', role: '警探', outfit: 'police_m', x: 16, y: 17, lantern: true },
    { id: 'p3', label: '维拉', role: '医生', outfit: 'doctor_f', x: 24, y: 13, lantern: true },
    { id: 'p4', label: '塞缪尔', role: '教授', outfit: 'professor_m', x: 36, y: 17, lantern: true },
    { id: 'n1', label: '守林人', role: 'NPC', outfit: 'farmer_f', x: 30, y: 27, npc: true },
    { id: 'n2', label: '女仆', role: 'NPC', outfit: 'nurse_f', x: 22, y: 20, npc: true },
    { id: 'm1', label: '食尸鬼', role: '怪物', kind: 'ghoul', x: 9, y: 15, monster: true },
  ];

  const SCENES = ['forestHouse', 'basement', 'forest', 'cabin', 'cemetery', 'tomb', 'crypt', 'caretaker', 'toolshed'];

  function enabled() {
    try {
      if (typeof location !== 'undefined' && /[?&]demo=1\b/.test(location.search)) return true;
    } catch (e) { /* 非浏览器环境 */ }
    if (typeof globalThis !== 'undefined' && globalThis.PX_DEMO === true) return true;
    try {
      if (typeof localStorage !== 'undefined' && localStorage.getItem('px.demo') === '1') return true;
    } catch (e) { /* 隐私模式 */ }
    return false;
  }

  /* 演示模式的“调查系统”替身：只回显地图数据里已有的提示，
     不掷骰、不发物、不写线索，并明确标注这是演示。 */
  function demoHost() {
    const searched = new Set();
    return {
      send(req) {
        const name = req.targetName || '目标';
        const id = req.targetId || (req.targetType + '@' + req.targetX + ',' + req.targetY);
        // 演示里允许开合门，方便看状态保存；搜索只回显一次，避免重复刷同一段文字
        if (req.action === 'open' || req.action === 'close') {
          return Promise.resolve({
            ok: true, status: 'demo',
            message: `【演示】你${req.action === 'open' ? '推开' : '关上'}了「${name}」。`,
            changes: { objects: [{ targetId: id, patch: { open: req.action === 'open' } }] },
          });
        }
        if (searched.has(id)) {
          return Promise.resolve({ ok: false, status: 'rejected', message: `【演示】「${name}」已经查过了。` });
        }
        searched.add(id);
        return Promise.resolve({
          ok: true, status: 'demo',
          message: `【演示】你查看了「${name}」。正式模式会交给调查系统判定距离、技能、奖励骰与物品。`,
          changes: { objects: [{ targetId: id, patch: { searched: true } }] },
        });
      },
    };
  }

  return { ROSTER, SCENES, enabled, demoHost };
});
