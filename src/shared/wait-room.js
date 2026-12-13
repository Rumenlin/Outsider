'use strict';
async function enterTrialRoom(url,options){
 const controller=new AbortController();
 let ticket='',box,summary;
 const abort=()=>{
  controller.abort();
  if(ticket)fetch(new URL('api/queue',location.href),{method:'DELETE',headers:{'x-wait-ticket':ticket},keepalive:true}).catch(()=>{});
 };
 window.addEventListener('pagehide',abort);
 try{
  while(true){
   const headers=new Headers(options.headers);
   if(ticket)headers.set('x-wait-ticket',ticket);
   const res=await fetch(url,{...options,headers,signal:controller.signal});
   if(res.status!==429)return res;
   const info=await res.clone().json();
   if(!info.queued)return res;
   ticket=info.ticket;
   if(!box){
    box=document.createElement('dialog');
    box.style.cssText='border:1px solid #94764c;border-radius:14px;background:#201d19;color:#efe4cc;padding:28px;max-width:min(85vw,390px);line-height:1.7';
    box.innerHTML='<strong>试玩服务器正在使用中</strong><p role="status"></p><p>轮到你时会自动进入。请保持此页打开，离开队列将失去位置。</p><button type="button" style="background:#ddb979;color:#201d19;padding:9px 18px;border:0;border-radius:7px;cursor:pointer">退出排队</button>';
    document.body.append(box);summary=box.querySelector('p');
    box.querySelector('button').onclick=abort;box.oncancel=abort;
    box.showModal();
   }
   summary.textContent='当前排第 '+info.position+' 位 · 前方还有 '+(info.position-1)+' 位等待';
   await new Promise((resolve,reject)=>{
    const done=()=>{controller.signal.removeEventListener('abort',stop);resolve()};
    const timer=setTimeout(done,info.retryMs);
    function stop(){clearTimeout(timer);reject(Error('已退出排队'))}
    controller.signal.addEventListener('abort',stop,{once:true});
   });
  }
 }catch(err){
  if(controller.signal.aborted)throw Error('已退出排队');
  throw err;
 }finally{window.removeEventListener('pagehide',abort);box?.remove()}
}
