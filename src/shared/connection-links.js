(function(root){
 'use strict';
 function endpoint(raw){
  let text=raw.trim();
  if(!text||/[\s\\]/.test(text))throw Error('请填写一个完整的游戏地址');
  if(!/^https?:\/\//i.test(text)){
   if(text.includes('://')||text.startsWith('/'))throw Error('只支持 HTTP 或 HTTPS 游戏地址');
   const numeric=/^(localhost|\d+\.\d+\.\d+\.\d+|\[[\da-f:]+\])(?::\d+)?(?:\/|$)/i.test(text);
   text=(numeric?'http://':'https://')+text;
   if(numeric&&!/:[0-9]+(?:\/|$)/.test(text))text=text.replace(/^(http:\/\/[^/]+)/,'$1:8787');
  }
  let url;
  try{url=new URL(text)}catch{throw Error('地址无效，请检查域名和端口')}
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.hash)throw Error('请使用不含账号、密码和片段的游戏地址');
  if(!['/','/home.html','/index.html'].includes(url.pathname))throw Error('请使用游戏根地址或完整邀请链接');
  return url;
 }
 function code(value){
  const text=value.trim();
  if(!/^[\w\u4e00-\u9fa5-]{1,40}$/.test(text))throw Error('请输入房间号或完整邀请链接');
  return /^[a-f0-9]{8}$/i.test(text)?text.toUpperCase():text;
 }
 function destination(raw,address,base){
  const text=raw.trim();
  const link=/[.:/?]/.test(text)?endpoint(text):null;
  const id=link?link.searchParams.get('room'):text;
  if(!id)throw Error('链接里没有房间号，请将服务器地址填在下方并单独输入房间号');
  const host=link||(address.trim()?endpoint(address):new URL(base));
  const dest=new URL('/index.html',host.origin);
  dest.searchParams.set('room',code(id));
  const system=link?.searchParams.get('system');
  if(['coc','dnd'].includes(system))dest.searchParams.set('system',system);
  return dest;
 }
 function createAt(raw,world){
  const host=endpoint(raw);
  if(host.search)throw Error('建房请填服务器地址，收到邀请链接请选「加入房间」');
  const dest=new URL('/home.html',host.origin);
  dest.searchParams.set('create',world==='dnd'?'dnd':'coc');
  return dest;
 }
 const api={endpoint,code,destination,createAt};
 if(typeof module!=='undefined')module.exports=api;else root.ConnectionLinks=api;
})(globalThis);
