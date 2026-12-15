const test=require('node:test'),a=require('node:assert/strict'),N=require('../server/narrative-scenarios'),create=require('../server/custom-scenario');
const input={title:'远行',hook:'出发',notes:'秘密',maps:['native-crypt-1','native-crypt-1']};
test('自创剧本保留原生门和摆件，同图不同幕独立，重复切换只执行一次',()=>{
 const state={system:'dnd',map:{},messages:[],chars:[{id:'pc',system:'dnd'}]},narrative=N.start(state,create(input,'dnd'));
 const room={rev:0,state,narrative,stage:N.stageFor(narrative,0)};
 a.equal(room.stage.doors.length,3);a.equal(room.stage.elements.length,8);
 room.stage.elements[0].label='改动';
 room.stage.elements.push({id:'hero',cid:'pc',kind:'investigator',modelKey:'hero-fighter-male',size:'medium',visible:true,x:50,y:50});
 const go=b=>N.changeScene(room,b,{role:'gm'}),b={index:1,revision:0,operationId:'custom_go'};
 go(b);a(go(b).duplicate);a.notEqual(room.stage.elements[0].label,'改动');
 go({index:0,revision:1});a.equal(room.stage.elements[0].label,'改动');
 a.equal(room.stage.elements.filter(e=>e.cid==='pc').length,1);
 a(!JSON.stringify(N.publicView(room.narrative)).includes('秘密'));
});
test('自创地图限定目录和世界',()=>{
 a.throws(()=>create(input,'coc'));a.throws(()=>create({...input,maps:['../bad']},'dnd'));
 for(const m of require('../src/narrative/stage-catalog')){
 const s=create({...input,maps:[m.id]},'dnd');a.equal(N.stageFor(s,0).src,m.src);
 }
});

test('自创剧本各幕手绘地图保留墙、门、水面，不能混用规则或提交任意地形',()=>{
 const cells='.#'.padEnd(19,'.')+'+'+'~'+'.'.repeat(195);
 const plan={theme:'wood',cells};
 const data={...input,maps:['sketch','sketch'],acts:[{plan},{plan:{theme:'stone',cells:'.'.repeat(216)}}]};
 const scenario=create(data,'dnd'),first=N.stageFor(scenario,0),second=N.stageFor(scenario,1);
 a.equal(first.doors[0].orientation,'vertical');a.equal(first.terrain['1,0'],'wall');
 a.equal(first.terrain['2,1'],'water');a.equal(second.doors.length,0);a.equal(second.theme,'stone');
 a.throws(()=>create(data,'coc'),/门数据/);
 plan.cells=cells.replace('+','.');
 a.equal(N.stageFor(create(data,'coc'),0).metersAcross,27);
 plan.cells='x'.repeat(216);a.throws(()=>create(data,'dnd'),/手绘地图无效/);
});

test('手绘摆设仅从当前世界素材库载入，跨幕和导出保留原画材质',()=>{
 const Art=require('../src/narrative/plan-art'),Local=require('../src/narrative/local-scenes');
 for(const system of ['dnd','coc']){
  const props=Art.library(system).map(m=>({id:m.id,x:8.5,y:5.5,rotation:90}));
  const plan={cells:'.'.repeat(216),theme:'forest',props};
  const story=create({...input,maps:['sketch'],acts:[{plan}]},system);
  const stage=N.stageFor(story,0);
  a.equal(stage.planArt,true);a.equal(stage.elements.length,props.length);
  a.ok(stage.elements.every(e=>e.rotation===90));
  const saved=Local.pack(stage,'营地',system);
  a.equal(saved.scene.planArt,true);a.equal(saved.scene.feetDown,60);
 }
 for(const item of [{id:'tower-carpet',x:0,y:0},{id:'tower-window',x:5,y:5,rotation:22},{id:'evil',x:1,y:1},null]){
  a.throws(()=>Art.elements([item],'dnd'));
 }
 a.throws(()=>Art.elements([{id:'kit-tent',x:5,y:5}],'coc'));
});

