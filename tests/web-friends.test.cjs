const test=require('node:test'),a=require('node:assert/strict');
const {local}=require('../server/web-friends');
test('网页开服入口只支持直接使用本机地址',()=>{
 const req={socket:{remoteAddress:'127.0.0.1'},headers:{host:'127.0.0.1:8787'}};
 a.equal(local(req,8787),true);
 req.headers['x-forwarded-for']='127.0.0.1';a.equal(local(req,8787),false);
 delete req.headers['x-forwarded-for'];req.headers.host='game.example.org';a.equal(local(req,8787),false);
 req.headers.host='localhost:8787';req.socket.remoteAddress='192.168.0.30';a.equal(local(req,8787),false);
});
test('取消安装时不启动共享，继续本地联机',async()=>{
 const fs=require('fs'),vm=require('vm'),button={},seen=[];
 const context={window:{EW:{toast(){}}},location:{href:'http://localhost:8787/'},URL,
  document:{createElement(){return button},getElementById(){}},sessionStorage:{getItem:()=> 'start',removeItem(){}},
  confirm:()=>false,setTimeout,clearTimeout,fetch:async(url,opts)=>{
   const action=opts?.headers?.['x-friends-action'];
   if(action)seen.push(action);
   return {ok:true,json:async()=>action?{status:action==='start'?'missing':'off'}:{webFriends:true}};
  }};
 vm.runInNewContext(fs.readFileSync(require.resolve('../src/shared/room-sharing'),'utf8'),context);
 button.click=()=>button.onclick();
 const share=context.window.roomSharing({local:true,room:'test',bar:{insertBefore(){}}});
 await share.init();await new Promise(resolve=>setTimeout(resolve,25));
 a.deepEqual(seen,['start','stop']);a.equal(share.pending,false);a.equal(share.address,'');
});
