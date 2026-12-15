const a=require('node:assert/strict'),Depth=require('../src/narrative/stage-depth');
const stage={feetAcross:40,feetDown:65,terrain:{'0,0':'void'},drawings:[{kind:'wall',points:[{x:0,y:6*100/13},{x:100,y:6*100/13}]}],doors:[{x:2,y:6,edge:'north',span:2,state:'closed'}]};
const faces=Depth.walls(stage);a.equal(faces.length,2);a.equal(faces[0].width,25);a.equal(faces[1].x,50);a(faces.every(f=>f.depth===Depth.order(6*100/13)));
stage.doors[0].secret=true;stage.doors[0].revealed=false;a.equal(Depth.walls(stage).length,1);stage.doors[0].revealed=true;a.equal(Depth.walls(stage).length,2);
a.equal(Depth.walls({feetAcross:40,feetDown:65,terrain:{'0,0':'void'}}).length,0);
console.log('Native wall fronts follow source wall edges and leave real door openings clear; secret openings and map void remain concealed.');
