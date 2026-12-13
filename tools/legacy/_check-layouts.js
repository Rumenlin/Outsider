const assert=require('node:assert/strict'),{route}=require('../../rules-engine'),maps=require('../../assets/maps/extra-maps.json');
let count=0;
for(const m of maps){
 const origin=m.entry||m.portals[0];
 for(const p of m.portals){
  const dest=maps.find(v=>v.id===p.target),back=dest.portals.find(b=>b.target===m.id);
  assert(back&&route(m,origin,p),m.id+' '+p.target);
  if(['inn-upper','villa-upper','wine-cellar'].includes(p.target))assert.equal(p.x+','+p.y,back.x+','+back.y);
 }
 for(const d of m.doors||[])assert(!m.wallEdges.includes(d.edge));
 for(const k of m.walkable){
  const [x,y]=k.split(',').map(Number);
  assert(route(m,origin,{x,y}),m.id+' '+k);count++;
 }
}
console.log(maps.length+' maps, '+count+' reachable cells');
