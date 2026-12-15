(()=>{
'use strict';const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const recent=new Map();
function remember(a,e){
 const key=a.cid||a.modelKey;
 const ids=recent.get(key)||[];
 recent.set(key,[e.id,...ids.filter(id=>id!==e.id)].slice(0,5));
}
let catalogRows;
function allEntries(){return catalogRows??=DndAbilityReference.uiEntries();}
function available(actor,state){
 const rows=allEntries(),key=actor.statKey||actor.modelKey;
 if(!actor.cid){
  const casting=new Set();
  for(const row of rows.filter(e=>e.modelKey===key&&/spellcasting/i.test(e.name))){
   const text=row.text.split(/\b(?:Actions|Reactions|Legendary Actions)\b/)[0];
   for(const part of text.split(/(?:at will|\d+\/day(?: each)?|cantrips?\s*\(at will\)|\d+(?:st|nd|rd|th) level(?:\s*\([^)]*\))?)\s*:/i).slice(1)){
    for(const name of part.split(','))casting.add(name.replace(/\s*\([^)]*\)/g,'').replace(/[.*]+$/,'').trim().toLowerCase());
   }
  }
  const omitted=DndMonsterStats[key]?.variants?.[actor.variantId]?.omittedAbilityNames||[];
  return rows.filter(e=>e.modelKey===key&&!omitted.includes(e.name)||e.group==='法术'&&casting.has(e.name.toLowerCase()));
 }
 const c=state.chars.find(v=>v.id===actor.cid);
 if(!c)return [];
 const cls=DndCharacterRules.classes[c.class]?.key;
 return rows.filter(e=>e.group==='技能'?c.skills?.some(k=>k.proficient&&k.name===e.alias):
  (e.group==='法术'||e.group==='职业条目'&&e.classKey===cls)&&c.abilityIds?.includes(e.id));
}
function editKnown(c){
 const el=$('#knownAbilities'),search=el.querySelector('input'),list=el.querySelector('div'),ids=new Set(c.abilityIds||[]);
 const rows=DndAbilityReference.uiEntries();
 function paint(){
  const cls=DndCharacterRules.classes[$('#f_class').value]?.key,q=search.value.trim().toLowerCase();
  const choices=rows.filter(e=>e.group==='法术'||e.group==='职业条目'&&e.classKey===cls);
  const selected=choices.filter(e=>ids.has(e.id));
  const results=q?choices.filter(e=>[e.alias,e.name].some(v=>v?.toLowerCase().includes(q))).slice(0,25):selected;
  list.replaceChildren();
  for(const e of results){
   const b=document.createElement('button');b.type='button';b.className='btn';
   b.textContent=(ids.has(e.id)?'✓ ':'＋ ')+(e.alias||e.name)+(e.group==='法术'?(e.level?' · '+e.level+'环':' · 戏法'):'');
   b.onclick=()=>{if(ids.has(e.id))ids.delete(e.id);else ids.add(e.id);search.value='';paint();search.focus();};
   list.append(b);
  }
  el.dataset.ids=JSON.stringify(selected.map(e=>e.id));
 }
 search.oninput=paint;search.onkeydown=e=>{if(e.key==='Enter')e.preventDefault();};
 $('#f_class').addEventListener('change',paint);paint();
}

