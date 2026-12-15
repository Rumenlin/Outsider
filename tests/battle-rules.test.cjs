const test=require('node:test'),a=require('node:assert/strict');
const r=require('../server/battle-rules'),battle=require('../server/narrative-battle'),n=require('../server/narrative-scenarios');
const gm={role:'gm',uid:'gm'};
function setup(system='coc'){
 const state={system,chars:[{id:'p',ownerUid:'owner',system,name:'艾达',dex:50,str:60,siz:60,con:60,hp:10,hpMax:10}],messages:[],map:{tokens:[]}};
 const room={rev:1,state,narrative:{journal:{status:'open',events:[]}}};
 let seq=0;
 function act(action,extra={},member=gm){
  if(system==='coc'&&extra.rows)extra={...extra,rows:extra.rows.map(row=>row.cid?row:{confirmed:true,skill:25,dodge:25,build:0,attacks:1,...row})};
  const result=n.transact(room,{action,revision:room.rev,operationId:'rules_op_'+(++seq),...extra},member);
  room.narrative=result.scenario;room.state=result.state;room.rev++;
  if(result.inventory)room.inventory=result.inventory;
  return room.narrative.journal.battle;
 }
 return {room,act};
}
test('COC 敏捷来自角色卡，技能破同值，下一轮就绪加值重排，隐藏数值',()=>{
 const {room,act}=setup();
 const start=act('battleStart',{rows:[{cid:'p',score:99,skill:45},{name:'乙',score:50,skill:60},{name:'丙',score:15,ready:true}]});
 a.deepEqual(start.order.map(x=>x.name),['丙','乙','艾达']);
 a(!JSON.stringify(start).includes('skill'));
 act('battleReady',{ready:false});act('battleNext');act('battleNext');
 a.equal(act('battleNext').order[0].name,'乙');
});
test('COC 应对归属、撤回、围攻、战技差值与成功等级',()=>{
 const {act}=setup();
 act('battleStart',{rows:[{cid:'p'},{name:'甲',score:80,build:-2,attacks:3},{name:'乙',score:60,build:1}]});
 a.throws(()=>act('battleStrike',{target:1,maneuver:true}),/体格/);
 a.equal(act('battleStrike',{target:2,maneuver:true}).pending.bonus,-2);
 a.throws(()=>act('battleNext'),/回应/);
 act('battleCancel');
 const player={role:'player',uid:'owner'};
 act('battleStrike',{target:2});
 a.throws(()=>act('battleDefend',{mode:'fight'},{role:'player',uid:'else'}),/主持人/);
 act('battleDefend',{mode:'dodge'},player);
 a.equal(act('battleStrike',{target:2}).pending.bonus,1);
 act('battleDefend',{mode:'fight'},player);
 a.throws(()=>act('battleDefend',{mode:'fight'},player));
 a.equal(r.outcome(2,2,'fight'),'hit');a.equal(r.outcome(2,2,'dodge'),'avoid');
 a.equal(r.outcome(0,0,'fight'),'miss');a.equal(r.outcome(1,2,'fight'),'counter');
});
test('伤害按实际扣除值计算，保护旧状态，重伤、昏迷和死亡',()=>{
 const {act,room}=setup();
 act('battleStart',{rows:[{cid:'p'},{name:'甲',score:30}]});
 act('battleDamage',{target:0,amount:5});
 const c=room.state.chars[0];
 a.equal(c.hp,5);a.equal(c.majorWound,true);a.equal(room.inventory.revision,1);
 const stale=require('../src/narrative/gm-inventory').protectVitals([{id:'p',hp:10}],[c],0,1)[0];
 a.equal(stale.hp,5);a.equal(stale.majorWound,true);
 a.match(r.injury(c,5,false),/濒死/);
 a.equal(r.injury({hpMax:10,hp:10},10,false),'死亡');
 a.equal(r.injury({hpMax:10,hp:10},20,true),'死亡');
});
test('DND 同值追加 d20，附赠动作、移动和反应分别刷新',()=>{
 const {act,room}=setup('dnd'),rolls=[3,3,7,12];
 const sorted=r.sortOrder([{base:14,id:1},{base:14,id:2}],true,()=>rolls.shift());
 a.equal(sorted[0].id,2);
 act('battleStart',{rows:[{cid:'p',total:19},{name:'甲',score:12,total:10}]});
 act('battleSlot',{slot:'action'});act('battleSlot',{slot:'bonus'});
 a.throws(()=>act('battleSlot',{slot:'bonus'}));
 act('battleSlot',{slot:'move',speed:30,distance:20});
 a.throws(()=>act('battleSlot',{slot:'move',speed:60,distance:15}));
 act('battleSlot',{slot:'reaction',target:1});a.throws(()=>act('battleSlot',{slot:'reaction',target:1}));
 act('battleNext');act('battleSlot',{slot:'reaction',target:1});
 act('battleDamage',{amount:10,target:0});act('battleNext');act('battleSave',{target:0});
 a.throws(()=>act('battleSave',{target:0}));
 a.equal(room.inventory.revision,2);
});
test('延迟只改变当轮顺序',()=>{
 const {act}=setup();
 act('battleStart',{rows:[{cid:'p'},{name:'甲',score:60}]});
 a.equal(act('battleDelay',{target:1}).order[0].name,'艾达');
 act('battleNext');a.equal(act('battleNext').order[0].name,'甲');
});
