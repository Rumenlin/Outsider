'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const Atlas=require('../town-atlas'),Rules=require('../rules-engine');
function maps(){return JSON.parse(fs.readFileSync(path.join(__dirname,'../assets/maps/extra-maps.json'),'utf8'));}
function current(room){return maps().find(m=>m.src===room.state?.map?.bg?.src)?.id || null;}
function options(room){const all=maps(),id=current(room);return {current:id,currentName:all.find(m=>m.id===id)?.name || '未进入小镇场景',neighbors:(id?Atlas.neighbors(id):[{id:'town-square',minutes:0,route:'建立小镇场景'}]).map(e=>({...e,name:all.find(m=>m.id===e.id)?.name})),autoPortals:room.story?.autoPortals!==false,phase:room.story?.phase || 'investigation'};}
function travel(room,target){
 if(room.state?.map?.combat?.on)throw Error('战斗进行中，不能切换场景');
 const all=maps(),meta=all.find(m=>m.id===target),id=current(room),edge=options(room).neighbors.find(e=>e.id===target);
 if(!meta || !edge)throw Error('目的地不与当前地点相连，请沿小镇路线前往');
 const state=JSON.parse(JSON.stringify(room.state || {system:room.system || 'coc'})),scenes={...(room.scenes || {})};
 if(id)scenes[id]=state.map;
 const party=(state.map?.tokens || []).filter(t=>t.kind==='pc'&&(room.single||!state.chars?.some(c=>c.id===t.cid&&room.story?.locations?.[c.ownerUid])));
 if(id)scenes[id]={...state.map,tokens:state.map.tokens.filter(t=>!party.includes(t))};
 const restored=scenes[target]?JSON.parse(JSON.stringify(scenes[target])):{size:meta.grid,cells:{},tokens:[],rm:{},at:0,bg:{src:meta.src,fit:'contain',dim:.06},fog:{on:!!state.map?.fog?.on,cells:{},resetAt:0},combat:{on:false,round:1,cur:'',acted:[],at:0}};
 restored.tokens=restored.tokens.filter(t=>t.kind==='npc'||(!party.some(v=>v.cid===t.cid)&&state.chars?.some(c=>c.id===t.cid&&room.story?.locations?.[c.ownerUid]===target)));
 const occupied=new Set(restored.tokens.map(t=>t.x+','+t.y)),entry=meta.portals?.find(p=>p.target===id) || meta.entry || {x:10,y:17};
 const tiles=meta.walkable.map(s=>s.split(',').map(Number)).sort((a,b)=>Math.abs(a[0]-entry.x)+Math.abs(a[1]-entry.y)-Math.abs(b[0]-entry.x)-Math.abs(b[1]-entry.y));
 for(const token of party){const tile=tiles.find(t=>!occupied.has(t.join(',')));if(!tile)throw Error('入口周围没有可用位置');occupied.add(tile.join(','));restored.tokens.push({...token,x:tile[0],y:tile[1],t:Date.now()});}
 restored.size=meta.grid;restored.at=Date.now();restored.bg={src:meta.src,fit:'contain',dim:.06};restored.combat={on:false,round:1,cur:'',acted:[],at:Date.now()};restored.fog=Rules.exploration(restored.fog,party.map(t=>restored.tokens.find(v=>v.id===t.id)),meta.grid,meta);
 state.map=restored;state.sceneName=meta.name;state.messages ||= [];state.logs ||= [];state.chars ||= [];
 return {state,scenes,story:{...(room.story || {}),location:target},report:{destination:meta.name,route:edge.route,minutes:edge.minutes}};
}
const presets=require('../monster-data');
function parse(text){try{const s=String(text).trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');let raw=s;const start=s.indexOf('{');if(start>=0){let depth=0,quoted=false,escaped=false;for(let i=start;i<s.length;i++){const ch=s[i];if(quoted){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch==='"')quoted=false;}else if(ch==='"')quoted=true;else if(ch==='{')depth++;else if(ch==='}'&&--depth===0){raw=s.slice(start,i+1);break;}}}const j=JSON.parse(raw);if(typeof j.narration!=='string')return null;return {narration:j.narration.slice(0,6000),phase:['introduction','investigation','tension','encounter','aftermath'].includes(j.phase)?j.phase:'investigation',transition:typeof j.transition==='string'?j.transition:null,spawns:Array.isArray(j.spawns)?j.spawns:[]};}catch{return null;}}
function planning(room){const id=current(room),meta=maps().find(m=>m.id===id),occupied=new Set((room.state?.map?.tokens || []).map(t=>t.x+','+t.y));const action=[...(room.state?.messages || [])].reverse().find(m=>m.type==='chat' && m.role!=='gm' && !m.secret);const intent=action?.text || '';const encounterEligible=!!room.story?.caseTitle&&!!action && /进入|推开|打开|接近|探索|搜查|调查|攻击|开枪|穿过|追踪/.test(intent) && !/[?？]|能不能|是否|不想|不要|不去|还没|没有|未曾|尚未|没打开|没推开|不打开|不推开|计划|打算|已经|刚才|曾经|取消/.test(intent) && !room.state?.map?.combat?.on && room.story?.lastEncounterAction!==action.id && Date.now()-(room.story?.lastEncounterAt || 0)>=60000;return {...options(room),latestPlayerAction:intent,encounterEligible,presetNotice:'模板来自项目怪物库；DND条目和科尔比特有官方来源，其余COC是自定义预设。不得改写模板数值',plot:room.story?.world?require('../exploration').briefing(room.story.world,room.story.findings):require('./encounters').scene(room.state?.system,id,room.story?.caseTitle),presets:!room.story?.caseTitle?[]:require('./encounters').scene(room.state?.system,id,room.story?.caseTitle).names,freeTiles:(meta?.walkable || []).filter(k=>!occupied.has(k)),existingMonsters:(room.state?.map?.tokens || []).filter(t=>t.kind==='npc').map(t=>({name:t.name,x:t.x,y:t.y})),combatOn:!!room.state?.map?.combat?.on};}
function execute(room,plan,request){
 let candidate={state:JSON.parse(JSON.stringify(room.state || {system:'coc',chars:[],messages:[],logs:[],map:{size:20,tokens:[],cells:{},rm:{},bg:{},fog:{on:false,cells:{}}}})),scenes:{...(room.scenes || {})},story:{...(room.story || {}),phase:plan.phase},report:{placed:[],rejected:[]}};
 const action=[...(room.state?.messages || [])].reverse().find(m=>m.type==='chat' && m.role!=='gm' && !m.secret);
 if(plan.transition){
  const destination=maps().find(m=>m.id===plan.transition),intent=action?.text || '';
  const aliases={'police-station':['警局','警察局'],'town-library':['图书馆'],'rural-clinic':['诊所'],'roadside-inn':['旅馆'],'harbor-warehouse':['仓库'],'railway-station':['车站']};
  const mentions=destination && (intent.includes(destination.name.replace(/小镇|暮港 · |一层|二层/g,'')) || (aliases[plan.transition] || []).some(n=>intent.includes(n)) || plan.transition==='town-square' && /离开|出门|返回小镇|返回街道/.test(intent) || /上楼|下楼/.test(intent) && Atlas.neighbors(current(room)).some(e=>e.id===plan.transition && e.minutes===1));
  if(request.allowTravel!==true || !mentions || !/去|前往|进入|离开|走向|返回|上楼|下楼/.test(intent) || /[?？]|能不能|是否|不去|不想|想去|不要|取消|别去|计划|打算|已经|刚才/.test(intent))candidate.report.rejected.push('场景切换缺少玩家明确的前往意图');
  else{try{const moved=travel(room,plan.transition);candidate={...moved,story:{...moved.story,phase:plan.phase},report:{...candidate.report,...moved.report}};}catch(e){candidate.report.rejected.push(e.message);}}
 }
 if(plan.spawns.length){
  if(request.allowEncounters!==true || request.kind!=='event' || plan.phase!=='encounter')candidate.report.rejected.push('当前任务没有授权安排遭遇');
  else if(!action || !/进入|推开|打开|接近|探索|搜查|调查|攻击|开枪|穿过|追踪/.test(action.text) || /[?？]|能不能|是否|不想|不要|不去|还没|没有|未曾|尚未|没打开|没推开|不打开|不推开|计划|打算|已经|刚才|曾经|取消/.test(action.text))candidate.report.rejected.push('等待玩家实际行动后再安排遭遇');
  else if(room.story?.lastEncounterAction===action.id || Date.now()-(room.story?.lastEncounterAt || 0)<60000)candidate.report.rejected.push('这次行动已安排过遭遇，或遭遇间隔过短');
  else if(candidate.state.map?.combat?.on)candidate.report.rejected.push('战斗已经开始，不再自动追加敌人');
  else{
   const id=maps().find(m=>m.src===candidate.state.map?.bg?.src)?.id,meta=maps().find(m=>m.id===id),walkable=new Set(meta?.walkable || []),occupied=new Set(candidate.state.map.tokens.map(t=>t.x+','+t.y));
   const pool=presets[candidate.state.system==='dnd'?'dnd':'coc'];
   for(const spawn of plan.spawns.slice(0,3)){
    const p=pool.find(p=>p.name===spawn.template),k=spawn.x+','+spawn.y;
    const plot=require('./encounters').scene(candidate.state.system,id,candidate.story.caseTitle);
    if(!candidate.story.caseTitle){candidate.report.rejected.push('请先由主持人选择案卷');continue;}
    const slot=plot.slots.find(([area,tier,name])=>name===p?.name&&meta?.rooms.some(r=>r.name===area&&spawn.x>=r.x&&spawn.x<r.x+r.w&&spawn.y>=r.y&&spawn.y<r.y+r.h));
    if(!slot||candidate.state.map.tokens.some(t=>t.templateId===p?.id)||candidate.story.preparedMaps?.[id]){candidate.report.rejected.push('超出案卷或已布置的遭遇');continue;}
    if(!p || !Number.isInteger(spawn.x)||!Number.isInteger(spawn.y)||!walkable.has(k)||occupied.has(k)||String(spawn.reason || '').trim().length<5){candidate.report.rejected.push('拒绝未知模板、非法位置、重叠或没有剧情理由的怪物');continue;}
    if(candidate.state.map.tokens.length>=200){candidate.report.rejected.push('棋子数量已达到上限');break;}
    candidate.story.caseTitle=plot.title;
    const name=p.name+' · 遭遇';candidate.state.map.tokens.push({id:'ai_'+crypto.randomBytes(10).toString('hex'),x:spawn.x,y:spawn.y,kind:'npc',name,label:p.label,color:p.color,hp:p.hp,hpMax:p.hp,templateId:p.id,cid:'',init:null,t:Date.now()});occupied.add(k);candidate.report.placed.push({name,x:spawn.x,y:spawn.y,reason:String(spawn.reason).slice(0,300)});
   }
   if(candidate.report.placed.length){candidate.state.map.at=Date.now();candidate.story.lastEncounterAction=action.id;candidate.story.lastEncounterAt=Date.now();candidate.story.events=[...(candidate.story.events || []),{type:'encounter',at:Date.now(),actionId:action.id,monsters:candidate.report.placed}].slice(-100);}
  }
 }
 return candidate;
}
function preparation(room,custom){const meta=maps().find(m=>m.id===current(room));return require('./encounter-preparation').preview(room,meta,presets[room.state?.system==='dnd'?'dnd':'coc'],custom);}
function prepare(room,custom){
 if(room.state?.map?.combat?.on)throw Error('战斗中不能预置遭遇');
 const plan=preparation(room,custom);if(!plan.available)throw Error('此地点没有预设遭遇，可由主持人手动安排');if(plan.prepared)throw Error('此地图已经准备过，不重复刷新怪物');
 const state=JSON.parse(JSON.stringify(room.state)),stamp=Date.now();state.map.fog ||= {on:true,cells:{}};state.map.fog.on=true;
 for(const p of plan.placements)state.map.tokens.push({id:'prepared_'+crypto.randomBytes(10).toString('hex'),kind:'npc',name:p.name,label:p.label,color:p.color,x:p.x,y:p.y,hp:p.hp,hpMax:p.hp,templateId:p.templateId,cid:'',init:null,t:stamp});
 const locked={};
 if(plan.placements.length&&!room.story?.caseTitle){
  if(Object.keys(room.story?.findings||{}).some(k=>k.endsWith('|track')))throw Error('调查开始后不能追加案卷');
  locked.npcSeed=room.story?.npcSeed||room.members?.[0]?.uid||'local';
  locked.caseTitle=plan.caseTitle;
  locked.evidence=require('./field').evidence(locked.npcSeed,locked.caseTitle);
 }
 state.map.at=stamp;return {state,scenes:{...(room.scenes||{})},story:{...(room.story||{}),...locked,preparedMaps:{...(room.story?.preparedMaps||{}),[current(room)]:{at:stamp,placements:plan.placements}}},report:{prepared:true,count:plan.placements.length}};
}
function portalTravel(room,target,member,tokenId){const meta=maps().find(m=>m.id===current(room)),portal=meta?.portals?.find(p=>p.target===target);if(!portal)throw Error('此地图没有通往目的地的出入口');if(member.role!=='gm'){if(room.story?.autoPortals===false)throw Error('主持人已关闭自动出入口切图');const token=room.state.map.tokens.find(t=>t.id===tokenId&&t.kind==='pc'&&t.x===portal.x&&t.y===portal.y);if(!token || !room.state.chars.some(c=>c.id===token.cid&&c.ownerUid===member.uid))throw Error('请先把自己的棋子移动到对应出入口');}return travel(room,target);}
module.exports={maps,current,options,travel,parse,planning,execute,preparation,prepare,portalTravel};

