const test=require('node:test'),a=require('node:assert/strict'),R=require('../src/narrative/stage-routing'),T=require('../src/narrative/stage-transfer');
test('住宅与地牢保持同一棋子格高，路线对准占格中心',()=>{
 for(const [feetAcross,feetDown] of [[40,65],[100,110],[65,85]]){
  const s={system:'dnd',feetAcross,feetDown},g=R.grid(s);
  for(const [size,h] of Object.entries({tiny:.72,small:1.02,medium:1.32,large:2.18,huge:3.12,gargantuan:4.12})){
   const pos=R.point(s,{x:2,y:2}),e={...pos,id:'m',size,kind:'monster'},v=R.visual(s,e);
   a(Math.abs(v.heightCqw/g.stepX-h)<1e-8);
   const end=R.visualPath(s,e,[pos])[0];
   a.deepEqual(end,{x:v.x,y:v.y});
   a.equal(R.cell(s,R.aim(s,e,end)).x,2);
   a.equal(R.cell(s,R.aim(s,e,end)).y,2);
  }
 }
});
test('入口附近优先空地，装饰物不禁行',()=>{
 const s={system:'dnd',feetAcross:40,feetDown:40,terrain:{},elements:[]};
 const p=R.point(s,{x:3,y:3}),q=R.point(s,{x:4,y:3});
 s.elements.push({...p,id:'desk',module:'table',width:8,height:8,visible:true});
 const e={id:'pc',cid:'hero',kind:'investigator',modelKey:'hero-fighter-male',visible:true,...p};
 const state={system:'dnd',chars:[]};
 a.deepEqual(R.placement(s,e,state),p);
 const result=T.land(s,[e],state,{x:p.x+4,y:q.y});
 a.equal(result.elements.at(-1).x,q.x);
});
