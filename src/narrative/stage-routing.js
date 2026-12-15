(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../dnd/combat-engine'),require('../dnd/terrain'));else root.StageRouting=factory(root.DndCombat,root.DndTerrain);})(typeof window==='undefined'?globalThis:window,(combat,terrain)=>{
'use strict';const key=(x,y)=>x+','+y;
function grid(stage){const feet=stage.feetAcross||100,cols=Math.max(5,Math.ceil(feet/5)),explicit=Number.isFinite(stage.feetDown)&&stage.feetDown>=5,rows=explicit?Math.max(1,Math.ceil(stage.feetDown/5)):Math.max(3,Math.floor(cols*2/3)),aspect=explicit?cols/rows:1.5;return {feet,cols,rows,aspect,stepX:100/cols,stepY:explicit?100/rows:150/cols};}
function cell(stage,p){const g=grid(stage);return {x:Math.max(0,Math.min(g.cols-1,Math.floor(p.x/g.stepX))),y:Math.max(0,Math.min(g.rows-1,Math.floor(p.y/g.stepY)))};}
function point(stage,p){const g=grid(stage);return {x:(p.x+.5)*g.stepX,y:(p.y+.5)*g.stepY};}
function token(stage,e){const c=cell(stage,e);return {id:e.id,x:c.x,y:c.y,kind:e.kind==='investigator'?'pc':'npc',templateId:e.presentationOnly?'unrevealed':e.statKey||e.modelKey,faction:e.faction||(e.kind==='investigator'?'party':e.kind==='npc'?'neutral':'hostile'),cid:e.cid,variantId:e.variantId,size:e.size||'medium'};}
// Sprite art can extend above its space; its scale and foot anchor still use
// the same five-foot grid and creature record as movement on the server.
function movementN(stage,e){if(stage.system==='coc')return 1;const p=cell(stage,e),special=stage.sourcePassageActors?.[e.id];return e.modelKey==='dnd-shambling-mound'&&special?.includes(key(p.x,p.y))?1:combat.footprint(token(stage,e)).n;}
// Art is measured in grid squares, independent of CSS viewport and rules footprint.
const frameHeights={tiny:.72,small:1.02,medium:1.32,large:2.18,huge:3.12,gargantuan:4.12};
function visual(stage,e){
 const g=grid(stage),t=token(stage,e),dnd=stage.system!=='coc';
 const size=(dnd?combat.model(t)?.size:null)||e.size||'medium';
 const n=dnd?combat.footprint(t).n:1,controlN=movementN(stage,e);
 const height=frameHeights[size]||frameHeights.medium;
 return {size,n,controlN,x:e.x+(controlN-1)*g.stepX/2,y:e.y+(controlN-1)*g.stepY/2,
  heightCqw:height*100/g.cols,spaceCqw:100*controlN/g.cols};
}
function visualPath(stage,e,path){
 return path.map(p=>{
  const {x,y}=visual(stage,{...e,x:p.x,y:p.y});
  if(p.squeezing){const g=grid(stage);return {x:x-g.stepX/2,y:y-g.stepY/2};}
  return {x,y};
 });
}
function aim(stage,e,p){
 const g=grid(stage),n=movementN(stage,{...e,x:p.x,y:p.y});
 return {x:p.x-(n-1)*g.stepX/2,y:p.y-(n-1)*g.stepY/2};
}
function occupies(stage,e,x,y){const t=token(stage,e),n=movementN(stage,e);return x>=t.x&&x<t.x+n&&y>=t.y&&y<t.y+n;}
function roomBounds(stage,e){const g=grid(stage),swapped=e.rotation===90||e.rotation===270,w=swapped?e.height/g.aspect:e.width,h=swapped?e.width*g.aspect:e.height;return {x:Math.round((e.x-w/2)/g.stepX),y:Math.round((e.y-h/2)/g.stepY),width:Math.max(4,Math.round(w/g.stepX)),height:Math.max(4,Math.round(h/g.stepY))};}
function roomTiles(stage){const tiles={};for(const e of stage.elements||[])if(e.structuralRoom){const r=roomBounds(stage,e);for(let x=r.x;x<r.x+r.width;x++)for(let y=r.y;y<r.y+r.height;y++)if(x===r.x||y===r.y||x===r.x+r.width-1||y===r.y+r.height-1)tiles[key(x,y)]='wall';}return tiles;}
function effectiveTiles(stage){const tiles={...roomTiles(stage),...stage.terrain};for(const d of stage.doors||[])if(d.exists!==false&&!d.edge)tiles[key(d.x,d.y)]=['open','broken'].includes(d.state)?'openDoor':'door';return tiles;}
function geometry(stage){const g=grid(stage),blocked=new Set(),walls=new Set(),difficultTerrain=[],water=[];for(const [k,type] of Object.entries(effectiveTiles(stage))){if(type==='wall'||type==='cliff'||type==='door'||type==='void')blocked.add(k);if(type==='rubble'||type==='brush')difficultTerrain.push(k);if(type==='water')water.push(k);}
 const edge=(a,b,remove=false)=>{const set=(k)=>remove?walls.delete(k):walls.add(k),x=Math.round(a.x/g.stepX),y=Math.round(a.y/g.stepY),dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);if(dx<.00001&&dy<.00001)return;if(dx<g.stepX*.4&&dy/g.stepY>dx/g.stepX){for(let row=Math.ceil(Math.min(a.y,b.y)/g.stepY-.5);row<=Math.floor(Math.max(a.y,b.y)/g.stepY-.5);row++)set('v:'+x+':'+row);}else if(dy<g.stepY*.4&&dx/g.stepX>dy/g.stepY){for(let col=Math.ceil(Math.min(a.x,b.x)/g.stepX-.5);col<=Math.floor(Math.max(a.x,b.x)/g.stepX-.5);col++)set('h:'+y+':'+col);}else if(!remove){for(let i=0;i<=100;i++){const c=cell(stage,{x:a.x+(b.x-a.x)*i/100,y:a.y+(b.y-a.y)*i/100});blocked.add(key(c.x,c.y));}}};
 for(const d of stage.drawings||[]){const a=d.points[0],b=d.points.at(-1);if(d.kind==='room'){edge(a,{x:b.x,y:a.y});edge({x:b.x,y:a.y},b);edge(b,{x:a.x,y:b.y});edge({x:a.x,y:b.y},a);}else if(d.kind==='wall')for(let i=1;i<d.points.length;i++)edge(d.points[i-1],d.points[i]);}
 for(const d of stage.drawings||[])if(d.kind==='door')edge(d.points[0],d.points.at(-1),true);
 for(const d of stage.doors||[]){if(d.exists===false)continue;if(d.edge){for(let i=0;i<(d.span||1);i++){const k=['east','west'].includes(d.edge)?'v:'+(d.x+(d.edge==='east'?1:0))+':'+(d.y+i):'h:'+(d.y+(d.edge==='south'?1:0))+':'+(d.x+i);if(['open','broken'].includes(d.state))walls.delete(k);else walls.add(k);}continue;}for(const k of ['v:'+d.x+':'+d.y,'v:'+(d.x+1)+':'+d.y,'h:'+d.y+':'+d.x,'h:'+(d.y+1)+':'+d.x])walls.delete(k);if(['open','broken'].includes(d.state))blocked.delete(key(d.x,d.y));else blocked.add(key(d.x,d.y));}const walkable=[];for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++)if(!blocked.has(key(x,y)))walkable.push(key(x,y));return {movementSpeeds:stage.sourcePassageSpeeds||{},movementSpaces:Object.fromEntries(Object.entries(stage.sourcePassageActors||{}).filter(([id])=>stage.elements?.some(e=>e.id===id&&e.modelKey==='dnd-shambling-mound'))),cols:g.cols,rows:g.rows,walkable,wallEdges:[...walls],difficultTerrain,water};}
