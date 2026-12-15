/* DND 5e / SRD 5.1 monster actions. Pure, injectable dice; shared by server
   and offline play. Attack dice, damage, saves and turn resources are committed
   together. The caller must persist the returned state and ledger atomically. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./monster-stats'),require('../../rules-engine'),require('../../rules-data').DND_RULES,require('./terrain'),require('../narrative/stage-weather'));
 else root.DndCombat=factory(root.DndMonsterStats,root.RulesEngine,root.DND_RULES,root.DndTerrain,root.StageWeather);
})(typeof window==='undefined'?globalThis:window,function(stats,rules,playerRules,terrain,weatherRules){
'use strict';
const TYPES=['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'];
const CONDITIONS=['blinded','charmed','deafened','frightened','grappled','incapacitated','invisible','paralyzed','petrified','poisoned','prone','restrained','stunned','unconscious'];
const mod=n=>Math.floor((n-10)/2);
const copy=v=>JSON.parse(JSON.stringify(v));
function int(v,min,max,label){if(!Number.isInteger(v)||v<min||v>max)throw Error('请核对'+label);return v;}
function base(){return {revision:0,on:false,round:1,serial:0,order:[],index:0,cellFeet:5,creatures:{},defenses:{},conditions:{},receipts:[],events:[]};}
function model(t){const base=t?.kind==='npc'?stats[t.templateId]:null,variant=base?.variants?.[t.variantId];return variant?{...base,...variant}:base;}
function person(state,t){return t?.kind==='pc'?state.chars.find(c=>c.id===t.cid&&(!c.system||c.system==='dnd')):null;}
function vital(state,t){const c=person(state,t);return c||t;}
function hp(state,t){return Number(vital(state,t)?.hp??model(t)?.hp??0);}
function tokens(state,id){const t=state.map.tokens.find(t=>t.id===id);if(!t)throw Error('棋子已不在当前地图');return t;}
function status(ledger,state,t){const v=vital(state,t),list=(ledger.conditions[t.id]||[]).filter(c=>!c.expiresAt||c.expiresAt>Date.now()).map(c=>c.name);if(v?.hp===0&&t.kind==='pc')list.push('unconscious');return [...new Set(list)];}
function footprint(t,feet=5){const space={tiny:2.5,small:5,medium:5,large:10,huge:15,gargantuan:20}[model(t)?.size||t.size]||5;const n=Math.max(1,Math.ceil(space/feet));return {x:t.x,y:t.y,n};}
function distance(a,b,feet=5){const p=footprint(a,feet),q=footprint(b,feet);return Math.max(0,p.x-q.x-q.n+1,q.x-p.x-p.n+1,p.y-q.y-q.n+1,q.y-p.y-p.n+1)*feet;}
function center(t,feet){const p=footprint(t,feet);return {x:p.x+(p.n-1)/2,y:p.y+(p.n-1)/2};}
function visible(a,b,geometry,feet=5){
 if(!geometry)return true;
 const p=footprint(a,feet),q=footprint(b,feet);
 for(let x=0;x<p.n;x++)for(let y=0;y<p.n;y++)for(let u=0;u<q.n;u++)for(let v=0;v<q.n;v++)if(rules.visibleCell({x:p.x+x,y:p.y+y},{x:q.x+u,y:q.y+v},geometry))return true;
 return false;
}
function ac(state,t,ledger){
 const m=model(t);if(m)return m.ac+(ledger.defenses[t.id]?.acBonus||0);
 const c=person(state,t);if(!c)throw Error('目标角色已变化');
 if(Number.isInteger(c.ac)&&c.ac>0)return c.ac+(ledger.defenses[t.id]?.acBonus||0);
 if(!Number.isFinite(c.dex))throw Error('目标缺少敏捷或护甲等级');
 const armor=playerRules.armor.find(a=>a.name===c.armor)||playerRules.armor[0];
 return armor.ac+rules.armorDex(mod(c.dex),armor.dex)+(c.shield?2:0)+(c.acBonus||0)+(ledger.defenses[t.id]?.acBonus||0);
}
function saveBonus(state,t,ability){const m=model(t);if(m)return m.saves[ability]??mod(m.abilities[ability]);const c=person(state,t);if(!c||!Number.isFinite(c[ability]))throw Error('目标缺少'+ability+'属性，无法自动豁免');return mod(c[ability])+(c.saveProfs?.includes(ability)?c.profBonus??Math.floor(((c.level||1)-1)/4)+2:0);}
function dice(expr,critical,roll){
 if(!/^\d+d\d+(?:[+-]\d+)?$/i.test(expr))throw Error('来源伤害骰式暂不支持自动结算');
 const [,count,sides,bonus]=expr.match(/^(\d+)d(\d+)([+-]\d+)?$/i),n=int(Number(count)*(critical?2:1),1,100,'伤害骰数量'),s=int(Number(sides),2,100,'伤害骰面数');
 const values=Array.from({length:n},()=>int(roll(s),1,s,'骰点'));return {dice:expr,rolls:values,modifier:Number(bonus||0),total:values.reduce((a,b)=>a+b,Number(bonus||0))};
}
function matches(entries,type,magical){return (entries||[]).some(value=>value===type||!magical&&['bludgeoning','piercing','slashing'].includes(type)&&value.includes('nonmagical')&&value.includes(type));}
function damageTypes(state,t,ledger){const m=model(t),custom=ledger.defenses[t.id]||{};return {immune:[...(m?.immune||[]),...(custom.immune||[])],resist:[...(m?.resist||[]),...(custom.resist||[]),...(status(ledger,state,t).includes('petrified')?TYPES:[])],vulnerable:[...(m?.vulnerable||[]),...(custom.vulnerable||[])]};}
function mitigate(components,state,t,ledger,{half=false,magical=false}={}){
 const sums=new Map();for(const c of components)sums.set(c.type,(sums.get(c.type)||0)+c.total);
 const defense=damageTypes(state,t,ledger),parts=[];
 for(const [type,raw] of sums){let value=Math.max(0,half?Math.floor(raw/2):raw),reason=[];
  if(matches(defense.immune,type,magical)){value=0;reason.push('免疫');}
  else {if(matches(defense.resist,type,magical)){value=Math.floor(value/2);reason.push('抗性');}if(matches(defense.vulnerable,type,magical)){value*=2;reason.push('易伤');}}
  parts.push({type,raw,total:value,reason});
 }
 return {parts,total:parts.reduce((n,p)=>n+p.total,0)};
}
function applyDamage(state,t,amount,critical,ledger){
 const v=vital(state,t);if(!v||!Number.isFinite(v.hp)||!Number.isFinite(v.hpMax))throw Error('目标缺少生命值');
 const before=Math.max(0,v.hp);v.hp=Math.max(0,before-amount);
 if(amount>0&&t.kind==='pc'){
  if(v.hp>0)delete v.deathSaves;
  else {const death=v.deathSaves||={successes:0,failures:0,stable:false,dead:false};
   if(amount-before>=v.hpMax)death.dead=true;
   else if(before===0){death.stable=false;death.successes=0;death.failures=Math.min(3,(death.failures||0)+(critical?2:1));if(death.failures>=3)death.dead=true;}
  }
 }
 if(t.kind==='pc'){t.hp=v.hp;t.hpMax=v.hpMax;}
 t.t=Date.now();ledger.creatures[t.id]||={};ledger.creatures[t.id].lastDamage={serial:ledger.serial,types:[]};
 return {before,after:v.hp,dead:t.kind==='npc'?v.hp===0:!!v.deathSaves?.dead};
}
function condition(state,t,ledger,name,extra={}){
 if((model(t)?.conditionImmune||[]).includes(name)||(ledger.defenses[t.id]?.conditionImmune||[]).includes(name))return false;
 const list=ledger.conditions[t.id]||=[];if(!list.some(x=>x.name===name&&x.from===extra.from))list.push({name,...extra});return true;
}
function rollSave(state,t,spec,ledger,roll){
 const conditions=status(ledger,state,t),automatic=['str','dex'].includes(spec.ability)&&conditions.some(c=>['paralyzed','petrified','stunned','unconscious'].includes(c));
 if(automatic)return {ability:spec.ability,dc:spec.dc,rolls:[],bonus:saveBonus(state,t,spec.ability),total:null,success:false,automatic:true};
 const bonus=saveBonus(state,t,spec.ability)+(spec.ability==='dex'?Math.max(ledger.defenses[t.id]?.cover||0,terrain.cover(state.map,{...t,size:model(t)?.size||t.size},ledger.cellFeet)):0),adv=spec.ability==='dex'&&!!ledger.creatures[t.id]?.dodge&&!conditions.some(c=>['grappled','restrained','blinded','incapacitated'].includes(c)),dis=spec.ability==='dex'&&conditions.includes('restrained');
 const rolls=Array.from({length:adv!==dis?2:1},()=>int(roll(20),1,20,'豁免骰点')),r=rules.d20(rolls,bonus,spec.dc,{adv,dis});
 return {ability:spec.ability,dc:spec.dc,rolls,bonus,total:r.total,success:r.total>=spec.dc};
}
function inArea(source,target,aim,action,feet){
 const start=center(source,feet),p=footprint(target,feet),dx=aim.x-start.x,dy=aim.y-start.y,len=Math.hypot(dx,dy);
 if(action.shape!=='radius'&&len<.01)throw Error('请选择吐息方向');
 for(let x=0;x<p.n;x++)for(let y=0;y<p.n;y++){
  let covered=0;
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){
   const rx=(p.x+x+(i-2)/5-start.x)*feet,ry=(p.y+y+(j-2)/5-start.y)*feet;
   if(action.shape==='radius'){if(Math.hypot(rx,ry)<=action.length)covered++;continue;}
   const along=(rx*dx+ry*dy)/len,side=Math.abs(rx*dy-ry*dx)/len;
   if(along>=0&&along<=action.length&&side<=(action.shape==='cone'?along/2:action.width/2))covered++;
  }
  if(covered>=13)return true;
 }
 return false;
}
function areaTargets(state,source,aim,action,ledger,geometry){return state.map.tokens.filter(t=>t.id!==source.id&&!(t.kind==='npc'&&hp(state,t)<=0)&&inArea(source,t,aim,action,ledger.cellFeet)&&visible(source,t,geometry,ledger.cellFeet));}
function guard(state,ledger,b,role){
 if(role!=='gm')throw Error('只有主持人可决定怪物行动');
 if(state.system!=='dnd')throw Error('自动怪物结算使用 DND 5e');
 if(typeof b.operationId!=='string'||!/^[\w-]{8,80}$/.test(b.operationId))throw Error('操作标识无效');
 if(b.sceneSrc!==state.map.bg?.src)throw Error('场景已切换，请重新选择');
 if(ledger.receipts.includes(b.operationId))return true;
 if(b.revision!==ledger.revision)throw Error('战斗状态已更新，请重新确认');
 if(b.expected)for(const expected of b.expected){const t=tokens(state,expected.id);if(t.x!==expected.x||t.y!==expected.y||t.templateId!==expected.templateId||t.cid!==expected.cid)throw Error('目标或落点已变化，请重新选择');}
 return false;
}
function actor(state,ledger,b,requireTurn=true){const t=tokens(state,b.actorId);if(!model(t))throw Error('请选用有 SRD 条目的怪物棋子');if(hp(state,t)<=0)throw Error('倒下的怪物不能行动');if(requireTurn&&(!ledger.on||ledger.order[ledger.index]!==t.id||state.map.combat.cur!==t.id))throw Error('请等待该怪物的回合');if(status(ledger,state,t).some(x=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(x)))throw Error('该怪物当前无法行动');return t;}
function actionBudget(ledger,t){const c=ledger.creatures[t.id]||={};if(c.action===ledger.serial)throw Error('本回合动作已使用');return c;}
function record(ledger,b,event){ledger.revision++;ledger.receipts=[...ledger.receipts,b.operationId].slice(-500);event.id=b.operationId;event.at=Date.now();event.sceneSrc=b.sceneSrc;ledger.events=[...ledger.events,event].slice(-30);ledger.lastEvent=event;return event;}
function turnStart(state,ledger,t,roll){
 const entry=ledger.creatures[t.id]||={};entry.moved=0;delete entry.dodge;delete entry.dash;delete entry.multi;
 const messages=[];for(const a of [...(model(t)?.saveActions||[]),...(model(t)?.attacks||[])])if(a.recharge&&entry.cooldowns?.[a.id]===false){const n=int(roll(6),1,6,'充能骰点');entry.cooldowns[a.id]=n>=a.recharge;messages.push({kind:'recharge',actorId:t.id,action:a.name,roll:n,ready:n>=a.recharge});}
 const c=person(state,t);if(c&&c.hp===0&&!c.deathSaves?.stable&&!c.deathSaves?.dead){const n=int(roll(20),1,20,'死亡豁免'),r=rules.deathSave(c.deathSaves,n);c.deathSaves=r;if(r.hp){c.hp=r.hp;t.hp=r.hp;}messages.push({kind:'death-save',targetId:t.id,roll:n,result:r});}
 return messages;
}
function walkRoute(state,t,end,ledger,geometry){
 const squeezed=new Set();
 const nAt=(actor,p)=>actor.id===t.id&&squeezed.has(p.x+","+p.y)?footprint(t,ledger.cellFeet).n-1:geometry?.movementSpaces?.[actor.id]?.includes(p.x+','+p.y)?1:footprint(actor,ledger.cellFeet).n,occupied=new Set(),occupants=new Map(),sizes={tiny:0,small:1,medium:2,large:3,huge:4,gargantuan:5};
 for(const other of state.map.tokens){if(other.id===t.id)continue;const q=footprint(other,ledger.cellFeet),n=nAt(other,other);for(let x=0;x<n;x++)for(let y=0;y<n;y++){const k=(q.x+x)+','+(q.y+y);occupied.add(k);if(!occupants.has(k))occupants.set(k,[]);occupants.get(k).push(other);}}
 const canPass=other=>(t.faction&&other.faction?(t.faction==='neutral'||other.faction==='neutral'||t.faction===other.faction):other.kind===t.kind)||Math.abs((sizes[model(t)?.size||t.size||'medium'])-(sizes[model(other)?.size||other.size||'medium']))>=2;
 const walk=new Set(geometry?.walkable||Array.from({length:state.map.size**2},(_,i)=>i%state.map.size+','+Math.floor(i/state.map.size))),open=[],wallSet=new Set(geometry?.wallEdges||[]);
 for(let y=0;y<(geometry?.rows||state.map.size);y++)for(let x=0;x<state.map.size;x++){
  const n=nAt(t,{x,y});
  if(x+n>state.map.size||y+n>(geometry?.rows||state.map.size))continue;
  const fits=size=>{
   for(let u=0;u<size;u++)for(let v=0;v<size;v++){
    if(!walk.has((x+u)+','+(y+v)))return false;
    if(u<size-1&&wallSet.has('v:'+(x+u+1)+':'+(y+v))||v<size-1&&wallSet.has('h:'+(y+v+1)+':'+(x+u)))return false;
   }
   return true;
  };
  // SRD 5.1 p.93. Transit only: never shrink to avoid an occupant or finish in a gap.
  let size=n;
  if(!fits(n)){
   if(ledger.cellFeet!==5||n<2||!fits(n-1))continue;
   const threshold=geometry?.openThresholds?.some(d=>{
    const span=d.span||1;
    if(!d.edge)return d.x>=x&&d.x<x+n&&d.y>=y&&d.y<y+n;
    const vertical=d.edge==='west'||d.edge==='east';
    const edge=vertical?d.x+Number(d.edge==='east'):d.y+Number(d.edge==='south');
    const along=vertical?y:x,across=vertical?x:y,first=vertical?d.y:d.x;
    return edge>across&&edge<across+n&&along<first+span&&along+n>first;
   });
   if(!threshold)continue;
   if(x===t.x&&y===t.y||x===end.x&&y===end.y)continue;
   size=n-1;
   squeezed.add(x+','+y);
  }
  let clear=true;
  for(let u=0;clear&&u<size;u++)for(let v=0;v<size;v++){
   if((occupants.get((x+u)+','+(y+v))||[]).some(other=>!canPass(other)))clear=false;
  }
  if(clear)open.push(x+','+y);
 }
 const endN=nAt(t,end);for(let x=0;x<endN;x++)for(let y=0;y<endN;y++)if(occupied.has((end.x+x)+','+(end.y+y)))throw Error('落点体型空间阻挡或已占用');
 const allowed=new Set(open),walls=new Set(geometry?.wallEdges||[]),key=p=>p.x+','+p.y;
 const cross=(a,dx,dy)=>{const na=nAt(t,a),q={x:a.x+dx,y:a.y+dy},nb=nAt(t,q);if(dx&&walls.has('v:'+(dx>0?a.x+1:a.x)+':'+a.y)||dy&&walls.has('h:'+(dy>0?a.y+1:a.y)+':'+a.x))return false;for(let x=0;x<na;x++)for(let y=0;y<na;y++)for(let u=0;u<nb;u++)for(let v=0;v<nb;v++){const ax=a.x+x,ay=a.y+y,bx=q.x+u,by=q.y+v;if(bx>=a.x&&bx<a.x+na&&by>=a.y&&by<a.y+na)continue;if(ay===by&&Math.abs(ax-bx)===1&&walls.has('v:'+Math.max(ax,bx)+':'+ay)||ax===bx&&Math.abs(ay-by)===1&&walls.has('h:'+Math.max(ay,by)+':'+ax))return false;}return true;};
 const queue=[{x:t.x,y:t.y}],parents=new Map([[key(t),null]]),costs=new Map([[key(t),0]]),settled=new Set(),terrain=new Set(geometry?.difficultTerrain||[]);let route=null;
 const water=new Set(geometry?.water||[]),swim=model(t)?.speed.swim||geometry?.movementSpeeds?.[t.id]?.swim||0;
 const stepCost=p=>{const n=nAt(t,p);let difficult=false,swimming=false;for(let x=0;x<n;x++)for(let y=0;y<n;y++){const k=(p.x+x)+','+(p.y+y);difficult||=occupied.has(k)||terrain.has(k);swimming||=water.has(k);}return ledger.cellFeet*(1+(squeezed.has(key(p))?1:0)+(difficult?1:0)+(status(ledger,state,t).includes('prone')?1:0)+(swimming&&!swim?1:0));};
 if(allowed.has(key(t))&&allowed.has(key(end)))while(queue.length){
  queue.sort((a,b)=>costs.get(key(a))-costs.get(key(b)));const p=queue.shift();if(settled.has(key(p)))continue;settled.add(key(p));if(key(p)===key(end)){route=[];for(let v=p;v;v=parents.get(key(v)))route.push(v);route.reverse();route.cost=costs.get(key(p));break;}
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   const q={x:p.x+dx,y:p.y+dy};if(!allowed.has(key(q))||settled.has(key(q))||!cross(p,dx,dy))continue;
   if(dx&&dy&&[p,q,{x:p.x+dx,y:p.y},{x:p.x,y:p.y+dy}].some(v=>squeezed.has(key(v))))continue;
   if(dx&&dy&&(!allowed.has((p.x+dx)+','+p.y)||!allowed.has(p.x+','+(p.y+dy))||!cross({x:p.x+dx,y:p.y},0,dy)||!cross({x:p.x,y:p.y+dy},dx,0)))continue;
   const cost=costs.get(key(p))+stepCost(q);if(cost>=(costs.get(key(q))??Infinity))continue;costs.set(key(q),cost);parents.set(key(q),p);queue.push(q);
  }
 }
 if(!route)throw Error('路径被墙、门、棋子或体型空间阻挡');
 if(squeezed.size)for(const p of route)if(squeezed.has(key(p)))p.squeezing=true;
 return route;
}
function attackRoll(state,source,target,action,ledger,b,geometry,roll){
 const d=distance(source,target,ledger.cellFeet),from=status(ledger,state,source),to=status(ledger,state,target);
 if(!visible(source,target,geometry,ledger.cellFeet)||b.cover==='full')throw Error('墙或完全掩护阻挡目标');
 if(d>(action.range?.[1]??action.reach))throw Error('目标超出攻击距离');
 const cover=Math.max(b.cover===2||b.cover===5?b.cover:0,ledger.defenses[target.id]?.cover||0,terrain.cover(state.map,{...target,size:model(target)?.size||target.size},ledger.cellFeet));
 let adv=!!b.adv,dis=!!b.dis;
 const stage=state.narrativeStage,weather=stage&&weatherRules?weatherAttack(state,source,target):{sourceSees:true,targetSees:true,reasons:[]};if(!weather.sourceSees)dis=true;if(!weather.targetSees)adv=true;if(action.range&&!action.spell&&stage&&weatherRules.windAt(stage,stagePoint(stage,source),stagePoint(stage,target))){dis=true;weather.reasons.push('强风：远程武器攻击具有劣势（SRD5.2.1第195页）');}
 if(from.includes('invisible')||to.some(x=>['paralyzed','restrained','stunned','unconscious','blinded'].includes(x)))adv=true;
 if(from.some(x=>['blinded','poisoned','restrained','prone'].includes(x))||to.includes('invisible'))dis=true;
 if(to.includes('prone')){if(d<=5)adv=true;else dis=true;}
 if(ledger.creatures[target.id]?.dodge&&weather.targetSees&&!from.includes('invisible')&&!to.some(x=>['incapacitated','paralyzed','stunned','unconscious','blinded','grappled','restrained'].includes(x))&&visible(target,source,geometry,ledger.cellFeet))dis=true;
 if(action.range&&(d>action.range[0]||state.map.tokens.some(t=>t.id!==source.id&&t.kind==='pc'&&hp(state,t)>0&&distance(source,t,ledger.cellFeet)<=5)))dis=true;
 if(from.includes('frightened'))dis=true;
 if(model(source)?.traits.some(t=>t.name==='Pack Tactics')&&state.map.tokens.some(t=>t.id!==source.id&&t.kind==='npc'&&hp(state,t)>0&&!status(ledger,state,t).some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c))&&distance(t,target,ledger.cellFeet)<=5))adv=true;
 const rolls=Array.from({length:adv!==dis?2:1},()=>int(roll(20),1,20,'攻击骰点')),armor=ac(state,target,ledger)+cover,r=rules.d20(rolls,action.bonus,armor,{adv,dis,attack:true});
 const hit=r.levelId==='critical'||r.levelId==='success',critical=hit&&(r.levelId==='critical'||d<=5&&to.some(c=>['paralyzed','unconscious'].includes(c)));
 return {rolls,bonus:action.bonus,total:r.total,d20:r.d20,ac:armor,mode:adv!==dis?adv?'优势':'劣势':'普通',hit,critical,weatherReasons:weather.reasons};
}
function stagePoint(stage,t){const cols=Math.max(5,Math.ceil((stage.feetAcross||100)/5)),sy=stage.feetDown?100/Math.ceil(stage.feetDown/5):150/cols;return {...t,x:(t.x+.5)*100/cols,y:(t.y+.5)*sy};}
function weatherAttack(state,a,b){const s=state.narrativeStage,cols=Math.max(5,Math.ceil((s.feetAcross||100)/5)),points=t=>{const p=footprint(t),out=[];for(let x=0;x<p.n;x++)for(let y=0;y<p.n;y++)out.push(stagePoint(s,{...t,x:p.x+x,y:p.y+y}));return out;},from=points(a),to=points(b),sourceSees=from.some(p=>to.some(q=>weatherRules.see(s,p,q,state))),targetSees=to.some(q=>from.some(p=>weatherRules.see(s,q,p,state))),reasons=[];if(!sourceSees)reasons.push('天气／光照遮挡目标：劣势');if(!targetSees)reasons.push('目标无法看见攻击者：优势');if(!sourceSees&&!targetSees)reasons.push('双方互不可见，优势与劣势抵消');return {sourceSees,targetSees,reasons};}
function act(input,previous,b,role,roll,geometry){
 geometry=terrain.geometry(input.map,geometry);
 const ledger=copy(previous||base());if(guard(input,ledger,b,role))return {state:input,ledger:previous,duplicate:true,event:ledger.events.find(e=>e.id===b.operationId)};
 const state=copy(input),event={kind:b.action,results:[]};
 if(b.action==='start'){
  if(ledger.on||state.map.combat?.on)throw Error('战斗已开始；请先结束旧战斗');
  const eligible=state.map.tokens.filter(t=>hp(state,t)>0||t.kind==='pc'&&!person(state,t)?.deathSaves?.dead);
  if(eligible.length<2)throw Error('请先放置至少两名战斗参与者');
  ledger.cellFeet=int(b.cellFeet??5,1,30,'每格尺数');ledger.sceneSrc=b.sceneSrc;ledger.on=true;ledger.round=1;ledger.serial++;
  const entries=eligible.map(t=>{const dex=model(t)?.abilities.dex??person(state,t)?.dex;if(!Number.isFinite(dex))throw Error('参与者缺少敏捷');return {t,die:int(roll(20),1,20,'先攻骰点'),bonus:mod(dex),tie:int(roll(20),1,20,'同点先攻骰点')};});
  entries.forEach(e=>{e.total=e.die+e.bonus;e.t.init=e.total});entries.sort((a,b)=>b.total-a.total||b.tie-a.tie||a.t.id.localeCompare(b.t.id));
  ledger.order=entries.map(e=>e.t.id);ledger.index=0;event.initiative=entries.map(e=>({id:e.t.id,roll:e.die,bonus:e.bonus,total:e.total,tie:e.tie}));event.actorId=ledger.order[0];
  event.turn=turnStart(state,ledger,tokens(state,event.actorId),roll);
 }else if(b.action==='next'){
  if(!ledger.on)throw Error('战斗尚未开始');
  const outgoing=tokens(state,ledger.order[ledger.index]);
  for(const c of ledger.conditions[outgoing.id]||[])if(c.repeat){const r=rollSave(state,outgoing,c,ledger,roll);event.results.push({targetId:outgoing.id,condition:c.name,save:r});if(r.success)c.ended=true;else if(c.rounds)c.rounds--;}
  ledger.conditions[outgoing.id]=(ledger.conditions[outgoing.id]||[]).filter(c=>!c.ended&&c.rounds!==0);
  let found=false;for(let i=0;i<ledger.order.length;i++){
   if(++ledger.index>=ledger.order.length){ledger.index=0;ledger.round++;}const t=state.map.tokens.find(t=>t.id===ledger.order[ledger.index]);
   if(t&&(hp(state,t)>0||t.kind==='pc'&&!person(state,t)?.deathSaves?.dead)){found=true;break;}
  }
  if(!found)throw Error('没有还能行动的参与者');ledger.serial++;event.actorId=ledger.order[ledger.index];event.turn=turnStart(state,ledger,tokens(state,event.actorId),roll);
 }else if(b.action==='end'){
  ledger.on=false;ledger.order=[];ledger.index=0;state.map.tokens.forEach(t=>{t.init=null});
 }else if(b.action==='configure'){
  const t=tokens(state,b.targetId),value=b.defense||{};const custom={};
  for(const key of ['immune','resist','vulnerable']){if(!Array.isArray(value[key]||[])||(value[key]||[]).some(x=>!TYPES.includes(x)))throw Error('伤害类型无效');custom[key]=[...new Set(value[key]||[])];}
  custom.conditionImmune=(value.conditionImmune||[]).filter(x=>CONDITIONS.includes(x));custom.type=['elf','undead'].includes(value.type)?value.type:'';custom.acBonus=int(value.acBonus??0,-10,10,'护甲修正');custom.cover=[0,2,5].includes(value.cover)?value.cover:0;if(t.kind==='pc'){if(!['tiny','small','medium','large','huge','gargantuan'].includes(value.size||'medium'))throw Error('体型无效');t.size=value.size||'medium';custom.size=t.size;}ledger.defenses[t.id]=custom;event.targetId=t.id;
 }else if(b.action==='adjust'){
  const t=tokens(state,b.targetId),v=vital(state,t);if(typeof b.reason!=='string'||!b.reason.trim()||b.reason.length>200)throw Error('请写明主持人修正原因');
  const before=v.hp;v.hp=int(b.hp,0,9999,'当前生命值');if(v.hp>0&&t.kind==='pc')delete v.deathSaves;if(t.kind==='pc')t.hp=v.hp;t.t=Date.now();event.results=[{targetId:t.id,before,after:v.hp}];event.reason=b.reason.trim();
 }else if(b.action==='condition'){
  const t=tokens(state,b.targetId);if(!CONDITIONS.includes(b.condition))throw Error('状态无效');if(b.remove)ledger.conditions[t.id]=(ledger.conditions[t.id]||[]).filter(c=>c.name!==b.condition);else condition(state,t,ledger,b.condition);event.targetId=t.id;event.condition=b.condition;event.remove=!!b.remove;
 }else{
  const source=actor(state,ledger,b,b.action!=='move'||ledger.on),m=model(source),entry=ledger.creatures[source.id]||={};event.actorId=source.id;
  if(b.action==='move'){
   int(b.x,0,state.map.size-1,'落点');int(b.y,0,state.map.size-1,'落点');const route=walkRoute(state,source,{x:b.x,y:b.y},ledger,geometry),cost=route.cost;
   if(status(ledger,state,source).some(c=>['grappled','restrained'].includes(c)))throw Error('该怪物的速度为零');
   if(ledger.on&&cost+(entry.moved||0)>(m.speed.walk||0)*(entry.dash?2:1))throw Error('超出本回合移动速度');
   const feared=(ledger.conditions[source.id]||[]).find(c=>c.name==='frightened'&&c.from),enemy=feared&&state.map.tokens.find(t=>t.id===feared.from);
   if(enemy&&visible(source,enemy,geometry,ledger.cellFeet)&&route.some(p=>distance({...source,...p},enemy,ledger.cellFeet)<distance(source,enemy,ledger.cellFeet)))throw Error('恐慌时不能主动靠近恐惧来源');
   source.x=b.x;source.y=b.y;source.t=Date.now();if(ledger.on)entry.moved=(entry.moved||0)+cost;event.path=route;event.cost=cost;
  }else if(b.action==='stand'){
   if(!status(ledger,state,source).includes('prone'))throw Error('怪物没有倒地');const cost=(m.speed.walk||0)/2;if((entry.moved||0)+cost>(m.speed.walk||0))throw Error('剩余移动不足以起身');entry.moved=(entry.moved||0)+cost;ledger.conditions[source.id]=(ledger.conditions[source.id]||[]).filter(c=>c.name!=='prone');
  }else if(b.action==='dash'){
   actionBudget(ledger,source).action=ledger.serial;entry.dash=true;
  }else if(b.action==='dodge'){
   actionBudget(ledger,source).action=ledger.serial;entry.dodge=true;
  }else if(b.action==='attack'){
   const multi=m.multi.find(a=>a.id===b.attackId),single=m.attacks.find(a=>a.id===b.attackId);if(!multi&&!single)throw Error('请从怪物规则条目选择攻击');
   const continuation=entry.multi?.serial===ledger.serial&&entry.multi.id===b.attackId;
   if(!continuation)actionBudget(ledger,source);else if(!b.oneStrike)throw Error('请继续完成已开始的分次多重攻击');
   const fullPlan=multi?multi.parts.flatMap(p=>Array.from({length:p.count},()=>m.attacks.find(a=>a.id===p.attack))):[single];if(fullPlan.some(a=>!a))throw Error('多重攻击来源不完整');
   const offset=continuation?entry.multi.next:0,plan=b.oneStrike&&multi?fullPlan.slice(offset,offset+1):fullPlan;if(!plan.length)throw Error('多重攻击已完成');
   if(!Array.isArray(b.targets)||b.targets.length!==plan.length)throw Error('请为每次攻击选择目标');
   // Validate every target, range, required attribute and reaction flag before rolling.
   const chosen=b.targets.map(id=>tokens(state,id));
   chosen.forEach((t,i)=>{if(t.id===source.id)throw Error('不能攻击自己');if(t.kind==='npc'&&hp(state,t)<=0)throw Error('目标已经倒下');ac(state,t,ledger);const a=plan[i];if(distance(source,t,ledger.cellFeet)>(a.range?.[1]??a.reach)||!visible(source,t,geometry,ledger.cellFeet))throw Error('目标超出距离或被阻挡');if(a.onHit)saveBonus(state,t,a.onHit.ability);if(a.recharge&&entry.cooldowns?.[a.id]===false)throw Error('能力尚未充能');});
   entry.action=ledger.serial;
   for(let i=0;i<plan.length;i++){
    const action=plan[i],target=chosen[i];if(target.kind==='npc'&&hp(state,target)<=0){event.results.push({targetId:target.id,action:action.name,skipped:true});continue;}
    const attack=attackRoll(state,source,target,action,ledger,b,geometry,roll),result={targetId:target.id,action:action.name,attack};
    if(action.recharge){entry.cooldowns||={};entry.cooldowns[action.id]=false;}
    if(attack.hit){
     const components=action.damage.map(c=>({type:c.type,...dice(c.dice,attack.critical,roll)})),damage=mitigate(components,state,target,ledger,{magical:action.spell});result.components=components;result.damage=damage;result.vitals=applyDamage(state,target,damage.total,attack.critical,ledger);
     if(action.condition)condition(state,target,ledger,action.condition,{from:source.id});
     if(action.onHit){const spec=action.onHit,exempt=spec.exempt?.includes(model(target)?.type)||spec.exempt?.includes(ledger.defenses[target.id]?.type),r=exempt?{success:true,exempt:true}:rollSave(state,target,spec,ledger,roll);result.onHitSave=r;
      if(spec.damage){const extra=spec.damage.map(c=>({type:c.type,...dice(c.dice,false,roll)})),taken=mitigate(extra,state,target,ledger,{half:r.success&&spec.half});result.extraDamage=taken;result.extraComponents=extra;result.extraVitals=applyDamage(state,target,taken.total,false,ledger);}
      if(spec.poisonZero&&result.extraDamage?.total>0&&hp(state,target)===0){condition(state,target,ledger,'poisoned',{from:source.id,durationMinutes:60});condition(state,target,ledger,'paralyzed',{from:source.id,durationMinutes:60});if(target.kind==='pc')vital(state,target).deathSaves={successes:0,failures:0,stable:true,dead:false};result.followUp='巨蜘蛛毒素：稳定，中毒与麻痹持续游戏时间1小时；到时由主持移除（恢复HP也不结束）。';}
      if(!r.success&&spec.condition)condition(state,target,ledger,spec.condition,{from:source.id,...spec});
      if(!r.success&&spec.maxHpReduction){const v=vital(state,target);v.hpMax=Math.max(0,v.hpMax-damage.total);v.hp=Math.min(v.hp,v.hpMax);if(v.hpMax===0&&target.kind==='pc')v.deathSaves={...(v.deathSaves||{}),dead:true};if(target.kind==='pc'){target.hp=v.hp;target.hpMax=v.hpMax;}result.maxHp=v.hpMax;}
     }
     if(action.manual)result.followUp=action.manual;
    }
    event.results.push(result);
   }
   event.action=multi?.name||single.name;
   if(b.oneStrike&&multi){const next=offset+1;event.action+=' · 第 '+next+' / '+fullPlan.length+' 次';if(next<fullPlan.length)entry.multi={id:b.attackId,next,serial:ledger.serial};else delete entry.multi;}
  }else if(b.action==='breath'){
   actionBudget(ledger,source);const action=m.saveActions.find(a=>a.id===b.attackId);if(!action)throw Error('请从规则条目选择吐息或豁免能力');if(action.manual)throw Error(action.manual);if(action.condition)throw Error('恐怖威仪与免疫周期请由主持裁定；自动结算当前支持伤害吐息');
   if(entry.cooldowns?.[action.id]===false)throw Error('吐息尚未充能');
   if(!b.aim||!Number.isFinite(b.aim.x)||!Number.isFinite(b.aim.y)||b.aim.x<0||b.aim.y<0||b.aim.x>=state.map.size||b.aim.y>=state.map.size)throw Error('请选择有效吐息方向');
   const chosen=areaTargets(state,source,b.aim,action,ledger,geometry);if(!chosen.length)throw Error('范围内没有目标');chosen.forEach(t=>saveBonus(state,t,action.save.ability));
   const components=action.damage.map(c=>({type:c.type,...dice(c.dice,false,roll)}));entry.action=ledger.serial;if(action.recharge){entry.cooldowns||={};entry.cooldowns[action.id]=false;}
   for(const target of chosen){const save=rollSave(state,target,action.save,ledger,roll),damage=mitigate(components,state,target,ledger,{half:save.success&&action.save.half,magical:false});event.results.push({targetId:target.id,save,damage,vitals:applyDamage(state,target,damage.total,false,ledger)});}
   event.action=action.name;event.aim=b.aim;event.shape=action.shape;event.length=action.length;event.width=action.width;event.components=components;
  }else throw Error('未知怪物行动');
 }
 if(ledger.on){state.map.combat={...state.map.combat,on:true,round:ledger.round,cur:ledger.order[ledger.index],acted:ledger.order.slice(0,ledger.index),at:Date.now()};}
 else if(b.action==='end')state.map.combat={on:false,round:1,cur:'',acted:[],at:Date.now()};
 state.map.at=Date.now();record(ledger,b,event);return {state,ledger,event};
}
function view(ledger,visibleIds,gm,ownedIds=[]){if(!ledger)return null;if(gm)return copy(ledger);const set=new Set(visibleIds),last=ledger.lastEvent,publicState={revision:ledger.revision,on:ledger.on,cellFeet:ledger.cellFeet,round:ledger.round,conditions:Object.fromEntries(ownedIds.filter(id=>set.has(id)).map(id=>[id,(ledger.conditions[id]||[]).map(c=>({name:c.name}))]))};if(!last||last.actorId&&!set.has(last.actorId))return publicState;return {...publicState,lastEvent:{...last,results:(last.results||[]).filter(r=>set.has(r.targetId)),turn:(last.turn||[]).filter(r=>set.has(r.actorId||r.targetId)),initiative:(last.initiative||[]).filter(r=>set.has(r.id))}};}
function protect(previous,incoming,ledger,revision){
 if(!previous||!ledger)return incoming;
 if(ledger.on&&previous.map.bg?.src!==incoming.map.bg?.src)incoming.map=copy(previous.map);
 if(ledger.on)incoming.system=previous.system;
 if(ledger.on&&previous.map.bg?.src===incoming.map.bg?.src)incoming.map.combat=previous.map.combat;
 if(revision!==ledger.revision){
  const chars=new Map(previous.chars.map(c=>[c.id,c]));incoming.chars=incoming.chars.map(c=>{const old=chars.get(c.id);return old?{...c,hp:old.hp,hpMax:old.hpMax,deathSaves:old.deathSaves}:c});
  const old=new Map(previous.map.tokens.map(t=>[t.id,t]));incoming.map.tokens=incoming.map.tokens.map(t=>{const p=old.get(t.id);return p?{...t,hp:p.hp,hpMax:p.hpMax}:t});
 }
 if(ledger.on){const old=new Map(previous.map.tokens.filter(t=>model(t)).map(t=>[t.id,t]));incoming.map.tokens=incoming.map.tokens.map(t=>{const p=old.get(t.id);return p?{...t,x:p.x,y:p.y,init:p.init}:t});}
 const previousTokens=new Map(previous.map.tokens.map(t=>[t.id,t]));incoming.map.tokens=incoming.map.tokens.map(t=>{const old=previousTokens.get(t.id);if(!old)return t;t.size=old.size;if(status(ledger,previous,old).some(c=>['grappled','restrained','paralyzed','stunned','petrified','unconscious'].includes(c)))return {...t,x:old.x,y:old.y};return t;});
 return incoming;
}
function describe(state,event){
 const name=id=>{const t=state.map.tokens.find(t=>t.id===id);return t?person(state,t)?.name||t.name||model(t)?.name||'棋子':'棋子';};
 const head=event.kind==='start'?'战斗开始 · 程序投先攻':event.kind==='next'?'轮到 '+name(event.actorId):event.kind==='end'?'战斗结束':name(event.actorId||event.targetId)+' · '+(event.action||{move:'移动',stand:'起身',dodge:'闪避',configure:'防御设定',adjust:'主持修正',condition:'状态记录'}[event.kind]||event.kind);
 const rows=(event.results||[]).map(r=>name(r.targetId)+'：'+(r.attack?(r.attack.rolls.join('/')+' + '+r.attack.bonus+' = '+r.attack.total+' / AC '+r.attack.ac+' · '+(!r.attack.hit?'失手':r.attack.critical?'暴击':'命中')):r.save?(r.save.automatic?'自动豁免失败':r.save.rolls.join('/')+' + '+r.save.bonus+' = '+r.save.total+' / DC '+r.save.dc+' · '+(r.save.success?'成功':'失败')):'')+(r.damage?' · 伤害 '+r.damage.total:'')+(r.extraDamage?' + 毒素 '+r.extraDamage.total:'')+(r.vitals?' · HP '+r.vitals.before+' → '+(r.extraVitals?.after??r.vitals.after):r.after!=null?' · HP '+r.before+' → '+r.after:'')+(r.followUp?' · '+r.followUp:''));
 return head+(event.reason?' · '+event.reason:'')+(rows.length?'\n'+rows.join('\n'):'');
}
return {turnStart,base,act,view,protect,model,hp,ac,status,footprint,distance,visible,areaTargets,inArea,walkRoute,dice,mitigate,saveBonus,describe,applyDamage,condition,rollSave,TYPES,CONDITIONS};
});
