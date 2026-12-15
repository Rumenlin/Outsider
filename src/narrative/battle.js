function renderStoryBattle(box,j,finished,{state,esc,openModal,closeModal,roomHeaders,toast,free=false}){
 if(!j.battle&&box.dataset.targetTurn){
  delete box.dataset.targetTurn;delete box.dataset.targetIndex;
  for(const e of document.querySelectorAll('#stageBoard .stage-unit'))e.classList.remove('turn-actor','turn-target');
 }
 if(finished)return;
 const active=j.battle,gm=state.isGM,revision=free?(state.sessionBattle?.revision||0):state.roomRevision;
 if(!gm&&!active)return;
 const bar=document.createElement('div');
 bar.className='story-battle';
 const actions=box.querySelector('.short-scene-actions');
 if(active&&actions)actions.remove();
 if(active){
  const current=active.order[active.index];
  bar.innerHTML='<strong role="status">第 '+active.round+' 轮 · '+esc(current.name)+' 行动</strong><div class="story-order">'+active.order.map((p,i)=>'<span '+(i===active.index?'aria-current="step"':'')+'>'+esc(p.name)+'</span>').join('')+'</div>';
  if(gm)bar.insertAdjacentHTML('beforeend','<button class="btn btn-primary" data-next>下一位</button> <button class="btn" data-end>结束战斗</button>');
  box.prepend(bar);
 }else{
  bar.innerHTML=state.system==='dnd'?'<button class="btn btn-primary" data-battle-quick>开始战斗</button><button class="btn btn-ghost" data-battle-config>调整参战者</button>':'<button class="btn">发起战斗</button>';
  const quickArea=!free&&state.system==='dnd'&&box.querySelector('.story-quick');
  (quickArea||actions||box).append(bar);
 }
 const dnd=state.system==='dnd',stats=free?state.sessionBattle?.battleStats:state.narrativeNotes?.battleStats;
 const btn=(label,fn,root=bar)=>{
  const el=document.createElement('button');el.className='btn';el.textContent=label;
  el.onclick=()=>fn(el);root.append(el);return el;
 };
 const input=(label,value='',min=0,max=999)=>'<label>'+label+'<input type="number" aria-label="'+label+'" min="'+min+'" max="'+max+'" value="'+esc(String(value))+'"></label>';
 const val=(el,label)=>el.querySelector('[aria-label="'+label+'"]').valueAsNumber;
 if(active&&dnd&&window.DndSlots){
  const turnRow=active.order[active.index];
  for(const c of state.chars){
   if(!gm&&(!window.EW_UID||c.ownerUid!==window.EW_UID))continue;
   const p=DndSlots.read(state.slotBook,c);
   if(!p)continue;
   const check=p.focus?.checks[0],acting=turnRow.cid===c.id;
   if(!check&&!acting)continue;
   const total=values=>values.reduce((sum,n)=>sum+n,0);
   const button=document.createElement('button');
   button.className='btn turn-spell';button.type='button';
   button.dataset.dndSlots=c.id;button.dataset.quickSlot='1';
   button.textContent=check?c.name+' · 专注 DC '+check.dc+(p.focus.checks.length>1?' × '+p.focus.checks.length:''):
    (p.pact?'契约位 ':'法术位 ')+total(p.remaining)+' / '+total(p.limits);
   button.title=c.name+(p.focus?' · 正在专注 '+p.focus.name:' · 记录施法');
   if(check)button.classList.add('pending-save');
   bar.append(button);
  }
 }
 // Keep the same turn and revision for menu and bar, including custom adventures.
 if(dnd&&active&&!active.pending){
  const who=active.order[active.index],pc=state.chars.find(c=>c.id===who.cid);
  const pawn=state.narrativeStage?.elements.find(u=>u.visible&&u.kind==='investigator'&&u.cid===who.cid&&(!who.stageId||u.id===who.stageId));
  if(pc&&pawn&&(gm||window.EW_UID&&pc.ownerUid===window.EW_UID)){
   const info=gm?stats?.[active.index]:state.sessionBattle?.ownResources?.[who.cid];
   const spent=!!(info?.action||info?.used),blocked=pc.hp===0||pawn.conditions?.some(c=>['incapacitated','paralyzed','stunned','unconscious','petrified'].includes(c));
   const wrap=document.createElement('div');wrap.className='player-turn-tools';
   const remaining=Number.isFinite(info?.speed)?Math.max(0,info.speed*(info.dash?2:1)-(info.move||0)):null;
   const hint=document.createElement('button');
   hint.type='button';hint.className='btn';hint.title='定位并选中棋子';
   hint.onclick=()=>window.NarrativeStage?.focusActor(pawn.id);
   hint.textContent=(gm?who.name:'你的回合 · '+who.name)+(remaining==null?'':' · 剩余 '+remaining+' 尺')+
    (blocked?' · 无法行动':spent?' · '+(info.dash?'已疾走':info.dodge?'已闪避':info.disengage?'已撤离':'动作已用'):' · 动作可用');
   wrap.append(hint);
   const origin={actorId:pawn.id,expectedScene:state.narrativeScenario?.current,sceneEpoch:state.narrativeStage.epoch};
   for(const [kind,label,tip] of [['dash','疾走','增加移动额度'],['disengage','撤离','本回合移动不引发借机攻击'],['dodge','闪避','持续到下回合开始']]){
    const button=btn(label,async b=>{
     if(wrap.dataset.pending)return;
     wrap.dataset.pending='1';
     try{await send(b,kind==='dash'?'battleSlot':'battleDndAction',null,{...origin,...(kind==='dash'?{slot:'dash'}:{kind})});}
     finally{delete wrap.dataset.pending;}
    },wrap);
    button.title='消耗动作 · '+tip;button.disabled=blocked||spent;button.dataset.turnMove=kind;
   }
   bar.dataset.turnUnit=pawn.id;bar.append(wrap);
  }
 }
 const local=active?.order[active.pending?.target];
 if(local){
  bar.querySelector('[data-next]')?.remove();
  const line=document.createElement('strong');
  line.textContent=local.name+' · '+(active.pending.maneuver?'战技':'近战')+'应对';
  bar.append(line);
  if(gm||state.chars.some(c=>c.id===local.cid&&c.ownerUid===window.EW_UID)){
   for(const [mode,label] of [['dodge','闪避'],['fight','反击'],...(gm?[['none','不应对']]:[])]){
    btn(label,b=>send(b,'battleDefend',null,{mode}));
   }
  }
  if(gm)btn('撤回对抗',b=>send(b,'battleCancel'));
 }
 if(!gm){
  if(local)box.prepend(bar);
  return;
 }

 async function send(button,action,rows,extra={}){
  if(button.disabled)return;
  button.disabled=true;
  try{
   const operationId=window.StateSync.operationId();
   const body={action,rows,revision,operationId,sceneSrc:state.map.bg?.src,...extra};
   if(free&&!window.EW_NET?.enabled){const out=SessionBattle.act(state,state.sessionBattle,body,{role:gm?'gm':'player',uid:window.EW_UID},true);if(!out.duplicate&&body.action==='battleDamage')DndSlots.damage(out.state.slotBook,state,out.state,out.state.narrativeStage);EW.applyRemoteState(out.state);EW.save();if(button.id==='battleConfirm')closeModal();return;}
   const r=await fetch(free?'api/session-battle':'api/narrative-action',{method:'POST',headers:roomHeaders(),body:JSON.stringify(body)});
   const out=await r.json();
   if(!r.ok)throw Error(out.error);
   if(free&&out.state)EW.applyRemoteState(out.state);
   if(button.isConnected&&button.id==='battleConfirm')closeModal();
  }catch(e){
   button.disabled=false;
   const error=document.getElementById('battleError');
   if(error)error.textContent=e.message;else toast(e.message);
  }
 }
 function dialog(end){
  const dnd=state.system==='dnd';
  const people=state.chars.filter(c=>!c.system||c.system===state.system);
  const row=c=>{
   const skill=name=>c?.skills?.find(s=>s.name===name)?.value;
   const dex=c?.dex??'';
   const build=c&&Number.isFinite(c.str+c.siz)?COC_RULES.charCreation.buildTable.find(t=>t.max>=c.str+c.siz)?.build:undefined;
   return '<div class="battle-entry"><label><input type="checkbox" checked> '+
    (c?'<span>'+esc(c.name)+'</span>':'<input aria-label="公开称呼" maxlength="64" placeholder="NPC 公开称呼">')+
    '</label>'+(c?'<span>DEX '+esc(String(dex))+'</span>':input('敏捷',dex))+
    '<details><summary>'+(dnd?'先攻修正与手动总值':'战斗技能、闪避、体格及特殊顺序')+'</summary><div class="battle-fields">'+
    (dnd?input('移动速度',c?.speed??'',0,999)+input('额外修正',0,-99,99)+input('已掷总值','',-99)+'<label><input type="checkbox" data-init-adv> 额外先攻优势</label><label><input type="checkbox" data-init-dis> 先攻劣势</label>':
     input('战斗技能',skill('斗殴')??(c?25:''))+input('闪避',skill('闪避')??(dex?Math.floor(dex/2):''))+input('体格',build??(c?0:''),-5,30)+
     input('同值优先级',0)+(c?'':input('每轮攻击次数','',1,10)+input('生命值（可选）','',1,9999)+'<label><input type="checkbox" data-coc-confirm> 已按COC资料确认数值与特殊能力</label>')+'<label><input type="checkbox" data-ready> 已就绪射击，本轮先攻 +50</label>')+
    '</div></details></div>';
  };
  const body=end?'<p>结束后清除当前顺序，保留公开行动记录。角色状态由主持人另行确认。</p>':
   '<p>'+(dnd?'自动掷 d20 加敏捷调整值。同组相同怪物模板及修正共用一次先攻，组内按列表顺序行动；同值时以组为单位加掷 d20。特殊先攻可填已掷总值替代。':'按敏捷降序，同值比较战斗技能。仍相同时由主持人填写优先级。')+'仅公开名字和顺序。</p><div id="battleRoster">'+people.map(row).join('')+(!people.length?row()+row():'')+'</div><button class="btn" id="battleAdd">＋ 临时参与者</button>';
  openModal(end?'结束战斗':'安排先攻',body+'<p id="battleError" role="alert"></p>','<button class="btn" data-close>取消</button><button class="btn btn-primary" id="battleConfirm">'+(end?'确认结束':'公布顺序')+'</button>');
  const list=document.getElementById('battleRoster');
  if((free||dnd)&&list){for(const unit of state.narrativeStage?.elements||[]){if(!unit.visible||!['monster','npc'].includes(unit.kind))continue;const m=dnd?DndMonsterStats[unit.statKey||unit.modelKey]:null;if(dnd&&!m)continue;list.insertAdjacentHTML('beforeend',row());const el=list.lastElementChild;el.dataset.modelKey=dnd?(unit.statKey||unit.modelKey):unit.modelKey;if((unit.faction||(unit.kind==='npc'?'neutral':'hostile'))!=='hostile'||!dnd||unit.hp===0)el.querySelector('input[type=checkbox]').checked=false;el.dataset.stageId=unit.id;el.querySelector('[aria-label="公开称呼"]').value=unit.label;if(dnd){el.querySelector('[aria-label="敏捷"]').value=m.abilities.dex;el.querySelector('[aria-label="移动速度"]').value=m.speed.walk||0;}else el.querySelector('details').insertAdjacentHTML('afterbegin','<p>请核对该COC生物／人物的数据；造型不授予战斗能力，特殊能力另由守密人处理。</p>');}}

  if(list)document.getElementById('battleAdd').onclick=()=>{
   if(list.children.length>=32)return;
   list.insertAdjacentHTML('beforeend',row());
   list.lastElementChild.querySelector('[aria-label="公开称呼"]').focus();
  };
  document.getElementById('battleConfirm').onclick=e=>{
   if(end)return send(e.currentTarget,'battleEnd');
   const rows=Array.from(list.children).flatMap((el,i)=>{
    if(!el.querySelector('input[type=checkbox]').checked)return [];
    const c=people[i],data=c?{cid:c.id}:{name:el.querySelector('[aria-label="公开称呼"]').value,score:val(el,'敏捷'),...(el.dataset.modelKey?{modelKey:el.dataset.modelKey,stageId:el.dataset.stageId}:{})};
    if(dnd)return [{...data,speed:Number.isFinite(val(el,'移动速度'))?val(el,'移动速度'):undefined,mod:val(el,'额外修正'),adv:!!el.querySelector('[data-init-adv]')?.checked,dis:!!el.querySelector('[data-init-dis]')?.checked,total:Number.isFinite(val(el,'已掷总值'))?val(el,'已掷总值'):undefined}];
    return [{...data,skill:val(el,'战斗技能'),dodge:val(el,'闪避'),build:val(el,'体格'),tie:val(el,'同值优先级'),
     ready:el.querySelector('[data-ready]').checked,attacks:c?1:val(el,'每轮攻击次数'),confirmed:c?true:el.querySelector('[data-coc-confirm]').checked,...(!c&&Number.isFinite(val(el,'生命值（可选）'))?{hp:val(el,'生命值（可选）')}: {})}];
   });
   send(e.currentTarget,'battleStart',rows);
  };
 }
 if(!active){const quick=bar.querySelector('[data-battle-quick]');if(quick){quick.title='桌面上的玩家与敌对怪物自动投先攻；中立NPC不默认参战';quick.onclick=()=>{try{const rows=DndInitiativeRoster.build(state);
   send(quick,'battleStart',rows,free?{}:{quick:true,sceneEpoch:state.narrativeStage?.epoch});
  }catch(e){dialog(false);const error=document.getElementById('battleError');if(error)error.textContent=e.message;}};bar.querySelector('[data-battle-config]').onclick=()=>dialog(false);}else bar.querySelector('button').onclick=()=>dialog(false);}
 else{
  const next=bar.querySelector('[data-next]');
  if(next)next.onclick=e=>send(e.currentTarget,'battleNext');
  if(stats&&!local)controls();
  bar.querySelector('[data-end]').onclick=()=>dialog(true);
 }
 function controls(){
  const i=active.index,entry=stats[i],people=active.order;
  const line=document.createElement('div');
  line.className='battle-fields';
  bar.append(line);
  const roster=people.map((p,k)=>'<option value="'+k+'" '+(k===(i+1)%people.length?'selected':'')+'>'+esc(p.name)+'</option>').join('');
  line.innerHTML='<label>目标<select aria-label="战斗目标">'+roster+'</select></label>';
  const target=()=>Number(line.querySelector('select').value);
  if(!dnd){
   line.insertAdjacentHTML('beforeend','<label>情境骰<select aria-label="情境骰"><option value="0">正常</option><option value="1">奖励 1</option><option value="2">奖励 2</option><option value="-1">惩罚 1</option><option value="-2">惩罚 2</option></select></label>');
   for(const [label,maneuver] of [['近战',false],['战技',true]]){
    btn(label,b=>send(b,'battleStrike',null,{target:target(),maneuver,bonus:valSelect()}),line).disabled=entry.ready||(entry.used||0)>=entry.attacks;
   }
   function valSelect(){return Number(line.querySelector('[aria-label="情境骰"]').value)}
   if(!entry.used&&i<people.length-1)btn('延迟至目标之后',b=>send(b,'battleDelay',null,{target:target()}),line);
   const ready=entry.nextReady??entry.ready;
   btn(ready?'下轮取消 +50':'下轮就绪 +50',b=>send(b,'battleReady',null,{ready:!ready}),line);
  }else{
   for(const [slot,label] of [['action','动作'],['bonus','附赠动作'],['reaction','目标使用反应']]){
    btn(label,b=>send(b,'battleSlot',null,{slot,target:target()}),line).disabled=slot==='action'?!!entry.used:slot==='bonus'?!!entry.bonus:false;
   }
   if(!bar.dataset.turnUnit)btn('疾走 · 消耗动作',b=>send(b,'battleSlot',null,{slot:'dash'}),line).disabled=!!entry.used;
   if(!free)btn('移动 '+(entry.move||0)+' 尺',()=>{
    openModal('记录移动',input('本回合总额度',entry.speed??30)+input('本次移动',5,1)+'<p id="battleError" role="alert"></p>','<button class="btn" id="battleConfirm">确认移动</button>');
    document.getElementById('battleConfirm').onclick=e=>send(e.currentTarget,'battleSlot',null,{slot:'move',speed:val(document,'本回合总额度'),distance:val(document,'本次移动')});
   },line);
   if(state.chars.some(c=>c.id===people[i].cid&&c.hp===0))btn('死亡豁免',b=>send(b,'battleSave',null,{target:i}),line);
  }
  const damage=btn('扣除伤害',()=>{
   const t=target();
   openModal('确认伤害 · '+people[t].name,input('实际扣除 HP','',1,9999)+
    (dnd?'<label><input type="checkbox" id="battleCritical"> 重击</label>':'')+
    '<p>请先结算护甲与减免。确认后立即修改角色生命值，可能触发昏迷或死亡。</p><p id="battleError" role="alert"></p>',
    '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="battleConfirm">确认扣除</button>');
   const amount=document.querySelector('#modalBody [aria-label="实际扣除 HP"]');
   amount.focus();
   if(dnd){
    const targetChar=state.chars.find(c=>c.id===people[t].cid);
    const readout=document.createElement('p');
    readout.setAttribute('role','status');
    amount.closest('label').after(readout);
    amount.oninput=()=>{
     const n=amount.valueAsNumber;
     const hp=targetChar?.hp??stats[t]?.hp;
     const focus=targetChar&&window.DndSlots?.read(state.slotBook,targetChar)?.focus;
     readout.textContent=Number.isInteger(n)&&n>0&&Number.isFinite(hp)?
       'HP '+hp+' → '+Math.max(0,hp-n)+(focus?(n>=hp?' · 专注将结束':' · 专注豁免 DC '+Math.max(10,Math.floor(n/2))):''):'';
    };
   }
   amount.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!e.repeat){e.preventDefault();document.getElementById('battleConfirm').click();}};
   document.getElementById('battleConfirm').onclick=e=>send(e.currentTarget,'battleDamage',null,{target:t,amount:val(document,'实际扣除 HP'),critical:!!document.getElementById('battleCritical')?.checked});
  },line);
  const choices=[];
  const turn=JSON.stringify([state.roomKey,state.narrativeStage?.epoch,state.sessionBattle?.battleId,active.round,i,people.map(p=>[p.stageId,p.cid,p.name])]);
  if(dnd&&box.dataset.targetTurn===turn&&people[box.dataset.targetIndex])line.querySelector('select').value=box.dataset.targetIndex;
  const unitOf=person=>state.narrativeStage?.elements?.find(e=>e.visible&&e.modelKey&&
    (person.stageId?e.id===person.stageId:person.cid&&e.cid===person.cid));
  const actor=dnd?unitOf(people[i]):null;
  let attack;
  if(actor){
   attack=btn('攻击',()=>{
    const t=unitOf(people[target()]);
    if(t&&t.id!==actor.id)window.NarrativeStage.attackFromTurn(actor.id,t.id);
   },line);
   attack.classList.add('btn-primary');
   line.insertBefore(attack,line.children[1]);
  }
  if(dnd){
   const order=bar.querySelector('.story-order');
   order.replaceChildren();
   people.forEach((person,k)=>{
    const chip=btn(person.name,()=>choose(k),order);
    chip.title='选为战斗目标 · '+person.name;
    if(k===i)chip.setAttribute('aria-current','step');
    choices.push(chip);
   });
   bar.chooseUnit=unit=>{
    const k=people.findIndex(v=>v.stageId===unit.id||v.cid&&v.cid===unit.cid);
    if(k>=0)choose(k);
   };
  }
  function choose(k){
   line.querySelector('select').value=String(k);refresh();
  }
  const refresh=()=>{
   const person=people[target()];
   if(attack){
    const t=unitOf(person);
    attack.disabled=!t||actor.id===t.id||!!entry.dead||!!entry.used;
    attack.title=actor.label+' → '+person.name+' · 先核对行动再结算';
   }
   damage.hidden=!person.cid&&!stats[target()]?.hpMax;
   if(dnd){
    box.dataset.targetTurn=turn;box.dataset.targetIndex=String(target());
    const id=unitOf(person)?.id;
    bar.paintTargets=()=>{
     for(const e of document.querySelectorAll('#stageBoard .stage-unit')){
      e.classList.toggle('turn-actor',!!actor&&e.dataset.stageElement===actor.id);
      e.classList.toggle('turn-target',!!id&&e.dataset.stageElement===id);
     }
    };
    bar.paintTargets();
    choices.forEach((chip,k)=>chip.setAttribute('aria-pressed',String(k===target())));
    damage.textContent='扣除伤害 · '+person.name;
    damage.title='确认实际扣除值后按回车提交';
   }
  };
  line.querySelector('select').onchange=refresh;refresh();
  const info=document.createElement('details');
  info.innerHTML='<summary>主持人 · 先攻与状态</summary>'+stats.map(s=>'<p>'+esc(s.person.name)+' · '+(dnd?(s.rolled?'d20 掷出 '+(s.rolls?.join(' / ')||s.rolled)+'，总值 ':'手动 ')+s.base+(s.tieRolls?'，同值加掷 '+s.tieRolls.join(' / '):'')+(s.reaction?' · 已反应':''):'敏捷 '+s.base+(s.ready?' + 50':'')+' · 战斗技能 '+s.skill+' · 已应对 '+s.defenses+' 次')+' '+esc(s.condition||'')+'</p>').join('');
  if(dnd){
   // Keep individual targets selectable on the initiative strip; retain the select for long lists.
   const label=line.querySelector('label');
   if(people.length<=5)label.hidden=true;
   const extras=document.createElement('details');extras.className='turn-more';
   extras.innerHTML='<summary class="btn">回合记录</summary>';
   for(const el of [...line.children]){
    if(el===label||el===attack||el===damage)continue;
    extras.append(el);
   }
   line.append(extras);
   extras.append(info);
   bar.classList.add('quick-turn');
  }else bar.append(info);
 }
}
