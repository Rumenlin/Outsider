const test=require('node:test'),a=require('node:assert/strict'),C=require('../rules/dnd-reference-atlas.json'),R=require('../src/narrative/reference-atlas');
test('新版图册来自官方336个数据块，包含40个经典龙年龄条目与26NPC模板',()=>{
 a.equal(C.entries.length,336);a.equal(new Set(C.entries.map(e=>e.id)).size,336);a.equal(R.dragons(C).length,40);a.equal(R.select(C,'NPC模板').length,26);a.equal(C.classes.length,12);
 for(const e of C.entries){a.equal(e.source,'SRD 5.2.1');a.equal(Object.keys(e.abilities).length,6,e.name);a(e.ac!==null&&e.hp!==null,e.name);a(e.page>=1&&e.page<=364,e.name);a(e.raw.includes(e.name));}
 const dragon=C.entries.find(e=>e.name==='Ancient Blue Dragon');a.equal(dragon.ac,22);a.equal(dragon.hp,481);a.equal(dragon.abilities.con.score,27);a.equal(dragon.page,267);a.match(dragon.sections.Actions,/DC 23/);
 const wolf=C.entries.find(e=>e.name==='Wolf');a.equal(wolf.ac,12);a.equal(wolf.hp,11);a.match(wolf.sections.Actions,/Prone/);
});
test('图册保留召唤生物的动态属性，不伪造职业固定HP；搜索按版本与类别工作',()=>{
 const steed=C.entries.find(e=>e.name==='Otherworldly Steed');a.match(steed.ac,/per spell level/);a.match(steed.hp,/per spell level/);
 a.equal(R.select(C,'龙','成年').length,10);a.equal(R.select(C,'龙','古').length,10);a.equal(R.select(C,'龙','雏龙').length,10);
 const wizard=C.classes.find(e=>e.key==='wizard');a.equal(wizard.hitDie,'D6');a.match(wizard.core,/Intelligence and Wisdom/);a.equal(wizard.hp,undefined);
});
