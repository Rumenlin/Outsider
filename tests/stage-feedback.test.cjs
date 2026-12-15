const test=require('node:test'),assert=require('node:assert/strict');
const {snapshot,change}=require('../src/narrative/stage-feedback');
const unit={id:'hero',cid:'pc',conditions:['poisoned','prone']};
const state={system:'dnd',chars:[{id:'pc',hp:7}],isGM:false};
test('棋子仅按可见的 HP 变化反馈，初次出现及重复渲染不飘字',()=>{
 const pc=snapshot(state,unit,true),hurt={hp:4};
 assert.equal(change(null,pc),0);
 assert.equal(change(pc,hurt),-3);
 assert.equal(change(hurt,hurt),0);
 assert.equal(change(hurt,pc),3);
 assert.deepEqual(pc.tags,['中毒','倒地']);
 const hidden=snapshot(state,unit,false);
 assert.deepEqual(hidden,{hp:null,down:false,tags:[]});
 assert.equal(change(hidden,pc),0);
 assert.equal(change(pc,hidden),0);
});
test('倒下、稳定和死亡分别显示，非主持人不能获得怪物生命或状态',()=>{
 for(const [deathSaves,tag] of [[{},'昏迷'],[{stable:true},'稳定'],[{dead:true},'死亡']]){
  const pc=snapshot({...state,chars:[{id:'pc',hp:0,deathSaves}]},unit,true);
  assert.equal(pc.down,true);assert.equal(pc.tags[0],tag);
 }
 const npc={hp:0,dead:true,conditions:['stunned']};
 assert.deepEqual(snapshot(state,npc,false),{hp:null,down:false,tags:[]});
 assert.equal(snapshot({...state,isGM:true},npc,true).tags[0],'倒下');
 assert.deepEqual(snapshot({...state,system:'coc',isGM:true},npc,true).tags,[]);
});
test('重新选中不重复提示，切图、隐藏后重现不跨场景计算伤害',()=>{
 const feedback=require('../src/narrative/stage-feedback'),prior={};
 for(const k of ['document','matchMedia','setTimeout'])prior[k]=global[k];
 try{
  global.document={createElement:()=>({remove(){}})};
  global.matchMedia=()=>({matches:true});global.setTimeout=()=>0;
  const effects=[],button={dataset:{stageElement:'enemy'},style:{setProperty(){}},classList:{toggle(){}},setAttribute(){},querySelector(){return null;},append(v){effects.push(v.textContent)}};
  const board={querySelectorAll:()=>[button]};
  const render=(epoch,hp,visible=true)=>feedback.paint(board,{...state,isGM:true},{epoch,elements:[{id:'enemy',hp,visible,label:'目标'}]},()=>true);
  render('a',10);render('a',7);render('a',7);render('b',3);render('b',2,false);render('b',1);render('b',5);
  assert.deepEqual(effects,['−3','+4']);
 }finally{
  feedback.reset();
  for(const [k,v] of Object.entries(prior))if(v===undefined)delete global[k];else global[k]=v;
 }
});
