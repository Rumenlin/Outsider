const assert=require('node:assert/strict'),f=require('../exploration'),maps=require('../assets/maps/extra-maps.json'),server=require('../server/field');
function world(hour=1){
 const draft={title:'星图',mode:'ritual',source:'town-library',destination:'old-chapel',entity:'深潜者',sky:f.skies[0],hour};
 const chars=['a','b'].map(id=>({id,ownerUid:id,system:'coc',name:id}));
 const r={state:{system:'coc',map:{tokens:[]},messages:[],chars},members:[{uid:'a'}]};
 Object.assign(r,server.script(r,draft));
 const act=(id,action,point)=>{
  const m=maps.find(v=>v.id===point.map);
  r.state.map={tokens:[{kind:'pc',cid:id,id,x:point.x,y:point.y}],bg:{src:m.src},combat:{on:false}};
  Object.assign(r,server.act(r,{role:'player',uid:id},{tokenId:id,action}));
 };
 return {r,act};
}
for(const branch of ['stopped','manifest','failed','recovered']){
 const {r,act}=world(branch==='recovered'?2:1);
 const {start,end}=r.story.world;
 act('a','search',start);act('b','track',start);
 assert.equal(r.story.world.elapsed,0);
 act('a','story:origin',start);act('b','story:origin',start);
 assert.equal(r.story.world.elapsed,.25);
 act('b','story:inspect',end);act('a','story:inspect',end);
 assert.equal(r.story.world.elapsed,.5);
 if(branch==='stopped')act('a','story:resolve',end);
 else{
  if(branch!=='manifest')act('b','story:delay',end);
  Object.assign(r,server.script(r,null,60));
  if(branch==='recovered')Object.assign(r,server.script(r,null,60));
 }
 assert.equal(r.story.world.status,branch==='recovered'?'manifest':branch);
 console.log(branch,r.story.world.elapsed,r.story.world.status);
}
