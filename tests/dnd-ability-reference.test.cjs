const test=require('node:test'),a=require('node:assert/strict'),R=require('../src/dnd/ability-reference'),models=require('../src/dnd/monster-stats'),npcs=require('../src/narrative/npc-catalog');
test('规则目录覆盖18项技能、12个职业完整原文、319个SRD法术和48个怪物／人物条目',()=>{
 const c=R.catalog;a.equal(c.entries.filter(e=>e.group==='技能').length,18);a.equal(Object.keys(c.classes).length,12);a.equal(c.entries.filter(e=>e.group==='法术').length,319);a.deepEqual(c.missingSpellNames,[]);a.equal(Object.keys(c.monsters).length,48);
 for(const [id,m] of Object.entries(models)){a(c.monsters[id].text.includes('Armor Class '+m.ac));a(c.monsters[id].text.includes('Hit Points '+m.hp)||id==='dnd-cult-fanatic');}
 a(c.classes.monk.text.includes('Quivering Palm'));a(c.classes.warlock.text.includes('Eldritch Invocations'));a(c.entries.some(e=>e.name==='Wish'));a(c.entries.some(e=>e.name==='Wing Attack (Costs 2 Actions)'||e.name==='Wing Attack'));
});
test('特效只能引用实际SRD目录，未经主持人确认、跨体系或错用他人怪物能力均拒绝',()=>{
 const state={system:'dnd',chars:[]},stage={elements:[{id:'dragon',modelKey:'dnd-young-red-dragon',visible:true},{id:'wizard',modelKey:'hero-wizard-male',visible:true}]};
 const e=R.catalog.entries.find(e=>e.modelKey==='dnd-young-red-dragon'&&e.name==='Fire Breath');
 a.equal(R.authorize(state,stage,{abilityId:e.id,source:'dragon',confirmedAbility:true}).name,'火焰吐息 / Fire Breath');a.throws(()=>R.authorize(state,stage,{abilityId:e.id,source:'wizard',confirmedAbility:true}),/没有/);a.throws(()=>R.authorize(state,stage,{abilityId:'invented',source:'dragon',confirmedAbility:true}),/确认/);a.throws(()=>R.authorize({...state,system:'coc'},stage,{abilityId:e.id,source:'dragon',confirmedAbility:true}),/DND/);
});
test('NPC造型使用官方人物模板，商人不因造型获得额外职业能力',()=>{a.equal(Object.keys(npcs).length,16);a.equal(npcs['dnd-npc-merchant-male'].statKey,'dnd-commoner');a.equal(npcs['dnd-npc-guard-female'].statKey,'dnd-guard');a(Object.values(npcs).every(n=>n.faction==='neutral'&&models[n.statKey]));});

test('职业索引按官方标题提取，排除表格残片和跨页错配',()=>{const c=require('../src/dnd/ability-catalog'),barb=c.entries.filter(e=>e.classKey==='barbarian');a(barb.some(e=>e.name==='Primal Champion'));a(!barb.some(e=>e.name==='Champion'||e.name==='Improvement'));a.equal(c.classes.warlock.endPage,51);a.equal(c.classes.wizard.startPage,52);a(c.entries.some(e=>e.classKey==='bard'&&e.name==='Jack of All Trades'));a(!c.entries.some(e=>e.classKey==='wizard'&&e.name==='Hurl Through Hell'));});
test('玩家法术卡只展示操作数据，保留范围、专注与时间',()=>{
 const hints=name=>R.spellHints(R.uiEntries().find(e=>e.name===name));
 a.equal(hints('Fireball'),'1 动作 · 距离 150 尺 · 瞬间');
 a.equal(hints('Burning Hands'),'1 动作 · 自身 · 15 尺锥形 · 瞬间');
 a.equal(hints('Detect Magic'),'1 动作 · 距离 自身 · 专注 最长 10 分钟');
 a.equal(R.spellHints({text:'不含参数的正文'}),'');
});
