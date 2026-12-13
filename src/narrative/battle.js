function renderStoryBattle(box,j,finished,{state,esc,openModal,closeModal,roomHeaders,toast}){
 if(finished)return;
 const active=j.battle,gm=state.isGM,revision=state.roomRevision;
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
  bar.innerHTML='<button class="btn">发起战斗</button>';
  (actions||box).append(bar);
 }
 const dnd=state.system==='dnd',stats=state.narrativeNotes?.battleStats;
 const btn=(label,fn,root=bar)=>{
  const el=document.createElement('button');el.className='btn';el.textContent=label;
  el.onclick=()=>fn(el);root.append(el);return el;
 };
 const input=(label,value='',min=0,max=999)=>'<label>'+label+'<input type="number" aria-label="'+label+'" min="'+min+'" max="'+max+'" value="'+esc(String(value))+'"></label>';
 const val=(el,label)=>el.querySelector('[aria-label="'+label+'"]').valueAsNumber;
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
   const r=await fetch('api/narrative-action',{method:'POST',headers:roomHeaders(),body:JSON.stringify({action,rows,revision,operationId,...extra})});
   const out=await r.json();
   if(!r.ok)throw Error(out.error);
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
    (dnd?input('额外修正',0,-99,99)+input('已掷总值','',-99):
     input('战斗技能',skill('斗殴')??25)+input('闪避',skill('闪避')??(dex?Math.floor(dex/2):''))+input('体格',build??0,-5,30)+
     input('同值优先级',0)+(c?'':input('每轮攻击次数',1,1,10))+'<label><input type="checkbox" data-ready> 已就绪射击，本轮先攻 +50</label>')+
    '</div></details></div>';
  };
  const body=end?'<p>结束后清除当前顺序，保留公开行动记录。角色状态由主持人另行确认。</p>':
   '<p>'+(dnd?'自动掷 d20 加敏捷调整值。同值时加掷 d20。可填已掷总值替代。':'按敏捷降序，同值比较战斗技能。仍相同时由主持人填写优先级。')+'仅公开名字和顺序。</p><div id="battleRoster">'+people.map(row).join('')+(!people.length?row()+row():'')+'</div><button class="btn" id="battleAdd">＋ 临时参与者</button>';
  openModal(end?'结束战斗':'安排先攻',body+'<p id="battleError" role="alert"></p>','<button class="btn" data-close>取消</button><button class="btn btn-primary" id="battleConfirm">'+(end?'确认结束':'公布顺序')+'</button>');
  const list=document.getElementById('battleRoster');
  if(list)document.getElementById('battleAdd').onclick=()=>{
   if(list.children.length>=32)return;
   list.insertAdjacentHTML('beforeend',row());
   list.lastElementChild.querySelector('[aria-label="公开称呼"]').focus();
  };
  document.getElementById('battleConfirm').onclick=e=>{
   if(end)return send(e.currentTarget,'battleEnd');
   const rows=Array.from(list.children).flatMap((el,i)=>{
    if(!el.querySelector('input[type=checkbox]').checked)return [];
    const c=people[i],data=c?{cid:c.id}:{name:el.querySelector('[aria-label="公开称呼"]').value,score:val(el,'敏捷')};
    if(dnd)return [{...data,mod:val(el,'额外修正'),total:val(el,'已掷总值')}];
    return [{...data,skill:val(el,'战斗技能'),dodge:val(el,'闪避'),build:val(el,'体格'),tie:val(el,'同值优先级'),
     ready:el.querySelector('[data-ready]').checked,attacks:c?1:val(el,'每轮攻击次数')}];
   });
   send(e.currentTarget,'battleStart',rows);
  };
 }
 if(!active)bar.querySelector('button').onclick=()=>dialog(false);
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
   btn('移动 '+(entry.move||0)+' 尺',()=>{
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
   document.getElementById('battleConfirm').onclick=e=>send(e.currentTarget,'battleDamage',null,{target:t,amount:val(document,'实际扣除 HP'),critical:!!document.getElementById('battleCritical')?.checked});
  },line);
  const refresh=()=>damage.hidden=!people[target()].cid;
  line.querySelector('select').onchange=refresh;refresh();
  const info=document.createElement('details');
  info.innerHTML='<summary>主持人 · 先攻与状态</summary>'+stats.map(s=>'<p>'+esc(s.person.name)+' · '+(dnd?(s.rolled?'d20 掷出 '+s.rolled+'，总值 ':'手动 ')+s.base+(s.tieRolls?'，同值加掷 '+s.tieRolls.join(' / '):'')+(s.reaction?' · 已反应':''):'敏捷 '+s.base+(s.ready?' + 50':'')+' · 战斗技能 '+s.skill+' · 已应对 '+s.defenses+' 次')+' '+esc(s.condition||'')+'</p>').join('');
  bar.append(info);
 }
}
