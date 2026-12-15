/* Original scene artwork + attributed, noncommercial adaptations; no VTT code copied. */
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..'),M=require('../src/narrative/stage-model'),R=require('../src/narrative/stage-routing'),Door=require('../src/narrative/stage-doors');
const adventures=JSON.parse(fs.readFileSync(path.join(root,'tests/fixtures/legacy-public.json'),'utf8')),mapDir=path.join(root,'assets/maps/adventures');fs.mkdirSync(mapDir,{recursive:true});fs.mkdirSync(path.join(root,'assets/adventures'),{recursive:true});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function random(seed){let x=seed;return ()=>{x=(x*1664525+1013904223)>>>0;return x/4294967296;};}
const palette={stone:['#3d4e46','#506155','#768374','#263b34'],wood:['#5b4c3b','#716046','#9a8359','#3c4033'],forest:['#233f36','#355648','#53765c','#162e29']};
function create(scene,adventure,index){const stage={...M.base(scene.src),sceneSrc:scene.src,system:'dnd',feetAcross:160,theme:scene.theme,sceneName:scene.name,terrain:{},doors:[],hazards:[]},grid=R.grid(stage),cells=stage.terrain,put=(x,y,t)=>{if(x>=0&&y>=0&&x<grid.cols&&y<grid.rows)cells[x+','+y]=t;};
 const indoor=!['road','camp','council'].includes(scene.layout),closedDoors=[];
 if(indoor){for(let x=0;x<32;x++){put(x,0,'wall');put(x,20,'wall');}for(let y=0;y<21;y++){put(0,y,'wall');put(31,y,'wall');}
  if(['ring','panopticon','courtyard'].includes(scene.layout)){for(let x=10;x<=21;x++){put(x,6,'wall');put(x,14,'wall');}for(let y=6;y<=14;y++){put(10,y,'wall');put(21,y,'wall');}closedDoors.push([10,10,'vertical'],[21,10,'vertical'],[16,6,'horizontal'],[16,14,'horizontal']);}
  else if(scene.layout==='hall'||scene.layout==='shrine'){for(let x=1;x<31;x++)put(x,8,'wall');closedDoors.push([8,8,'horizontal'],[23,8,'horizontal']);for(let y=10;y<20;y++)put(16,y,'wall');closedDoors.push([16,16,'vertical']);}
  else{for(let y=1;y<20;y++)put(16,y,'wall');for(let x=1;x<31;x++){put(x,7,'wall');put(x,14,'wall');}closedDoors.push([16,3,'vertical'],[16,10,'vertical'],[16,17,'vertical'],[8,7,'horizontal'],[24,7,'horizontal'],[8,14,'horizontal'],[24,14,'horizontal']);}
  if(scene.layout==='native-keep'||scene.layout==='native-vestibule'){stage.terrain={};for(const key of Object.keys(cells))delete cells[key];closedDoors.length=0;for(let x=0;x<32;x++){put(x,0,'wall');put(x,20,'wall');}for(let y=0;y<21;y++){put(0,y,'wall');put(31,y,'wall');}if(scene.layout==='native-keep'){for(let y=1;y<20;y++){put(10,y,'wall');put(22,y,'wall');}for(let x=1;x<10;x++)put(x,9,'wall');for(let x=23;x<31;x++)put(x,9,'wall');closedDoors.push([10,5,'vertical'],[22,5,'vertical'],[10,15,'vertical'],[22,15,'vertical'],[5,9,'horizontal'],[26,9,'horizontal']);}else{for(let y=1;y<20;y++)put(14,y,'wall');for(let x=15;x<31;x++)put(x,10,'wall');closedDoors.push([14,6,'vertical'],[14,16,'vertical'],[23,10,'horizontal']);}stage.terrain=cells;}
  if(scene.layout.startsWith('native-mine')){for(const key of Object.keys(cells))delete cells[key];for(let y=0;y<21;y++)for(let x=0;x<32;x++)put(x,y,'wall');const carve=(x,y,w,h)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)delete cells[i+','+j];};if(scene.layout==='native-mine-entry'){for(const r of [[1,3,8,7],[12,1,8,8],[23,7,8,11],[8,5,6,3],[19,6,7,3],[15,7,3,10],[16,14,9,3]])carve(...r);}else{for(const r of [[2,2,9,7],[16,1,14,8],[2,12,10,7],[17,12,13,7],[9,4,10,3],[6,7,3,8],[8,14,12,3],[23,7,3,8]])carve(...r);}closedDoors.length=0;}
  for(const [i,[x,y,orientation]]of closedDoors.entries()){put(x,y,'door');stage.doors.push(Door.clean({x,y,orientation,state:'closed',material:'wood',underlay:'wall'},scene.id+'_door_'+i,stage));}
 }else{for(let y=0;y<21;y++)for(let x=0;x<32;x++){if(x<3||x>28){if((x+y)%4!==0)put(x,y,'brush');}if(scene.layout==='road'&&Math.abs(y-10)>2&&x>12&&x<16)put(x,y,'water');}}
 const indoors=['stone-pillar','altar','chest','statue','brazier','wood-crates','coffin','silver-mirror'],outdoors=['pine-tree','rain-wagon','rain-wagon','barrels','campfire','tent','boulder','rain-wagon'];
 const anchors=scene.anchors|| (indoor?[[7,3],[24,3],[7,10],[24,10],[7,17],[24,17],[3,17],[27,3]]:[[5,4],[10,6],[23,5],[23,15],[15,12],[9,17],[27,17],[15,3]]),props=indoor?[...indoors]:[...outdoors];const propsByScene={
'native-frontier-1':['pine-tree','bedroll','wood-crates','barrels','campfire','tent','boulder','chest'],
'native-frontier-2':['wood-crates','chest','bedroll','barrels','brazier','statue','wood-crates','chest'],
'native-crypt-1':['stone-pillar','coffin','wood-crates','coffin','brazier','statue','chest','silver-mirror'],
'native-crypt-2':['coffin','coffin','stone-pillar','stone-pillar','altar','brazier','statue','chest'],
'native-mine-1':['wood-crates','mining-cart','boulder','wood-crates','brazier','chest','boulder','bedroll'],
'native-mine-2':['boulder','mining-cart','bedroll','wood-crates','brazier','chest','barrels','boulder'],
'public-sky-1':['stone-pillar','wood-crates','chest','statue','brazier','barrels','wood-crates','stone-pillar'],
'public-sky-2':['stone-pillar','silver-mirror','wood-crates','statue','brazier','chest','stone-pillar','silver-mirror'],
'public-sky-3':['bedroll','bedroll','wood-crates','wood-crates','brazier','barrels','chest','bedroll'],
'public-sky-4':['stone-pillar','altar','wood-crates','statue','brazier','stone-pillar','chest','silver-mirror'],
'public-hour-1':['statue','fate-board','wood-crates','silver-mirror','brazier','wood-crates','chest','stone-pillar'],
'public-hour-2':['stone-pillar','statue','stone-pillar','stone-pillar','brazier','statue','coffin','stone-pillar'],
'public-hour-3':['silver-mirror','silver-mirror','boulder','coffin','brazier','wood-crates','coffin','stone-pillar'],
'public-hour-4':['stone-pillar','coffin','stone-pillar','statue','brazier','wood-crates','bedroll','stone-pillar'],
'public-rain-1':['pine-tree','rain-wagon','rain-wagon','barrels','campfire','tent','boulder','pine-tree'],
'public-rain-2':['pine-tree','rain-wagon','rain-wagon','barrels','campfire','tent','boulder','rain-wagon'],
'public-rain-3':['pine-tree','rain-wagon','rain-wagon','barrels','round-table','tent','boulder','rain-wagon']};props.splice(0,props.length,...propsByScene[scene.id]);
 stage.elements=props.map((p,i)=>({id:scene.id+'_prop_'+i,kind:'prop',module:'kit-'+p,label:({'rain-wagon':'饮雨马车','fate-board':'命运棋盘','silver-mirror':'银镜','mining-cart':'矿车',bedroll:'铺盖','stone-pillar':'石柱',altar:'祭坛',chest:'铁箍箱',statue:'石像',brazier:'火盆','wood-crates':'货箱',coffin:'石棺','pine-tree':'苍松',barrels:'酒桶',campfire:'营火',tent:'雨篷',boulder:'岩石','round-table':'长老桌'}[p]),x:(anchors[i][0]+.5)*grid.stepX,y:(anchors[i][1]+.5)*grid.stepY,width:p==='bedroll'&&scene.id==='public-sky-3'?12:p==='rain-wagon'?12:p==='pine-tree'?9:p==='fate-board'?8:6,height:(p==='bedroll'&&scene.id==='public-sky-3'?12:p==='rain-wagon'?12:p==='pine-tree'?9:p==='fate-board'?8:6)*128/136*1.5,rotation:0,visible:true}));
 if(Array.isArray(scene.sourceElements))stage.elements=scene.sourceElements.map(e=>({...e}));
 const rng=random(731+index*173+adventure.id.length),background=require('./approved-map-materials.cjs')(require('./adventure-map-art.cjs')(scene,adventure,stage,rng),stage);fs.writeFileSync(path.join(root,scene.src),background);
 const nested=stage.elements.map((e,i)=>{let svg=fs.readFileSync(path.join(root,'assets/modules/kit',e.module.slice(4)+'.svg'),'utf8');svg=svg.replace(/id="([^"]+)"/g,(_,id)=>`id="p${i}-${id}"`).replace(/url\(#([^\)]+)\)/g,(_,id)=>`url(#p${i}-${id})`).replace('<svg ',`<svg x="${e.x/100*1024-e.width/100*1024/2}" y="${e.y/100*(1024*2/3)-e.height/100*(1024*2/3)/2}" width="${e.width/100*1024}" height="${e.height/100*(1024*2/3)}" `);return svg;}).join('');
 const preview=scene.src.replace('.svg','-preview.svg');fs.writeFileSync(path.join(root,preview),background.replace('</svg>',nested+'</svg>'));scene.preview=preview;scene.stage=stage;
 const record={format:'outsider-local-scene',version:1,id:scene.id,name:scene.name,system:'dnd',updated:0,scene:stage};fs.writeFileSync(path.join(root,'assets/adventures',scene.id+'.scene.json'),JSON.stringify(record));return {id:scene.id,name:scene.name,src:scene.src,preview,download:'assets/adventures/'+scene.id+'.scene.json'};
}
const nativeOnly=process.argv.includes("--native-only");
const manifest=nativeOnly?[]:adventures.map(a=>({id:a.id,title:a.title,hook:a.hook,minutes:a.minutes,players:a.players,system:a.system,source:a.source,adaptation:a.adaptation,maps:a.scenes.map((s,i)=>create(s,a,i))}));
if(!nativeOnly)for(const adventure of adventures)for(const pin of adventure.mapPins||[]){const elements=adventure.scenes[pin.scene].stage.elements;const key=pin.clueId.includes('board')?'fate-board':pin.clueId.includes('mirror')?'silver-mirror':pin.clueId.includes('price')?'altar':pin.clueId.includes('water')?'rain-wagon':pin.clueId.includes('memory')?'round-table':pin.clueId.includes('giants')?'bedroll':'stone-pillar';const prop=elements.find(e=>e.module==='kit-'+key)||elements[1]||elements[0];if(prop){pin.x=prop.x;pin.y=prop.y;}}
const nativePacks=require('../server/dnd-scene-pack.json');const nativeManifest=nativePacks.map(p=>({...p,maps:p.scenes.map((scene,i)=>create(scene,p,i))}));fs.writeFileSync(path.join(root,'assets/adventures/dnd-scene-pack.json'),JSON.stringify(nativeManifest));fs.writeFileSync(path.join(root,'server/dnd-scene-pack.json'),JSON.stringify(nativePacks,null,2));
if(!nativeOnly){fs.writeFileSync(path.join(root,'tests/fixtures/legacy-public.json'),JSON.stringify(adventures,null,2));fs.writeFileSync(path.join(root,'assets/adventures/catalog.json'),JSON.stringify(manifest));console.log('Built '+adventures.length+' adventures, '+manifest.flatMap(a=>a.maps).length+' original scene maps with real walls/doors.');}

require('./pixel-adventure-art.cjs');

require('./refresh-map-preview.cjs');
