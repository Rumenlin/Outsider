const catalog=[...require('./narrative-scenarios.json'),...require('./adventure-boards')];
const shortStage=require('./short-stages');
function prepareShortStages(s){
 if(s.system!=='dnd'||!/^short-[5-8]$/.test(s.id))return;
 for(const scene of s.scenes)if(!scene.stage)scene.stage=shortStage(scene);
}

// Hydrate untouched reference boards only. Edited boards retain their scale and use the new static artwork.
function restoreShortBoard(room){
 const s=room.narrative,old=room.stage;
 if(s?.system!=='dnd'||!/^short-[5-8]$/.test(s.id))return;
 const index=s.current||0,scene=s.scenes[index];
 const src=room.state.map?.bg?.src;
 if(!scene||!shortStage(scene)||!s.scenes.some(v=>v.src===src)||old?.sceneKey)return;
 if(old&&(old.src!==src||old.theme||old.feetAcross!==100||old.doors?.length||old.drawings?.length||old.hazards?.length||Object.keys(old.terrain||{}).length||old.elements?.some(e=>!e.modelKey)))return;
 if(s.stageSnapshots?.[scene.src]||s.stageSnapshots?.[sceneKey(s,index)])return;
 scene.stage=shortStage(scene);
 let board=stageFor(s,index);
 if(old){
  if(src!==scene.src){
   const T=require('../src/narrative/stage-transfer'),party=T.party(old,room.state.chars,s.system);
   if(party.length!==old.elements.length)return;
   board=T.land(board,party,room.state);
  }else board.elements.push(...old.elements);
  for(const key of ['layouts','weather','weatherZones','mood','receipts'])if(old[key]!=null)board[key]=old[key];
  board.revision=(old.revision||0)+1;
 }
 room.stage=board;
 room.state.map.bg={...room.state.map.bg,src:scene.src};
 room.state.sceneName=scene.name;
}
function allCatalog(){const fs=require('node:fs'),file=require('node:path').join(__dirname,'source-adventures.local.json');if(!fs.existsSync(file))return catalog;const local=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));if(!Array.isArray(local))throw Error('本地剧本目录格式无效');return [...catalog,...local.filter(s=>s?.system==='dnd'&&s.id==='local-source-map-draft'&&s.source?.kind==='local-source-redraw'&&s.source.url==='https://media.wizards.com/2016/downloads/DND/Curse%20of%20Strahd%20Introductory%20Adventure.pdf'&&Array.isArray(s.scenes)&&!catalog.some(v=>v.id===s.id))];}
function select(id,system){const s=allCatalog().find(s=>s.id===id&&s.system===system);if(!s)throw Error('请选择当前世界的叙事剧本');return structuredClone(s)}
function publicView(s){if(!s)return null;const journal={...(s.journal||{clues:[],items:[],minutes:0,status:'open'})};delete journal.gmTimers;delete journal.gmRecords;delete journal.gmSourceEncounters;delete journal.gmSourceRoutes;delete journal.gmSourceEvents;delete journal.gmSourceFixtures;delete journal.gmFixtureRecords;return {mapPins:(s.mapPins||[]).filter(p=>journal.clues.some(c=>c.id===p.clueId)),journal,npcs:(s.npcs||[]).filter(n=>n.scene===(s.current||0)&&(!s.source||(journal.introducedNPCs||[]).includes(n.id))).map(({id,name,appearance})=>({id,name,appearance})),id:s.id,title:s.title,hook:s.hook,current:s.current||0,scenes:s.scenes.map((scene,index)=>({id:scene.id,name:scene.name,src:scene.src,
 description:s.custom&&index!==(s.current||0)?'':scene.description,
 ...(s.custom&&index===(s.current||0)&&scene.objective?{objective:scene.objective}:{}),connections:scene.connections.filter(i=>{const t=(scene.transitions||[]).find(t=>t.to===i);return (!scene.transitions?.length||!!t)&&require('./source-transitions').available(s,t);})}))}}
