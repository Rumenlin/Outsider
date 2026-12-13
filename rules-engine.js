/* 可测试的规则计算，不调用模型、不访问 UI。 */
(function(root){
'use strict';
function percentile(ones,tens,mode){const values=tens.map(t=>(t+ones)||100);const d=mode==='bonus'?Math.min(...values):Math.max(...values);return {d,chosenTens:tens[values.indexOf(d)]};}
function d20(rolls,mod,dc,options={}){
 const advantage=!!options.adv&&!options.dis,disadvantage=!!options.dis&&!options.adv;
 const value=advantage?Math.max(...rolls):disadvantage?Math.min(...rolls):rolls[0];
 const total=value+mod;let levelId=total>=dc?'success':'failure';
 if(options.attack){if(value===20)levelId='critical';if(value===1)levelId='fumble';}
 return {d20:value,total,levelId,attack:!!options.attack,mode:advantage?'优势':disadvantage?'劣势':''};
}
function deathSave(previous,roll){
 const s={successes:Math.min(3,previous?.successes||0),failures:Math.min(3,previous?.failures||0),stable:!!previous?.stable,dead:!!previous?.dead};
 if(s.stable||s.dead)return {...s,roll,blocked:true};
 if(roll===20)return {successes:0,failures:0,stable:false,dead:false,hp:1,roll};
 if(roll===1)s.failures=Math.min(3,s.failures+2);else if(roll>=10)s.successes=Math.min(3,s.successes+1);else s.failures=Math.min(3,s.failures+1);
 if(s.failures>=3)s.dead=true;
 if(s.successes>=3){s.stable=true;s.successes=0;s.failures=0;}
 return {...s,roll};
}
function ageDeduction(values,ageRow){const out={...values};for(const [k,n] of Object.entries(ageRow?.mods||{}))out[k]=Math.max(1,out[k]+n);const keys=ageRow?.physicalKeys||['str','con','dex'];let left=ageRow?.physicalLoss||0;while(left>0){let reduced=false;for(const k of keys){if(left && out[k]>1){out[k]--;left--;reduced=true;}}if(!reduced)break;}return out;}
function armorDex(dexMod,dexRule){return dexRule==='full'?dexMod:dexRule===0?0:Math.min(dexMod,dexRule);}
function opposed(a,b,skillA,skillB,tieRolls){
 const order=['critical','extreme','hard','normal','failure','fumble'];
 if(['failure','fumble'].includes(a.levelId)&&['failure','fumble'].includes(b.levelId))return 'tie';
 const rankA=order.indexOf(a.levelId),rankB=order.indexOf(b.levelId);
 if(rankA!==rankB)return rankA<rankB?'A':'B';
 if(skillA!==skillB)return skillA>skillB?'A':'B';
 return tieRolls?(tieRolls[0]<tieRolls[1]?'A':tieRolls[1]<tieRolls[0]?'B':'tie'):'tie';
}
function criticalDamage(expr){
 const raw=String(expr || '').trim();
 if(!/^(?:\d{0,2}d\d{1,4}|\d{1,4})(?:\s*[+-]\s*(?:\d{0,2}d\d{1,4}|\d{1,4}))*$/i.test(raw))return null;
 return raw.replace(/(\d*)d(\d+)/gi,(_,n,s)=>(Number(n || 1)*2)+'d'+s);
}
function visibleCell(from,to,meta){
 if(!meta?.wallEdges?.length)return true;
 const walls=meta._walls || new Set(meta.wallEdges),walk=meta._walk || new Set(meta.walkable || []);
 if(walk.size && (!walk.has(from.x+','+from.y)||!walk.has(to.x+','+to.y)))return false;
 let x=from.x,y=from.y;const dx=to.x-x,dy=to.y-y,sx=Math.sign(dx),sy=Math.sign(dy),tx=dx?1/Math.abs(dx):Infinity,ty=dy?1/Math.abs(dy):Infinity;let nextX=tx/2,nextY=ty/2;
 for(let i=0;i<100 && (x!==to.x||y!==to.y);i++){
 if(Math.abs(nextX-nextY)<1e-10){const bx=x+(sx>0?1:0),by=y+(sy>0?1:0);if(walls.has('v:'+bx+':'+y)||walls.has('h:'+by+':'+x)||walls.has('v:'+bx+':'+(y+sy))||walls.has('h:'+by+':'+(x+sx)))return false;x+=sx;y+=sy;nextX+=tx;nextY+=ty;}
 else if(nextX<nextY){if(walls.has('v:'+(x+(sx>0?1:0))+':'+y))return false;x+=sx;nextX+=tx;}
 else{if(walls.has('h:'+(y+(sy>0?1:0))+':'+x))return false;y+=sy;nextY+=ty;}
 }
 return x===to.x&&y===to.y;
}
function exploration(fog,tokens,size,meta){
 const geometry=meta?.wallEdges?.length?{...meta,_walls:new Set(meta.wallEdges),_walk:new Set(meta.walkable || [])}:meta;
 const cells={...(fog?.cells || {})};
 if(fog?.on)for(const t of tokens){if(t.kind!=='pc')continue;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const x=t.x+dx,y=t.y+dy;if(x>=0&&y>=0&&x<size&&y<size&&visibleCell(t,{x,y},geometry))cells[x+','+y]=1;}}
 return {...fog,cells};
}
// 四向寻路，墙边编码与 SVG 生成器共用同一坐标系。
function route(meta,start,end,occupied=[]){
 if(!meta||!start||!end)return null;
 const open=new Set(meta.walkable),walls=new Set(meta.wallEdges);
 for(const t of occupied)open.delete(t.x+"," +t.y);
 const key=p=>p.x+','+p.y;
 if(!open.has(key(start))||!open.has(key(end)))return null;
 const todo=[{x:start.x,y:start.y}],prev=new Map([[key(start),null]]);
 for(let i=0;i<todo.length;i++){
  const a=todo[i];
  if(key(a)===key(end)){
   const path=[];for(let p=a;p;p=prev.get(key(p)))path.push(p);
   return path.reverse();
  }
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const b={x:a.x+dx,y:a.y+dy},k=key(b);
   const edge=dx?'v:'+Math.max(a.x,b.x)+':'+a.y:'h:'+Math.max(a.y,b.y)+':'+a.x;
   if(!open.has(k)||prev.has(k)||walls.has(edge))continue;
   prev.set(k,a);todo.push(b);
  }
 }
 return null;
}
function resolveHit(m,amount,kind,min=0){
 if(!Number.isInteger(amount)||amount<0||amount>9999)throw Error('请填写有效伤害');
 if(m.defense==='scale'&&kind==='physical')return Math.max(0,amount-(m.armor??1));
 if(m.defense==='immune'&&['physical','projectile','piercing'].includes(kind))return 0;
 if(m.defense==='half'&&kind==='projectile')return Math.floor(amount/2);
 if(m.defense==='minimum'&&kind==='piercing'){
  if(!Number.isInteger(min)||min<0||min>amount)throw Error('请核对骰式最小值');
  return min;
 }
 if(m.id==='dnd-skeleton'&&kind==='blunt')return amount*2;
 if(['dnd-skeleton','dnd-zombie','dnd-ghoul','dnd-wight'].includes(m.id)&&kind==='poison')return 0;
 return amount;
}
const api={resolveHit,route,percentile,d20,deathSave,ageDeduction,armorDex,opposed,criticalDamage,visibleCell,exploration};
if(typeof module==='object'&&module.exports)module.exports=api;else root.RulesEngine=api;
})(typeof window==='undefined'?globalThis:window);
