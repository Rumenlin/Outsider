(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.EffectPreviewDirection=api;})(typeof window==='undefined'?globalThis:window,()=>{
'use strict';
const angles={right:0,front:Math.PI/2,left:Math.PI,back:-Math.PI/2},frames={front:0,right:1,back:2,left:3},opposite={front:'back',back:'front',right:'left',left:'right'};
function orient(input,facing){if(!Object.hasOwn(angles,facing))throw Error('请选择正面、右侧、背面或左侧');const source=input.actors[0],c=Math.cos(angles[facing]),s=Math.sin(angles[facing]),rotate=p=>{const x=p.x-source.x,y=(p.y-source.y)*2/3;return {x:source.x+x*c-y*s,y:source.y+(x*s+y*c)*1.5};},actors=input.actors.map(rotate),effect=JSON.parse(JSON.stringify(input.effect));for(const key of ['from','to'])if(effect[key])effect[key]=rotate(effect[key]);if(effect.area)for(const key of ['from','end','a','b','c','d'])if(effect.area[key])effect.area[key]=rotate(effect.area[key]);const points=[...actors,effect.from,effect.to,...(effect.area?['from','end','a','b','c','d'].map(k=>effect.area[k]):[])].filter(Boolean),minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x)),minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y)),scale=Math.min(1,76/Math.max(1,maxX-minX),76/Math.max(1,maxY-minY)),fit=p=>({x:50+(p.x-(minX+maxX)/2)*scale,y:50+(p.y-(minY+maxY)/2)*scale});for(const key of ['from','to'])if(effect[key])effect[key]=fit(effect[key]);if(effect.area)for(const key of ['from','end','a','b','c','d'])if(effect.area[key])effect.area[key]=fit(effect.area[key]);effect.sourceFacing=facing;return {actors:actors.map(fit),effect,scale,facing,targetFacing:opposite[facing],frame:frames[facing],targetFrame:frames[opposite[facing]]};}
function facingToward(source,target){const dx=target.x-source.x,dy=(target.y-source.y)*2/3;return Math.abs(dx)>Math.abs(dy)?dx>=0?'right':'left':dy>=0?'front':'back';}
function aim(input,target){
 if(!target||!Number.isFinite(target.x)||!Number.isFinite(target.y))throw Error('请选择有效目标位置');
 const source=input.actors[0],from=input.effect.from||source,to=input.effect.to||input.actors[1];
 const dx=target.x-source.x,dy=(target.y-source.y)*2/3;
 if(Math.hypot(dx,dy)<.01)throw Error('目标不能与施放者重合');
 const angle=Math.atan2(dy,dx)-Math.atan2((to.y-from.y)*2/3,to.x-from.x),c=Math.cos(angle),s=Math.sin(angle);
 const rotate=p=>{const x=p.x-source.x,y=(p.y-source.y)*2/3;return {x:source.x+x*c-y*s,y:source.y+(x*s+y*c)*1.5};};
 const effect=JSON.parse(JSON.stringify(input.effect));for(const key of ['from','to'])if(effect[key])effect[key]=rotate(effect[key]);
 if(effect.area)for(const key of ['from','end','a','b','c','d'])if(effect.area[key])effect.area[key]=rotate(effect.area[key]);
 if(!effect.source||effect.source!==effect.target)effect.to={...target};
 const facing=facingToward(source,target);effect.sourceFacing=facing;
 return {actors:[{...source},{...target}],effect,scale:1,facing,targetFacing:opposite[facing],frame:frames[facing],targetFrame:frames[opposite[facing]]};
}
return {angles,frames,opposite,orient,aim,facingToward};
});
