const a=require('node:assert/strict'),R=require('../src/narrative/stage-routing'),C=require('../src/dnd/combat-engine');
const at=(stage,x,y,extra={})=>({id:'actor',kind:'monster',modelKey:'custom-creature',visible:true,...R.point(stage,{x,y}),...extra});
for(const [size,n] of Object.entries({small:1,medium:1,large:2,huge:3,gargantuan:4})){
 const stage={system:'dnd',feetAcross:160,elements:[],terrain:{}},e=at(stage,5,5,{size}),v=R.visual(stage,e),g=R.grid(stage);
 a.equal(v.n,n);a.equal(v.spaceCqw,100*n/g.cols);a.equal(v.x,e.x+(n-1)*g.stepX/2);a.equal(v.y,e.y+(n-1)*g.stepY/2);
 a.equal(R.visual({...stage,feetAcross:80},e).heightCqw,v.heightCqw*2);
 a.throws(()=>R.placement(stage,at(stage,g.cols-n+1,5,{size:n===1?'large':size}),{system:'dnd',chars:[]}));
}
// The creature record governs size, even if a token incorrectly says medium.
const room={system:'dnd',feetAcross:100,elements:[],terrain:{}};
const dragon=at(room,2,2,{modelKey:'dnd-adult-red-dragon',size:'medium'});
a.equal(R.visual(room,dragon).n,3);a.equal(R.visual(room,dragon).size,'huge');
a.equal(C.footprint(R.token(room,dragon)).n,3);
for(const [modelKey,record] of Object.entries(require('../src/dnd/monster-stats')).filter(([k])=>k.includes('dragon'))){
 const e=at(room,2,2,{modelKey,size:'medium'}),n={large:2,huge:3,gargantuan:4}[record.size];
 a(n,'Configured dragon must have a supported official size');
 a.equal(R.visual(room,e).n,n);a.equal(R.visual(room,e).size,record.size);
 a.equal(C.footprint(R.token(room,e)).n,n);
}
// A medium token fits a five-foot passage; a dragon cannot be shrunk to pass.
const corridor={...room,terrain:{}};const g=R.grid(corridor);
for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++)if(y!==5)corridor.terrain[x+','+y]='wall';
const human=at(corridor,2,5,{kind:'investigator',size:'medium'});
a(R.route({...corridor,elements:[human]},human.id,R.point(corridor,{x:10,y:5}),{system:'dnd',chars:[]}).path.length>1);
a.throws(()=>R.placement(corridor,{...dragon,...R.point(corridor,{x:2,y:5})},{system:'dnd',chars:[]}));
// Internal wall edges also block a footprint, even on clear floor cells.
const divided={...room,drawings:[{kind:'wall',points:[{x:20,y:0},{x:20,y:100}]}]};
a.throws(()=>R.placement(divided,at(divided,3,3,{size:'huge'}),{system:'dnd',chars:[]}));
const closed={...room,doors:[{x:3,y:3,state:'closed'}]};
a.throws(()=>R.placement(closed,at(closed,2,2,{size:'huge'}),{system:'dnd',chars:[]}));
const opened={...closed,doors:[{x:3,y:3,state:'open'}]};
a(R.placement(opened,at(opened,2,2,{size:'huge'}),{system:'dnd',chars:[]}));
console.log('Creature sprites use map scale; dragon footprints reject narrow passages, walls, closed doors and out-of-map placements.');