function start(state,s){s.current=0;s.journal={clues:[],items:[],minutes:0,status:'open',events:[],summary:null};state.playMode='narrative';state.sceneName=s.scenes[0].name;state.map.bg={src:s.scenes[0].src,fit:'contain',dim:0};state.map.tokens=[];state.map.fog={on:false,cells:{}};state.gmNotes='【主持专用】'+s.secret+'\n'+s.guidance+'\n'+s.scenes.map(v=>v.name+'：'+v.clue).join('\n')+'\n'+s.ending;state.messages.push({id:'opening_'+require('crypto').randomUUID(),type:'chat',role:'gm',uid:'ai-host',author:'主持',text:s.hook,secret:false,ts:Date.now(),time:new Date().toLocaleTimeString('zh-CN')});return s}
module.exports={catalog,allCatalog,select,publicView,start};
function sceneKey(s,index){const scene=s.scenes[index];if(typeof scene?.id==='string'&&scene.id){if(s.scenes.some((v,i)=>i!==index&&v.id===scene.id))throw Error('请为每个场景设置唯一标识');return 'scene:'+scene.id;}return 'scene-index:'+index;}
function stageFor(s,index,allowBasic=false){prepareShortStages(s);const scene=s.scenes[index],key=sceneKey(s,index);let snapshot=s.stageSnapshots?.[key];if(!snapshot&&s.stageSnapshots?.[scene?.src]){if(s.scenes.filter(v=>v.src===scene.src).length>1)throw Error('共用底图的旧快照缺少场景归属，请主持人确认后恢复');snapshot=s.stageSnapshots[scene.src];}if(!scene?.stage&&!snapshot){
 if(!allowBasic||!scene||s.source)return null;
 const basic=require('../src/narrative/stage-model').base(scene.src);
 return {...basic,system:s.system,sceneKey:key,sceneName:scene.name,sceneSrc:scene.src,epoch:'adventure_'+require('crypto').randomUUID()};
}const M=require('../src/narrative/stage-model'),stage=snapshot?structuredClone(snapshot):M.importScene(scene.stage,require('../src/narrative/stage-catalog'),s.system);preparePassages(stage,s,scene);applyAppearances(stage,s,scene);stage.sceneKey=key;stage.src=snapshot?.src||scene.src;stage.sceneSrc=stage.src;require('./source-transitions').apply(s,stage,scene);require('./source-movement').prepare(stage,scene);require('./source-events').apply(s,stage,scene);require('./source-fixtures').apply(s,stage,scene);stage.revision=(stage.revision||0)+1;stage.epoch='adventure_'+require('crypto').randomUUID();stage.pendingMoves={};stage.effect=null;return stage;}
// A clue-gated passage must not be usable before its landing exists.
// Older conversions already contain the door even when its appearance is pending.
function preparePassages(stage,scenario,scene){
 for(const f of scene.appearances||[]){
  if(!f.doorSources?.length||!f.anyClue?.length)continue;
  const found=f.anyClue.some(id=>scenario.journal?.clues?.some(c=>c.id===id));
  for(const d of stage.doors||[]){
   if(!f.doorSources.includes(d.sourceId)||d.revealed||['open','broken'].includes(d.state))continue;
   if(found){d.exists=true;d.revealed=true;}
   else d.exists=false;
  }
  if(!found&&!(stage.doors||[]).some(d=>f.doorSources.includes(d.sourceId)&&d.exists!==false)){
   stage.terrain||={};
   for(const k of f.openTiles||[])stage.terrain[k]='void';
  }
 }
}
function applyAppearances(stage,scenario,scene){let changed=false;for(const f of scene.appearances||[]){if(!f.anyClue?.some(id=>scenario.journal?.clues?.some(c=>c.id===id)))continue;for(const d of stage.doors||[])if(f.doorSources?.includes(d.sourceId)&&d.exists===false){d.exists=true;d.revealed=true;changed=true;}for(const e of stage.elements||[])if(f.propSources?.includes(e.sourceId)&&!e.visible){e.visible=true;changed=true;}for(const k of f.openTiles||[])if(stage.terrain?.[k]==='void'){delete stage.terrain[k];changed=true;}}if(changed)stage.revision=(stage.revision||0)+1;return changed;}
function switchStage(room,index,arrival){const s=room.narrative;prepareShortStages(s);if(!s.source&&!s.scenes.every(v=>v.stage)&&!room.stage)return;const old=room.stage,T=require('../src/narrative/stage-transfer'),party=T.party(old,room.state.chars,s.system),ids=new Set(party.map(e=>e.cid));let next=stageFor(s,index,true);if(!next)throw Error('目标场景缺少可用地图');next=T.land(next,party,room.state,arrival);if(old&&(old.sceneSrc||old.src)){s.stageSnapshots||={};const key=old.sceneKey||sceneKey(s,s.current||0),snapshot=structuredClone(old);snapshot.sceneKey=key;snapshot.elements=snapshot.elements.filter(e=>!ids.has(e.cid));snapshot.pendingMoves={};delete snapshot.motion;s.stageSnapshots[key]=snapshot;const i=s.scenes.findIndex((v,n)=>sceneKey(s,n)===key),legacy=i>=0?s.scenes[i].src:null;if(legacy&&s.scenes.filter(v=>v.src===legacy).length===1)delete s.stageSnapshots[legacy];}room.stage=next;}

