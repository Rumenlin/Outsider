const assert=require('node:assert/strict'),engine=require('../server/story-engine'),f=require('../exploration'),rules=require('../rules-engine'),atlas=require('../town-atlas');
const maps=engine.maps(),get=id=>maps.find(m=>m.id===id);
let trips=0;
for(const m of maps){
 const portals=m.portals;
 assert.deepEqual(portals.map(p=>p.target).sort(),atlas.neighbors(m.id).map(e=>e.id).sort());
 if(m.category!=='地下')continue;
 for(const p of portals){
  const dest=get(p.target),back=dest.portals.find(g=>g.target===m.id);
  const room={state:{map:{bg:{src:m.src},tokens:[{id:'p',kind:'pc',cid:'c',x:p.x,y:p.y}]}}};
  const there=engine.travel(room,p.target),token=there.state.map.tokens[0];assert.equal(token.x,back.x);assert.equal(token.y,back.y);
  const home=engine.travel(there,m.id).state.map.tokens[0];assert.equal(home.x,p.x);assert.equal(home.y,p.y);trips++;
  for(const q of [...m.objects,...portals,...f.lamps(f.doorMap(m))])assert(rules.route(m,p,q,portals.filter(v=>v!==p&&v!==q)),m.id+' '+q.name);
 }
}
for(const preset of f.expeditions)for(let i=0;i<20;i++){
 const w=f.scriptWorld(maps,{...preset,sky:f.skies[0]},'seed'+i),book={},c={id:'a'};
 assert.deepEqual(w.events[0].segments.map(v=>v.map),[preset.source,...preset.via,preset.destination]);
 for(const s of w.events[0].segments)assert(s.points.some(p=>p.clue));
 const act=op=>{const p=op==='origin'?w.start:w.end;return f.storyAction(w,book,get(p.map),p,c,op)};
 act('origin');act('inspect');
 if(w.conflict){act('compare');act(i%2?'preserve':'resolve');assert.equal(w.status,'solved');}
 else if(i%3===0){act('resolve');assert.equal(w.status,'stopped');}
 else{f.advanceStory(w,150);if(i%3===1)act('delay');f.advanceStory(w,30);assert.equal(w.status,i%3===1?'failed':'manifest');}
}
console.log('round trips',trips,'worlds',60);