function cocRoute(stage,id,destination){const key=p=>p.x+','+p.y;const actor=stage.elements.find(e=>e.id===id);if(!actor)throw Error('请选择棋子');const start=cell(stage,actor),end=cell(stage,destination),g=grid(stage),geo=geometry(stage),walk=new Set(geo.walkable),walls=new Set(geo.wallEdges),occupied=new Set(stage.elements.filter(e=>e.modelKey&&e.id!==id).map(e=>{const c=cell(stage,e);return key(c);}));if(occupied.has(key(end)))throw Error('落点已有棋子');const queue=[start],parents=new Map([[key(start),null]]);for(let i=0;i<queue.length;i++){const p=queue[i];if(p.x===end.x&&p.y===end.y){const path=[];for(let v=p;v;v=parents.get(key(v)))path.push(v);path.reverse();return {path:path.map(p=>point(stage,p)),to:point(stage,end),cost:Math.round((path.length-1)*(stage.metersAcross||30)/g.cols*10)/10,unit:'米',ruling:true};}for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const q={x:p.x+dx,y:p.y+dy},k=key(q);if(!walk.has(k)||parents.has(k)||occupied.has(k)||dx&&walls.has('v:'+(dx>0?p.x+1:p.x)+':'+p.y)||dy&&walls.has('h:'+(dy>0?p.y+1:p.y)+':'+p.x))continue;parents.set(k,p);queue.push(q);}}throw Error('路径被障碍或棋子阻挡');}
function openThresholds(stage){
 const gates=(stage.doors||[]).filter(d=>d.exists!==false&&['open','broken'].includes(d.state));
 for(const [k,type] of Object.entries(stage.terrain||{}))if(type==='openDoor'){
  const [x,y]=k.split(',').map(Number);
  if(!stage.doors?.some(d=>d.x===x&&d.y===y))gates.push({x,y});
 }
 return gates;
}
function route(stage,id,destination,state){if(state?.system==='coc'||stage.system==='coc')return cocRoute(stage,id,destination);const e=stage.elements.find(e=>e.id===id);if(!e||!e.modelKey)throw Error('请选择棋子');const source=token(stage,e),end=cell(stage,destination),tokens=stage.elements.filter(e=>e.modelKey).map(e=>token(stage,e)),fake={system:'dnd',chars:state?.chars||[],map:{size:grid(stage).cols,tokens}},ledger=stage.rulesLedger||combat.base(),path=combat.walkRoute(fake,source,end,ledger,{...geometry(stage),openThresholds:openThresholds(stage)});return {path:path.map(p=>p.squeezing?{...point(stage,p),squeezing:true}:point(stage,p)),squeezeFeet:path.filter(p=>p.squeezing).length*ledger.cellFeet,cost:path.cost,unit:'尺',to:point(stage,end)};}
function template(stage,kind,seed){const g=grid(stage),cells=terrain.generate(kind,g.cols,seed).cells;for(const k of Object.keys(cells))if(Number(k.split(',')[1])>=g.rows)delete cells[k];if(kind==='dungeon')for(let x=0;x<g.cols;x++)cells[key(x,g.rows-1)]='wall';for(const e of stage.elements.filter(e=>e.modelKey)){const t=token(stage,e),f=combat.footprint(t);for(let x=0;x<f.n;x++)for(let y=0;y<f.n;y++)delete cells[key(t.x+x,t.y+y)];}return cells;}
function placement(stage,element,state){const test={...stage,elements:[...stage.elements,element]},g=geometry(test),p=cell(test,element);if(!g.walkable.includes(key(p.x,p.y)))throw Error('请选择可站立的地面');route(test,element.id,element,state);return point(test,p);}
return {movementN,roomBounds,roomTiles,effectiveTiles,placement,grid,cell,point,token,visual,visualPath,aim,occupies,geometry,route,cocRoute,template};});
