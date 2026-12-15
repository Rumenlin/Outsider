(()=>{
const $=s=>document.querySelector(s);let busy=false,world=null,canShare=false;let presets=[];let scenarios=[];let scenarioOptionsKey='';const value=name=>$('input[name="'+name+'"]:checked')?.value;
function joining(){return value('connection')==='online'&&value('roomAction')==='join';}
function error(text){$('#setupError').textContent=text;$('#setupError').hidden=!text;}
let draftWorld;
const acts=()=>Array.from($('#acts').querySelectorAll('select'),el=>el.value);
function actDetails(){
 return Array.from($('#acts').children,row=>({...(row.plan?{plan:row.plan}:{}),...Object.fromEntries(Array.from(row.querySelectorAll('[data-act-field]'),input=>[input.dataset.actField,input.value.trim()]))}));
}
function story(){
 return {title:$('#storyTitle').value.trim(),hook:$('#storyHook').value.trim(),notes:$('#storyNotes').value.trim(),maps:acts(),acts:actDetails()};
}
function saveStory(){
 try{localStorage.setItem('story:'+draftWorld,JSON.stringify(story()));$('#draftStatus').textContent='草稿已保存到本浏览器，包含主持笔记。';}
 catch{$('#draftStatus').textContent='本机保存失败，仍可开局。'}
}
function renderActs(ids,details=actDetails()){
 $('#acts').replaceChildren();
 ids.forEach((id,i)=>{
  const row=document.createElement('div'),select=document.createElement('select'),img=document.createElement('img');
  row.className='field';row.textContent='第'+(i+1)+'幕';
  const maps=STAGE_CATALOG.filter(m=>world==='dnd'||!/^(native|public)-/.test(m.id)).sort((a,b)=>Number(b.id.startsWith('native-'))-Number(a.id.startsWith('native-')));for(const m of maps)select.add(new Option(m.category+' · '+m.name,m.id));
  row.plan=details?.[i]?.plan;
  const ensurePlan=()=>{if(!select.querySelector('option[value="sketch"]'))select.add(new Option('本幕手绘地图','sketch'),0);};
  if(row.plan)ensurePlan();
  if(id==='sketch'&&row.plan||maps.some(m=>m.id===id))select.value=id;
  img.style.cssText='width:100%;height:120px;object-fit:contain;background:#17191d;border-radius:6px';
  const thumb=document.createElement('canvas');thumb.width=900;thumb.height=600;thumb.style.cssText=img.style.cssText;
  select.onchange=()=>{img.hidden=false;thumb.hidden=true;if(select.value==='sketch'){img.hidden=true;thumb.hidden=false;ActMap.preview(row.plan,thumb,world);return;}const m=maps.find(v=>v.id===select.value);img.src=world==="dnd"&&/^line-[5-8]-[1-4]$/.test(m.id)?"assets/maps/short-previews/"+m.id+".png":m.src;img.alt=m.name;};
  select.setAttribute('aria-label',row.textContent+'地图');
  const draw=document.createElement('button');draw.type='button';draw.className='button secondary';
  draw.textContent=row.plan?'编辑手绘地图':'画地图';
  draw.onclick=()=>ActMap.edit(row.plan,world,plan=>{
   row.plan=plan;ensurePlan();select.value='sketch';select.onchange();
   draw.textContent='编辑手绘地图';saveStory();
  });
  select.onchange();row.append(select,img,thumb,draw);
  for(const [key,title,limit] of [['title','幕名（默认使用地图名）',40],['description','入场描述（进入本幕后公开）',320],['objective','本幕公开目标（可选）',100]]){
   const label=document.createElement('label'),input=document.createElement(key==='description'?'textarea':'input');
   label.className='field';label.textContent=title;
   input.dataset.actField=key;input.maxLength=limit;input.value=details?.[i]?.[key]||'';
   if(key==='description')input.rows=2;
   label.append(input);row.append(label);
  }
  $('#acts').append(row);
 });
 $('#addAct').disabled=ids.length>=6;$('#dropAct').disabled=ids.length<=1;
}
function showAuthor(){
 const active=!joining()&&$('#scenario').value==='custom';
 $('#author').hidden=!active;
 if(!active||draftWorld===world)return;
 draftWorld=world;let d;
 try{d=JSON.parse(localStorage.getItem('story:'+world))}catch{}
 $('#storyTitle').value=d?.title||'';$('#storyHook').value=d?.hook||'';$('#storyNotes').value=d?.notes||'';
 renderActs(d?.maps?.length?d.maps.slice(0,6):[world==='dnd'?'native-frontier-1':'line-1-1'],d?.acts||[]);
 $('#draftStatus').textContent='每个世界保留一份本机草稿，包含主持笔记。';
}
$('#author').oninput=saveStory;
$('#addAct').onclick=()=>{renderActs([...acts(),'blank-workbench']);saveStory()};
$('#dropAct').onclick=()=>{renderActs(acts().slice(0,-1));saveStory()};
function config(){return {system:world,connection:value('connection'),playMode:value('playMode'),hostMode:'human',scenario:value('playMode')==='narrative'?$('#scenario').value:undefined,players:Number($('#players').value),difficulty:'normal'};}
function apiConfig(){return {provider:$('#apiProvider').value,baseUrl:$('#apiBase').value.trim(),protocol:$('#apiProtocol').value,apiKey:$('#apiKey').value.trim(),model:$('#apiModel').value.trim()};}
let directJoin=false,teamSize='4',initialScenario=new URL(location.href).searchParams.get('scenario');
$('#players').addEventListener('change',()=>{if(!$('#players').disabled)teamSize=$('#players').value});
function networkView(){
 const online=value('connection')==='online',join=joining(),route=value('network');
 const remote=online&&!join&&route==='remote';
 $('#networkRoutes').hidden=!online||join;
 $('#friendsChoice').hidden=$('#vpnChoice').hidden=!canShare;
 $('#hereName').textContent=canShare?'局域网':'当前服务器';
 $('#routeHint').textContent={
  here:canShare?'同一 Wi-Fi 或有线网络。开房后点击「邀请」发送局域网链接。':'使用当前站点 '+location.host+'，房间与存档由此服务器管理。',
  friends:'通过 Cloudflare 开启临时公网链接。房主电脑保持在线，好友用浏览器加入。首次可能需要安装工具。',
  vpn:'队友需已加入同一虚拟网络。选择组网软件的网卡地址后，邀请将使用该地址。',
  remote:'前往你信任的游戏服务器，在那里设置玩法并开房。这里的角色、房间和 API 配置不会转移。'
 }[route];
 $('#vpnField').hidden=route!=='vpn';
 $('#serverField').hidden=!remote&&(!join||/[.:/?]/.test($('#roomInput').value));
 $('#serverLabel').textContent=remote?'游戏服务器地址':'游戏服务器地址（留空使用当前站点）';
 $('#nicknameField').hidden=remote;
 $('#sessionConfig').classList.toggle('compact',join||remote);
 if(remote){
  for(const key of ['playMode','hostMode','players'])$('[data-config="'+key+'"]').hidden=true;
  $('#scenarioSection').hidden=$('#apiSection').hidden=true;
  $('#setupNext').textContent='前往服务器开房 →';
 }
 if(directJoin&&join)$('#selectedWorld').textContent='加入房间 · 跟随房主的规则体系';
}
$('#quickJoin').onclick=()=>{
 directJoin=true;world='coc';
 $('input[value="online"]').checked=true;
 $('input[name="roomAction"][value="join"]').checked=true;
 rememberWorld();refresh();$('#roomInput').focus();
};
$('#roomInput').oninput=networkView;
// History can restore both the disabled button and the old JS closure.
function resetEntry(){
 busy=false;
 $('#setupNext').disabled=false;
}
window.addEventListener('pageshow',event=>{
 if(event.persisted||!busy)resetEntry();
});
$('#setupForm').onsubmit=e=>{e.preventDefault();if(world)$('#setupNext').click()};
const createWorld=new URL(location.href).searchParams.get('create');
if(['coc','dnd'].includes(createWorld)){
 world=createWorld;$('#players').value=teamSize;$('input[name=system][value='+world+']').checked=true;
 $('input[value=online]').checked=true;
}

function refresh(){document.body.dataset.world=directJoin?'both':world||'both';const selected=$('#scenario').value;$('#scenarioSection').hidden=joining()||value('playMode')!=='narrative';const options=scenarios.filter(s=>s.system===world),optionsKey=world+'|'+options.map(s=>s.id).join('|');if(scenarioOptionsKey!==optionsKey){$('#scenario').replaceChildren(new Option('自由开局 / 游戏内生成',''),new Option('自创剧本 · 写故事、画地图','custom'),...options.map(s=>new Option(s.title+(s.minutes?' · '+s.minutes+' 分钟':''),s.id)));$('#scenario').value=(selected==='custom'||options.some(s=>s.id===selected))?selected:options.some(s=>s.id===initialScenario)?initialScenario:'';if(options.some(s=>s.id===initialScenario))initialScenario=null;scenarioOptionsKey=optionsKey;}showAuthor();$('#scenarioHint').textContent=selected==='custom'?'选择 1–6 幕底图。主持人可带队切图，各幕独立保留布置。':scenarios.find(s=>s.id===$('#scenario').value)?.hook||'选择剧本后进入游戏。'; const configured=!!world;$('.setup-step[data-step="0"]').hidden=configured;$('#sessionConfig').hidden=$('#changeWorld').hidden=$('#selectedWorld').hidden=$('#setupNext').hidden=!configured;$('#selectedWorld').textContent=world==='dnd'?'龙与地下城 · DND 5e':'克苏鲁的呼唤 · COC 7';$('#setupNext').textContent=joining()?'加入房间':'进入游戏';$('#onlineFields').hidden=value('connection')!=='online';$('#roomField').hidden=$('#joinHint').hidden=!joining();for(const key of ['playMode','hostMode','players'])$('[data-config="'+key+'"]').hidden=key!=='players'||joining();const single=value('connection')==='single';if(single)$('#players').value='1';else if($('#players').disabled)$('#players').value=teamSize;$('#players').disabled=single;$('#apiSection').hidden=true;$('#difficultyField').hidden=true;networkView();}
function rememberWorld(){const url=new URL(location.href);url.searchParams.delete('create');if(directJoin)url.searchParams.set('join','1');else url.searchParams.delete('join');if(world&&!directJoin)url.searchParams.set('world',world);else url.searchParams.delete('world');history.pushState({home:true},'',url);}
function restoreWorld(){const q=new URL(location.href).searchParams;directJoin=q.get('join')==='1';const selected=q.get('world')||q.get('create');world=directJoin?'coc':['coc','dnd'].includes(selected)?selected:null;document.querySelectorAll('input[name="system"]').forEach(el=>el.checked=el.value===world&&!directJoin);if(directJoin){$('input[value="online"]').checked=true;$('input[name="roomAction"][value="join"]').checked=true;}error('');refresh();}
window.addEventListener('popstate',restoreWorld);
$('#setupForm').onchange=e=>{if(directJoin&&!joining()){directJoin=false;world=null;rememberWorld();refresh();return}error('');if(e.target.name==='system'){world=e.target.value;rememberWorld();}refresh();};$('#changeWorld').onclick=()=>{world=null;directJoin=false;$('input[name=roomAction][value=create]').checked=true;document.querySelectorAll('input[name="system"]').forEach(el=>el.checked=false);error('');rememberWorld();refresh();$('.setup-step h2').scrollIntoView({block:'nearest'});};
$('#setupNext').onclick=async()=>{if(busy)return;error('');if(!world)return error('请先选择世界');if(joining()&&!$('#roomInput').value.trim())return error('请输入房间号');busy=true;$('#setupNext').disabled=true;try{
 const route=value('network'),online=value('connection')==='online';
 const rawServer=$('#gameServer').value.trim();
 let joinCode='';
 if(joining()){
  const link=ConnectionLinks.destination($('#roomInput').value,rawServer,location.href);
  joinCode=link.searchParams.get('room');
  if(link.origin!==location.origin){
   if(!confirm('将前往 '+link.origin+' 加入房间 '+joinCode+'。请确认这是可信的游戏服务器。')){resetEntry();return}
   const nick=$('#nickInput').value.trim();
   if(nick)link.hash=new URLSearchParams({nick}).toString();
   location.assign(link.href);return;
  }
 }else if(online&&route==='remote'){
  const dest=ConnectionLinks.createAt(rawServer,world);
  if(dest.origin===location.origin)throw Error('这就是当前站点，请选择第一个联机选项');
  location.assign(dest.href);return;
 }else if(online&&route==='vpn'&&!$('#vpnAddress').value)throw Error('未找到可用的网卡地址，请连接虚拟网络后刷新页面');
 const c=config();if(!joining()&&c.scenario==='custom'){c.customScenario=story();if(!c.customScenario.title||!c.customScenario.hook)throw Error('请填写剧本名和公开开场');}if(!joining())SessionSetup.validate(c);if(c.connection==='single'&&c.hostMode==='human'&&!c.scenario){location.href='index.html?system='+c.system+'&setup=1&playMode='+c.playMode+'&players=1';return;}const share=canShare&&!joining()&&c.connection==='online'&&$('#shareOnline').checked;const room=joinCode,token=localStorage.getItem('ew_room_token_'+room)||'';const r=await enterTrialRoom('api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...c,setup:true,action:joining()?'join':'create',room,token,nick:$('#nickInput').value.trim()||'主持人'})});const out=await r.json();if(!r.ok)throw Error(out.error||'无法进入房间');localStorage.setItem('ew_room_token_'+out.room,out.token);if(!joining()&&online&&route==='vpn')localStorage.setItem('room-address:'+out.room,$('#vpnAddress').value);
 if(share)sessionStorage.setItem('share-room:'+out.room,'start');location.href='index.html?room='+encodeURIComponent(out.room)+'&system='+out.system;}catch(e){error(e.message);resetEntry();}};
function presetChanged(){const p=presets.find(p=>p.id===$('#apiProvider').value);if(!p)return;$('#apiBase').value=p.baseUrl;$('#apiProtocol').value=p.protocol;$('#apiModel').value=p.model;$('#apiBase').readOnly=$('#apiProtocol').disabled=p.id!=='custom';$('#apiStatus').textContent='';}
$('#apiProvider').onchange=presetChanged;
fetch('api/narrative-catalog').then(r=>r.json()).then(out=>{scenarios=out.filter(s=>s.system!=='dnd'||['local-source-map-draft','dnd-lmop','dnd-doip'].includes(s.id));refresh()}).catch(()=>{});
fetch('api/team-api').then(r=>r.json()).then(out=>{presets=out.presets;for(const p of presets){const o=document.createElement('option');o.value=p.id;o.textContent=p.name;$('#apiProvider').append(o);}presetChanged();}).catch(()=>{$('#apiStatus').textContent='无法加载 API 设置，请确认游戏服务正在运行';});
async function checkApi(action){const buttons=[$('#loadModels'),$('#testApi')];buttons.forEach(b=>b.disabled=true);$('#apiStatus').textContent='正在连接…';try{const r=await fetch('api/team-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,api:apiConfig()})});const out=await r.json();if(!r.ok)throw Error(out.error);if(action==='models'){$('#apiModels').replaceChildren(...out.models.map(id=>{const o=document.createElement('option');o.value=id;return o;}));$('#apiStatus').textContent='已获取 '+out.models.length+' 个模型，请在模型输入框选择或填写';}else $('#apiStatus').textContent=out.message;}catch(e){$('#apiStatus').textContent=e.message;}finally{buttons.forEach(b=>b.disabled=false);}}
$('#loadModels').onclick=()=>checkApi('models');$('#testApi').onclick=()=>checkApi('test');
fetch('api/server-info').then(r=>r.json()).then(info=>{canShare=!!info.webFriends;
 const choices=[...new Set([...(info.overlay||[]),...(info.addresses||[])])];
 $('#vpnAddress').replaceChildren(...choices.map(url=>new Option(new URL(url).host,url)));
 if(!choices.length)$('#vpnAddress').add(new Option('未找到虚拟网络，请先连接再刷新',''));
 refresh();}).catch(()=>{});restoreWorld();
})();
