'use strict';
// Original tabletop layouts. Coordinates are zero-based 5-foot cells, not measurements of the reference paintings.
const layouts={
 'line-5-1':['forest','river:12:0:3 brush:1:9:2','pine-tree:1:2:3 pine-tree:3:1:3 rain-wagon:5:3:2 barrels:9:4 wood-crates:10:6 bridge:13:6:3 boulder:16:3 pine-tree:16:9:2.9 campfire:4:8 pine-tree:1:1:2 pine-tree:2:1:2 pine-tree:1:9:2 pine-tree:2:10:2 pine-tree:15:10:2 pine-tree:15:1:2 pine-tree:16:2:2 tent:5:10:2 wood-crates:8:4 barrels:9:3'],
 'line-5-2':['forest','river:0:0:2 brush:14:9:3 brush:11:1:2','tent:5:3:3 tent:11:3:3 campfire:8:6 bedroll:6:7 bedroll:10:7 wood-crates:4:9 barrels:13:5 pine-tree:16:2:2 pine-tree:16:8:2'],
 'line-5-3':['stone','river:7:0:4 rubble:2:3:2 rubble:14:8:2','stone-pillar:6:4 stone-pillar:11:4 stone-pillar:6:7 stone-pillar:11:7 brazier:4:4 brazier:13:7 boulder:2:9:2 boulder:15:2:2'],
 'line-5-4':['stone','v:6:1:9 h:6:9:10 v:15:1:9 h:6:1:10 door:6:5 door:11:9 rubble:8:3:2','boulder:2:2:2 wood-crates:8:7 chest:13:3 barrels:13:7 bedroll:9:2 brazier:4:6 stone-pillar:14:2 pine-tree:2:9:2'],
 'line-6-1':['tile','h:1:1:5 h:12:1:5','tent:3:3:3 tent:14:3:3 fountain:8:5:2 rain-wagon:3:9:2 barrels:6:8 wood-crates:12:8 round-table:15:9:2 brazier:10:2'],
 'line-6-2':['tile','rim v:12:1:10 door:12:5','stairs:15:2:2 statue:3:2:2 statue:3:9:2 stone-pillar:8:3 stone-pillar:8:8 rug:5:5:3 brazier:10:4 brazier:10:7 chest:15:9'],
 'line-6-3':['wood','rim h:1:7:7 door:5:7 v:11:1:5 door:11:3','stairs:2:2:2 stone-pillar:7:3 stone-pillar:9:3 iron-gate:14:3:2 wood-crates:3:9 barrels:14:9 chest:7:9 brazier:15:6'],
 'line-6-4':['stone','rim h:1:3:16 door:8:3 door:9:3','altar:8:1:2 ritual-circle:8:7:3 stone-pillar:4:5 stone-pillar:13:5 stone-pillar:4:9 stone-pillar:13:9 brazier:6:2 brazier:11:2 statue:15:2'],
 'line-7-1':['forest','h:9:1:8 h:9:8:8 v:9:1:8 v:16:1:8 door:9:5','pine-tree:2:2:2 pine-tree:5:1:2 pine-tree:3:9:2 rain-wagon:5:6:2 round-table:12:4:2 bedroll:14:2 barrels:14:6 brazier:11:6'],
 'line-7-2':['forest','river:5:0:2 brush:1:2:2 brush:13:10:3','bridge:5:6:2 pine-tree:2:4:2 pine-tree:2:9:2 tent:12:3:3 bedroll:14:6 campfire:11:6 barrels:9:3 boulder:9:9:2 pine-tree:16:8:2'],
 'line-7-3':['forest','brush:6:3:5 brush:7:7:4 h:2:1:4 h:12:1:4','pine-tree:8:4:4 pine-tree:2:3:2 pine-tree:15:3:2 stone-pillar:5:8 stone-pillar:12:8 fountain:8:9:2 statue:2:9:2 statue:15:9:2'],
 'line-7-4':['forest','brush:1:9:3 brush:13:1:3','stone-pillar:6:2 stone-pillar:11:2 stone-pillar:4:4 stone-pillar:13:4 stone-pillar:4:7 stone-pillar:13:7 stone-pillar:6:9 stone-pillar:11:9 ritual-circle:8:5:3 pine-tree:2:2:2 pine-tree:15:9:2'],
 'line-8-1':['cave','v:10:0:5 v:10:7:5 door:10:5 door:10:6 rubble:13:3:3','rock-wall:9:2:2 rock-wall:9:9:2 mining-cart:5:5:2 wood-crates:3:8 barrels:4:8 brazier:8:4 brazier:12:7 boulder:15:9:2'],
 'line-8-2':['wood','rim v:6:1:10 door:6:5 h:7:7:10 door:12:7','iron-gate:13:3:2 stairs:9:2:2 stone-pillar:9:5 stone-pillar:15:5 barrels:3:2 mining-cart:3:8:2 wood-crates:9:9 chest:15:9'],
 'line-8-3':['cave','rim h:1:4:11 h:6:7:11 rubble:3:3:2 rubble:11:8:3','rock-wall:2:2:2 boulder:8:2 mining-cart:13:5:2 brazier:5:5 brazier:14:2 wood-crates:3:9 barrels:4:9 boulder:15:9'],
 'line-8-4':['cave','rim v:11:1:8 door:11:6 rubble:2:2:3','bedroll:3:4 bedroll:3:6 bedroll:3:8 campfire:7:6 barrels:9:2 wood-crates:9:3 chest:14:3 brazier:13:7 boulder:15:9:2']
};
function build(scene){
 const row=layouts[scene.id];
 if(!row||scene.src!=='assets/maps/narrative/'+scene.id+'.svg')return null;
 return buildLayout(scene,row);
}
function buildLayout(scene,row){
 const [theme,features,props]=row,terrain={},doors=[];
 function draw(kind,x,y,n=1){
  if(kind==='rim'){draw('h',0,0,18);draw('h',0,11,18);draw('v',0,0,12);draw('v',17,0,12);return;}
  if(kind==='river'){for(let j=0;j<12;j++)if(j!==5&&j!==6)draw('water',x,j,n);return;}
  if(kind==='door'){
   const orientation=terrain[(x-1)+','+y]==='wall'?'horizontal':'vertical';
   doors.push({id:scene.id+'_door_'+doors.length,x,y,orientation,state:'closed',material:'wood',underlay:'wall'});return;
  }
  for(let i=0;i<n;i++)terrain[(kind==='v'?x:x+i)+','+(kind==='v'?y+i:y)]=['h','v'].includes(kind)?'wall':kind;
 }
 for(const item of features.split(' ')){const [kind,...args]=item.split(':');draw(kind,...args.map(Number));}
 const modules=require('../src/narrative/stage-model').modules;
 const elements=props.split(' ').map((item,i)=>{
  const [key,...args]=item.split(':'),[x,y,w=1.25]=args.map(Number),m=modules.find(v=>v.id==='kit-'+key);
  return {id:scene.id+'_prop_'+i,module:m.id,label:m.name,kind:'prop',visible:true,rotation:0,
   x:(x+.5)*100/18,y:(y+.5)*100/12,width:w*100/18,height:w*100/12};
 });
 if(scene.id==='line-7-2'){
  const b=elements.find(e=>e.module==='kit-bridge');b.x=100/3;b.y=50;b.width=3*100/18;
 }
 if(scene.id==='line-5-1'){
  for(let x=0;x<18;x++)for(const y of [5,6])terrain[x+','+y]='trail';
  for(const x of [12,13,14])for(const y of [5,6])delete terrain[x+','+y];
  const bridge=elements.find(e=>e.module==='kit-bridge');
  bridge.y=50;bridge.height=2.65*100/12;bridge.width=4*100/18;
 }
 return {planArt:theme==='forest'||scene.id==='line-5-3',system:'dnd',sceneName:scene.name,src:scene.src,theme,feetAcross:90,feetDown:60,terrain,doors,elements};
}
module.exports=build;
module.exports.buildLayout=buildLayout;

