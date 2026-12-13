'use strict';
const {spawn}=require('node:child_process');
function start(port,hostPort,ready,fail,options={}){
 const child=spawn(options.exe||'cloudflared',['tunnel','--url','http://127.0.0.1:'+port],{windowsHide:true,stdio:['ignore','pipe','pipe']});
 let buffer='',published=false,done=false;
 const timeout=setTimeout(()=>stop('等待临时网址超时，请检查网络及 cloudflared 配置。'),90000);
 function stop(message){
  if(done)return;
  done=true;clearTimeout(timeout);fail(message);
 }
 function log(chunk){
  if(published||done)return;
  buffer=(buffer+chunk.toString()).slice(-12000);
  const url=buffer.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/i)?.[0];
  if(!url||!buffer.includes('Registered tunnel connection'))return;
  published=true;clearTimeout(timeout);ready(url);
  if(options.web)return;
  const local='http://127.0.0.1:'+hostPort+'/';
  console.log('异地联机已开启。房主请访问 '+local);
  console.log('选择「团队联机 → 创建房间」，进入后点击「邀请」。请保持窗口开启，按 Ctrl+C 结束。');
  if(process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',local],{windowsHide:true,stdio:'ignore'}).on('error',()=>{});
 }
 child.stdout.on('data',log);child.stderr.on('data',log);
 child.once('error',()=>stop('未能启动 cloudflared，请安装后重新运行。'));
 child.once('exit',()=>stop('临时隧道已断开，请检查网络或 cloudflared 配置，再次启动并重新邀请。'));
 return child;
}
module.exports={start};
