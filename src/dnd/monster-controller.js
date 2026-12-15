/* Host controls. All online rolls and changes are requested from the server.
   The same rules module handles explicitly local/offline games. */
(()=>{
'use strict';
let selected='',attackId='',intent='move',splitMode=false,aim=null,pending=false,signature='',lastTurn='',lastScene='';
const seen=new Set(),activeFx=new Set();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state=()=>window.EW.getState();
const ledger=s=>s.dndCombat||DndCombat.base();
const label=(s,t)=>s.chars.find(c=>c.id===t.cid)?.name||t.name||MonsterLibrary.dnd.find(m=>m.id===t.templateId)?.name||'棋子';
const geometry=()=>window.EW.sceneMeta?.();
function expectation(s,ids){return s.map.tokens.filter(t=>ids.includes(t.id)).map(({id,x,y,cid,templateId})=>({id,x,y,cid,templateId}));}
async function send(action,extra={}){
 if(pending)return;
 const s=state();if(!s.isGM)return window.EW.toast('只有主持人可决定怪物行动');
 if(window.EW_NET?.enabled&&!window.EW_NET.synced)return window.EW.toast('等待房间同步');
 const body={action,operationId:StateSync.operationId(),sceneSrc:s.map.bg?.src,revision:ledger(s).revision,...extra};
 pending=true;signature='';render(s);
 try{
  if(window.EW_NET?.enabled){const response=await fetch('api/dnd-monster-action',{method:'POST',headers:window.EW.roomHeaders(),body:JSON.stringify(body)});const out=await response.json();if(!response.ok)throw Error(out.error);window.EW.applyRemoteState(out.state);}
  else {
   const out=DndCombat.act(s,s.dndCombat,body,'gm',n=>Math.floor(Math.random()*n)+1,geometry());
   if(!out.duplicate){out.state.dndCombat=out.ledger;out.state.messages.push({id:'dnd_'+body.operationId,type:'chat',author:'战斗',role:'gm',text:DndCombat.describe(out.state,out.event),data:{dndEvent:out.event.id},ts:Date.now(),time:new Date().toLocaleTimeString('zh-CN')});window.EW.applyRemoteState(out.state);window.EW.save();}
  }
 }catch(error){window.EW.toast(error.message);}
 finally{pending=false;signature='';render(state());}
}
function select(id){const s=state(),t=s.map.tokens.find(t=>t.id===id);if(!s.isGM||s.system!=='dnd'||!DndCombat.model(t))return;selected=id;attackId='';intent='move';aim=null;signature='';render(s);}
function action(s,t){const m=DndCombat.model(t);return m?.attacks.find(a=>a.id===attackId)||m?.multi.find(a=>a.id===attackId)||m?.saveActions.find(a=>a.id===attackId);}
function aimAt(point){const s=state(),t=s.map.tokens.find(t=>t.id===selected),a=t&&action(s,t);if(intent!=='breath'||!t||!a?.save)return false;aim={x:point.x,y:point.y};signature='';render(s);return true;}
function rollOptions(){const mode=document.getElementById('dndRollMode')?.value||'normal';return {adv:mode==='adv'||mode==='both',dis:mode==='dis'||mode==='both',cover:Number(document.getElementById('dndCover')?.value||0)};}
function targetAt(id){const s=state(),t=s.map.tokens.find(t=>t.id===selected),a=t&&action(s,t);if(!s.isGM||intent!=='attack'||!t||id===t.id||!a)return false;const partial=ledger(s).creatures[t.id]?.multi,count=splitMode||partial?1:a.parts?.reduce((n,p)=>n+p.count,0)||1;send('attack',{actorId:t.id,attackId:a.id,oneStrike:splitMode||!!partial,targets:Array.isArray(id)?id:Array(count).fill(id),expected:expectation(s,[t.id,...(Array.isArray(id)?id:[id])]),...rollOptions()});return true;}
function preview(s,t,a){
 document.getElementById('dndAreaPreview')?.remove();if(!aim||!a?.save)return [];
 const affected=DndCombat.areaTargets(s,t,aim,a,ledger(s),geometry()),grid=document.getElementById('mapGrid');
 if(grid){const px=window.EW.cellPx(),box=document.createElement('div');box.id='dndAreaPreview';box.className='dnd-area-preview';
  for(let y=0;y<s.map.size;y++)for(let x=0;x<s.map.size;x++)if(DndCombat.inArea(t,{kind:'pc',x,y},aim,a,ledger(s).cellFeet)){const cell=document.createElement('span');cell.style.cssText=`left:${x*px}px;top:${y*px}px;width:${px}px;height:${px}px`;box.append(cell);}
  grid.append(box);
 }
 return affected;
}
function render(s){
 const mapTab=document.getElementById('tab-map');if(!mapTab)return;
 let dock=document.getElementById('dndMonsterDock');if(!dock){dock=document.createElement('section');dock.id='dndMonsterDock';dock.setAttribute('aria-label','主持人怪物行动');mapTab.prepend(dock);}
 dock.hidden=s.system!=='dnd'||!s.isGM||PlayMode.get(s)==='narrative';animate(s);if(dock.hidden)return;
 const l=ledger(s),turn=l.on?l.serial+':'+s.map.combat.cur:'';
 if(s.map.bg?.src!==lastScene){lastScene=s.map.bg?.src;selected='';aim=null;attackId='';intent='move';}
 if(turn!==lastTurn){lastTurn=turn;const current=s.map.tokens.find(t=>t.id===s.map.combat.cur);if(DndCombat.model(current))selected=current.id;aim=null;attackId='';intent='move';}
 const t=s.map.tokens.find(t=>t.id===selected),m=DndCombat.model(t),key=JSON.stringify([s.map.bg?.src,l.revision,pending,selected,attackId,intent,aim,s.map.tokens.map(t=>[t.id,t.x,t.y,DndCombat.hp(s,t)])]);
 if(key===signature)return;signature=key;
 const turnOK=l.on&&s.map.combat.cur===t?.id,entry=l.creatures[t?.id]||{},used=entry.action===l.serial&&l.on,breaths=m?.saveActions.filter(a=>a.damage.length&&!a.condition)||[],melee=m?[...m.multi,...m.attacks]:[];
 if(!attackId)attackId=melee[0]?.id||breaths[0]?.id||'';
 if(entry.multi?.serial===l.serial)attackId=entry.multi.id;
 const a=t&&action(s,t),disabled=pending||!turnOK||used;
 dock.innerHTML=`<div class="dnd-control-head"><strong>${m?esc(label(s,t)):'主持人 · 怪物行动'}</strong><span>${l.on?'第 '+l.round+' 轮':'选中怪物后，拖动移动或点击行动'}</span>${l.on?'':'<button class="btn" data-dnd-command="start">开始战斗 · 投先攻</button>'}</div>`;
 if(!m){document.getElementById('dndAreaPreview')?.remove();dock.insertAdjacentHTML('beforeend','<p class="dnd-control-hint">点击怪物选中它，再拖动移动或选择攻击。移动与一个动作可以在同一回合完成。</p>');bind();return;}
 const remaining=Math.max(0,(m.speed.walk||0)*(entry.dash?2:1)-(entry.moved||0)),continuing=entry.multi?.serial===l.serial;
 dock.insertAdjacentHTML('beforeend',`<div class="dnd-quick-actions"><img src="${esc(window.DndPixelCatalog?.[t.templateId]?.still||window.Bestiary[t.templateId]?.artHi||window.Bestiary[t.templateId]?.art)}" alt="${esc(label(s,t))}"><div class="dnd-resource"><span>HP ${DndCombat.hp(s,t)} · 移动 ${l.on?remaining:m.speed.walk||0} 尺</span><small>${l.on?turnOK?(used?continuing?'还可继续多重攻击；也可移动':'动作已使用；仍可继续移动':'本回合还有 1 个动作'):'等待该怪物的回合':'战斗外可自由移动'}</small></div><button class="btn ${intent==='move'?'btn-primary':''}" data-dnd-intent="move" ${pending?'disabled':''}>移动</button><button class="btn ${intent==='attack'?'btn-primary':''}" data-dnd-intent="attack" ${pending||!turnOK||used&&!continuing||!melee.length?'disabled':''}>攻击</button>${breaths.length?`<button class="btn ${intent==='breath'?'btn-primary':''}" data-dnd-intent="breath" ${disabled?'disabled':''}>吐息</button>`:''}<button class="btn" data-dnd-command="dodge" ${disabled?'disabled':''}>闪避</button>${l.on?'<button class="btn" data-dnd-command="next">结束回合</button>':''}</div>`);
 if(intent==='attack')dock.insertAdjacentHTML('beforeend',`<p class="dnd-control-hint" role="status">已选 ${esc(a?.name)} · 点击地图上的目标，程序投骰并扣血${continuing?' · 下一次攻击 '+(entry.multi.next+1):a?.parts?(splitMode?'；每次攻击之间可以移动':'；多次攻击默认打同一目标'):''}。</p>`);
 else if(intent==='breath'){
  const affected=preview(s,t,a);dock.insertAdjacentHTML('beforeend',`<div class="dnd-aim-row"><span role="status">${aim?'范围内 '+affected.length+' 个目标：'+affected.map(v=>esc(label(s,v))).join('、'):'点击地图指定'+(a?.shape==='cone'?'锥形':'线形')+'吐息方向'} · ${a?.length} 尺 · DC ${a?.save?.dc}</span><button class="btn btn-primary" id="dndResolve" ${disabled||!aim||!affected.length||entry.cooldowns?.[a?.id]===false?'disabled':''}>喷吐 · 投骰并扣血</button></div>`);
 }else {document.getElementById('dndAreaPreview')?.remove();dock.insertAdjacentHTML('beforeend','<p class="dnd-control-hint" role="status">拖动怪物预览路线，松手确认；可在攻击前后分段移动。</p>');}
 const choices=intent==='breath'?breaths:melee,count=splitMode||continuing?1:a?.parts?.reduce((n,p)=>n+p.count,0)||1,targets=s.map.tokens.filter(v=>v.id!==t.id&&(v.kind==='pc'||DndCombat.hp(s,v)>0));
 dock.insertAdjacentHTML('beforeend',`<details class="dnd-more"><summary>更多行动与裁定</summary><div class="dnd-targets">${choices.length?`<label>具体行动<select id="dndActionChoice">${choices.map(v=>`<option value="${v.id}" ${attackId===v.id?'selected':''}>${esc(v.name)}${v.recharge?' · 充能 '+v.recharge+'–6':''}</option>`).join('')}</select></label>`:''}<label>优势／劣势<select id="dndRollMode"><option value="normal">程序核对状态</option><option value="adv">优势</option><option value="dis">劣势</option><option value="both">两者抵消</option></select></label><label>目标掩护<select id="dndCover"><option value="0">无遮挡</option><option value="2">半掩护 +2 AC</option><option value="5">四分之三掩护 +5 AC</option></select></label></div>${intent==='attack'?'<div class="dnd-targets">'+Array.from({length:count},(_,i)=>`<label>第 ${i+1} 次攻击目标<select data-dnd-target>${targets.map(v=>`<option value="${esc(v.id)}">${esc(label(s,v))} · ${DndCombat.distance(t,v,l.cellFeet)} 尺</option>`).join('')}</select></label>`).join('')+'</div><button class="btn" id="dndSplitAttack" '+(disabled&&!continuing?'disabled':'')+'>分别选择目标并投骰</button>':''}<label class="dnd-checkbox"><input type="checkbox" id="dndSplitMode" ${splitMode||continuing?'checked':''} ${continuing?'disabled':''}>分次多重攻击（每次之间可移动）</label><div class="dnd-action-buttons"><button class="btn" data-dnd-command="dash" ${disabled?'disabled':''}>疾走 · 消耗动作</button><button class="btn" id="dndDefense">防御与状态</button><button class="btn" id="dndAdjust">主持人修正</button>${DndCombat.status(l,s,t).includes('prone')?'<button class="btn" data-dnd-command="stand">起身</button>':''}${l.on?'<button class="btn" data-dnd-command="end">结束战斗</button>':''}</div><p class="dnd-control-hint">法术、反应、传奇动作、再生等特殊能力由主持人核对并裁定。普通攻击、多重攻击、吐息和闪避共用本回合动作。</p></details>`);
 bind();dock.querySelectorAll('[data-dnd-intent]').forEach(b=>{b.onclick=()=>{intent=b.dataset.dndIntent;attackId=(intent==='breath'?breaths[0]:melee[0])?.id||'';aim=null;signature='';render(state());}});
 const choice=document.getElementById('dndActionChoice');if(choice)choice.onchange=e=>{attackId=e.target.value;intent=action(state(),state().map.tokens.find(v=>v.id===selected))?.save?'breath':'attack';aim=null;signature='';render(state());};
 const resolve=document.getElementById('dndResolve');if(resolve)resolve.onclick=()=>{const now=state(),actor=now.map.tokens.find(v=>v.id===selected),a=actor&&action(now,actor);if(!a||!aim)return;const hit=DndCombat.areaTargets(now,actor,aim,a,ledger(now),geometry());send('breath',{actorId:actor.id,attackId:a.id,aim,expected:expectation(now,[actor.id,...hit.map(v=>v.id)])});};
 const splitToggle=document.getElementById('dndSplitMode');if(splitToggle)splitToggle.onchange=e=>{splitMode=e.target.checked;signature='';render(state());};
 const split=document.getElementById('dndSplitAttack');if(split)split.onclick=()=>targetAt(Array.from(dock.querySelectorAll('[data-dnd-target]'),e=>e.value));
 document.getElementById('dndDefense').onclick=()=>defense(t);document.getElementById('dndAdjust').onclick=()=>adjust(t);
 function bind(){dock.querySelectorAll('[data-dnd-command]').forEach(b=>{b.disabled||=pending;b.onclick=()=>send(b.dataset.dndCommand,{actorId:selected})});}
}
function adjust(t){const s=state();window.EW.openModal('主持人修正 · '+label(s,t),'<label>修正后HP<input id="dndHP" type="number" min="0" max="9999" value="'+DndCombat.hp(s,t)+'"></label><label>规则或裁定原因<input id="dndReason" maxlength="200" placeholder="例如：反应法术、特殊能力或主持裁定"></label>','<button class="btn" data-close>取消</button><button class="btn btn-primary" id="dndCommitHP">记录修正</button>');document.getElementById('dndCommitHP').onclick=()=>{send('adjust',{targetId:t.id,hp:Number(document.getElementById('dndHP').value),reason:document.getElementById('dndReason').value,expected:expectation(state(),[t.id])});window.EW.closeModal();};}
function defense(t){
 const l=ledger(state()),d=l.defenses[t.id]||{},types={acid:'强酸',bludgeoning:'钝击',cold:'寒冷',fire:'火焰',force:'力场',lightning:'闪电',necrotic:'黯蚀',piercing:'穿刺',poison:'毒素',psychic:'心灵',radiant:'光耀',slashing:'挥砍',thunder:'雷鸣'};
 const body=['resist','immune','vulnerable'].map((key,i)=>'<fieldset><legend>'+['额外抗性','额外免疫','额外易伤'][i]+'</legend>'+DndCombat.TYPES.map(type=>`<label class="dnd-checkbox"><input type="checkbox" data-defense="${key}" value="${type}" ${(d[key]||[]).includes(type)?'checked':''}>${types[type]}</label>`).join('')+'</fieldset>').join('')+(t.kind==='pc'?'<label>角色体型<select id="dndSize"><option value="small">小型 · 1×1 格</option><option value="medium">中型 · 1×1 格</option><option value="large">大型 · 2×2 格</option><option value="huge">巨型 · 3×3 格</option></select></label>':'')+'<label>当前位置掩护<select id="dndDefenseCover"><option value="0">无遮挡</option><option value="2">半掩护 +2 AC / 敏捷豁免</option><option value="5">四分之三掩护 +5 AC / 敏捷豁免</option></select></label>'+'<label>额外AC修正<input id="dndACBonus" type="number" min="-10" max="10" value="'+(d.acBonus||0)+'"></label><label>特殊生物类型<select id="dndType"><option value="">普通</option><option value="elf">精灵（食尸鬼麻痹豁免）</option><option value="undead">不死</option></select></label><p>模板自带的抗性与免疫仍按 SRD 生效；这里补充临时能力。</p><label>记录状态<select id="dndCondition"><option value="">不变</option>'+DndCombat.CONDITIONS.map(c=>'<option>'+c+'</option>').join('')+'</select></label><label><input type="checkbox" id="dndRemoveCondition">移除该状态</label>';
 window.EW.openModal('防御与状态 · '+label(state(),t),body,'<button class="btn" data-close>取消</button><button class="btn btn-primary" id="dndCommitDefense">保存设定</button>');document.getElementById('dndType').value=d.type||'';document.getElementById('dndDefenseCover').value=d.cover||0;if(document.getElementById('dndSize'))document.getElementById('dndSize').value=t.size||'medium';
 document.getElementById('dndCommitDefense').onclick=async()=>{const value={};for(const key of ['resist','immune','vulnerable'])value[key]=Array.from(document.querySelectorAll(`[data-defense="${key}"]:checked`),e=>e.value);value.acBonus=Number(document.getElementById('dndACBonus').value);value.cover=Number(document.getElementById('dndDefenseCover').value);value.type=document.getElementById('dndType').value;value.size=document.getElementById('dndSize')?.value||'medium';const c=document.getElementById('dndCondition').value,remove=document.getElementById('dndRemoveCondition').checked;window.EW.closeModal();await send('configure',{targetId:t.id,defense:value});if(c)await send('condition',{targetId:t.id,condition:c,remove});};
}
function animate(s){
 const e=s.dndCombat?.lastEvent;if(!e||seen.has(e.id)||Date.now()-e.at>4000||e.sceneSrc!==s.map.bg?.src)return;
 seen.add(e.id);if(seen.size>200)seen.delete(seen.values().next().value);
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const grid=document.getElementById('mapGrid'),actor=grid?.querySelector(`[data-token="${CSS.escape(e.actorId||'')}"]`);if(!grid)return;
 if(actor){actor.classList.add(e.kind==='move'?'dnd-moving':e.kind==='breath'?'dnd-casting':'dnd-striking');setTimeout(()=>actor.classList.remove('dnd-moving','dnd-casting','dnd-striking'),1100);}
 if(e.kind==='move'&&actor&&e.path?.length>1){
  const ghost=actor.cloneNode(true),px=window.EW.cellPx();ghost.removeAttribute('data-token');ghost.classList.add('dnd-motion-ghost');grid.append(ghost);activeFx.add(ghost);actor.style.visibility='hidden';
  const started=performance.now(),duration=Math.min(1300,e.path.length*90),offset=0;
  const tick=now=>{if(!ghost.isConnected){activeFx.delete(ghost);actor.style.visibility='';return;}const fraction=Math.max(0,Math.min(1,(now-started)/duration)),step=fraction*(e.path.length-1),i=Math.min(e.path.length-2,Math.floor(step)),n=step-i,a=e.path[i],b=e.path[i+1];ghost.style.left=((a.x+(b.x-a.x)*n)*px+offset)+'px';ghost.style.top=((a.y+(b.y-a.y)*n)*px+offset)+'px';if(fraction<1)requestAnimationFrame(tick);else{ghost.remove();activeFx.delete(ghost);actor.style.visibility='';}};requestAnimationFrame(tick);
 }
 for(const r of e.results||[]){const target=grid.querySelector(`[data-token="${CSS.escape(r.targetId)}"]`);if(!target)continue;const hit=r.attack?.hit||r.damage?.total>0;target.classList.add(hit?'dnd-hit':'dnd-miss');setTimeout(()=>target.classList.remove('dnd-hit','dnd-miss'),950);if(r.damage){const n=document.createElement('span');n.className='dnd-damage-float';n.dataset.damage=r.damage.parts?.[0]?.type||'';n.textContent=String(r.damage.total+(r.extraDamage?.total||0));target.append(n);setTimeout(()=>n.remove(),1250);}}
 if(e.kind==='breath'&&e.aim&&actor){const px=window.EW.cellPx(),t=s.map.tokens.find(t=>t.id===e.actorId);if(!t)return;const p=DndCombat.footprint(t,s.dndCombat.cellFeet),x=(p.x+p.n/2)*px,y=(p.y+p.n/2)*px,dx=e.aim.x+.5-(p.x+p.n/2),dy=e.aim.y+.5-(p.y+p.n/2),len=Math.hypot(dx,dy)||1,L=e.length/s.dndCombat.cellFeet*px,w=(e.shape==='cone'?L/2:e.width/s.dndCombat.cellFeet*px/2),ux=dx/len,uy=dy/len;
  const fx=document.createElementNS('http://www.w3.org/2000/svg','svg');fx.setAttribute('class','dnd-breath-fx');fx.dataset.damage=e.components?.[0]?.type||'fire';fx.setAttribute('viewBox',`0 0 ${s.map.size*px} ${s.map.size*px}`);fx.innerHTML=`<polygon points="${x},${y} ${x+ux*L-uy*w},${y+uy*L+ux*w} ${x+ux*L+uy*w},${y+uy*L-ux*w}"/><path d="M${x} ${y}L${x+ux*L} ${y+uy*L}"/>`;grid.append(fx);setTimeout(()=>fx.remove(),1100);
 }
}
window.DndMonsterUI={render,select,aimAt,targetAt,send,adjust,defense,targetsToken:id=>!!selected&&id!==selected&&(intent==='attack'||intent==='breath'),move:(id,x,y,from)=>{const s=state(),t=s.map.tokens.find(t=>t.id===id);if(!t)return;Object.assign(t,from);window.EW.renderAll();return send('move',{actorId:id,x,y,expected:expectation(s,[id])});}};
window.EW.renderAll();
})();
