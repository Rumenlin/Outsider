const assert=require('node:assert/strict'),ms=require('../assets/maps/extra-maps.json'),f=require('../exploration'),field=require('../server/field'),ai=require('../server/npc-decisions');
const get=id=>ms.find(m=>m.id===id),yard=get('essex-burying'),home=get('gravekeeper-cottage');
const draft={title:'守夜',mode:'incident',entity:'深潜者',sky:f.skies[0],source:'town-library',destination:'tide-gate',hour:2};
(async()=>{
for(const choice of ['home','wait','routine','teleport']){
 const w=f.scriptWorld(ms,draft,'seed'),n=w.people['keeper:cemetery'];
 const user={uid:'u',role:'player'},map={bg:{src:yard.src},tokens:[{id:'t',cid:'a',kind:'pc',x:4,y:4}]};
 let room={state:{map,system:'coc',messages:[],chars:[{id:'a',ownerUid:'u',name:'甲',system:'coc'}]},story:{npcSeed:'seed',world:w,aiHost:{enabled:true}},scenes:{}};
 const b={action:'bag:["talk"]',tokenId:'t',x:4,y:4,src:yard.src};
 b.decision=await ai.decide(room,user,b,field,async(_,input)=>{
  assert(!JSON.stringify(input).includes('深潜者'));return {action:choice,tone:'friendly'}
 });
 Object.assign(room,field.act(room,user,b));
 if(choice==='teleport')assert.equal(b.decision,undefined);
 Object.assign(room,field.script(room,null,15));
 const location=()=>[yard,home].filter(m=>f.resident(m,'seed',room.story.world)).map(m=>m.id);
 assert.deepEqual(location(),[choice==='home'?home.id:yard.id]);
 if(choice==='home')assert.throws(()=>field.act(room,user,b));
 room=JSON.parse(JSON.stringify(room));
 Object.assign(room,field.script(room,null,120));
 assert.deepEqual(location(),[choice==='wait'?yard.id:home.id]);
 Object.assign(room,field.script(room,null,60));
 assert.deepEqual(location(),[home.id]);
 assert.equal(room.story.world.people[n.id].memory.length,1);
 assert.equal(f.resident(home,'seed',f.briefing(room.story.world,{})).id,n.id);
 Object.assign(room,field.script(room,null,690));
 assert.deepEqual(location(),[yard.id]);
}
console.log('NPC schedules passed');
})().catch(e=>{console.error(e);process.exitCode=1})
