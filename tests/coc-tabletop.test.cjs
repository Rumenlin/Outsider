const test=require('node:test'),a=require('node:assert/strict'),M=require('../src/narrative/stage-model'),L=require('../src/narrative/stage-library'),catalog=require('../src/narrative/stage-catalog'),B=require('../src/shared/session-battle');
test('不同世界拒绝混用模型；DND怪物占格取官方体型而非客户端任填',()=>{
 const command={action:'token',modelKey:'dnd-adult-red-dragon',kind:'monster',label:'红龙',x:25,y:25,size:'tiny',revision:0,operationId:'model_size_01'};
 const d=M.act(M.base('blank'),command,catalog,'gm').stage;a.equal(d.elements[0].size,'huge');
 a.throws(()=>M.act({...M.base('blank'),system:'coc'},command,catalog,'gm'),/有效棋子/);
 a.throws(()=>M.importScene({...d,src:'assets/maps/stage/blank.svg',system:'coc'},catalog,'coc'),/棋子素材/);
 const npcs=L.entries('coc').filter(e=>e.group==='NPC');a.equal(npcs.length,12);a(npcs.every(e=>!e.statKey&&e.modelKey.startsWith('coc-')));
});
test('COC场景NPC战斗要求守密人明确确认数值，按DEX与D100应对，禁止DND模板',()=>{
 const gm={role:'gm',uid:'g'},state={system:'coc',chars:[{id:'p',name:'调查员',system:'coc',dex:50,hp:10,hpMax:10,ownerUid:'p'}],messages:[],map:{bg:{src:'blank'}}};
 const npc={name:'警员',modelKey:'coc-hero-police-male',stageId:'police',score:60,skill:40,dodge:30,build:0,attacks:1,hp:12,confirmed:true};
 const command={action:'battleStart',operationId:'coc_battle_01',sceneSrc:'blank',revision:0,rows:[{cid:'p'},npc]};
 a.throws(()=>B.act(state,null,{...command,rows:[{cid:'p'},{...npc,confirmed:false}]},gm),/确认/);
 a.throws(()=>B.act(state,null,{...command,rows:[{cid:'p'},{...npc,skill:undefined}]},gm),/数值/);
 a.throws(()=>B.act(state,null,{...command,rows:[{cid:'p'},{...npc,modelKey:'dnd-commoner'}]},gm),/模板/);
 let out=B.act(state,null,command,gm);a.equal(out.book.journal.battle.order[0].name,'警员');a.equal(out.book.battleStats[0].hp,12);
 out=B.act(out.state,out.book,{action:'battleStrike',target:1,operationId:'coc_strike_01',sceneSrc:'blank',revision:1},gm);a(out.book.journal.battle.pending);
 a.throws(()=>B.act(out.state,out.book,{action:'battleDefend',mode:'dodge',operationId:'coc_defend_01',sceneSrc:'blank',revision:2},{role:'player',uid:'other'}),/主持人/);
 out=B.act(out.state,out.book,{action:'battleDefend',mode:'dodge',operationId:'coc_defend_01',sceneSrc:'blank',revision:2},{role:'player',uid:'p'});a(!out.book.journal.battle.pending);a(!('ac' in out.book.battleStats[0]));
 const view=B.view(out.book,out.state,'p',false);a(!JSON.stringify(view).includes('hpMax'));
});

test('房间创建后规则体系固定，主持人同步不能把COC房间改成DND',()=>{const R=require('../server/room-service'),base={system:'coc',chars:[],messages:[],map:{tokens:[]}},clean={...base,system:'dnd',chars:[],messages:[]};const out=R.authorizeState({_role:'gm',_uid:'g',_nick:'主持'},{state:base,system:'coc'},clean);a.equal(out.system,'coc');});
