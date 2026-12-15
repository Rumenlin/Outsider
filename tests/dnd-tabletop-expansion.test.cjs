const test=require('node:test'),a=require('node:assert/strict'),audit=require('../rules/dnd-tabletop-expansion.json'),models=require('../src/dnd/monster-stats'),library=require('../monster-data'),directions=require('../src/narrative/direction-catalog'),fs=require('node:fs');
test('新增八种怪物的HP、AC和体型由官方SRD原文核对，全部有四方向素材',()=>{
 a.equal(audit.length,8);a.equal(library.dnd.length,42);
 for(const entry of audit){const id='dnd-'+entry.index,m=models[id],ui=library.dnd.find(m=>m.id===id);a(m);a(ui);a.equal(m.hp,entry.hp);a.equal(ui.hp,entry.hp);a.equal(m.ac,entry.ac);a.equal(m.size,entry.size.toLowerCase());a(entry.officialExcerpt.includes('Hit Points '+entry.hp));a(entry.officialExcerpt.includes('Armor Class '+entry.ac));a(fs.existsSync(directions[id].directions));a.deepEqual(directions[id].directionOrder,['front','right','back','left']);}
 a.equal(models['dnd-gelatinous-cube'].ac,6);a.equal(models['dnd-black-pudding'].ac,7);
});
