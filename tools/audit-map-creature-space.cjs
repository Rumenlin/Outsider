// Audit unchanged map geometry. Never resize the source map to fit a monster.
const fs=require('node:fs'),path=require('node:path'),R=require('../src/narrative/stage-routing');
const packs=require('../server/dnd-scene-pack.json');
function capacity(stage,n){
 const g=R.grid(stage),geo=R.geometry(stage),walk=new Set(geo.walkable),walls=new Set(geo.wallEdges),anchors=new Set();
 for(let y=0;y<=g.rows-n;y++)for(let x=0;x<=g.cols-n;x++){
  let fits=true;
  for(let u=0;fits&&u<n;u++)for(let v=0;fits&&v<n;v++)if(!walk.has((x+u)+','+(y+v))||u<n-1&&walls.has('v:'+(x+u+1)+':'+(y+v))||v<n-1&&walls.has('h:'+(y+v+1)+':'+(x+u)))fits=false;
  if(fits)anchors.add(x+','+y);
 }
 const seen=new Set();let largest=0,regions=0;
 for(const start of anchors){if(seen.has(start))continue;regions++;const q=[start];seen.add(start);
  for(let i=0;i<q.length;i++){const [x,y]=q[i].split(',').map(Number);for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const next=(x+dx)+','+(y+dy);if(!anchors.has(next)||seen.has(next))continue;let clear=true;
   for(let j=0;j<n;j++)if(dx&&walls.has('v:'+(dx>0?x+n:x)+':'+(y+j))||dy&&walls.has('h:'+(dy>0?y+n:y)+':'+(x+j)))clear=false;
   if(clear){seen.add(next);q.push(next);}
  }}largest=Math.max(largest,q.length);
 }
 return {anchors:anchors.size,regions,largest};
}
const maps=packs.flatMap(p=>p.scenes.map(s=>({...s,kind:'原创通用'})));
for(const p of require('../tests/fixtures/legacy-public.json'))for(const s of p.scenes)if(s.stage)maps.push({...s,kind:'拓展改编'});
const manifestFile=path.join(__dirname,'../assets/adventures/source-maps.local.json');
if(fs.existsSync(manifestFile))for(const m of JSON.parse(fs.readFileSync(manifestFile,'utf8')).maps){const r=require('./source-map-records').read(path.resolve(__dirname,'..'),m);maps.push({id:r.id,name:r.name,stage:r.scene,kind:'原图转换草稿'});}
const result=maps.map(s=>({id:s.id,name:s.name,kind:s.kind,feetAcross:s.stage.feetAcross,feetDown:s.stage.feetDown||s.stage.feetAcross/1.5,grid:R.grid(s.stage),spaces:Object.fromEntries([1,2,3,4].map(n=>[n,capacity(s.stage,n)]))}));
const lines=['# 地图与怪物比例核查','','每格5尺。中型占1×1格，大型2×2格，巨型3×3格，超巨型按最低4×4格检查；更大的实际空间需主持人按资料确认。占位是生物控制的空间，不是翼展或模型高度。','','预览与正式桌面共用比例和接地锚点；缩放画布时人物、怪物和格子同步缩放。不会缩小巨龙、增加原图没有的房间或拓宽原图通道。','','下表仅核查现有6张原创通用场景，不代表官方剧本地图或遭遇已验收。未放入额外怪物。数字为静态地形允许的落点数／最大连通区域落点数，不能据此保证跨所有房间或通过所有门。未计临时棋子拥堵；正式落点和路线仍按实时状态复核。','','| 场景 | 地图宽度 | 中型 | 大型 | 巨型 | 超巨型最低占位 |','| --- | --- | --- | --- | --- | --- |'];
lines[6]='下表核查原创通用、拓展改编和本机原图转换草稿；草稿尚未验收。数字为静态地形允许的落点数／最大连通区域落点数，不能据此保证通过所有门、满足遭遇空间或具有足够净高。当前门状态计入核查，未计临时棋子拥堵。正式落点和路线仍按实时状态复核；未加入额外怪物。';
for(const r of result)lines.push('| '+[r.name+'（'+r.kind+'）',r.feetAcross+'×'+Number(r.feetDown.toFixed(1))+'尺',...[1,2,3,4].map(n=>r.spaces[n].anchors+' / '+r.spaces[n].largest)].join(' | ')+' |');
lines.push('','龙的年龄和种类决定体型。按每格5尺，雏龙通常中型1×1格，青年龙大型2×2格，成年龙巨型3×3格，远古龙超巨型至少4×4格；具体以该怪物条目为准。占位不等于翼展；飞行净高和吐息范围需另外核查。','','当前自动战斗已配置的龙使用SRD 5.1条目；下表直接取正式结算记录，模型外观不能覆盖这些体型。其他龙的图鉴模型不代表已配置正式战斗数值。','','| 怪物记录 | 体型 | 控制空间 |','| --- | --- | --- |');
const combat=require('../src/dnd/combat-engine'),sizes={large:'大型',huge:'巨型',gargantuan:'超巨型'};
const dragonNames={'dnd-adult-red-dragon':'成年红龙','dnd-young-black-dragon':'青年黑龙','dnd-young-blue-dragon':'青年蓝龙','dnd-young-green-dragon':'青年绿龙','dnd-young-red-dragon':'青年红龙','dnd-young-white-dragon':'青年白龙'};
for(const [id,record] of Object.entries(require('../src/dnd/monster-stats')).filter(([k])=>k.includes('dragon'))){const n=combat.footprint({kind:'npc',templateId:id}).n;lines.push('| '+[dragonNames[id]||record.name||id,sizes[record.size]||record.size,n+'×'+n+'格（'+n*5+'尺见方）'].join(' | ')+' |');}
lines.push('','死亡之屋三层与阁楼没有超巨型最低占位落点；其他住宅楼层的少量孤立落点也不构成巨龙战场。矿道中的超巨型落点分属多个不连通区域，不能据此认为龙可贯穿矿洞。不会为适配巨龙修改原图。','','DND 桌面路线在开门或破门后可按 SRD 5.1 尝试小一级的挤身通行并计算额外消耗。静态表未计此项，逐门核查见 tools/audit-dnd-doors.cjs。飞行与其他特殊通行由主持人裁定。只检查原剧本实际要求的怪物，空间不足时记录该遭遇缺漏，不额外往地图中放龙。','','下一步：逐项核查六段死亡之屋草稿的原图轮廓、通路、家具与原书遭遇；继续其他DND原生剧本地图，分别确认怪物落点、活动区域、队伍空间、净高和吐息范围。');
fs.writeFileSync(path.join(__dirname,'../docs/map-creature-scale.md'),lines.join('\n')+'\n');
fs.mkdirSync(path.join(__dirname,'../work'),{recursive:true});fs.writeFileSync(path.join(__dirname,'../work/map-creature-space-audit.json'),JSON.stringify(result,null,2)+'\n');
console.log('Audited '+result.length+' maps without resizing source geometry; results: work/map-creature-space-audit.json');
