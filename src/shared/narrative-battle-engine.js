(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./battle-rules'),require('../../rules-engine'),require('../../rules-data').COC_RULES.charCreation.buildTable,require('../dnd/monster-stats'),require('../../monster-data'),require('../narrative/direction-catalog'),require('../dnd/initiative-roster'));else root.NarrativeBattleEngine=factory(root.BattleRules,root.RulesEngine,root.COC_RULES.charCreation.buildTable,root.DndMonsterStats,root.MonsterLibrary,root.DirectionCatalog,root.DndInitiativeRoster);})(typeof window==='undefined'?globalThis:window,function(battleRules,rules,table,monsterStats,library,directions,Initiative){
'use strict';
const {number,check,outcome,sortOrder,injury,die}=battleRules;
function participant(row,state,dnd,initiativeRolls){
 const pc=row.cid?state.chars.find(c=>c.id===row.cid&&(!c.system||c.system===state.system)):null;
 const baseMonster=!pc&&dnd&&row.modelKey?monsterStats[row.modelKey]:null,sourceUnit=state.narrativeStage?.elements.find(e=>e.id===row.stageId),variant=baseMonster?.variants?.[sourceUnit?.variantId],monster=variant?{...baseMonster,...variant}:baseMonster;if(row.modelKey&&(dnd?!monster:!row.modelKey.startsWith('coc-')||!directions[row.modelKey]))throw Error('怪物模板无效');if(!dnd&&!pc&&row.confirmed!==true)throw Error('请守密人按COC资料确认数值与特殊能力');if(row.stageId&&state.narrativeStage){const unit=state.narrativeStage.elements.find(e=>e.id===row.stageId);if(!unit||!unit.visible||(dnd&&pc?unit.kind!=='investigator'||unit.cid!==pc.id:dnd?(unit.statKey||unit.modelKey)!==row.modelKey:unit.modelKey!==row.modelKey))throw Error('场景参与者已变化');}
 if(row.cid&&!pc)throw Error('角色已经变化，请重新选择');
 const name=String(pc?pc.name:row.name||monster?.name||'').trim();
 if(!name||name.length>64)throw Error('请填写公开称呼');
 const dex=number(pc?.dex??monster?.abilities.dex??row.score);
 const person={name,...(pc?{cid:pc.id}:{}),...(row.stageId?{stageId:String(row.stageId).slice(0,80)}:{}),...(row.modelKey?{modelKey:row.modelKey}:{})};
 if(dnd){
  const adjustment=pc?Initiative.adjustments(pc):{bonus:0,adv:false},unit=state.narrativeStage?.elements.find(e=>pc?e.cid===pc.id:e.id===row.stageId),adv=!!row.adv||adjustment.adv,dis=!!row.dis||!!unit?.conditions?.includes('poisoned'),modifier=number(row.mod??0,-99,99)+Math.floor((dex-10)/2)+adjustment.bonus;
  const initiativeGroup=monster?row.modelKey+':'+(row.total==null?'auto:'+modifier+':'+(adv===dis?'normal':adv?'adv':'dis'):'manual:'+row.total):'';
  let rolled=null,rolls=[];if(row.total==null){if(initiativeGroup&&initiativeRolls.has(initiativeGroup)){rolls=initiativeRolls.get(initiativeGroup);}else{rolls=Array.from({length:adv!==dis?2:1},()=>die(20));if(initiativeGroup)initiativeRolls.set(initiativeGroup,rolls);}rolled=adv!==dis?(adv?Math.max(...rolls):Math.min(...rolls)):rolls[0];}
  const speed=row.speed??pc?.speed??(monster?(monster.speed.walk||0):undefined);if(speed!=null)number(speed,0,999);
  return {person,initiativeGroup,rolls,base:rolled===null?number(row.total,-99,999):rolled+modifier,rolled,modifier,baseSpeed:speed,speed,...(monster?{hp:sourceUnit?.hp??monster.hp,hpMax:sourceUnit?.hpMax??monster.hp,dead:(sourceUnit?.hp??monster.hp)===0}: {})};
 }
 const build=pc&&Number.isFinite(pc.str+pc.siz)?table.find(t=>t.max>=pc.str+pc.siz)?.build:null;
 return {person,base:dex,skill:number(row.skill??(pc?pc.skills?.find(s=>s.name==='斗殴')?.value??25:undefined)),
  dodge:number(row.dodge??(pc?pc.skills?.find(s=>s.name==='闪避')?.value??Math.floor(dex/2):undefined)),
  ready:row.ready===true,tie:number(row.tie??0),build:number(row.build??(pc?build??0:undefined),-5,30),
  attacks:pc?1:number(row.attacks,1,10),defenses:0,...(!pc&&row.hp!=null?{hp:number(row.hp,1,9999),hpMax:row.hp}: {})};
}
return function battle(scenario,state,b){
 const j=scenario.journal,active=j.battle,dnd=state.system==='dnd';
 if(b.action==='battleStart'){
  if(active)throw Error('战斗已开始');
  if(!Array.isArray(b.rows)||b.rows.length<2||b.rows.length>32)throw Error('请选择 2 至 32 名参与者');
  const initiativeRolls=new Map(),entries=b.rows.map((row,slot)=>({...participant(row,state,dnd,initiativeRolls),slot}));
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
  if(next){next.used=0;next.bonus=false;next.reaction=false;next.move=0;next.speed=next.baseSpeed;delete next.dash;delete next.dodge;delete next.disengage}
  return '第 '+active.round+' 轮 · '+active.order[active.index].name+' 行动';
 }
 if(!entry)throw Error('请先结束旧版战斗');
 const t=active.pending?.target??b.target,target=stats[t];
 const pc=state.chars.find(c=>c.id&&c.id===target?.person.cid);
 if(b.action==='battleDamage'){
  if(!pc&&target?.hpMax&&Number.isInteger(t)&&!target.dead){number(b.amount,1,9999);target.hp=Math.max(0,target.hp-b.amount);if(!target.hp){target.dead=true;target.condition='倒下';}return target.person.name+' 受到 '+b.amount+' 点伤害'+(target.dead?' · 倒下':'');}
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
  if(b.action==='battleDndAction'){
   if(!['dodge','disengage'].includes(b.kind)||entry.used||entry.dead)throw Error('当前无法使用此动作');const unit=state.narrativeStage?.elements.find(e=>e.id===actor.stageId||actor.cid&&e.cid===actor.cid),c=state.chars.find(c=>c.id===actor.cid);if(b.actorId&&unit?.id!==b.actorId)throw Error('请等待所选棋子的回合');if(c&&c.hp===0||unit?.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c)))throw Error('当前状态无法采取动作');entry.used=1;entry[b.kind]=true;if(unit){state.narrativeStage.rulesLedger||={creatures:{}};const ledger=state.narrativeStage.rulesLedger;ledger.creatures||={};const resource=ledger.creatures[unit.id]||={};resource[b.kind]=true;}return actor.name+' 使用'+(b.kind==='dodge'?'闪避：符合可见性等条件的攻击具有劣势，敏捷豁免具有优势，至自己下一回合开始':'撤离：本回合移动不引发借机攻击');
  }
  if(b.action==='battleSlot'){
   const slot=b.slot;
   if(slot==='dash'&&!entry.used){
    const unit=state.narrativeStage?.elements.find(e=>actor.stageId?e.id===actor.stageId:actor.cid&&e.cid===actor.cid);
    if(b.actorId&&b.actorId!==unit?.id)throw Error('请等待所选棋子的回合');
    if(entry.dead||state.chars.some(c=>c.id===actor.cid&&c.hp===0)||unit?.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c)))throw Error('当前状态无法采取动作');
    entry.used=1;entry.dash=true;return actor.name+' 使用疾走，额外获得等于速度的移动额度';}
   if(slot==='reaction'&&Number.isInteger(t)&&target&&!target.reaction){target.reaction=true;return target.person.name+' 使用反应'}
   if(slot==='bonus'&&!entry.bonus){entry.bonus=true;return actor.name+' 使用附赠动作'}
   if(slot==='action'&&!entry.used){entry.used=1;return actor.name+' 使用动作'}
   if(slot==='move'){
    const speed=entry.speed??number(b.speed,0,999),distance=number(b.distance,1,999);
    if((entry.move||0)+distance>speed*(entry.dash?2:1))throw Error('超过本回合移动额度');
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

});
