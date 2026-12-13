const engine=require('./story-engine'),field=require('../exploration'),{randomInt}=require('crypto');
const maps=engine.maps(),meta=map=>maps.find(m=>m.src===map?.bg?.src);
function evidence(seed,title){
 const events=[field.buildEvidence(maps,seed)];
 if(title)events.push(field.buildEvidence(maps,seed,title));
 return events;
}
const sched=require('./npc-time');
function prepareClock(r){
 if(!r.story?.world?.ritualActor)return r;
 const copy={...r,state:{...r.state,map:structuredClone(r.state.map)},scenes:{...r.scenes}};
 const id=r.story.world.end.map;
 if(copy.scenes[id])copy.scenes[id]=structuredClone(copy.scenes[id]);
 return copy;
}
function script(room,draft,minutes){
 room=prepareClock(room);
 const story=structuredClone(room.story||{});
 if(!room.state||room.state.system!=='coc'||room.state.map.combat?.on)throw Error('请在 COC 探索阶段操作');
 if(minutes){
  sched.bind(story.world,room.state,room.scenes,story.doors,maps);
  field.advanceStory(story.world,minutes);
 }else{
  if(story.caseTitle||story.world||Object.keys(story.findings||{}).length||room.state.map.tokens.some(v=>v.kind==='npc'))throw Error('世界已有事件，请在新房间生成');
  story.npcSeed||=room.members[0].uid;
  if(draft.hostMode&&!['human','ai'].includes(draft.hostMode))throw Error('主持方式无效');
  if(draft.hostMode==='ai'&&!require('./gm-service').available(room.teamApi))throw Error('尚未配置AI主持服务');
  
  story.world=field.scriptWorld(maps,draft,story.npcSeed);
  if(draft.hostMode)story.aiHost={...(story.aiHost||{}),enabled:draft.hostMode==='ai',strictRules:true,allowTravel:false,allowEncounters:false,handledIds:(room.state.messages||[]).filter(m=>m.role!=='gm').map(m=>m.id)};
  delete story.evidence;
 }
 const playMode=story.world?.draft?.playMode;
 return {state:playMode?{...room.state,playMode}:room.state,story,scenes:room.scenes||{},report:{}};
}
function view(r,uid){
 const id=r.story?.locations?.[uid],map=id&&id!==meta(r.state.map)?.id?r.scenes?.[id]:null;
 return map?{...r.state,map,sceneName:meta(map)?.name}:r.state;
}
function store(r,base,next){
 if(base===r.state)r.state=next;
 else {r.scenes[meta(base.map).id]=next.map;r.state={...r.state,chars:next.chars,messages:next.messages,logs:next.logs};}
}
function act(r,user,b){
 if((r.story?.world?.draft?.playMode||r.state?.playMode)==='narrative')throw Error('地图叙事模式由主持人裁定行动');
 r=prepareClock(r);
 const state=view(r,user.uid),m=field.doorMap(field.decorate(meta(state.map),r.story?.mechanisms),r.story?.doors,state.map),t=state.map.tokens.find(t=>t.id===b.tokenId&&t.kind==='pc');
 const c=t&&state.chars.find(c=>c.id===t.cid&&(user.role==='gm'||c.ownerUid===user.uid));
 if(b.action==='door'){
  if(!m||b.src!==m.src||(!c&&user.role!=='gm'))throw Error('请确认当前地图和棋子');
  if(b.x!=null&&(t?.x!==b.x||t?.y!==b.y))throw Error('角色位置已变化，请重新选择门');
  if(b.expected!==undefined&&b.expected!==JSON.stringify(r.story?.doors?.[m.id]?.[b.edge]||null))throw Error('门已被操作，请确认最新状态');
  const story=structuredClone(r.story||{});
  const message=field.changeDoor(m,story.doors||={},state.map,t,user.role==='gm',b.edge,b.op,c,story.findings,()=>randomInt(1,101));
  return {state:r.state,story,scenes:r.scenes||{},report:{doorMessage:message}};
 }
 if(!m||!c||b.src&&b.src!==m.src||b.x!=null&&(b.x!==t.x||b.y!==t.y))throw Error('请确认当前位置和角色棋子');
 const story=structuredClone(r.story||{}),scenes={...r.scenes};
 story.npcSeed||=r.members?.[0]?.uid||'local';
 if(b.action!=='portal'){
  if(!story.world){
  const expected=evidence(story.npcSeed,story.caseTitle);
  if(story.evidence&&!Array.isArray(story.evidence))story.evidence=null;
  if(story.evidence&&JSON.stringify(story.evidence)!==JSON.stringify(expected))throw Error('事件与案卷或地图不一致，已停止结算');
  story.evidence=expected;
  }
  sched.bind(story.world,r.state,scenes,story.doors,maps);
  let fieldRoll;
  const message=field.resolveField(story.findings||={},m,t,c,b.action,n=>randomInt(1,n+1),state.dndDC||10,state.map,state.chars,story.npcSeed,story.evidence,story.world,b.decision,v=>fieldRoll=v);
  return {state:{...r.state,messages:[...r.state.messages,{id:require('crypto').randomUUID(),type:'chat',author:'探索记录',uid:user.uid,secret:b.action.startsWith('ask:')||!!story.world&&(/^(track|listen|search|searchAt:|object:|push|observe)/.test(b.action)||/^bag:/.test(b.action)),text:message,ts:Date.now(),time:new Date().toLocaleTimeString()}]},story,scenes,report:{message,fieldRoll}};
 }
 if(story.autoPortals===false)throw Error('主持人已关闭出入口');
 const gate=m.portals.find(p=>p.target===b.target&&p.x===t.x&&p.y===t.y);
 if(!gate)throw Error('请先移动到对应出入口');
 const main=meta(r.state.map)?.id;
 for(const other of state.map.tokens){
  if(other.kind==='pc'&&other.id!==t.id){
   const owner=state.chars.find(c=>c.id===other.cid)?.ownerUid;
   if(owner&&owner!==user.uid)(story.locations||={})[owner]=m.id;
  }
 }
 if(main)scenes[main]=r.state.map;
 if(scenes[b.target]?.combat?.on)throw Error('目的地正在战斗');
 const trip=engine.travel({single:true,state:{...state,map:{...state.map,tokens:[t]}},scenes,story},b.target);
 scenes[m.id]={...state.map,tokens:state.map.tokens.filter(v=>v.id!==t.id),at:Date.now()};
 scenes[b.target]=trip.state.map;
 (story.locations||={})[user.uid]=b.target;
 return {state:{...r.state,map:scenes[main]||r.state.map},scenes,story,report:trip.report};
}
module.exports={script,evidence,view,store,act,meta};
