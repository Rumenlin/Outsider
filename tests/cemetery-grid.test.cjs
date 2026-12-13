const assert=require('node:assert/strict'),engine=require('../server/story-engine'),maps=engine.maps();
const yard=maps.find(m=>m.id==='essex-burying');
for(const p of yard.portals){
 const source=maps.find(m=>m.id===p.target);
 const game={state:{map:{size:source.grid,bg:{src:source.src},tokens:[{id:'pc',kind:'pc',cid:'c'}],fog:{on:true,cells:{}}}}};
 const trip=engine.travel(game,yard.id);
 assert.equal(trip.state.map.size,yard.grid);
 assert(trip.state.map.fog.cells[p.x+','+p.y]);
 const back=engine.travel(trip,source.id);
 assert.equal(back.state.map.size,source.grid);
 back.scenes[yard.id].size=20;
 assert.equal(engine.travel(back,yard.id).state.map.size,yard.grid);
}
console.log('cemetery gates',yard.portals.length);
