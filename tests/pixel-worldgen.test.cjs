/* 场景生成的边界与复现性：
   1000 个种子 × 全部程序化场景，检查建筑轮廓/屋檐/门窗/家具/楼梯/门前可站区是否越界。 */
const assert = require('node:assert/strict');
global.PX = require('../pixel-engine/pixel.js');
const S = require('../pixel-engine/scenes.js');

const ids = Object.keys(S.BUILDERS);
assert.ok(ids.length >= 9, '程序化场景数量异常');

let checked = 0;
const bad = [];
for (let i = 0; i < 1000; i++) {
  const seed = 'SEED-' + i;
  for (const id of ids) {
    const m = S.build(id, seed);
    const problems = S.validateMap(m, id);
    checked++;
    if (problems.length) bad.push({ id, seed, problems: problems.slice(0, 4) });
  }
}
assert.deepEqual(bad.slice(0, 3), [], '存在越界/不可用的场景');
assert.equal(bad.length, 0, bad.length + ' 张地图有问题');

/* 工具棚必须真的放得下，且每张图都有一间 */
for (let i = 0; i < 60; i++) {
  const m = S.build('forestHouse', 'SHED-' + i);
  const shed = m.props.filter(p => p.type === 'workbench');
  assert.equal(shed.length, 1, '工具棚丢失 seed=' + i);
  assert.ok(shed[0].x >= 0 && shed[0].y >= 0, '工具棚坐标为负');
  assert.ok(shed[0].x + 6 <= m.w && shed[0].y + 5 <= m.h, '工具棚越界');
}

/* 同一种子必须完全复现；不同种子必须真的不同 */
const sig = m => {
  let h = 2166136261;
  const mix = n => { h ^= n & 0xff; h = Math.imul(h, 16777619); };
  for (let i = 0; i < m.ground.length; i++) mix(m.ground[i]);
  for (let i = 0; i < m.wall.length; i++) mix(m.wall[i] * 7 + m.wallMat[i]);
  for (const p of m.props) { mix(p.x); mix(p.y); mix(p.type.length); }
  return (h >>> 0).toString(16);
};
for (const id of ids) {
  const a = sig(S.build(id, 'REPRO-1'));
  const b = sig(S.build(id, 'REPRO-1'));
  assert.equal(a, b, id + ' 同种子不复现');
}
const shapes = new Set();
for (let i = 0; i < 40; i++) shapes.add(sig(S.build('forestHouse', 'VAR-' + i)));
assert.ok(shapes.size >= 30, '住宅轮廓变化过少：' + shapes.size);

console.log('worldgen bounds', checked, 'maps /', ids.length, 'scenes / 1000 seeds passed');