module.exports.sceneKey=sceneKey;module.exports.stageFor=stageFor;module.exports.switchStage=switchStage;

function transact(room,b,member){
 if(member?.role!=='gm'){
  const battle=room.narrative?.journal?.battle;
  const cid=battle?.order[battle.pending?.target]?.cid;
  const selfAction=room.state.system==='dnd'&&battle&&(
   b.action==='battleSlot'&&b.slot==='dash'||b.action==='battleDndAction'&&['dodge','disengage'].includes(b.kind));
  if(selfAction){
   const actor=battle.order[battle.index];
   const unit=room.stage?.elements.find(e=>e.id===b.actorId&&e.visible&&e.kind==='investigator');
   if(!member?.uid||!actor?.cid||!unit||unit.cid!==actor.cid||(actor.stageId&&unit.id!==actor.stageId)||
      !room.state.chars.some(c=>c.id===actor.cid&&c.ownerUid===member.uid))throw Error('请等待自己棋子的回合');
   if(b.expectedScene!==room.narrative.current||b.sceneEpoch!==room.stage.epoch)throw Error('场景已更换，请重新确认');
  }else if(b.action!=='battleDefend'||!cid||!member?.uid||!room.state.chars.some(c=>c.id===cid&&c.ownerUid===member.uid)||!['fight','dodge'].includes(b.mode))throw Error('只有主持人可确认调查结果');
 }
 if(!room.narrative)throw Error('当前没有叙事剧本');
 if(typeof b.operationId!=='string'||!/^[a-zA-Z0-9_-]{8,80}$/.test(b.operationId))throw Error('操作标识无效');
 if((room.narrative.receipts||[]).includes(b.operationId))return {duplicate:true};
 if(b.revision!==room.rev)throw Error('房间已更新，请重新确认');
 if(room.narrative.source&&(b.expectedScene!=null&&b.expectedScene!==room.narrative.current||b.sceneEpoch!=null&&b.sceneEpoch!==room.stage?.epoch))throw Error('场景已更换，请重新确认');
 if(room.state.map.combat?.on||require('../narrative-flow').open(room.state.messages))throw Error('请先完成当前检定或战斗');
 const scenario=structuredClone(room.narrative),state=structuredClone(room.state);
 const j=scenario.journal||={clues:[],items:[],minutes:0,status:'open',events:[],summary:null};j.events||=[];
 if(j.status!=='open')throw Error('本团已结束，记录已锁定');
 let text='',inventory,stageUpdate;
 if(j.battle||['battleStart','battleEnd','battleNext'].includes(b.action)){
  const table=state.system==='dnd'&&room.stage;
  if(table)state.narrativeStage=structuredClone(table);
  if(b.action==='battleStart'&&b.quick===true){
   if(!table||b.sceneEpoch!==table.epoch)throw Error('棋盘已变化，请重新确认参战者');
   b={...b,rows:require('../src/dnd/initiative-roster').build(state)};
  }
  if(table&&b.action==='battleStart'){
   const ids=new Set();
   for(const row of b.rows||[]){
    if(!row.stageId)continue;
    const unit=table.elements.find(e=>e.id===row.stageId&&e.visible);
    if(!unit||ids.has(unit.id)||(row.cid?unit.kind!=='investigator'||unit.cid!==row.cid:
     !['npc','monster'].includes(unit.kind)||(unit.statKey||unit.modelKey)!==row.modelKey)){
     throw Error('请重新选择可见且不重复的参战棋子');
    }
    ids.add(unit.id);
   }
  }
  text=require('./narrative-battle')(scenario,state,b);
  if(table){
   if(b.action==='battleStart')scenario.battleId=b.operationId;
   if(['battleStart','battleNext','battleEnd'].includes(b.action)){
    const result=require('../src/narrative/stage-combat').sync(state,table,scenario,n=>require('node:crypto').randomInt(1,n+1));
    stageUpdate=result.stage;state.messages=result.state.messages;
   }else if(b.action==='battleDndAction'){
    stageUpdate=state.narrativeStage;
   }else if(b.action==='battleDamage'){
    const row=scenario.battleStats[b.target],unit=state.narrativeStage.elements.find(e=>e.id===row.person.stageId);
    if(unit&&!row.person.cid){Object.assign(unit,{hp:row.hp,hpMax:row.hpMax,dead:!!row.dead});stageUpdate=state.narrativeStage;}
   }
   delete state.narrativeStage;
  }
  if(['battleDamage','battleSave'].includes(b.action)){
   inventory=structuredClone(room.inventory||require('../src/narrative/gm-inventory').base());
   inventory.revision++;
  }
 }else if(b.action==='sourceFixture'){
  const result=require('./source-fixtures').act(room,scenario,b,state);stageUpdate=result.stage;text=result.text;
 }else if(b.action==='sourceEvent'){
  const result=require('./source-events').act(room,scenario,b,state);stageUpdate=result.stage;text=result.text;
 }else if(b.action==='sourcePursuit'){
  const result=require('./source-movement').pursue(room,scenario,b);stageUpdate=result.stage;text=result.text;
 }else if(b.action==='encounterReveal'){
  const result=require('./source-encounters').reveal(room,scenario,b);stageUpdate=result.stage;text=result.text;
 }else if(b.action==='reveal'){
  const c=(scenario.clues||[]).find(c=>c.id===b.target&&c.scene===scenario.current);if(!c)throw Error('当前地点没有这条线索');
  if(j.clues.some(v=>v.id===c.id))throw Error('线索已记录');if(c.requiredDoorSources?.length&&!room.stage?.doors?.some(d=>c.requiredDoorSources.includes(d.sourceId)&&d.exists!==false&&['open','broken'].includes(d.state)))throw Error('请先确认并开启对应原图入口');
  j.clues.push({id:c.id,title:c.title,text:c.text,scene:scenario.scenes[c.scene].name});text='发现线索 · '+c.title+'：'+c.text;
  if(c.timer){j.gmTimers||=[];if(!j.gmTimers.some(t=>t.id===c.timer.id))j.gmTimers.push({...c.timer,start:j.minutes,end:j.minutes+c.timer.minutes,fired:false});}
 }else if(b.action==='item'){
  const item=(scenario.items||[]).find(i=>i.id===b.target&&i.scene===scenario.current);if(!item)throw Error('当前地点没有此物品');
  const c=state.chars.find(c=>c.id===b.cid);if(!c)throw Error('请选择接收物品的角色');
  if(j.items.some(i=>i.id===item.id))throw Error('物品已发放');
  inventory=require('../src/narrative/gm-inventory').act(room.inventory,{action:'grant',name:item.name,description:item.description,reason:'主持确认在'+scenario.scenes[item.scene].name+'取得剧情物品',quantity:1,cid:c.id,sourceKey:scenario.id+':'+item.id,operationId:b.operationId,revision:(room.inventory?.revision||0)},state.chars,state.system||scenario.system,'gm').inventory;
  j.items.push({id:item.id,name:item.name,description:item.description,cid:c.id,owner:c.name});text='队伍物品 · '+item.name+'（保管：'+c.name+'）';
 }else if(b.action==='transitionState'){
  const t=require('./source-transitions').setState(room,scenario,b);text='主持确认通路'+(b.state==='open'?'开启':'关闭')+' · '+scenario.scenes[t.to].name;
 }else if(b.action==='transitionReveal'){
  const t=(scenario.scenes[scenario.current].transitions||[]).find(t=>t.id===b.target&&t.secret);if(!t||b.confirmed!==true)throw Error('请由主持人确认当前秘密通路的发现条件');
  if(t.requiredDoorSources?.length&&!room.stage?.doors?.some(d=>t.requiredDoorSources.includes(d.sourceId)&&d.revealed&&['open','broken'].includes(d.state)))throw Error('请先确认并开启对应的原图秘密门');
  j.revealedTransitions||=[];if(j.revealedTransitions.includes(t.id))throw Error('通路已公开');if(t.linkId)require('./source-transitions').reveal(room,scenario,t,b);else j.revealedTransitions.push(t.id);text='主持确认发现通路 · '+scenario.scenes[t.to].name;
  if(t.propSources?.length&&room.stage){stageUpdate=structuredClone(room.stage);for(const e of stageUpdate.elements)if(t.propSources.includes(e.sourceId))e.visible=true;stageUpdate.revision=(stageUpdate.revision||0)+1;}
}else if(b.action==='npcReveal'){
  const npc=(scenario.npcs||[]).find(n=>n.id===b.target&&n.scene===scenario.current);if(!npc)throw Error('当前地点没有此人物');j.introducedNPCs||=[];if(j.introducedNPCs.includes(npc.id))throw Error('人物已介绍');j.introducedNPCs.push(npc.id);text='主持介绍 · '+npc.name+'：'+npc.appearance;
 }else if(b.action==='record'){
  if(typeof b.note!=='string'||!b.note.trim()||b.note.length>800||!['public','gm'].includes(b.visibility))throw Error('请填写800字以内的记录并选择可见性');
  const record={id:b.operationId,scene:scenario.scenes[scenario.current].name,minutes:j.minutes,text:b.note.trim()};
  if(b.visibility==='gm'){j.gmRecords||=[];j.gmRecords.push(record);}else{j.events.push(record);}
  text='场景记录 · '+record.scene+'：'+record.text;
 }else if(b.action==='time'){
  if(![1,5,15,30,60,180,360].includes(b.minutes))throw Error('请选择1、5、15、30、60、180或360分钟');
  const before=j.minutes;j.minutes+=b.minutes;
  text='主持确认调查用时 · '+b.minutes+'分钟（累计'+j.minutes+'分钟）';
  for(const event of scenario.clockEvents||[])if(event.at>before&&event.at<=j.minutes){j.events.push({...event});text+='。'+event.text}
  for(const timer of j.gmTimers||[])if(!timer.fired&&timer.end>before&&timer.end<=j.minutes){timer.fired=true;j.events.push({at:timer.end,text:timer.publicText});text+='。'+timer.publicText;}
 }else if(b.action==='finish'){
  const end=(scenario.outcomes||[]).find(e=>e.id===b.target);if(!end)throw Error('请选择结局');
  if(!end.require.every(id=>j.clues.some(c=>c.id===id)))throw Error('尚未记录此结局所需的事实');
  if(typeof b.note!=='string'||!b.note.trim()||b.note.length>600)throw Error('请填写队伍选择与未解决事项（600字以内）');
  j.status='finished';j.summary={outcome:end.name,text:end.text,note:b.note.trim(),minutes:j.minutes,clues:j.clues.map(c=>c.title),items:j.items.map(i=>i.name+' · '+i.owner),finishedAt:Date.now()};text='结团 · '+end.name+'。'+end.text+'\n队伍记录：'+j.summary.note;
 }else throw Error('未知调查操作');
 scenario.receipts=[...(scenario.receipts||[]),b.operationId].slice(-500);
 state.messages.push({id:'journal_'+b.operationId,type:'chat',role:'gm',uid:member.uid,author:'调查记录',text,secret:b.action==='record'&&b.visibility==='gm',ts:Date.now(),time:new Date().toLocaleTimeString('zh-CN')});state.messages=state.messages.slice(-500);
 if(room.stage){const draft=stageUpdate||structuredClone(room.stage);const appearances=applyAppearances(draft,scenario,scenario.scenes[scenario.current]),routes=require('./source-transitions').apply(scenario,draft,scenario.scenes[scenario.current]);if(appearances||routes){if(routes)draft.revision=(draft.revision||0)+1;stageUpdate=draft;}}return {scenario,state,inventory,stage:stageUpdate};
}
module.exports.transact=transact;

