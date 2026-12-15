'use strict';
const crypto=require('crypto');
const RulesEngine=require('../rules-engine');
const key=()=>crypto.randomBytes(24).toString('hex');
const member=(nick,role)=>({uid:'u_'+crypto.randomBytes(12).toString('hex'),nick:String(nick || '调查员').trim().slice(0,20),role,token:key()});
function findMember(room,token){return (room?.members || []).find(m=>m.token===token);}
function publicMembers(room){return (room.members || []).map(m=>({uid:m.uid,nick:m.nick,role:m.role,online:[...room.clients].some(w=>w._uid===m.uid)}));}
function handle(req,res,rooms,persist,limit,lobby){
  let bytes=0;const chunks=[];
  const reply=(code,data)=>{if(!res.writableEnded){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}};
  req.on('data',c=>{bytes+=c.length;if(bytes>4096)reply(413,{error:'请求过长'});else chunks.push(c);});
  req.on('end',()=>{
    if(res.writableEnded)return;
    let b;try{b=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return reply(400,{error:'请求格式错误'});}
    if(!b||typeof b!=='object'||Array.isArray(b)||!['create','join'].includes(b.action))return reply(400,{error:'请提供有效的创建或加入请求'});
    const friends=req.friendSession;
    if(friends?.guest&&(b.action!=='join'||!friends.sharedRooms.has(String(b.room||'').trim())))return reply(403,{error:'请使用房主本次开服生成的邀请链接'});
    if(b.action==='create'){
      if(Object.keys(rooms).length>=limit)return reply(429,{error:'房间数量已达上限'});
      const id=crypto.randomBytes(4).toString('hex').toUpperCase(),gm=member(b.nick,'gm');
      let teamApi=null;if(b.teamApi){try{teamApi=require('./team-api').validate(b.teamApi);}catch(e){return reply(400,{error:e.message});}}
      let setup=null;if(b.setup){try{setup=require('../session-setup').validate({...b,hostMode:'human',difficulty:'normal'});}catch(e){return reply(400,{error:e.message});}}
      const system=setup?.system||(b.system==='dnd'?'dnd':'coc'),state=setup?{system,playMode:setup.playMode,sessionDifficulty:setup.difficulty,chars:[],messages:[],logs:[],activeCharId:null,sceneName:'跑团桌面',isGM:true,round:1,autoCheck:true,dndDC:10,gmNotes:'',gmOutput:'',resetAt:0,map:{size:20,tokens:[],cells:{},rm:{},at:0,bg:{src:'assets/maps/stage/blank.svg',fit:'contain',dim:0},fog:{on:false,cells:{},resetAt:0},combat:{on:false,round:1,cur:'',acted:[],at:0}}}:null;
      rooms[id]={teamApi,setup,single:setup?.connection==='single',playerLimit:setup?.players||23,story:{npcSeed:gm.uid,evidence:require('./field').evidence(gm.uid),...(setup?{aiHost:{enabled:false,strictRules:true,handledIds:[],allowTravel:false,allowEncounters:false}}:{})},state,rev:0,clients:new Set(),updated:Date.now(),active:Date.now(),system,members:[gm]};
      if(setup?.playMode==='narrative'&&b.scenario){try{rooms[id].narrative=require('./narrative-scenarios').start(state,b.scenario==='custom'?require('./custom-scenario')(b.customScenario,system):require('./narrative-scenarios').select(b.scenario,system));const stage=require('./narrative-scenarios').stageFor(rooms[id].narrative,0);if(stage)rooms[id].stage=stage;}catch(e){delete rooms[id];return reply(400,{error:e.message});}}
      const waiting=lobby?.admit(rooms,id,req.headers['x-wait-ticket'],true);
      if(waiting){delete rooms[id];return reply(429,waiting)}
      if(!rooms[id].single)friends?.sharedRooms.add(id);
      persist();return reply(201,{room:id,system:rooms[id].system,token:gm.token,uid:gm.uid,role:gm.role,nick:gm.nick});
    }
    const id=String(b.room || '').trim();const room=rooms[id];
    if(!room)return reply(404,{error:'房间不存在，请确认房间号或让 GM 创建房间'});
    room.members ||= [];
    let m=findMember(room,b.token);
    if(friends?.guest&&m?.role==='gm')return reply(403,{error:'主持人请从房主电脑进入'});
    if(friends&&!friends.guest&&m?.role==='gm'&&!room.single)friends.sharedRooms.add(id);
    if(!m){
      if(room.single)return reply(403,{error:'这是单机会话，不能加入其他玩家'});
      const playerCount=room.members.filter(m=>m.role!=='gm').length+(room.story?.aiHost?.enabled?1:0);
      if(room.setup&&playerCount>=(room.playerLimit||23))return reply(429,{error:'玩家席位已满（'+room.playerLimit+' 人）'});
      if(room.members.length>=24)return reply(429,{error:'房间成员已满（24 人）'});
      // 老存档首次迁移：首个接入者成为主持人，此后所有新成员为玩家。
    }
    const waiting=lobby?.admit(rooms,id,req.headers['x-wait-ticket']);
    if(waiting)return reply(429,waiting);
    if(!m){
      m=member(b.nick,room.members.length?'player':'gm');room.members.push(m);
    }
    if(b.nick)m.nick=String(b.nick).trim().slice(0,20) || m.nick;
    room.active=Date.now();persist();reply(200,{room:id,system:room.system || room.state?.system || 'coc',token:m.token,uid:m.uid,role:m.role,nick:m.nick});
  });
}
function authorizeState(ws,room,clean){
  const prev=room.state;
  clean.system=room.system||prev?.system||clean.system;
  const own=c=>c.ownerUid===ws._uid;
  const previousMsgs=new Set((prev?.messages || []).map(m=>m.id));
  let msgs=clean.messages.filter(m=>!previousMsgs.has(m.id)).map(m=>({...m,uid:ws._uid,role:ws._role==='gm'&&(!room.aiHosting||['request','result','cancel'].includes(m.data?.narrative?.kind))?'gm':'',author:ws._role==='gm'&&!room.aiHosting?'守密人 (GM)':ws._nick,ts:Date.now()}));
  msgs=require('../narrative-flow').authorize(msgs,prev?.messages||[],prev?.chars||clean.chars,ws._role,ws._uid,prev?.map?.bg?.src,prev);
  if(ws._role==='gm'){
    clean.chars=clean.chars.map(c=>({...c,ownerUid:(prev?.chars || []).find(v=>v.id===c.id)?.ownerUid || ws._uid}));
    clean.messages=(prev?.messages || []).concat(msgs).slice(-500);clean.logs=[];
    return clean;
  }
  const existing=new Map((prev?.chars || []).map(c=>[c.id,c]));
  const allChars=[...existing.values()];
  for(const c of clean.chars){
    if(existing.has(c.id)||allChars.length>=64)continue;
    existing.set(c.id,c);allChars.push({...c,ownerUid:ws._uid});
  }
  const ownsToken=t=>t.kind==='pc' && allChars.some(c=>c.id===t.cid && own(c));
  const map=prev?.map || {size:20,cells:{},tokens:[],rm:{},at:0,bg:{src:'',fit:'cover',dim:0},fog:{on:false,cells:{}},combat:{on:false}};
  const prevTokens=new Map(map.tokens.map(t=>[t.id,t]));
  const tokens=clean.map.tokens.filter(t=>ownsToken(t) && (!prevTokens.has(t.id) || ownsToken(prevTokens.get(t.id))));
  for(const t of tokens){
    const c=allChars.find(c=>c.id===t.cid);
    t.hp=c.hp;t.hpMax=c.hpMax;
  }
  const rm={};for(const [id,at] of Object.entries(clean.map.rm || {})){if(prevTokens.has(id) && ownsToken(prevTokens.get(id)))rm[id]=at;}
  return {...(prev || clean),system:room.system || prev?.system || clean.system,chars:allChars,messages:msgs,logs:[],resetAt:prev?.resetAt || 0,map:{...map,fog:RulesEngine.exploration(map.fog,tokens,map.size,require('../exploration').doorMap(require('./story-engine').maps().find(m=>m.src===map.bg?.src && m.grid===map.size),room.doors,map)),tokens,rm:{...map.rm,...rm}},isGM:false};
}
module.exports={handle,findMember,publicMembers,authorizeState};
