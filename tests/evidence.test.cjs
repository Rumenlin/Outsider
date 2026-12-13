const assert=require('node:assert/strict'),f=require('../exploration'),server=require('../server/field'),maps=require('../assets/maps/extra-maps.json');
const catalog=require('../server/encounters');
for(const system of ['coc','dnd']){
 assert.deepEqual(f.caseTitles(system),catalog.catalog(system).map(c=>c.title));
 for(const title of f.caseTitles(system))for(let seed=0;seed<20;seed++){
  const events=server.evidence(String(seed),title);
  assert.deepEqual(events,server.evidence(String(seed),title));
  for(const event of events){
   let n=0;
   for(const segment of event.segments){
    const m=maps.find(m=>m.id===segment.map);
    for(const v of segment.points){
     assert.equal(v.step,n++);assert(m.walkable.includes(v.x+','+v.y));
     assert(f.trailReport(event,m,v).includes(event.mark));
     if(event.id===title)assert(!v.blood);
    }
   }
   assert.equal(event.segments[0].points[0].clue,event.origin);
   assert.equal(event.segments.at(-1).points.at(-1).clue,event.final);
  }
 }
}
const bad=structuredClone(maps);bad.find(m=>m.id==='town-square').portals=[];
assert.throws(()=>f.buildEvidence(bad,'s'));
const evidence=server.evidence('s'),m=maps.find(m=>m.id==='town-library'),t={...m.portals[0],id:'a',kind:'pc',cid:'c'},c={name:'Test',id:'c',ownerUid:'u',system:'coc'};
const r={state:{map:{bg:{src:m.src},tokens:[t]},chars:[c],messages:[]},story:{npcSeed:'s',evidence}};
const act=()=>server.act(r,{uid:'u',role:'player'},{action:'track',tokenId:'a'});
assert.match(act().report.message,/没有可辨认/);
r.story.evidence[0].segments[0].points[0].direction='西北';
assert.throws(act,/不一致/);
console.log('180 seeded cases, empty scene, broken portal and tampered route passed');