function changeScene(room,b,member){
 if(member?.role!=='gm')throw Error('只有主持人可切换场景');const s=room.narrative;if(!s)throw Error('当前没有叙事剧本');
 if(b.operationId!=null&&(typeof b.operationId!=='string'||!/^[a-zA-Z0-9_-]{8,80}$/.test(b.operationId)))throw Error('操作标识无效');
 const receipt=(s.sceneReceipts||[]).find(r=>r.id===b.operationId);if(receipt){if(receipt.target!==b.index)throw Error('操作标识已用于其他转场');return {duplicate:true};}
 if(s.journal?.status==='finished')throw Error('本团已结束');if(s.journal?.battle||room.freeBattle?.journal?.battle||room.state.sessionBattle?.journal?.battle||room.state.map.combat?.on||require('../narrative-flow').open(room.state.messages))throw Error('请先完成当前检定或战斗');
 if(b.revision!==room.rev||b.expectedScene!=null&&b.expectedScene!==s.current||b.sceneEpoch!=null&&b.sceneEpoch!==room.stage?.epoch)throw Error('场景已经更新，请刷新后重试');
 const source=s.scenes[s.current],target=s.scenes[b.index];if(!Number.isInteger(b.index)||!target||!source.connections.includes(b.index))throw Error('请选择相邻场景');
 const transition=(source.transitions||[]).find(t=>t.to===b.index);if(source.transitions?.length&&!transition)throw Error('当前没有通往目标楼层的通路');
 if(!require('./source-transitions').available(s,transition))throw Error('通路尚未公开或当前关闭');
 const draft={...room,narrative:structuredClone(s),state:structuredClone(room.state)};switchStage(draft,b.index,transition?.arrival);draft.narrative.current=b.index;draft.state.sceneName=target.name;draft.state.map.bg={src:draft.stage?.src||target.src,fit:'contain',dim:0};
 if(b.operationId)draft.narrative.sceneReceipts=[...(draft.narrative.sceneReceipts||[]),{id:b.operationId,target:b.index}].slice(-200);
 room.narrative=draft.narrative;room.stage=draft.stage;room.state=draft.state;room.rev++;return {duplicate:false};
}
module.exports.changeScene=changeScene;

module.exports.restoreShortBoard=restoreShortBoard;