test('摆件轮换与重载保留款式，旧场景回退到首款',()=>{
 const M=require('../src/narrative/stage-model'),catalog=require('../src/narrative/stage-catalog'),Local=require('../src/narrative/local-scenes');
 let stage=M.base('assets/maps/stage/blank.svg');
 for(let i=0;i<4;i++){
  stage=M.act(stage,{action:'module',preset:'kit-pine-tree',x:20+i*15,y:40,revision:stage.revision,operationId:'pine_add_'+i},catalog,'gm').stage;
 }
 a.deepEqual(stage.elements.map(e=>e.variant),[0,1,2,0]);
 const saved=Local.pack(stage,'林间','dnd').scene;
 delete saved.elements[0].variant;saved.elements[3].variant=500;
 a.deepEqual(M.importScene(saved,catalog,'dnd').elements.map(e=>e.variant),[0,1,2,0]);
});

test('自然画笔平滑拖过多格，保留墙门，草地和泥路可走，岩壁挡路挡视线',()=>{
 const Art=require('../src/narrative/plan-art'),R=require('../src/narrative/stage-routing'),Sight=require('../src/narrative/table-sight');
 let cells='#+'.padEnd(216,'.');
 cells=Art.brush(cells,[0,0],[17,0],'p');
 a.equal(cells.slice(0,18),'#+'+'p'.repeat(16));
 cells=Art.brush(cells,[0,1],[4,4],'~');
 a.equal(cells.split('~').length-1,8);
 cells=Art.brush(cells,[0,6],[17,6],'g');
 cells=Art.brush(cells,[8,0],[8,11],'r');
 const data={...input,maps:['sketch'],acts:[{plan:{theme:'wild',cells}}]};
 const stage=N.stageFor(create(data,'dnd'),0);
 a.equal(stage.plainForest,true);
 const hero={kind:'investigator',visible:true,id:'pc',modelKey:'hero-fighter-male',...R.point(stage,{x:6,y:6})};
 stage.elements.push(hero);
 a.equal(R.route(stage,hero.id,R.point(stage,{x:7,y:6})).cost,5);
 const target=R.point(stage,{x:9,y:6});
 a.throws(()=>R.route(stage,hero.id,target),/阻挡/);
 a.equal(Sight.compute(stage,'sight').sees(target),false);
 a.equal(R.geometry(stage).water.length,8);
});

test('所有起步模板都能开局，开门后各房间可达，摆设可逐件编辑',()=>{
 const T=require('../src/narrative/act-templates'),R=require('../src/narrative/stage-routing'),M=require('../src/narrative/stage-model'),catalog=require('../src/narrative/stage-catalog');
 for(const system of ['dnd','coc'])for(const [key,name] of T.options(system)){
  const plan=T.build(key,system),story=create({...input,maps:['sketch'],acts:[{plan}]},system);
  const stage=N.stageFor(story,0);
  a.equal(stage.elements.length,plan.props.length);
  a.ok(stage.elements.length>0&&stage.elements.every(e=>e.module));
  if(system==='coc')a.equal(stage.doors.length,0);
  for(const d of stage.doors)d.state='open';
  const cells=R.geometry(stage).walkable;
  const start={x:5,y:6},hero={kind:'investigator',visible:true,id:'pc',modelKey:system==='dnd'?'hero-fighter-male':'coc-investigator',...R.point(stage,start)};
  for(const [x,y] of [[2,3],[14,3],[14,8],[3,8]]){
   if(!cells.includes(x+','+y))continue;
   a.doesNotThrow(()=>R.route({...stage,elements:[...stage.elements,hero]},hero.id,R.point(stage,{x,y}),{system}),name);
  }
  const e=stage.elements[0];
  const edited=M.act(stage,{action:'move',target:e.id,x:50,y:50,operationId:'edit_template_'+key,revision:stage.revision},catalog,'gm').stage;
  a.equal(edited.elements.find(obj=>obj.id===e.id).x,50);
  a.notEqual(T.build(key,system).props,plan.props);
 }
 a.throws(()=>T.build('crypt','coc'));
});
