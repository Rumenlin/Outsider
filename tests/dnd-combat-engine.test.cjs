const test=require('node:test'),a=require('node:assert/strict'),D=require('../src/dnd/combat-engine');
function setup(kind='dnd-young-red-dragon'){
 const state={system:'dnd',chars:[{id:'hero',system:'dnd',name:'战士',dex:14,str:16,con:14,wis:12,int:10,cha:10,hp:120,hpMax:120,ac:16}],messages:[],map:{size:30,bg:{src:'assets/maps/town-square.svg'},tokens:[{id:'dragon',kind:'npc',templateId:kind,name:'红龙',hp:178,hpMax:178,x:3,y:3},{id:'pc',kind:'pc',cid:'hero',x:5,y:3}],combat:{on:false}}};
 let ledger=D.base(),seq=0;
 const go=(action,extra={},roll=n=>Math.min(10,n),role='gm')=>{const body={action,operationId:'test_action_'+(++seq),sceneSrc:state.map.bg.src,revision:ledger.revision,...extra};const out=D.act(state,ledger,body,role,roll);Object.assign(state,out.state);ledger=out.ledger;return {...out,body};};
 const start=()=>{go('start');while(ledger.order[ledger.index]!=='dragon')go('next');};
 return {state,go,start,get ledger(){return ledger}};
}
test('攻击按SRD命中、自然1/20、暴击只翻倍伤害骰，多重攻击只占一个动作',()=>{
 const s=setup();s.start();const out=s.go('attack',{actorId:'dragon',attackId:'multiattack',targets:['pc','pc','pc']},n=>n===20?20:1);
 a.equal(out.event.results.length,3);a(out.event.results.every(r=>r.attack.critical));
 a.deepEqual(out.event.results[0].components.map(c=>[c.rolls.length,c.modifier]),[[4,6],[2,0]]);
 a.equal(s.state.chars[0].hp,120-(4+6+2)-(4+6)-(4+6));
 a.throws(()=>s.go('attack',{actorId:'dragon',attackId:'bite',targets:['pc']}),/动作已使用/);
 const f=setup();f.start();const miss=f.go('attack',{actorId:'dragon',attackId:'bite',targets:['pc']},()=>1);a.equal(miss.event.results[0].attack.hit,false);a.equal(f.state.chars[0].hp,120);
});
test('重复请求不重新掷骰或扣血；过期、越权与超距请求先拒绝',()=>{
 const s=setup();s.start();const out=s.go('attack',{actorId:'dragon',attackId:'bite',targets:['pc']});let rolled=0;
 const again=D.act(s.state,s.ledger,out.body,'gm',()=>{rolled++;return 1});a(again.duplicate);a.equal(rolled,0);
 a.throws(()=>D.act(s.state,s.ledger,{...out.body,operationId:'another_action'},'gm',()=>{rolled++;return 1}),/状态已更新/);
 a.throws(()=>s.go('attack',{actorId:'dragon',attackId:'bite',targets:['pc']},()=>1,'player'),/主持人/);
 const far=setup();far.start();far.state.map.tokens[1].x=20;
 a.throws(()=>far.go('attack',{actorId:'dragon',attackId:'bite',targets:['pc']},()=>{rolled++;return 1}),/距离/);a.equal(rolled,0);
});
test('吐息一组伤害骰，逐目标豁免；成功减半后处理抗性，免疫为零',()=>{
 const s=setup();s.state.chars.push({...s.state.chars[0],id:'other',name:'法师'});s.state.map.tokens.push({id:'pc2',kind:'pc',cid:'other',x:6,y:4});s.start();
 s.go('configure',{targetId:'pc',defense:{resist:['fire']}});s.go('configure',{targetId:'pc2',defense:{immune:['fire']}});
 const out=s.go('breath',{actorId:'dragon',attackId:'fire-breath',aim:{x:9,y:4}},n=>n===20?20:1);
 a.equal(out.event.components[0].rolls.length,16);a.equal(out.event.results.length,2);a(out.event.results.every(r=>r.save.success));
 a.equal(out.event.results.find(r=>r.targetId==='pc').damage.total,4);a.equal(out.event.results.find(r=>r.targetId==='pc2').damage.total,0);
 a.equal(s.ledger.creatures.dragon.cooldowns['fire-breath'],false);
});
test('吐息充能仅在怪物下一次回合开始掷一次，豁免自然1/20按总值判断',()=>{
 const s=setup();s.start();s.go('breath',{actorId:'dragon',attackId:'fire-breath',aim:{x:9,y:4}},()=>1);
 let rolls=0;s.go('next',{},n=>{rolls++;return 1});a.equal(rolls,0);
 s.go('next',{},n=>{rolls++;return 6});a.equal(rolls,1);a.equal(s.ledger.creatures.dragon.cooldowns['fire-breath'],true);
 const h=setup();h.start();h.state.chars[0].dex=40;const out=h.go('breath',{actorId:'dragon',attackId:'fire-breath',aim:{x:9,y:4}},()=>1);a.equal(out.event.results[0].save.success,false);a.equal(out.event.results[0].save.total,16);
});
test('濒死伤害、近距离昏迷暴击与即死阈值遵循SRD',()=>{
 const s=setup();s.state.chars[0].hp=0;s.start();const out=s.go('attack',{actorId:'dragon',attackId:'claw',targets:['pc']},n=>Math.min(n,10));
 a(out.event.results[0].attack.critical);a.equal(s.state.chars[0].deathSaves.failures,2);
 const k=setup();k.state.chars[0].hp=1;k.state.chars[0].hpMax=10;k.start();k.go('attack',{actorId:'dragon',attackId:'claw',targets:['pc']},n=>Math.min(n,10));a(k.state.chars[0].deathSaves.dead);
});
test('移动按速度消耗、禁止穿墙/重叠、落点变化拒绝；结束战斗可自由移动',()=>{
 const s=setup();s.start();s.go('move',{actorId:'dragon',x:3,y:5});a.equal(s.ledger.creatures.dragon.moved,10);
 a.throws(()=>s.go('move',{actorId:'dragon',x:5,y:3}),/空间阻挡/);
 a.throws(()=>s.go('move',{actorId:'dragon',x:3,y:20}),/移动速度/);
 a.throws(()=>s.go('move',{actorId:'dragon',x:3,y:6,expected:[{id:'dragon',x:3,y:3,templateId:'dnd-young-red-dragon'}]}),/落点已变化/);
 s.go('end');s.go('move',{actorId:'dragon',x:3,y:20});a.equal(s.state.map.tokens[0].y,20);
});
test('旧客户端不能覆盖自动结算HP、怪物位置或战斗顺序；玩家视图不暴露隐藏模型',()=>{
 const s=setup();s.start();s.go('attack',{actorId:'dragon',attackId:'bite',targets:['pc']});const next=structuredClone(s.state);next.chars[0].hp=120;next.map.tokens[0].x=29;next.map.combat.cur='pc';
 D.protect(s.state,next,s.ledger,0);a.equal(next.chars[0].hp,s.state.chars[0].hp);a.equal(next.map.tokens[0].x,3);a.equal(next.map.combat.cur,'dragon');
 const view=D.view(s.ledger,['pc'],false);a.equal(view.lastEvent,undefined);a.equal(view.defenses,undefined);a(!JSON.stringify(view).includes('dnd-young-red-dragon'));
});
test('体型决定占格，巨型不能挤进狭道或跨越身体内部的墙',()=>{
 const s=setup('dnd-adult-red-dragon'),t=s.state.map.tokens[0];s.state.map.tokens=[t];
 a.equal(D.footprint(t).n,3);a.equal(D.footprint({size:'small',x:0,y:0}).n,1);a.equal(D.footprint({size:'gargantuan',x:0,y:0}).n,4);
 const narrow={walkable:Array.from({length:10},(_,x)=>x+',3')};
 a.throws(()=>D.walkRoute(s.state,t,{x:7,y:3},s.ledger,narrow),/体型空间阻挡/);
 a.throws(()=>D.walkRoute(s.state,t,{x:3,y:3},s.ledger,{wallEdges:['v:4:3']}),/阻挡/);
});
test('同一回合允许移动、一个动作、再移动；攻击后不能再吐息',()=>{
 const s=setup();s.start();s.go('move',{actorId:'dragon',x:3,y:4});
 s.go('attack',{actorId:'dragon',attackId:'multiattack',targets:['pc','pc','pc']},()=>1);
 s.go('move',{actorId:'dragon',x:3,y:5});a.equal(s.ledger.creatures.dragon.moved,10);
 a.throws(()=>s.go('breath',{actorId:'dragon',attackId:'fire-breath',aim:{x:9,y:4}}),/动作已使用/);
});
test('疾走消耗动作并增加移动距离；分次多重攻击可以穿插移动且不会增加攻击次数',()=>{
 const s=setup();s.start();s.go('dash',{actorId:'dragon'});s.go('move',{actorId:'dragon',x:3,y:16});a.equal(s.ledger.creatures.dragon.moved,65);a.throws(()=>s.go('attack',{actorId:'dragon',attackId:'bite',targets:['pc']}),/动作已使用/);
 const k=setup();k.start();const extra={actorId:'dragon',attackId:'multiattack',oneStrike:true,targets:['pc']};
 k.go('attack',extra,()=>1);a.equal(k.ledger.creatures.dragon.multi.next,1);k.go('move',{actorId:'dragon',x:3,y:4});k.go('attack',extra,()=>1);k.go('move',{actorId:'dragon',x:3,y:3});k.go('attack',extra,()=>1);a.equal(k.ledger.creatures.dragon.multi,undefined);a.throws(()=>k.go('attack',extra),/动作已使用/);
});
test('闪避持续到自己下次回合开始，敏捷豁免的掩护与束缚分别处理',()=>{
 const s=setup();s.start();s.go('dodge',{actorId:'dragon'});a.equal(s.ledger.creatures.dragon.dodge,true);
 s.go('next');a.equal(s.ledger.creatures.dragon.dodge,true);s.go('next');a.equal(s.ledger.creatures.dragon.dodge,undefined);
 s.go('configure',{targetId:'pc',defense:{cover:2}});s.go('condition',{targetId:'pc',condition:'restrained'});
 let i=0;const out=s.go('breath',{actorId:'dragon',attackId:'fire-breath',aim:{x:9,y:4}},n=>n===20?[20,1][i++]:1);
 const save=out.event.results[0].save;a.deepEqual(save.rolls,[20,1]);a.equal(save.bonus,4);a.equal(save.success,false);
});
test('巨蜘蛛只在毒素打到零HP时稳定并麻痹；失败豁免但存活不会麻痹',()=>{
 const s=setup('dnd-giant-spider');s.start();s.go('attack',{actorId:'dragon',attackId:'bite',targets:['pc']},n=>n===20?12:1);
 a(!D.status(s.ledger,s.state,s.state.map.tokens[1]).includes('paralyzed'));
 const k=setup('dnd-giant-spider');k.state.chars[0].hp=15;k.start();k.go('attack',{actorId:'dragon',attackId:'bite',targets:['pc']},n=>n===20?12:n);
 a.equal(k.state.chars[0].hp,0);a.equal(k.state.chars[0].deathSaves.stable,true);a(D.status(k.ledger,k.state,k.state.map.tokens[1]).includes('paralyzed'));
});
