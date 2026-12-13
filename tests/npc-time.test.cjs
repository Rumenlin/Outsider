const assert=require('node:assert/strict'),f=require('../exploration'),d=require('../server/world-director'),server=require('../server/field'),maps=require('../assets/maps/extra-maps.json');
assert.deepEqual([0,2,11,12,24].map(h=>f.daylight(h).id),['dusk','night','dawn','day','dusk']);
const start=()=>d.place({state:{system:'coc',map:{bg:{src:maps[0].src},tokens:[]}},story:{npcSeed:'seed',world:d.compile({title:'潮声',source:'town-library',destination:'tide-gate',entity:'深潜者',mode:'ritual',hour:3,sky:f.skies[0],hook:'失物',history:'旧账',clue:'纸条',reveal:'拼合',testimony:'我在场。'},'seed')},scenes:{}});
for(const branch of ['normal','absent','sealed','blocked','delay']){
 let r=start(),w=r.story.world;
 const map=r.scenes[w.end.map];
 if(branch==='absent')map.tokens[0].hp=0;
 if(branch==='sealed')w.sealed=true;
 if(branch==='blocked')for(const [x,y] of [[0,1],[0,-1],[1,0],[-1,0]])map.tokens.push({id:x+','+y,x:w.end.x+x,y:w.end.y+y,kind:'pc'});
 r=server.script(r,null,120);
 assert.equal(w.elapsed,0);
 r=JSON.parse(JSON.stringify(r));
 if(branch==='delay'){
  r=server.script(r,null,30);const v=r.story.world;
  f.storyAction(v,{'story|inspect':{},'story|origin':{}},maps.find(m=>m.id===v.end.map),v.end,{id:'x'},'delay');
 }
 r=server.script(r,null,540);d.manifest(r);d.manifest(r);
 const v=r.story.world;
 assert.equal(v.status,branch==='normal'?'manifest':branch==='sealed'?'sealed':'failed');
 assert.equal(v.journal.at(-1).phase,'结束');
 assert.equal(v.elapsed,3);
 assert.equal(r.scenes[w.end.map].tokens.filter(t=>t.id.startsWith('manifest_')).length,branch==='normal'?1:0);
}
