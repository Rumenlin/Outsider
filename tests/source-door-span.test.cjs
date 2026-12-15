const a=require('node:assert/strict'),R=require('../src/narrative/stage-routing'),D=require('../src/narrative/stage-doors');
const stage={system:'dnd',feetAcross:40,feetDown:65,terrain:{},elements:[],drawings:[{kind:'wall',points:[{x:0,y:6*100/13},{x:100,y:6*100/13}]}],doors:[]};
const actor={id:'large',modelKey:'custom',size:'large',kind:'monster',...R.point(stage,{x:2,y:3})};stage.elements=[actor];
stage.doors=[D.clean({x:2,y:6,edge:'north',span:2,material:'iron',state:'closed'},'wide',stage)];
a.throws(()=>R.route(stage,actor.id,R.point(stage,{x:2,y:8}),{system:'dnd',chars:[]}));stage.doors[0].state='open';a(R.route(stage,actor.id,R.point(stage,{x:2,y:8}),{system:'dnd',chars:[]}));stage.doors[0].span=1;
const narrow=R.route(stage,actor.id,R.point(stage,{x:2,y:8}),{system:'dnd',chars:[]});
a.equal(narrow.squeezeFeet,5);a.equal(narrow.cost,30);
const door=D.clean({x:0,y:6,edge:'north',span:1,shift:.5,material:'wood',state:'closed'},'double',stage),p=D.position(stage,door);a.equal(p.x,12.5);a.equal(p.width,12.5);a.equal(D.view({...stage,doors:[door]},false)[0].shift,.5);
console.log('Source gate width controls each wall opening; a ten-foot gate admits a Large creature while a five-foot door requires squeezing. Visual centering preserves source offsets.');
