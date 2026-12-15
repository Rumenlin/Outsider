(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./stage-routing'));
 else root.TableSight=factory(root.StageRouting);
})(typeof window==='undefined'?globalThis:window,Routing=>{
'use strict';
// Visual aid only. Use the same wall edges and door openings as movement.
function compute(stage,mode){
 const grid=Routing.grid(stage),{cols,rows,stepX,stepY}=grid;
 const geo=Routing.geometry({...stage,doors:(stage.doors||[]).map(d=>d.secret&&!d.revealed?{...d,state:'closed'}:d)});
 const floor=new Set(geo.walkable),walls=new Set(geo.wallEdges);
 const key=(x,y)=>x+','+y;
 function ray(a,x,y){
  let i=a.x,j=a.y;
  const dx=Math.abs(x-i),dy=Math.abs(y-j),sx=Math.sign(x-i),sy=Math.sign(y-j);
  let u=1,v=1;
  while(i!==x||j!==y){
   const h=u*dy,w=v*dx;
   const vertical=(r)=>walls.has('v:'+(sx>0?i+1:i)+':'+r);
   const horizontal=(c)=>walls.has('h:'+(sy>0?j+1:j)+':'+c);
   if(h<=w&&vertical(j)||h>=w&&horizontal(i))return false;
   if(h===w&&(vertical(j+sy)||horizontal(i+sx)||!floor.has(key(i+sx,j))||!floor.has(key(i,j+sy))))return false;
   if(h<=w){i+=sx;u+=2;}
   if(h>=w){j+=sy;v+=2;}
   if(!floor.has(key(i,j))&&(i!==x||j!==y))return false;
  }
  return true;
 }
 const actors=stage.elements.filter(e=>e.visible&&e.kind==='investigator').map(e=>Routing.cell(stage,e));
 const lights=stage.elements.filter(e=>e.visible&&e.kind==='light').map(e=>Routing.cell(stage,e));
 const visible=new Set(),lit=[];
 // The warm radius is a presentation choice, not a rules distance.
 const radius=8;
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  if(!actors.some(a=>ray(a,x,y)))continue;
  if(mode==='sight')visible.add(key(x,y));
  else{
   const sources=[];
   for(const a of actors.concat(lights)){
    if(Math.hypot(a.x-x,a.y-y)<radius&&ray(a,x,y))sources.push(a);
   }
   if(sources.length){visible.add(key(x,y));lit.push({x,y,sources});}
  }
 }
 const sees=p=>{const c=Routing.cell(stage,p);return visible.has(key(c.x,c.y));};
 return {grid,visible,sees,lit,radius};
}
function filter(s,field){
 const elements=s.elements.filter(e=>e.structuralRoom||field.sees(e));
 const ids=new Set(elements.map(e=>e.id));
 return {...s,elements,hazards:s.hazards.filter(field.sees),
  effect:ids.has(s.effect?.source)&&ids.has(s.effect?.target)?s.effect:null,
  motion:ids.has(s.motion?.target)&&s.motion.path?.every(field.sees)?s.motion:null};
}
function paint(board,field){
 const {stepX,stepY,aspect}=field.grid;
 const canvas=board.ownerDocument.createElement('canvas');
 canvas.className='table-shadow';
 canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:99';
 canvas.width=Math.min(2048,Math.round(1600*Math.min(1,aspect)));
 canvas.height=Math.max(1,Math.round(canvas.width/aspect));
 const ctx=canvas.getContext('2d'),w=canvas.width*stepX/100,h=canvas.height*stepY/100;
 ctx.fillStyle='#080c12';ctx.fillRect(0,0,canvas.width,canvas.height);
 for(const k of field.visible){
  const [x,y]=k.split(',').map(Number);
  ctx.clearRect(Math.round(x*w),Math.round(y*h),Math.round((x+1)*w)-Math.round(x*w),Math.round((y+1)*h)-Math.round(y*h));
 }
 if(field.lit.length){
  const gradients=new Map();
  for(const {x,y,sources} of field.lit){
   const a=sources.reduce((best,p)=>Math.hypot(x-p.x,y-p.y)<Math.hypot(x-best.x,y-best.y)?p:best);
   if(!gradients.has(a)){
    const cx=(a.x+.5)*w,cy=(a.y+.5)*h;
    const g=ctx.createRadialGradient(cx,cy,0,cx,cy,w*field.radius);
    g.addColorStop(0,'#ffbc562e');g.addColorStop(.38,'#ff982009');
    g.addColorStop(.65,'#11101f69');g.addColorStop(1,'#080c12');
    gradients.set(a,g);
   }
   ctx.fillStyle=gradients.get(a);
   ctx.fillRect(Math.round(x*w),Math.round(y*h),Math.round((x+1)*w)-Math.round(x*w),Math.round((y+1)*h)-Math.round(y*h));
  }
 }
 const world=board.querySelector('.stage-world');
 // Keep the entire miniature visible when its base can be seen through a doorway.
 for(const node of world.querySelectorAll(':scope > :not(.stage-unit)')){
  if(Number(node.style.zIndex)>=99)node.style.zIndex='98';
 }
 world.append(canvas);
}
return {compute,filter,paint};
});
