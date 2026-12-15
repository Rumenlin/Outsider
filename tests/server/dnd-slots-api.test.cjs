const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),net=require('node:net'),{spawn}=require('node:child_process'),{once}=require('node:events'),WS=require('../../server/node_modules/ws');
const root=path.resolve(__dirname,'../..');
test('法术位联机：归属、争用、并发、重复、休息与重启',async()=>{
 const probe=net.createServer().listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(r=>probe.close(r));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'outsider-table-')),base='http://127.0.0.1:'+port,src='assets/maps/stage/blank.svg';
 const chars=[{id:'hero',ownerUid:'player',system:'dnd',name:'战士',gender:'female',size:'medium',dex:14,str:16,hp:20,hpMax:20,ac:16,speed:30},{id:'other',ownerUid:'other',system:'dnd',name:'同伴',class:'牧师',level:1,dex:10,hp:20,hpMax:20}];
 chars.push({id:'newhero',ownerUid:'player',system:'dnd',name:'新玩家',class:'法师',gender:'female',dex:12,str:10,con:14,hp:12,hpMax:12,speed:30});
 const state={system:'dnd',playMode:'exploration',chars,messages:[],logs:[],map:{size:20,cells:{},rm:{},tokens:[{id:'dragon',kind:'npc',templateId:'dnd-young-red-dragon',name:'青年红龙',x:3,y:3},{id:'pc',kind:'pc',cid:'hero',x:5,y:3},{id:'pc2',kind:'pc',cid:'other',x:9,y:3}],bg:{src,fit:'contain',dim:0},fog:{on:true,cells:{'5,3':true,'9,3':true}},combat:{on:false,round:1,cur:'',acted:[]}}};
 fs.writeFileSync(path.join(dir,'rooms.json'),JSON.stringify({TEST:{state,rev:1,system:'dnd',members:[{uid:'gm',role:'gm',nick:'主持',token:'gm-token'},{uid:'player',role:'player',nick:'玩家',token:'player-token'},{uid:'other',role:'player',nick:'队友',token:'other-token'}],updated:Date.now()}}));
 let server;
 async function launch(){server=spawn(process.execPath,['server/server.js'],{cwd:root,env:{...process.env,PORT:String(port),RPG_DATA_DIR:dir,RPG_FRIENDS:'0'},windowsHide:true,stdio:'ignore'});for(let i=0;i<60;i++){if(await fetch(base).then(r=>r.ok,()=>false))return;await new Promise(r=>setTimeout(r,50));}throw Error('server startup');}
 async function stop(){if(server?.exitCode===null){server.kill();await once(server,'exit');}}
 const headers=token=>({'Content-Type':'application/json','x-room-id':'TEST','x-room-token':token});
 async function post(endpoint,b,token='gm-token'){const r=await fetch(base+endpoint,{method:'POST',headers:headers(token),body:JSON.stringify(b)});return {status:r.status,...await r.json()};}
 async function view(token){const ws=new WS(base.replace('http','ws')+'/ws?room=TEST&token='+token);try{return await new Promise((resolve,reject)=>{ws.on('error',reject);ws.on('message',v=>{const m=JSON.parse(v);if(m.type==='init')resolve(m.state);});});}finally{ws.close();}}
 try{
  await launch();
  const b={cid:'newhero',action:'spend',rank:1,revision:0,resetAt:0,key:'法师-1',operationId:'spend_newhero'};
  const act=(v,t='player-token')=>post('/api/dnd-slots',v,t);
  a.equal((await act(b,'other-token')).status,403);
  const results=await Promise.all([act(b),act(b),act({...b,cid:'other',key:'牧师-1',operationId:'spend_other'},'other-token')]);
  a(results.every(v=>v.status===200),JSON.stringify(results));
  a.equal(results.filter(v=>v.duplicate).length,1);
  a.equal((await view('gm-token')).slotBook.length,2);
  const player=await view('player-token');a.equal(player.slotBook.length,1);a.deepEqual(player.slotBook[0].used,[1]);a(!player.slotBook[0].receipts);
  const pair=await Promise.all(['a','b'].map(k=>act({...b,revision:1,operationId:'contest_'+k})));
  a.deepEqual(pair.map(v=>v.status).sort(),[200,400]);
  const focus={...b,action:'focus',revision:2,operationId:'start_focus',spell:'侦测魔法'};
  a.equal((await act(focus)).status,200);
  const hit={...b,action:'remind',revision:3,operationId:'focus_damage',damage:5};
  a.equal((await act(hit)).status,403);
  a.equal((await act(hit,'gm-token')).status,200);
  const rest={...b,action:'long',revision:5,operationId:'long_rest',confirmed:true};
  a.equal((await act(rest)).status,403);
  await new Promise(r=>setTimeout(r,750));await stop();await launch();
  a.deepEqual((await view('player-token')).slotBook[0].used,[2]);
  a.equal((await act(b)).duplicate,true);
  const actor=(await view('player-token')).slotBook[0];
  a.equal(actor.focus.checks[0].dc,10);
  const resolve={...b,action:'resolve',revision:4,total:10,operationId:'save_focus'};
  a.equal((await act(resolve)).status,403);
  const race=await Promise.all(['a','b'].map(k=>act({...resolve,operationId:'save_focus_'+k},'gm-token')));
  a.deepEqual(race.map(v=>v.status).sort(),[200,400]);
  a.equal((await view('player-token')).slotBook[0].focus.checks.length,0);
  a.equal((await act(rest,'gm-token')).status,200);
  a.deepEqual((await view('player-token')).slotBook[0].used,[0]);
 }finally{await stop();}
});
