const test=require('node:test'),a=require('node:assert/strict'),H=require('../src/narrative/stage-hazards'),M=require('../src/narrative/stage-model'),R=require('../src/narrative/stage-routing'),catalog=require('../src/narrative/stage-catalog');
function fixture(kind){let stage={...M.base('assets/maps/stage/blank.svg'),elements:[{id:'pc',cid:'hero',modelKey:'hero-fighter-male',kind:'investigator',label:'战士',size:'medium',visible:true,x:12.5,y:18.75}]};stage=M.act(stage,{action:'hazardAdd',preset:kind,x:22.5,y:18.75,revision:0,operationId:'add_hazard_01'},catalog,'gm').stage;const state={system:'dnd',map:{bg:{src:stage.src},tokens:[]},chars:[{id:'hero',name:'战士',system:'dnd',str:16,dex:14,con:14,hp:40,hpMax:40}],messages:[]};return {stage,state};}
test('沿整段路线发现压力板／坑洞潜在触发，开锁毒针不因经过而触发',()=>{
 const {stage}=fixture('pit'),route=R.route(stage,'pc',R.point(stage,{x:8,y:2}));const hit=H.intercept(stage,stage.elements[0],route);a(hit);a(hit.index<route.path.length-1);a.equal(hit.hazardId,stage.hazards[0].id);a.equal(H.intercept(stage,stage.elements[0],route,hit.hazardId),null);
 const needle=fixture('needle').stage;a.equal(H.intercept(needle,needle.elements[0],route),null);
});
test('喷火陷阱共享伤害骰，按DC13敏捷豁免减半；重复、过期与未确认范围不能重新结算',()=>{
 const {stage,state}=fixture('fire'),b={action:'hazardResolve',target:stage.hazards[0].id,targets:['pc'],confirmedTargets:true,revision:1,operationId:'resolve_fire_01'};let calls=0;const roll=sides=>{calls++;return sides===20?11:5;};
 a.throws(()=>H.resolve(state,stage,{...b,confirmedTargets:false},null,roll),/确认/);a.equal(calls,0);
 const out=H.resolve(state,stage,b,null,roll);a.equal(calls,5);a.equal(out.state.chars[0].hp,30);a.equal(out.results[0].save.total,13);a.equal(out.results[0].damage.total,10);a.equal(out.stage.hazards[0].resolved,true);
 a.equal(H.resolve(out.state,out.stage,b,null,a.fail).duplicate,true);
 a.throws(()=>H.resolve(state,stage,{...b,revision:0},null,a.fail),/更新/);
});
test('毒针伤害不因豁免成功减半，落网即束缚、失败再倒地',()=>{
 let {stage,state}=fixture('needle');const b={action:'hazardResolve',target:stage.hazards[0].id,targets:['pc'],confirmedTargets:true,revision:1,operationId:'resolve_needle_1'};
 const poison=H.resolve(state,stage,b,null,sides=>sides===20?20:5);a.equal(poison.state.chars[0].hp,29);a.equal(poison.results[0].save.success,true);a(!poison.results[0].conditions.includes('poisoned'));
 ({stage,state}=fixture('net'));const net=H.resolve(state,stage,{...b,target:stage.hazards[0].id,operationId:'resolve_net_01'},null,()=>1);a.equal(net.state.chars[0].hp,40);a(net.results[0].conditions.includes('restrained'));a(net.results[0].conditions.includes('prone'));
});
test('坍塌后产生困难地形；COC不使用DND陷阱引擎',()=>{
 const {stage,state}=fixture('roof'),b={action:'hazardResolve',target:stage.hazards[0].id,targets:['pc'],confirmedTargets:true,revision:1,operationId:'resolve_roof_01'};
 const out=H.resolve(state,stage,b,null,()=>1);a(Object.values(out.stage.terrain).includes('rubble'));
 a.throws(()=>H.resolve({...state,system:'coc'},stage,b,null,a.fail),/COC/);
});

test('尖刺坑按明确坑深加穿刺；仅确认涂毒时豁免毒素，成功不减坠落与穿刺',()=>{const {stage,state}=fixture('spiked-pit'),b={action:'hazardResolve',target:stage.hazards[0].id,targets:['pc'],confirmedTargets:true,depth:10,poisonedSpikes:true,revision:1,operationId:'spiked_resolve_1'},out=H.resolve(state,stage,b,null,n=>n===20?20:5);a.equal(out.results[0].damage.total,25);a.equal(out.state.chars[0].hp,15);a.equal(out.results[0].save.dc,13);const plain=H.resolve(state,stage,{...b,poisonedSpikes:false},null,n=>{a.notEqual(n,20);return 5;});a.equal(plain.results[0].damage.total,15);a.equal(plain.results[0].save,null);});
test('锁闭坑结算坠落并记录盖板锁闭，撬开与拆机关仍由主持人确认',()=>{const {stage,state}=fixture('locking-pit'),out=H.resolve(state,stage,{action:'hazardResolve',target:stage.hazards[0].id,targets:['pc'],confirmedTargets:true,depth:20,revision:1,operationId:'locking_resolve_1'},null,()=>5);a.equal(out.results[0].damage.total,10);a.equal(out.stage.hazards[0].lidLocked,true);a(out.stage.hazards[0].effect.includes('DC20'));});
