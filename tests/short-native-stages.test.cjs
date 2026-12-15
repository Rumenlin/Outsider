const test=require('node:test'),a=require('node:assert/strict');
const N=require('../server/narrative-scenarios'),R=require('../src/narrative/stage-routing');
const gm={role:'gm'};
function open(id){
 const state={system:'dnd',map:{},messages:[],chars:[1,2,3,4].map(i=>({id:'pc'+i,system:'dnd'}))};
 const narrative=N.start(state,require('./fixtures/legacy.cjs').select(id,'dnd')),stage=N.stageFor(narrative,0);
 state.chars.forEach((c,i)=>stage.elements.push({id:'unit'+i,cid:c.id,visible:true,kind:'investigator',modelKey:'hero-fighter-male',...R.point(stage,{x:6+i%2,y:5+Math.floor(i/2)})}));
 return {state,narrative,stage,rev:0};
}
for(const id of ['short-5','short-6','short-7','short-8']){
 test(id+' 四人带队切图、旧请求、门状态和场景独立保存',()=>{
  const r=open(id);
  for(const i of [0,1,2,3,2,1,0]){
   if(r.narrative.current!==i){
    const b={index:i,revision:r.rev,expectedScene:r.narrative.current,sceneEpoch:r.stage.epoch,operationId:'switch_'+id+'_'+r.rev};
    a.throws(()=>N.changeScene(r,b,{role:'player'}));
    N.changeScene(r,b,gm);
    a(N.changeScene(r,b,gm).duplicate);
    a.throws(()=>N.changeScene(r,{...b,operationId:'stale_request'},gm));
   }
   const scene=r.narrative.scenes[i],s=r.stage;
   a.equal(s.src,scene.src);a.equal(s.sceneSrc,s.src);a.equal(r.state.map.bg.src,s.src);
   a.equal(s.sceneName,scene.name);a.equal(r.state.sceneName,scene.name);
   a.equal(s.feetAcross,90);a.equal(s.feetDown,60);
   const units=s.elements.filter(e=>e.cid),props=s.elements.filter(e=>e.module);
   a(props.length>=8);a.equal(units.length,4);a.equal(new Set(units.map(e=>e.cid)).size,4);
   a.equal(new Set(units.map(e=>e.x+','+e.y)).size,4);
   const walk=new Set(R.geometry(s).walkable);
   for(const e of units){const p=R.cell(s,e);a(walk.has(p.x+','+p.y));}
   if(r.rev<=3){
    a(!props[0].label.startsWith('已布置'));props[0].label='已布置'+i;
    for(const d of s.doors)d.state='open';
   }else{
    a.equal(props[0].label,'已布置'+i);a(s.doors.every(d=>d.state==='open'));
   }
  }
 });
}
test('旧存档切换到新棋盘时保留首幕原有布置',()=>{
 const r=open('short-5');
 for(const v of r.narrative.scenes)delete v.stage;
 delete r.stage.sceneKey;r.stage.elements[0].label='旧存档';
 N.changeScene(r,{index:1,revision:0},gm);
 a.equal(r.stage.src,'assets/maps/narrative/line-5-2.svg');
 N.changeScene(r,{index:0,revision:1},gm);
 a.equal(r.stage.elements[0].label,'旧存档');
});
test('自创剧本引用同一短团地图时独立生成原生场景',()=>{
 const s=require('../server/custom-scenario')({title:'钟楼',hook:'出发',maps:['line-6-2','line-6-2']},'dnd');
 const first=N.stageFor(s,0);a(first.doors.length);first.doors[0].state='open';
 a.equal(N.stageFor(s,1).doors[0].state,'closed');
});
test('restore legacy ferry once, keeping tokens and respecting edited boards',()=>{
 const r=open('short-5'),M=require('../src/narrative/stage-model');
 const old=M.base(r.stage.src),pawn=r.stage.elements.find(e=>e.cid);
 old.elements.push(pawn);r.stage=old;
 N.restoreShortBoard(r);
 a.equal(r.stage.planArt,true);
 a(r.stage.elements.includes(pawn));
 a.equal(r.stage.terrain['12,0'],'water');
 a.equal(r.stage.terrain['12,5'],undefined);
 const board=r.stage;N.restoreShortBoard(r);a.equal(r.stage,board);
 old.drawings.push({kind:'line'});r.stage=old;
 N.restoreShortBoard(r);a.equal(r.stage,old);
});
test('林地盟约旧房间按当前幕恢复棋盘，保留队伍并可往返',()=>{
 const r=open('short-7'),M=require('../src/narrative/stage-model');
 const old=M.base(r.narrative.scenes[0].src);
 old.elements=r.stage.elements.filter(e=>e.cid);
 r.stage=old;r.narrative.current=2;
 for(const scene of r.narrative.scenes)delete scene.stage;
 N.restoreShortBoard(r);
 a.equal(r.stage.sceneKey,'scene:line-7-3');
 a.equal(r.state.map.bg.src,r.narrative.scenes[2].src);
 for(const index of [3,2]){
  N.changeScene(r,{index,revision:r.rev,expectedScene:r.narrative.current,sceneEpoch:r.stage.epoch},gm);
  a.equal(r.stage.src,r.narrative.scenes[index].src);
  a.deepEqual(r.stage.elements.filter(e=>e.cid).map(e=>e.cid).sort(),['pc1','pc2','pc3','pc4']);
 }
});
