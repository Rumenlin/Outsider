(function(){
'use strict';
const params=new URLSearchParams(location.search),room=(params.get('room')||'').trim();
if(!room){window.EW_NET={enabled:false,synced:false,applying:false,broadcast(_state,immediate=false){}};return;}
const inviteNick=new URLSearchParams(location.hash.slice(1)).get('nick')?.trim().slice(0,20);
if(inviteNick)history.replaceState(null,'',location.pathname+location.search);
const base=new URL('.',location.href),storageKey='ew_room_token_'+room;
let ws,timer,reconnectTimer,tries=0,closing=false,blocked=false,token='';
try{token=localStorage.getItem(storageKey)||'';}catch{}
const net=window.EW_NET={enabled:true,synced:false,applying:false,room,role:'player',sessionStart:Date.now(),members:[],aiHosting:false,broadcast(_state,immediate=false){
if(!net.synced||net.applying)return;clearTimeout(timer);
const send=()=>{if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type:'state',state:window.EW.getSyncState()}));};
if(immediate)send();else timer=setTimeout(send,120);
}};
net.pingMap=(x,y)=>{if(net.synced && ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type:'map-ping',x,y}));else window.EW.toast('地图指示需要房间连接完成');};
const bar=document.createElement('div');bar.id='netBar';
bar.innerHTML='<b id="netRoom"></b><span id="netStatus" role="status">正在加入…</span><button id="netCopy">邀请</button><button id="netMembers">成员</button><button id="netLeave">离开</button><div id="netRoster" hidden></div>';
document.querySelector('.topbar').appendChild(bar);document.getElementById('netRoom').textContent='房间 '+room;
const status=text=>document.getElementById('netStatus').textContent=text+(net.aiHosting?' · AI主持':'');
function roster(members){
 if(window.EW.getState().singleSession){document.getElementById('netRoom').textContent='单机 · '+(window.EW.getState().hostMode==='ai'?'AI主持':'真人主持');document.getElementById('netCopy').hidden=true;document.getElementById('netMembers').hidden=true;}
if(members)net.members=members;const box=document.getElementById('netRoster');box.replaceChildren();for(const m of net.members){const line=document.createElement('div');line.textContent=(m.online?'● ':'○ ')+m.nick+' · '+(m.role==='gm'?'主持人':'玩家')+(m.uid===net.uid?'（我）':'');box.appendChild(line);}}
document.getElementById('netMembers').onclick=()=>{const el=document.getElementById('netRoster');el.hidden=!el.hidden;};
document.getElementById('netLeave').onclick=()=>{closing=true;ws?.close();location.href=new URL('home.html',base);};
let sharing;
document.getElementById('netCopy').onclick=async()=>{
 if(sharing?.pending)return window.EW.toast('请先完成异地联机连接，或关闭后使用局域网邀请');
 const local=['localhost','127.0.0.1','[::1]'].includes(base.hostname);
 let info={};
 try{const r=await fetch(new URL('api/server-info',base),{cache:'no-store'});if(r.ok)info=await r.json()}catch{}
 if(sharing?.address)info.publicUrl=sharing.address;
 if(info.friends&&!info.publicUrl)return window.EW.toast('异地联机正在连接，请稍后再邀请');
 const selected=localStorage.getItem('room-address:'+room);
 if(!info.publicUrl&&local&&selected){
  if(![...(info.addresses||[]),...(info.overlay||[])].includes(selected))return window.EW.toast('选择的网卡已离线，请重新连接虚拟网络');
  info.addresses=[selected];
 }
 const choices=info.publicUrl?[info.publicUrl]:local?info.addresses||[]:[base.href];
 if(!choices.length)return window.EW.toast('未找到可分享的地址，请连接局域网或配置公网游戏入口');
 const links=choices.map(address=>{
  const invite=new URL('index.html',address);
  invite.searchParams.set('room',room);
  invite.searchParams.set('system',window.EW.getState().system);
  return invite.href;
 });
 const lan=local&&!info.publicUrl;
 async function copy(link){
  try{await navigator.clipboard.writeText(link);window.EW.toast(lan?(selected?'已复制虚拟局域网邀请':'已复制局域网邀请，请发给同一网络的队友'):'已复制玩家邀请链接')}
  catch{window.prompt('请复制玩家邀请链接',link)}
 }
 if(links.length===1)return copy(links[0]);
 const box=document.getElementById('netRoster');
 box.replaceChildren();box.hidden=false;
 const hint=document.createElement('div');hint.textContent='选择与队友同一网络的地址复制';box.append(hint);
 for(const link of links){
  const button=document.createElement('button');button.textContent=new URL(link).host;
  button.onclick=()=>copy(link);box.append(button);
 }
};
function connect(){
if(closing||blocked)return;const url=new URL('ws',base);url.protocol=location.protocol==='https:'?'wss:':'ws:';url.searchParams.set('room',room);url.searchParams.set('token',token);status(tries?'正在重连…':'正在同步…');ws=new WebSocket(url);
ws.onmessage=event=>{let msg;try{msg=JSON.parse(event.data);}catch{return;}
if(msg.type==='init'){tries=0;net.role=msg.role;net.uid=msg.uid;net.nick=msg.nick;window.EW.setSession(net);if(msg.state)window.EW.applyRemoteState(msg.state);else window.EW.beginFreshRoom();net.synced=true;
if(net.role==='gm'&&!msg.state?.singleSession){
 sharing??=window.roomSharing({room,token,bar,local:['localhost','127.0.0.1','[::1]'].includes(base.hostname)});
 sharing.init();
}
window.EW.refreshAIHost();fetch(new URL('api/ai-host',base),{headers:{'x-room-id':room,'x-room-token':token}}).then(r=>r.json()).then(c=>{net.aiHosting=!!c.enabled;status((net.role==='gm'?'GM':'玩家')+' · '+(net.members.filter(m=>m.online).length||1)+' 人在线');}).catch(()=>{});roster(msg.members);status((net.role==='gm'?'GM':'玩家')+' · '+(msg.peers?.length||1)+' 人在线');if(!msg.state)net.broadcast();}
else if(msg.type==='state'){window.EW.applyRemoteState(msg.state);roster(msg.members);status((net.role==='gm'?'GM':'玩家')+' · '+(msg.peers?.length||1)+' 人在线');}
else if(msg.type==='peer'){roster(msg.members);status((net.role==='gm'?'GM':'玩家')+' · '+(msg.peers?.length||1)+' 人在线');if(msg.note)window.EW.toast(msg.note);}
else if(msg.type==='ai-host-status'){net.aiHosting=!!msg.enabled;window.EW.refreshAIHost();status((net.role==='gm'?'GM':'玩家')+' · '+(net.members.filter(m=>m.online).length||1)+' 人在线');}
else if(msg.type==='map-ping'){window.EW.showMapPing(msg);}
else if(msg.type==='error'){blocked=true;status(msg.message);}};
ws.onclose=event=>{net.synced=false;clearTimeout(timer);if(event.code===4012&&!closing){status('正在重新加入…');return join()}if(event.code===4001){blocked=true;return status('已在另一窗口连接，请使用那个窗口');}if(closing||blocked)return;status('连接断开，正在重连…');tries++;clearTimeout(reconnectTimer);reconnectTimer=setTimeout(connect,Math.min(15000,1000*2**Math.min(tries,4)));};ws.onerror=()=>status('连接异常，等待重连…');
}
async function join(){try{const response=await enterTrialRoom(new URL('api/rooms',base),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'join',room,token,nick:inviteNick||params.get('nick')||undefined})});const data=await response.json();if(!response.ok)throw new Error(data.error||'加入失败');token=data.token;try{localStorage.setItem(storageKey,token);}catch{}net.role=data.role;net.uid=data.uid;net.nick=data.nick;window.EW.setSession(net);connect();}catch(e){blocked=true;status(e.message);window.EW.toast(e.message);}}
setInterval(()=>{if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type:'ping'}));},25000);
window.addEventListener('beforeunload',()=>{closing=true;clearTimeout(timer);if(net.synced&&ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type:'state',state:window.EW.getSyncState()}));ws?.close();});join();
})();