function quick(bar,actor,start,browse){
 const input=document.createElement('input');input.type='search';input.placeholder='搜索法术';input.setAttribute('aria-label','搜索法术');
 const results=document.createElement('div');results.className='cast-results';
 const all=document.createElement('button');all.className='btn';all.textContent=actor.cid?'技能':'怪物能力';all.onclick=browse;
 bar.append(all);
 if(!actor.cid)return;
 const spells=available(actor,EW.getState()).filter(e=>e.group==='法术');
 if(!spells.length)return;
 bar.append(input,results);
 const ids=recent.get(actor.cid)||[];
 function paint(){
  const q=input.value.trim().toLowerCase();
  const matches=q?spells.filter(e=>[e.alias,e.name].some(v=>v?.toLowerCase().includes(q))):[...spells].sort((a,b)=>Number(ids.includes(b.id))-Number(ids.includes(a.id)));
  results.replaceChildren();
  if(q)matches.sort((a,b)=>Number([b.alias,b.name].some(n=>n?.toLowerCase()===q))-Number([a.alias,a.name].some(n=>n?.toLowerCase()===q)));
  if(q&&!matches.length)results.textContent='未找到法术';
  for(const e of matches.slice(0,5)){
   const b=document.createElement('button');b.className='btn';b.textContent=e.alias||e.name;
   b.title=(e.level?e.level+'环':'戏法')+' · '+DndAbilityReference.spellHints(e);
   b.onclick=()=>start(actor,e);results.append(b);
  }
 }
 input.oninput=paint;input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();results.querySelector('button')?.click();}};
 paint();
}
function open(ctx,actorId,targetId){
 const scene=ctx.state.map.bg?.src,epoch=ctx.stage().epoch;
if(ctx.state.system!=='dnd')return EW.toast('此目录使用DND规则');const ref=DndAbilityReference,cat=ref.catalog,initial=ctx.stage().elements.find(e=>e.id===actorId&&e.visible&&ctx.canControl(e));
if(!initial)return;
const entries=available(initial,ctx.state);
if(!entries.length)return EW.toast(initial.cid?'请在角色卡中记录已学法术、能力或熟练技能':'此棋子没有已记录的能力');
const tabs={};
if(entries.some(e=>e.group==='法术'))tabs.spell='法术';
if(entries.some(e=>e.group==='职业条目'))tabs.class='职业能力';
if(entries.some(e=>e.group==='技能'))tabs.skill='熟练技能';
if(entries.some(e=>e.modelKey))tabs.monster='怪物能力';
let tab=Object.keys(tabs)[0],page=0,picked='',filtered=[];
EW.openModal(tab==='spell'?'施法与能力':'角色能力','<div class="ability-top"><input id="abilitySearch" type="search" aria-label="搜索规则能力" placeholder="输入法术或能力名称"><select id="spellRank" aria-label="法术环阶"><option value="">全部环阶</option>'+Array.from({length:10},(_,i)=>'<option value="'+i+'">'+(i?i+' 环':'戏法')+'</option>').join('')+'</select></div><div class="ability-tabs">'+Object.entries(tabs).map(([id,name])=>'<button class="btn" data-ability-tab="'+id+'">'+name+'</button>').join('')+'</div><div class="ability-workbench"><div><div id="abilityList" class="ability-list"></div><div class="ability-paging"><button class="btn" id="abilityPrevious">上一页</button><span id="abilityCount" role="status"></span><button class="btn" id="abilityNext">下一页</button></div></div><article id="abilityDetail" class="ability-detail"></article></div>','<button class="btn" data-close>返回桌面</button>');$('#modal').classList.add('ability-modal');
function actor(){return initial;}
function detail(){const e=filtered.find(e=>e.id===picked)||filtered[0];if(!e){$('#abilityDetail').innerHTML='<p class="ability-empty">没有匹配条目，请调整搜索或棋子。</p>';return;}picked=e.id;const a=actor(),m=a&&DndMonsterStats[a.statKey||a.modelKey],action=m&&[...m.attacks,...m.multi,...m.saveActions].find(v=>v.id===e.name.toLowerCase().replace(/ /g,'-')||v.name===e.alias);
const direct=a&&(tab!=='monster'||ctx.state.isGM);
$('#abilityDetail').innerHTML='<header><small>'+esc(e.group)+(e.level!=null?' · '+(e.level?e.level+'环':'戏法'):'')+'</small><h3>'+esc(e.alias||e.name)+'</h3><span class="ability-english">'+esc(e.name)+'</span></header><p class="ability-scope">'+esc(ref.spellHints(e)||'按角色已知能力和剩余资源使用。')+'</p>'+(direct?'<div class="ability-use">点击条目，再点地图上的目标棋子。</div>':'')+(ctx.state.isGM&&action?'<button class="btn" id="abilityUseAction">选择目标并投骰</button>':'');
$('#abilityUseAction')?.addEventListener('click',()=>ctx.action(a,action.id,targetId));
$('#abilityList').querySelectorAll('[data-ability-entry]').forEach(b=>{b.classList.toggle('selected',b.dataset.abilityEntry===picked);b.setAttribute('aria-pressed',String(b.dataset.abilityEntry===picked));});}
function paint(){const a=actor(),key=a?.statKey||a?.modelKey,groups=tab==='class'?['职业条目']:tab==='spell'?['法术']:tab==='skill'?['技能']:['怪物特性','怪物动作','怪物反应','传奇动作'];filtered=ref.search(entries,{query:$('#abilitySearch').value,modelKey:tab==='monster'?key:''}).filter(e=>groups.includes(e.group));const rank=$('#spellRank'),ids=recent.get(a?.cid)||[];
 rank.hidden=tab!=='spell';
 if(tab==='spell'){
  if(rank.value!=='')filtered=filtered.filter(e=>Number(e.level)===Number(rank.value));
  const priority=e=>ids.includes(e.id)?ids.indexOf(e.id):10+Number(e.level||0);
  if(!$('#abilitySearch').value.trim())filtered.sort((a,b)=>priority(a)-priority(b));
 }
 $('#abilityList').scrollTop=0;
 const max=Math.max(1,Math.ceil(filtered.length/25));page=Math.max(0,Math.min(page,max-1));$('#abilityCount').textContent=filtered.length+'项 · '+(page+1)+'/'+max;$('#abilityPrevious').disabled=page===0;$('#abilityNext').disabled=page>=max-1;$('.ability-tabs').querySelectorAll('button').forEach(b=>b.classList.toggle('selected',b.dataset.abilityTab===tab));$('#abilityList').innerHTML=filtered.slice(page*25,page*25+25).map(e=>'<button class="ability-entry" data-ability-entry="'+esc(e.id)+'"><strong>'+esc(e.alias||e.name)+'</strong><small>'+(tab==='spell'?((ids.includes(e.id)?'最近 · ':'')+(e.level?e.level+'环':'戏法')+' · '):'')+esc(e.name)+(e.classKey?' · '+cat.classes[e.classKey].name:'')+(e.modelKey?' · '+esc(cat.monsters[e.modelKey]?.name||''):'')+'</small></button>').join('');$('#abilityList').querySelectorAll('button').forEach(b=>b.onclick=()=>{picked=b.dataset.abilityEntry;const entry=filtered.find(e=>e.id===picked);if(a&&entry&&(tab!=='monster'||ctx.state.isGM)){if(scene!==ctx.state.map.bg?.src||epoch!==ctx.stage().epoch)return EW.toast('场景已变化，请重新选择');EW.closeModal();ctx.beginCast(a,entry);return;}detail();});if(!filtered.slice(page*25,page*25+25).some(e=>e.id===picked))picked=filtered[page*25]?.id;detail();}
for(const id of ['abilitySearch','spellRank'])$('#'+id).oninput=()=>{page=0;paint();};$('.ability-tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{if(tab!==b.dataset.abilityTab)$('#abilitySearch').value='';tab=b.dataset.abilityTab;page=0;picked='';paint();});$('#abilityPrevious').onclick=()=>{page--;paint();};$('#abilityNext').onclick=()=>{page++;paint();};paint();if(tab==='spell'&&matchMedia('(pointer:fine)').matches)$('#abilitySearch').focus();}
window.AbilityPanel={open,quick,remember,available,editKnown};
})();
