(()=>{
'use strict';
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let speech=null,lastRole='',lastScene='';
const records=s=>SessionJournal.keyEntries(s,window.EW_UID);
function archive(){
 const content=records(EW.getState()).map(l=>'['+l.time+'] '+l.text).join('\n')||'暂无关键记录';
 EW.openModal('关键旁白与游戏记录','<pre class="session-archive">'+esc(content)+'</pre>','<button class="btn" data-close>关闭</button><button class="btn" id="sessionDownload">下载关键记录</button>');
 $('#sessionDownload').onclick=()=>{const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='跑团关键记录.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
}
function renderJournal(s){const count=$('#sessionLogCount');if(count)count.textContent=records(s).length+' 条关键记录';}
function renderFeed(s){
 const box=$('#chatArea');if(!box||!document.body.dataset.sessionDesktop)return;
 const rows=records(s),ids=new Set(rows.filter(r=>r.id).map(r=>r.id)),stick=box.dataset.stick!=='0';
 box.querySelectorAll('.session-narration').forEach(el=>el.remove());
 for(const el of box.querySelectorAll('[data-msgid]'))el.classList.toggle('session-key-event',ids.has(el.dataset.msgid));
 for(const r of rows.filter(r=>!r.id)){
  const node=document.createElement('div');node.className='msg session-narration session-key-event';node.innerHTML='<div class="msg-head"><span>关键旁白</span><time>'+esc(r.time)+'</time></div><div class="msg-bubble">'+esc(r.text)+'</div>';
  const next=Array.from(box.querySelectorAll('[data-msgid]')).find(el=>(s.messages.find(m=>m.id===el.dataset.msgid)?.time||'')>(r.time||''));if(next)box.insertBefore(node,next);else box.append(node);
 }
 renderJournal(s);if(stick)box.scrollTop=box.scrollHeight;
}
function renderStatus(s){
 const panel=$('#sessionStatus');if(!panel)return;panel.hidden=false;const v=TabletopStatus.view(s,window.EW_UID,window.NarrativeStage?.selectedId?.()),number=n=>Number.isFinite(n)?n:'—';panel.setAttribute('aria-label',s.isGM?'所选角色状态':'我的角色状态');
 if(v.empty)panel.innerHTML='<small>'+esc(v.gm?v.message:'请先完成角色创建，再进入桌面')+'</small>';
 else{panel.innerHTML='<div><div><small>'+(v.gm?'所选角色':'我的角色')+' · '+esc(v.description||'')+'</small><strong>'+esc(v.name)+'</strong></div>'+(v.cid?'<button class="btn" id="statusCharacter">角色详情</button>':'')+'</div><div class="session-vitals"><span>HP <b>'+number(v.hp)+' / '+number(v.hpMax)+'</b></span>'+(v.system==='dnd'?'<span>AC <b>'+number(v.ac)+'</b></span>':'<span>理智 <b>'+number(v.san)+'</b></span><span>MP <b>'+number(v.mp)+'</b></span>')+(v.gm?'<span>DEX <b>'+number(v.dex)+'</b></span>':'')+'</div>'+(Number.isFinite(v.hp)&&v.hpMax>0?'<div class="session-health"><i style="width:'+Math.max(0,Math.min(100,v.hp/v.hpMax*100))+'%"></i></div>':'')+'<div class="session-conditions">'+(v.conditions.length?v.conditions.map(k=>'<span>'+esc(k)+'</span>').join(''):'<small>当前无已记录的异常状态</small>')+'</div>';panel.insertAdjacentHTML('beforeend','<details class="session-card-data"><summary>角色卡 · 属性'+(v.level?'／等级 '+v.level:'')+'</summary><div>'+v.attributes.map(a=>'<span>'+a.key.toUpperCase()+' <b>'+number(a.value)+'</b>'+(v.system==='dnd'&&Number.isFinite(a.value)?'（'+(Math.floor((a.value-10)/2)>=0?'+':'')+Math.floor((a.value-10)/2)+'）':'')+'</span>').join('')+'</div>'+(v.system==='dnd'?'<small>熟练加值 '+number(v.profBonus)+' · 速度 '+number(v.speed)+'尺 · 豁免熟练 '+(v.saveProfs.length?v.saveProfs.join(' / '):'按条目确认')+'</small>':'')+'</details>');if(v.resource&&v.system==='dnd')panel.insertAdjacentHTML('beforeend','<div class="session-vitals session-action-state"><span>移动 <b>'+v.resource.move+' / '+(v.resource.speed==null?'待确认':v.resource.speed*(v.resource.dash?2:1))+' 尺</b></span><span>动作 '+(v.resource.action?'已用':'可用')+'</span><span>附赠 '+(v.resource.bonus?'已用':'按能力使用')+'</span><span>反应 '+(v.resource.reaction?'已用':'可用')+'</span></div>');if(v.cid)$('#statusCharacter').onclick=()=>{s.activeCharId=v.cid;EW.renderAll();$('#btnDrawer').click();};}
 if(v.cid&&v.system==='dnd'){
  const c=s.chars.find(c=>c.id===v.cid);
  const slots=window.DndSlots?.read(s.slotBook,c);
  if(slots){
   const total=values=>values.reduce((n,v)=>n+v,0);
   const button=document.createElement('button');
   button.className='btn btn-ghost';button.type='button';button.dataset.dndSlots=v.cid;
   button.textContent=(slots.pact?'契约位 ':'法术位 ')+total(slots.remaining)+' / '+total(slots.limits);
   panel.querySelector('.session-vitals').append(button);
   if(slots.focus){
    const alert=document.createElement('button'),check=slots.focus.checks[0];
    alert.className='btn focus-alert';alert.type='button';alert.dataset.dndSlots=v.cid;
    alert.textContent='专注 · '+slots.focus.name+(check?' ｜ 体质 DC '+check.dc+' · 待处理 '+slots.focus.checks.length+' 次':'');
    alert.dataset.pending=String(!!check);panel.querySelector('.session-vitals').after(alert);
   }
  }
 }
 if(!v.empty&&!v.attributes?.length)panel.querySelector('.session-card-data')?.remove();if(v.source)panel.insertAdjacentHTML('beforeend','<small>'+esc(v.source)+'</small>');
 if(v.weatherNotes?.length)panel.insertAdjacentHTML('beforeend','<div class="session-weather-state">'+v.weatherNotes.map(n=>'<small>'+esc(n)+'</small>').join('')+'</div>');
 const stageRoot=$('#narrativeStage');if(stageRoot){let compact=$('#stageActorStatus');if(!compact){compact=document.createElement('div');compact.id='stageActorStatus';stageRoot.querySelector('.stage-heading')?.after(compact);}compact.innerHTML=v.empty?esc(v.message):'<strong>'+esc(v.name)+'</strong><span>HP '+number(v.hp)+' / '+number(v.hpMax)+'</span><span>'+(v.system==='dnd'?'AC '+number(v.ac):'理智 '+number(v.san))+'</span>'+(v.conditions.length?'<small>'+esc(v.conditions.join(' · '))+'</small>':'');}
}

function initialize(){
 const rail=$('#mapChatDock');rail.classList.add('session-rail');rail.setAttribute('aria-label','对话与旁白');$('.workspace').insertBefore(rail,$('.side-panel'));
 const head=rail.querySelector('.map-chat-head');head.querySelector('strong').textContent='对话与旁白';const count=document.createElement('small');count.id='sessionLogCount';head.querySelector('strong').after(count);
 const archiveButton=document.createElement('button');archiveButton.id='sessionArchive';archiveButton.className='icon-btn';archiveButton.textContent='↗';archiveButton.setAttribute('aria-label','查看关键记录');archiveButton.title='检定、战斗结果与主持人标记的旁白';archiveButton.onclick=archive;head.lastElementChild.prepend(archiveButton);
 const status=document.createElement('section');status.id='sessionStatus';status.setAttribute('aria-label','我的角色状态');rail.insertBefore(status,$('#mapChatContent'));
 const controls=document.createElement('div');controls.className='session-compose-actions';controls.innerHTML='<button class="btn" id="chatActionCheck">行动检定</button><button class="btn" id="speechButton">语音输入</button><label id="narrationChoice"><input type="checkbox" id="publishNarration">记为关键旁白</label><span id="speechStatus" role="status"></span>';$('.compose').insertBefore(controls,$('.compose-input'));$('#chatActionCheck').onclick=()=>{
 const state=EW.getState(),actor=state.narrativeStage?.elements.find(e=>e.id===window.NarrativeStage?.selectedId());
 const mine=state.chars.filter(c=>(c.system||'coc')===state.system&&(state.isGM||!window.EW_NET?.enabled||c.ownerUid===window.EW_UID));
 const c=mine.find(c=>c.id===actor?.cid)||mine.find(c=>c.id===state.activeCharId)||(mine.length===1?mine[0]:null);
 const reason=$('#chatInput').value.trim();
 if(c)state.activeCharId=c.id;
 if(!state.isGM&&reason&&c){
  if(reason.length>300)return EW.toast('行动说明请控制在 300 字以内');
  if(EW.sendProposal(c.id,reason,state.map.bg?.src,reason)===true)EW.toast('已申请检定');
  return;
 }
 EW.openActionCheck();
};
 const input=$('#chatInput');input.placeholder='输入对话或行动，点上方按钮申请检定';speech=SpeechInput.create({Recognition:window.SpeechRecognition||window.webkitSpeechRecognition,read:()=>input.value,write:text=>{input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));},status:(kind,message)=>{input.readOnly=kind==='listening';$('#speechStatus').textContent=message;$('#speechButton').textContent=kind==='listening'?'停止识别':'语音输入';$('#speechButton').setAttribute('aria-pressed',String(kind==='listening'));$('#btnSend').disabled=kind==='listening';}});$('#speechButton').onclick=()=>speech.active?speech.stop():speech.start();$('#speechButton').title=speech.supported?'只填写草稿，不自动发送；可能使用浏览器在线语音服务':'当前浏览器未提供语音识别，可使用文字输入';$('#speechButton').disabled=!speech.supported;
 const request=document.createElement('button');request.className='tool';request.id='desktopRequestCheck';request.dataset.gm='1';request.textContent='提出检定';request.onclick=()=>EW.openActionCheck();$('.map-tools').append(request);
 const mobile=document.createElement('button');mobile.id='sessionConversation';mobile.className='btn';mobile.textContent='对话与旁白';mobile.onclick=()=>$('#btnMapChat').click();$('.top-actions').prepend(mobile);
 const sceneTools=$('.map-more .menu-content');sceneTools.prepend($('#btnSceneTravel'));sceneTools.prepend($('#btnMapBg'));sceneTools.append($('#btnCombat'));sceneTools.append($('[data-tool="token"]'));
 $('.map-more summary').textContent='场景工具';$('[data-tool="move"]').textContent='选择／移动';$('[data-tool="ping"]').textContent='指示';$('#btnMonster').textContent='放置怪物';$('#btnZoomFit').textContent='适应';$('#btnDrawer').textContent='角色与骰子';$('#btnDrawer').title='按需查看角色卡与手动骰子';$('[data-tab="map"]').textContent='跑团桌面';$('[data-tab="table"]').textContent='跑团桌面';$('[data-tab="gm"]').textContent='幕后笔记';$('#btnMapChatClose').textContent='返回桌面';
 document.addEventListener('visibilitychange',()=>{if(document.hidden)speech.cancel();});window.addEventListener('pagehide',()=>speech.cancel());
}
function render(s){
 const gm=!!s.isGM,human=s.hostMode!=='ai';document.body.dataset.sessionDesktop='true';document.body.dataset.hostMode=human?'human':'ai';if((lastRole&&lastRole!==String(gm))||(lastScene&&lastScene!==s.map.bg?.src))speech?.cancel();lastRole=String(gm);lastScene=s.map.bg?.src||'';
 $('#speechButton').hidden=!human;$('#speechStatus').hidden=!human;$('#narrationChoice').hidden=!gm;$('#chatActionCheck').textContent=gm?'提出检定':'申请检定';$('#desktopRequestCheck').hidden=!gm;$('#btnDrawer').textContent=gm?'角色卡／骰子':'角色卡';$('#btnRoster').textContent=gm?'队伍角色':'我的角色';$('#charListTitle').textContent=gm?'队伍概况':'我的角色';$('#chatInput').placeholder=gm?'描述场景或回应玩家；关键内容可记为旁白':'对话或描述行动；需要投骰时申请行动检定';
 for(const id of ['btnSystem','btnPlayMode','btnReset'])$('#'+id).hidden=!gm;$('#btnMapChat').hidden=window.innerWidth>=760;$('#btnMapChatClose').hidden=window.innerWidth>=760;$('#btnLocateToken').hidden=gm;$('#autoCheck').closest('label').hidden=true;$('[data-tab="log"]').hidden=true;
 const token=$('[data-tool="token"]');token.textContent=gm?'放置角色棋子':'放置我的棋子';const target=gm?$('.map-more .menu-content'):$('.map-tools');if(token.parentElement!==target)target.append(token);
 $('#btnPlayMode').hidden=true;$('#narrativeCheck').hidden=true;$('#narrativeEncounters').hidden=true;$('#narrativeTravel').hidden=true;$('#btnSceneTravel').hidden=true;$('#narrativeRecords').disabled=false;$('#narrativeRecords').textContent='关键记录';$('#narrativeRecords').onclick=archive;$('#narrativeScript').hidden=!s.narrativeScenario;for(const selector of ['.map-tools','.map-more']){const item=$(selector);if(item)item.hidden=true;}
 renderStatus(s);renderFeed(s);
}
window.SessionDesktop={render,renderStatus,renderJournal,renderFeed,renderContext:()=>{},focusContext:()=>EW.openConversation()};initialize();EW.renderAll();window.addEventListener('resize',()=>render(EW.getState()));
})();
