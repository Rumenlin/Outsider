'use strict';
window.roomSharing=function({room,token,bar,local}){
 const button=document.createElement('button');
 button.type='button';button.hidden=true;button.id='shareFriends';
 bar.insertBefore(button,document.getElementById('netCopy'));
 let state='off',address='',poll,busy=false,initialized=false;
 const labels={off:'开启异地',starting:'连接中…',ready:'关闭异地',missing:'安装联机工具',installing:'正在安装…',failed:'重试异地',busy:'其他团使用中'};
 const key='share-room:'+room;
 function display(next){
  state=next.status;address=next.url||'';
  button.textContent=labels[state]||'异地联机';
  button.disabled=['installing','busy'].includes(state);
  button.title=next.error||'异地好友联机';
  if(next.error)window.EW.toast(next.error);
  if(state==='ready')window.EW.toast('异地联机已开启，点击「邀请」复制好友链接');
  if(['starting','installing','busy','ready'].includes(state))poll=setTimeout(()=>request('status'),state==='ready'?20000:state==='busy'?5000:1500);
 }
 async function request(action){
  if(busy)return;
  busy=true;clearTimeout(poll);
  const previous=state;
  try{
   const res=await fetch(new URL('api/web-friends',location.href),{method:'POST',headers:{'x-room-id':room,'x-room-token':token,'x-friends-action':action}});
   const next=await res.json();
   if(!res.ok)throw Error(next.error||'联机服务不可用');
   if(next.status==='ready'&&previous==='ready'&&address===next.url){
    poll=setTimeout(()=>request('status'),20000);return;
   }
   display(next);
   if(next.status==='missing'&&action==='start')setTimeout(()=>button.click(),0);
   if(next.status==='off'&&action==='stop')window.EW.toast('异地入口已关闭，局域网仍可使用');
  }catch(e){display({status:'failed',error:e.message})}
  finally{busy=false}
 }
 button.onclick=()=>{
  if(state==='failed'){
   if(!confirm('重新尝试异地联机？选择取消将恢复局域网邀请。'))return request('stop');
   return request('start');
  }else if(state==='missing'){
   if(confirm('首次异地联机需要安装 Cloudflare 的 cloudflared。是否使用 Windows 软件包管理器安装并开启临时公网链接？'))request('install');
   else request('stop');
  }else if(state==='ready'||state==='starting'){
   if(confirm('关闭异地入口会断开异地玩家的连接。确认关闭？'))request('stop');
  }else if(confirm('通过 Cloudflare 将当前房间临时分享给异地朋友？请只把邀请链接发给可信队友。'))request('start');
 };
 async function init(){
  if(initialized||!local)return;
  initialized=true;
  try{
   const info=await fetch(new URL('api/server-info',location.href)).then(r=>r.json());
   if(!info.webFriends)return;
   button.hidden=false;
   const start=sessionStorage.getItem(key)==='start';
   sessionStorage.removeItem(key);
   await request(start?'start':'status');
  }catch{initialized=false}
 }
 return {init,get address(){return address},get pending(){return ['starting','installing','missing','failed'].includes(state)}};
};
