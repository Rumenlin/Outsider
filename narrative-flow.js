(function(root){
 function meta(m){return m?.data?.narrative;}
 function state(messages,id){const related=messages.filter(m=>meta(m)?.requestId===id);if(related.some(m=>meta(m).kind==='cancel'))return 'cancelled';if(related.some(m=>meta(m).kind==='result'))return 'resolved';if(related.some(m=>meta(m).kind==='roll'))return 'rolled';return 'pending';}
 function open(messages){return messages.some(m=>m.role==='gm'&&meta(m)?.kind==='request'&&['pending','rolled'].includes(state(messages,m.id)));}
 function command(r,system){const mod=r.modifier||0;return system==='dnd'?(r.checkType==='save'?'/save ':'/check ')+r.skill+' dc'+r.dc+(mod>0?' adv':mod<0?' dis':''):'/cc '+r.skill+' '+r.difficulty+(mod?' '+(mod>0?'+':'-')+Math.abs(mod):'');}
 function canPush(messages,request){const r=meta(request),roll=messages.find(m=>meta(m)?.kind==='roll'&&meta(m).requestId===request.id);return !!(r&&!r.pushOf&&(r.activity||'general')==='general'&&r.skill!=='幸运'&&state(messages,request.id)==='rolled'&&roll?.data?.coc&&roll.data.coc.meetsDifficulty===false&&!messages.some(m=>meta(m)?.pushOf===request.id));}
 function requireRules(){return typeof module!=='undefined'?require('./rules-data'):root;}
 function label(c,r){const attr=requireRules().DND_RULES.attributes.some(a=>a.name===r.skill);return c.system==='dnd'?(r.checkType==='save'?r.skill+' 豁免':r.checkType==='attack'?r.skill+' 攻击':attr?r.skill+' 检定':r.skill):r.skill;}
 function ability(c,name){const rules=requireRules();const coc=rules.COC_RULES,dnd=rules.DND_RULES;return (c.skills||[]).some(s=>s.name===name)||(c.system==='dnd'?[...(dnd.skills||[]),...(dnd.attributes||[])]:[...(coc.defaultSkills||[]),...(coc.attributes||[]),{name:'幸运'}]).some(s=>s.name===name);}
 function weatherEffect(r,world){const baseAdv=(r.modifier||0)>0||r.otherAdv===true,baseDis=(r.modifier||0)<0||r.otherDis===true,ordinary={modifier:world?.system==='dnd'?(baseAdv===baseDis?0:baseAdv?1:-1):r.modifier||0,blocked:false,reasons:[]};if(world?.system!=='dnd'||!world.narrativeStage)return ordinary;const weather=typeof module!=='undefined'?require('./src/narrative/stage-weather'):root.StageWeather,stage=world.narrativeStage,actor=stage.elements.find(e=>e.cid===r.cid),target=stage.elements.find(e=>e.id===r.targetId&&e.visible);if(!actor||!weather)return ordinary;let effect;if(r.checkType==='attack')effect=weather.attack(stage,actor,target,world,r.rangedWeapon===true);else if((r.checkType||'check')==='check'&&['察觉','Perception'].includes(r.skill))effect=weather.perception(stage,actor,world,target,r.visual===true);else return ordinary;const adv=baseAdv||!!effect.adv,dis=baseDis||!!effect.dis,reasons=[...(effect.reasons||[])];if(adv&&dis&&!reasons.some(s=>s.includes('抵消')))reasons.push('天气与其他情境合并：优势与劣势抵消，只掷一颗D20');return {modifier:adv===dis?0:adv?1:-1,blocked:!!effect.blocked,reasons};}
 function authorize(incoming,existing,chars,role,uid,src,world){
  const accepted=[],all=[...existing];
  for(const m of incoming){
   const n=meta(m);if(!n){accepted.push(m);all.push(m);continue;}
   if(n.kind==='proposal'){
    const c=chars.find(c=>c.id===n.cid);
    if(m.type!=='chat'||!c||role!=='gm'&&c.ownerUid!==uid||n.src!==src||typeof n.reason!=='string'||!n.reason.trim()||n.reason.length>300)continue;
   }else if(n.kind==='request'){
    const c=chars.find(c=>c.id===n.cid);
    if(!['general','combat','luck'].includes(n.activity||'general')||!Number.isInteger(n.modifier||0)||Math.abs(n.modifier||0)>2||(n.skill==='幸运'&&(n.difficulty!=='normal'||n.modifier)))continue;
    if(!['check','save','attack'].includes(n.checkType||'check')||c?.system!=='dnd'&&n.checkType&&n.checkType!=='check')continue;
    if(c?.system==='dnd'&&n.checkType&&n.checkType!=='check'){const attrs=requireRules().DND_RULES.attributes;if(!attrs.some(a=>a.name===n.skill))continue;}
    if(c?.system==='dnd'&&((n.activity==='luck')||Math.abs(n.modifier||0)>1))continue;
    if(n.pushOf){const parent=all.find(m=>m.id===n.pushOf&&m.role==='gm');const r=meta(parent);if(!parent||!canPush(all,parent)||r.cid!==n.cid||r.skill!==n.skill||r.src!==n.src||r.difficulty!==n.difficulty||typeof n.method!=='string'||n.method.trim().length<5||typeof n.consequence!=='string'||n.consequence.trim().length<5)continue;}
    if(role!=='gm'||m.type!=='chat'||!c||!ability(c,n.skill)||n.src!==src||typeof n.skill!=='string'||!n.skill.trim()||n.skill.length>40||/[\n\r/]/.test(n.skill)||typeof n.reason!=='string'||!n.reason.trim()||n.reason.length>300||!['normal','hard','extreme'].includes(n.difficulty)||!Number.isInteger(n.dc)||n.dc<1||n.dc>40)continue;
   }else{
    const request=all.find(v=>v.id===n.requestId&&meta(v)?.kind==='request'&&v.role==='gm'),r=meta(request);
    if(!request)continue;
    const status=state(all,request.id),c=chars.find(c=>c.id===r.cid);
    if(n.kind==='roll'){
     const weather=weatherEffect(r,world),modifier=weather.modifier;if(weather.blocked)continue;
     if(c?.system!=='dnd'){const expected=modifier>0?'bonus':modifier<0?'penalty':undefined;if(m.data.coc?.bonusMode!==expected||modifier&&m.data.coc?.allTens?.length!==Math.abs(modifier)+1)continue;}else if(m.data.dnd?.mode!==(modifier>0?'优势':modifier<0?'劣势':'')||!!m.data.dnd?.attack!==(r.checkType==='attack')||!!m.data.save!==(r.checkType==='save'))continue;
     if(!c||role!=='gm'&&c.ownerUid!==uid||n.cid!==r.cid||r.src!==src||status!=='pending'||!['rollcc','rolldnd'].includes(m.type)||m.secret||m.type!==(c.system==='dnd'?'rolldnd':'rollcc')||m.data.skill!==label(c,r)||c.system==='dnd'&&m.data.dnd?.dc!==r.dc||c.system!=='dnd'&&m.data.coc?.difficulty!==r.difficulty)continue;n.weatherReasons=weather.reasons;
    }else if(n.kind==='result'){
     if(role!=='gm'||m.type!=='chat'||status!=='rolled'||!m.text?.trim())continue;
    }else if(n.kind==='cancel'){
     if(role!=='gm'||m.type!=='chat'||!['pending','rolled'].includes(status))continue;
    }else continue;
   }
   accepted.push(m);all.push(m);
  }
  return accepted;
 }
 const api={meta,state,open,command,label,canPush,authorize,weatherEffect};if(typeof module!=='undefined')module.exports=api;else root.NarrativeFlow=api;
})(typeof window!=='undefined'?window:globalThis);
