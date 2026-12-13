'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {execFile}=require('node:child_process');
const tunnel=require('./friends-tunnel');
function binary(){
 if(process.platform!=='win32')return 'cloudflared';
 for(const dir of [...process.env.PATH.split(';'),path.join(process.env.LOCALAPPDATA||'','Microsoft/WinGet/Links'),
   ...[process.env.ProgramFiles,process.env['ProgramFiles(x86)']].filter(Boolean).map(p=>path.join(p,'cloudflared'))]){
  if(!dir||!path.isAbsolute(dir))continue;
  const exe=path.join(dir,'cloudflared.exe');
  if(fs.existsSync(exe))return exe;
 }
 return null;
}
function local(req,port){
 return ['127.0.0.1','::ffff:127.0.0.1','::1'].includes(req.socket.remoteAddress)
  && ['localhost:'+port,'127.0.0.1:'+port,'[::1]:'+port].includes(req.headers.host)
  && !req.headers.forwarded&&!req.headers['x-forwarded-for']&&!req.headers['x-forwarded-host']&&!req.headers['cf-ray'];
}
function manager({server,port,rooms,sharedRooms,findMember}){
 let current,installing;
 const errors=new Map();
 function stop(session,message=''){
  if(!session||current!==session)return;
  current=null;sharedRooms.delete(session.id);
  clearInterval(session.timer);
  if(message)errors.set(session.id,message);
  session.child?.kill();
  session.guest.close();
  for(const socket of session.sockets)socket.destroy();
 }
 function start(id,exe){
  errors.delete(id);
  const s=current={id,url:'',sockets:new Set(),lastHost:Date.now()};
  const guest=s.guest=http.createServer(server.listeners('request')[0]);
  guest.friendGuest=true;
  guest.on('connection',socket=>{s.sockets.add(socket);socket.once('close',()=>s.sockets.delete(socket))});
  guest.on('upgrade',server.listeners('upgrade')[0]);
  guest.once('error',()=>stop(s,'无法创建临时联机入口'));
  s.timer=setInterval(()=>{
   if([...rooms[id]?.clients||[]].some(c=>c._role==='gm'))s.lastHost=Date.now();
   else if(Date.now()-s.lastHost>60000)stop(s);
  },3000);
  guest.listen(0,'127.0.0.1',()=>{
   if(current!==s)return guest.close();
   s.child=tunnel.start(guest.address().port,port,url=>{
    if(current!==s)return;
    s.url=url;sharedRooms.add(id);
   },msg=>stop(s,msg),{exe,web:true});
  });
 }
 function handle(req,res){
  const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
  if(!local(req,port)||req.socket.server!==server||req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host)return send(403,{error:'只能由房主在本机操作'});
  const id=req.headers['x-room-id'],room=rooms[id],action=req.headers['x-friends-action'];
  if(!room||room.single||findMember(room,req.headers['x-room-token'])?.role!=='gm')return send(403,{error:'请在联机房间以房主身份操作'});
  if(action==='stop'){
   if(current?.id===id)stop(current);
   errors.delete(id);
   return send(200,{status:'off'});
  }
  if(action==='install'&&!binary()){
   if(!installing){
    installing=true;
    errors.delete(id);
    execFile(path.join(process.env.LOCALAPPDATA||'','Microsoft/WindowsApps/winget.exe'),['install','--id','Cloudflare.cloudflared','--exact','--source','winget','--silent','--disable-interactivity'],{windowsHide:true,timeout:180000},()=>{
     installing=false;
     if(!binary())errors.set(id,'安装未完成。请安装 cloudflared 后重启游戏，或继续局域网联机。');
     else if(!current&&[...room.clients].some(c=>c._role==='gm'))start(id,binary());
    });
   }
  }
  if(installing)return send(200,{status:'installing'});
  if(action==='start'&&!current){
   const exe=binary();
   if(!exe)return send(200,{status:'missing'});
   start(id,exe);
  }
  if(current?.id===id)return send(200,{status:current.url?'ready':'starting',url:current.url});
  if(current)return send(200,{status:'busy'});
  if(errors.has(id))return send(200,{status:'failed',error:errors.get(id)});
  return send(200,{status:'off'});
 }
 return {handle,close:()=>stop(current)};
}
module.exports={manager,local};
