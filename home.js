(()=>{
const $=s=>document.querySelector(s);let busy=false,world=null,canShare=false;let presets=[];let scenarios=[];let scenarioOptionsKey='';const value=name=>$('input[name="'+name+'"]:checked')?.value;
function joining(){return value('connection')==='online'&&value('roomAction')==='join';}
function error(text){$('#setupError').textContent=text;$('#setupError').hidden=!text;}
function config(){return {system:world,connection:value('connection'),playMode:value('playMode'),hostMode:value('hostMode'),scenario:value('playMode')==='narrative'?$('#scenario').value:undefined,teamApi:value('hostMode')==='ai'&&!joining()?apiConfig():undefined,players:Number($('#players').value),difficulty:value('hostMode')==='ai'?$('#difficulty').value:'normal'};}
function apiConfig(){return {provider:$('#apiProvider').value,baseUrl:$('#apiBase').value.trim(),protocol:$('#apiProtocol').value,apiKey:$('#apiKey').value.trim(),model:$('#apiModel').value.trim()};}
let directJoin=false,teamSize='4';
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
 refresh();$('#roomInput').focus();
};
$('#roomInput').oninput=networkView;
$('#setupForm').onsubmit=e=>{e.preventDefault();if(world)$('#setupNext').click()};
const createWorld=new URL(location.href).searchParams.get('create');
if(['coc','dnd'].includes(createWorld)){
 world=createWorld;$('#players').value=teamSize;$('input[name=system][value='+world+']').checked=true;
 $('input[value=online]').checked=true;
}

function refresh(){const selected=$('#scenario').value;$('#scenarioSection').hidden=joining()||value('playMode')!=='narrative';const options=scenarios.filter(s=>s.system===world),optionsKey=options.map(s=>s.id).join('|');if(scenarioOptionsKey!==optionsKey){$('#scenario').replaceChildren(new Option('自由开局 / 游戏内生成',''),...options.map(s=>new Option(s.title+' · '+s.minutes+' 分钟',s.id)));$('#scenario').value=options.some(s=>s.id===selected)?selected:'';scenarioOptionsKey=optionsKey;}$('#scenarioHint').textContent=scenarios.find(s=>s.id===$('#scenario').value)?.hook||'选择短团即可带着开场和地图进入游戏。'; const configured=!!world;$('.setup-step[data-step="0"]').hidden=configured;$('#sessionConfig').hidden=$('#changeWorld').hidden=$('#selectedWorld').hidden=$('#setupNext').hidden=!configured;$('#selectedWorld').textContent=world==='dnd'?'龙与地下城 · DND 5e':'克苏鲁的呼唤 · COC 7';$('#setupNext').textContent=joining()?'加入房间':'进入游戏';$('#onlineFields').hidden=value('connection')!=='online';$('#roomField').hidden=$('#joinHint').hidden=!joining();for(const key of ['playMode','hostMode','players'])$('[data-config="'+key+'"]').hidden=joining();const single=value('connection')==='single';if(single)$('#players').value='1';else if($('#players').disabled)$('#players').value=teamSize;$('#players').disabled=single;const supports=world==='coc'||value('playMode')==='narrative';$('input[name="hostMode"][value="ai"]').disabled=!supports;if(!supports&&value('hostMode')==='ai')$('input[name="hostMode"][value="human"]').checked=true;$('#apiSection').hidden=joining()||value('hostMode')!=='ai';$('#difficultyField').hidden=value('hostMode')!=='ai';$('#aiHint').textContent=supports?value('hostMode')==='human'?'由真人主持回应与裁定，可先选择短团或自由布置场景。':'在下方填写队伍API并测试连接；未覆盖规则会停下交由真人核对。':'DND 的 AI 主持当前仅支持文字叙述。';networkView();}
$('#setupForm').onchange=e=>{if(directJoin&&!joining()){directJoin=false;world=null;refresh();return}error('');if(e.target.name==='system')world=e.target.value;refresh();};$('#changeWorld').onclick=()=>{world=null;directJoin=false;$('input[name=roomAction][value=create]').checked=true;document.querySelectorAll('input[name="system"]').forEach(el=>el.checked=false);error('');refresh();};
$('#setupNext').onclick=async()=>{if(busy)return;error('');if(!world)return error('请先选择世界');if(joining()&&!$('#roomInput').value.trim())return error('请输入房间号');busy=true;$('#setupNext').disabled=true;try{
 const route=value('network'),online=value('connection')==='online';
 const rawServer=$('#gameServer').value.trim();
 let joinCode='';
 if(joining()){
  const link=ConnectionLinks.destination($('#roomInput').value,rawServer,location.href);
  joinCode=link.searchParams.get('room');
  if(link.origin!==location.origin){
   if(!confirm('将前往 '+link.origin+' 加入房间 '+joinCode+'。请确认这是可信的游戏服务器。')){busy=false;$('#setupNext').disabled=false;return}
   const nick=$('#nickInput').value.trim();
   if(nick)link.hash=new URLSearchParams({nick}).toString();
   location.assign(link.href);return;
  }
 }else if(online&&route==='remote'){
  const dest=ConnectionLinks.createAt(rawServer,world);
  if(dest.origin===location.origin)throw Error('这就是当前站点，请选择第一个联机选项');
  location.assign(dest.href);return;
 }else if(online&&route==='vpn'&&!$('#vpnAddress').value)throw Error('未找到可用的网卡地址，请连接虚拟网络后刷新页面');
 const c=config();if(!joining())SessionSetup.validate(c);if(c.connection==='single'&&c.hostMode==='human'&&!c.scenario){location.href='index.html?system='+c.system+'&setup=1&playMode='+c.playMode+'&players=1';return;}const share=canShare&&!joining()&&c.connection==='online'&&$('#shareOnline').checked;const room=joinCode,token=localStorage.getItem('ew_room_token_'+room)||'';const r=await enterTrialRoom('api/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...c,setup:true,action:joining()?'join':'create',room,token,nick:$('#nickInput').value.trim()||(c.hostMode==='ai'?'玩家':'主持人')})});const out=await r.json();if(!r.ok)throw Error(out.error||'无法进入房间');localStorage.setItem('ew_room_token_'+out.room,out.token);if(!joining()&&online&&route==='vpn')localStorage.setItem('room-address:'+out.room,$('#vpnAddress').value);
 if(share)sessionStorage.setItem('share-room:'+out.room,'start');location.href='index.html?room='+encodeURIComponent(out.room)+'&system='+out.system;}catch(e){error(e.message);busy=false;$('#setupNext').disabled=false;}};
function presetChanged(){const p=presets.find(p=>p.id===$('#apiProvider').value);if(!p)return;$('#apiBase').value=p.baseUrl;$('#apiProtocol').value=p.protocol;$('#apiModel').value=p.model;$('#apiBase').readOnly=$('#apiProtocol').disabled=p.id!=='custom';$('#apiStatus').textContent='';}
$('#apiProvider').onchange=presetChanged;
fetch('api/narrative-catalog').then(r=>r.json()).then(out=>{scenarios=out;refresh()}).catch(()=>{});
fetch('api/team-api').then(r=>r.json()).then(out=>{presets=out.presets;for(const p of presets){const o=document.createElement('option');o.value=p.id;o.textContent=p.name;$('#apiProvider').append(o);}presetChanged();}).catch(()=>{$('#apiStatus').textContent='无法加载 API 设置，请确认游戏服务正在运行';});
async function checkApi(action){const buttons=[$('#loadModels'),$('#testApi')];buttons.forEach(b=>b.disabled=true);$('#apiStatus').textContent='正在连接…';try{const r=await fetch('api/team-api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,api:apiConfig()})});const out=await r.json();if(!r.ok)throw Error(out.error);if(action==='models'){$('#apiModels').replaceChildren(...out.models.map(id=>{const o=document.createElement('option');o.value=id;return o;}));$('#apiStatus').textContent='已获取 '+out.models.length+' 个模型，请在模型输入框选择或填写';}else $('#apiStatus').textContent=out.message;}catch(e){$('#apiStatus').textContent=e.message;}finally{buttons.forEach(b=>b.disabled=false);}}
$('#loadModels').onclick=()=>checkApi('models');$('#testApi').onclick=()=>checkApi('test');
fetch('api/server-info').then(r=>r.json()).then(info=>{canShare=!!info.webFriends;
 const choices=[...new Set([...(info.overlay||[]),...(info.addresses||[])])];
 $('#vpnAddress').replaceChildren(...choices.map(url=>new Option(new URL(url).host,url)));
 if(!choices.length)$('#vpnAddress').add(new Option('未找到虚拟网络，请先连接再刷新',''));
 refresh();for(const address of (info.publicUrl?[info.publicUrl]:info.addresses||[])){const a=document.createElement('a');a.href=address;a.textContent=address;$('#lanInfo').append(document.createElement('br'),a);}}).catch(()=>{});refresh();
})();
