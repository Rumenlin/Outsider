'use strict';
// 暮港剧本自订时序。地图与棋子是位置、存活状态的唯一来源。
const rules=require('../rules-engine');
const contexts=new WeakMap();
const key=p=>p.x+','+p.y;
function log(w,at,phase,detail){
 const a=w.ritualActor;
 if(a.phase===phase&&a.detail===detail)return;
 a.phase=phase;a.detail=detail;
 w.journal.push({id:w.journal.length+1,minute:at,actor:a.id,phase,detail,x:a.x,y:a.y});
}
function init(w,m,token){
 if(w.draft.mode!=='ritual')return;
 w.journal=[];
 w.ritualActor={id:token.id,map:m.id,name:token.name,x:token.x,y:token.y,progress:0,depart:Math.max(0,w.draft.hour*60-90)};
 log(w,0,'待命','守候交会，准备校准校星盘');
}
function bind(w,state,scenes,doors,maps){
 if(!w?.ritualActor)return;
 const m=maps.find(v=>v.id===w.end.map);
 const board=state.map.bg?.src===m.src?state.map:scenes[m.id];
 contexts.set(w,{m,board,doors});
}
function tick(w,from,to,f){
 const a=w.ritualActor;if(!a)return;
 const ctx=contexts.get(w);
 if(!ctx)throw Error('缺少仪式现场，不能独立推进');
 const {board,m,doors}=ctx;
 if(!board)throw Error("缺少仪式地图");
 const t=board?.tokens.find(v=>v.id===a.id);
 const geo=f.doorMap(m,doors,board);
 const occupied=[...board.tokens.filter(v=>v!==t),...m.portals];
 const blocked=new Set(occupied.map(key));
 const targets=[[0,1],[1,0],[0,-1],[-1,0]].map(([dx,dy])=>({x:w.end.x+dx,y:w.end.y+dy})).filter(p=>!blocked.has(key(p))&&f.site(m,p)===f.site(m,w.end)&&rules.visibleCell(p,w.end,geo));
 for(let n=from+1;n<=to;n++){
  if(w.sealed){log(w,n,'受阻','旧印封闭通路');break}
  if(!t||t.hp<=0){a.progress=0;log(w,n,'中断','主持者失去行动能力或离场');break}
  a.x=t.x;a.y=t.y;
  if(n<=a.depart)continue;
  if(board.combat?.on){log(w,n,'受阻','战斗期间不自动行动');break}
  if(!targets.some(v=>key(v)===key(t))){
   a.progress=0;
   const path=targets.map(v=>rules.route(geo,t,v,occupied)).filter(Boolean).sort((x,y)=>x.length-y.length)[0];
   if(!path){log(w,n,'受阻','无法到达校星盘旁');break}
   const p=path[1];t.x=a.x=p.x;t.y=a.y=p.y;board.at=t.t=Date.now();
   log(w,n,'前往仪式点',key(p));continue;
  }
  if(a.progress<60)a.progress++;
  log(w,n,a.progress===60?'等待交会':'校准','校星盘');
 }
}
function finish(w){
 if(!w.ritualActor||w.status==='open')return;
 log(w,Math.round(w.elapsed*60),'结束',({failed:'校准未完成',stopped:'校星盘被取走',sealed:'通路已封闭',manifest:'召唤成功'})[w.status]||w.status);
}
module.exports={init,bind,tick,finish};
