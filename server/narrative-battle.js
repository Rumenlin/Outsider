'use strict';
const {number,check,outcome,sortOrder,injury,die}=require('./battle-rules');
const rules=require('../rules-engine');
const table=require('../rules-data').COC_RULES.charCreation.buildTable;
function participant(row,state,dnd){
 const pc=row.cid?state.chars.find(c=>c.id===row.cid&&(!c.system||c.system===state.system)):null;
 if(row.cid&&!pc)throw Error('角色已经变化，请重新选择');
 const name=String(pc?pc.name:row.name||'').trim();
 if(!name||name.length>64)throw Error('请填写公开称呼');
 const dex=number(pc?.dex??row.score);
 const person={name,...(pc?{cid:pc.id}:{})};
 if(dnd){
  const modifier=number(row.mod??0,-99,99)+Math.floor((dex-10)/2);
  const rolled=row.total==null?die(20):null;
  return {person,base:rolled===null?number(row.total,-99,999):rolled+modifier,rolled,modifier};
 }
 const build=pc&&Number.isFinite(pc.str+pc.siz)?table.find(t=>t.max>=pc.str+pc.siz)?.build:null;
 return {person,base:dex,skill:number(row.skill??pc?.skills?.find(s=>s.name==='斗殴')?.value??25),
  dodge:number(row.dodge??pc?.skills?.find(s=>s.name==='闪避')?.value??Math.floor(dex/2)),
  ready:row.ready===true,tie:number(row.tie??0),build:number(row.build??build??0,-5,30),
  attacks:pc?1:number(row.attacks??1,1,10),defenses:0};
}
module.exports=function battle(scenario,state,b){
 const j=scenario.journal,active=j.battle,dnd=state.system==='dnd';
 if(b.action==='battleStart'){
  if(active)throw Error('战斗已开始');
  if(!Array.isArray(b.rows)||b.rows.length<2||b.rows.length>32)throw Error('请选择 2 至 32 名参与者');
  const entries=b.rows.map((row,slot)=>({...participant(row,state,dnd),slot}));
  if(new Set(entries.map(e=>e.person.name)).size!==entries.length)throw Error('请使用不同的公开称呼');
  scenario.battleStats=sortOrder(entries,dnd);
  const order=scenario.battleStats.map(e=>e.person);
  j.battle={round:1,index:0,order};
  return '战斗开始 · '+order.map(p=>p.name).join(' → ');
 }
 if(!active)throw Error('当前没有战斗');
 const stats=scenario.battleStats,i=active.index,actor=active.order[i],entry=stats?.[i];
 if(b.action==='battleEnd'&&active.pending)throw Error('请先处理或撤回对抗');
 if(b.action==='battleEnd'){
  delete j.battle;delete scenario.battleStats;
  return '战斗结束 · 共 '+active.round+' 轮';
 }
 if(active.pending&&b.action!=='battleDefend'&&b.action!=='battleCancel')throw Error('等待防守回应');
 if(b.action==='battleNext'){
  if(++active.index===active.order.length){
   active.index=0;active.round++;
   if(stats&&!dnd){
    for(const s of stats){s.used=0;s.defenses=0;s.ready=s.nextReady??s.ready;delete s.nextReady}
    scenario.battleStats=sortOrder(stats.sort((a,b)=>a.slot-b.slot),false);
    active.order=scenario.battleStats.map(s=>s.person);
   }
  }
  const next=scenario.battleStats?.[active.index];
  if(next){next.used=0;next.bonus=false;next.reaction=false;next.move=0;delete next.speed}
  return '第 '+active.round+' 轮 · '+active.order[active.index].name+' 行动';
 }
 if(!entry)throw Error('请先结束旧版战斗');
 const t=active.pending?.target??b.target,target=stats[t];
 const pc=state.chars.find(c=>c.id&&c.id===target?.person.cid);
 if(b.action==='battleDamage'){
  if(!Number.isInteger(t)||!pc||target.dead||pc.deathSaves?.dead)throw Error('请选择存活的角色');
  const result=injury(pc,b.amount,dnd,b.critical===true);
  if(result)target.condition=result;
  if(result==='死亡')target.dead=true;
  return pc.name+' 受到 '+b.amount+' 点伤害'+(result?' · '+result:'');
 }
 if(b.action==='battleSave'&&dnd){
  if(t!==i||!pc||pc.hp!==0||entry.savedRound===active.round)throw Error('当前无需死亡豁免');
  const s=rules.deathSave(pc.deathSaves,die(20));
  if(s.blocked)throw Error('当前无需死亡豁免');
  entry.savedRound=active.round;
  if(s.hp)pc.hp=s.hp;
  pc.deathSaves={successes:s.successes,failures:s.failures,stable:s.stable,dead:s.dead};
  entry.condition=s.dead?'死亡':s.hp?'恢复 1 HP':s.stable?'稳定':'成功 '+s.successes+' / 失败 '+s.failures;
  return actor.name+' 死亡豁免 '+s.roll+' · '+entry.condition;
 }
 if(dnd){
  if(b.action==='battleSlot'){
   const slot=b.slot;
   if(slot==='reaction'&&Number.isInteger(t)&&target&&!target.reaction){target.reaction=true;return target.person.name+' 使用反应'}
   if(slot==='bonus'&&!entry.bonus){entry.bonus=true;return actor.name+' 使用附赠动作'}
   if(slot==='action'&&!entry.used){entry.used=1;return actor.name+' 使用动作'}
   if(slot==='move'){
    const speed=entry.speed??number(b.speed,0,999),distance=number(b.distance,1,999);
    if((entry.move||0)+distance>speed)throw Error('超过本回合移动额度');
    entry.speed=speed;entry.move=(entry.move||0)+distance;
    return actor.name+' 已移动 '+entry.move+' / '+speed+' 尺';
   }
   throw Error('行动额度已用完或目标无效');
  }
  throw Error('请先结束战斗');
 }
 
 if(b.action==='battleDelay'){
  if(!Number.isInteger(t)||!target||t<=i||entry.used)throw Error('请选择尚未行动的后续参与者');
  stats.splice(t,0,stats.splice(i,1)[0]);
  active.order=stats.map(s=>s.person);
  stats[i].used=0;
  return actor.name+' 延迟到 '+target.person.name+' 之后行动，仅本轮有效';
 }
 if(b.action==='battleReady'){
  entry.nextReady=!!b.ready;
  return actor.name+' 的下一轮行动顺序已更新';
 }
 if(b.action==='battleCancel'&&active.pending){
  delete active.pending;entry.used--;return '已撤回本次对抗';
 }
 if(b.action==='battleStrike'){
  if(entry.ready)throw Error('就绪加值仅用于射击，不能按提前的顺序进行近战');
  if(!Number.isInteger(t)||!target||t===i||target.dead||entry.dead)throw Error('请检查参与者');
  if((entry.used||0)>=entry.attacks)throw Error('本轮攻击次数已用完');
  const gap=b.maneuver?Math.max(0,target.build-entry.build):0;
  if(gap>=3)throw Error('体格差达到 3，战技无效');
  const bonus=number(b.bonus??0,-2,2)+(target.defenses>=target.attacks?1:0)-gap;
  active.pending={target:t,bonus:Math.max(-2,Math.min(2,bonus)),maneuver:!!b.maneuver};
  entry.used=(entry.used||0)+1;
  return actor.name+' 对 '+target.person.name+' 发起'+(b.maneuver?'战技':'近战')+'，等待回应';
 }
 if(b.action==='battleDefend'&&active.pending){
  const {bonus,maneuver}=active.pending,mode=b.mode;
  if(!['dodge','fight','none'].includes(mode))throw Error('回应无效');
  const a=check(entry.skill,bonus),d=mode==='none'?null:check(mode==='fight'?target.skill:target.dodge,0);
  if(d)target.defenses++;
  const verdict=outcome(a.rank,d?.rank??0,mode);
  delete active.pending;
  return actor.name+' '+a.label+' / '+target.person.name+' '+(d?d.label:'未应对')+' · '+
   ({hit:maneuver?'战技成功':'命中',counter:'反击命中，按普通伤害处理',avoid:'闪避成功',miss:'双方未命中'})[verdict];
 }
 throw Error('请先结束战斗');
};
