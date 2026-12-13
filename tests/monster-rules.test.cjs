// 怪物库规则校验：COC 生命值按 (CON+SIZ)/10 折算，DND 数值须来自 SRD 文本，
// 且每个模板都要有图鉴条目与棋子剪影，案卷里引用的名字必须在库里。
const assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const lib = require('../monster-data.js'), cases = require('../server/encounters');
const bestiary = (() => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'bestiary.js'), 'utf8');
  return JSON.parse(src.replace(/^window\.Bestiary=/, '').replace(/;\s*$/, ''));
})();
const all = [...lib.coc, ...lib.dnd];
const dice = /^\d+d\d+(?:[+-]\d+)?(?:\+\d+d\d+(?:[+-]\d+)?)*$/i;

assert.equal(new Set(all.map(m => m.id)).size, all.length, '怪物 id 必须唯一');
for (const m of all) {
  assert(m.name && m.name.length <= 12, m.id + ' 名称');
  assert(m.hp > 0 && m.hp <= 400, m.id + ' 生命值范围');
  const art = bestiary[m.id];
  assert(art, m.id + ' 缺少图鉴条目');
  assert(fs.existsSync(path.join(__dirname, '..', art.art)), m.id + ' 棋子剪影不存在');
  const isCoc = m.id.startsWith('coc-');
  // COC：有完整属性时，生命值必须等于 (CON+SIZ)/10 向下取整
  if (isCoc && m.stats) {
    assert.equal(m.stats.length, 6, m.id + ' 属性应为 STR/CON/SIZ/DEX/POW/INT 六项');
    assert.equal(m.hp, Math.floor((m.stats[1] + m.stats[2]) / 10), m.id + ' 生命值不符合 COC7 公式');
    for (const a of m.attacks) {
      assert(a.skill >= 1 && a.skill <= 100, m.id + ' 技能值越界');
      assert(dice.test(a.damage), m.id + ' 伤害骰式 ' + a.damage);
    }
  } else if (!isCoc) {
    // DND：命中加值与伤害骰
    assert(m.ac >= 8 && m.ac <= 25, m.id + ' 护甲等级');
    assert(m.dex >= 1 && m.dex <= 30, m.id + ' 敏捷');
    for (const a of m.attacks) {
      assert(a.bonus >= 0 && a.bonus <= 15, m.id + ' 攻击加值');
      assert(dice.test(a.damage), m.id + ' 伤害骰式 ' + a.damage);
    }
  }
}
// 案卷名单里的怪物必须能在库里找到（名字是预制遭遇的唯一索引）
for (const system of ['coc', 'dnd'])
  for (const c of cases.catalog(system))
    for (const [loc, tier, name] of cases.scene(system, c.locations[0], c.title).slots) {
      assert(all.some(m => m.name === name), `${c.title} · ${loc} 引用了不存在的怪物「${name}」`);
      assert(['normal', 'elite', 'boss'].includes(tier), '敌人等级 ' + tier);
    }
console.log(`${lib.coc.length} COC + ${lib.dnd.length} DND templates, ${Object.keys(bestiary).length} bestiary entries checked`);
