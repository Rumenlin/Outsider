(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./stage-routing'));else root.StageTransfer=factory(root.StageRouting);})(typeof window==='undefined'?globalThis:window,R=>{
function party(stage,chars,system){const ids=new Set();return (stage?.elements||[]).filter(e=>{if(e.kind!=='investigator'||!e.cid||!chars.some(c=>c.id===e.cid&&(c.system||system)===system))return false;if(ids.has(e.cid))throw Error('队伍中存在重复角色棋子，请主持人整理');ids.add(e.cid);return true;});}
function land(stage,actors,state,arrival){const next=JSON.parse(JSON.stringify(stage)),ids=new Set(actors.map(e=>e.cid)),g=R.grid(next);next.elements=next.elements.filter(e=>!ids.has(e.cid));
 let component;if(arrival){const geo=R.geometry(next),walk=new Set(geo.walkable),walls=new Set(geo.wallEdges),aim=R.cell(next,arrival),choices=[...walk].map(k=>{const [x,y]=k.split(',').map(Number);return {x,y,k,d:Math.hypot(x-aim.x,y-aim.y)};}).sort((a,b)=>a.d-b.d),anchor=choices[0];if(!anchor||anchor.d>1.5)throw Error('楼梯附近没有可用入口，请主持人核查目标地图');component=new Set([anchor.k]);const queue=[anchor];for(let i=0;i<queue.length;i++){const p=queue[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=p.x+dx,y=p.y+dy,k=x+','+y;if(!walk.has(k)||component.has(k)||dx&&walls.has('v:'+(dx>0?p.x+1:p.x)+':'+p.y)||dy&&walls.has('h:'+(dy>0?p.y+1:p.y)+':'+p.x))continue;component.add(k);queue.push({x,y});}}}
 // Prefer nearby clear floor without turning scenery into collision rules.
 const props=next.elements.filter(e=>e.visible!==false&&e.module&&!e.structuralRoom&&e.width&&e.height);
 function clutter(p){
  return props.some(e=>{
   const w=(e.artWidth||e.width)/g.stepX,h=(e.artHeight||e.height)/g.stepY;
   const turned=Math.abs(e.rotation||0)%180===90;
   return Math.abs(e.x-p.x)/g.stepX<(turned?h:w)/2+.22 &&
          Math.abs(e.y-p.y)/g.stepY<(turned?w:h)/2+.22;
  });
 }
 for(const actor of actors){const aim=arrival||actor,choices=[];for(let y=0;y<g.rows;y++)for(let x=0;x<g.cols;x++){if(component&&!component.has(x+','+y))continue;const p=R.point(next,{x,y});choices.push({...p,d:Math.hypot(p.x-aim.x,(p.y-aim.y)/g.aspect)+(arrival&&clutter(p)?g.stepX*.85:0)});}choices.sort((a,b)=>a.d-b.d);let landing;for(const p of choices){try{landing=R.placement(next,{...actor,x:p.x,y:p.y},state);break;}catch{}}if(!landing){
 const placed=next.elements.filter(e=>ids.has(e.cid)).length;
 throw Error('目标入口的连通区域没有足够队伍落点。本次可安置 '+placed+' / '+actors.length+' 人，队伍仍在原层。请检查目标层的门和占位。');
}next.elements.push({...JSON.parse(JSON.stringify(actor)),...landing});}
 next.pendingMoves={};delete next.motion;next.effect=null;return next;
}
return {party,land};});
