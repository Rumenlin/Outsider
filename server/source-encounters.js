// GM-confirmed source encounters. Stable identities survive floor changes.
const M=require('../src/narrative/stage-model'),R=require('../src/narrative/stage-routing');
function reveal(room,scenario,b){
 if(!scenario.source||!room.stage||b.confirmed!==true||b.expectedScene!==scenario.current||b.sceneEpoch!==room.stage.epoch)throw Error('请在当前地图由主持人确认原书遭遇条件');
 const definition=scenario.scenes[scenario.current].encounters?.find(e=>e.id===b.target);
 if(!definition?.actors?.length)throw Error('当前地点没有可生成的已核对遭遇');
 if(definition.requiredDoorSources?.length&&!room.stage.doors?.some(d=>definition.requiredDoorSources.includes(d.sourceId)&&d.exists!==false&&['open','broken'].includes(d.state)))throw Error('请先确认并开启对应原图入口');
 const stage=structuredClone(room.stage),journal=scenario.journal;
 journal.gmSourceEncounters||={};
 if(definition.geometryChanges){if(definition.actors.some(a=>journal.gmSourceEncounters[a.instance]||stage.elements.some(e=>e.sourceInstance===a.instance)))throw Error('源空腔遭遇已经处理，不能重复破墙');require('./source-geometry').apply(stage,definition.geometryChanges);}
 for(const actor of definition.actors){
  const currentKey=stage.sceneKey||require('./narrative-scenarios').sceneKey(scenario,scenario.current),legacySrc=scenario.scenes[scenario.current].src,uniqueLegacy=scenario.scenes.filter(s=>s.src===legacySrc).length===1;const places=[{stage,current:true},...Object.entries(scenario.stageSnapshots||{}).filter(([key])=>key!==currentKey&&!(uniqueLegacy&&key===legacySrc)).map(([,s])=>({stage:s,current:false}))];
  const existing=places.flatMap(p=>p.stage.elements.filter(e=>e.sourceInstance===actor.instance).map(e=>({...p,element:e})));
  if(existing.length>1)throw Error('遭遇实例重复，请先由主持人核查');
  const prior=existing[0];
  if(prior?.current)throw Error('此人物已经在当前地图，保留现有状态');
  if(prior?.element.hp===0)throw Error('此人物已被击败，不能通过遭遇触发重新生成');
  if(!prior&&journal.gmSourceEncounters[actor.instance])throw Error('此实例已有记录，不能删除后重新生成');
  let element;
  if(prior)element=structuredClone(prior.element);
  else{
   element=M.importScene({system:scenario.system,src:stage.src,elements:[{...actor,visible:true,x:actor.at.x,y:actor.at.y}]},[{src:stage.src}],scenario.system).elements[0];
   const stats=M.actorStats(element);if(!stats&&actor.manualOnly!==true)throw Error('缺少已核对的怪物数值，交由主持人裁定');
   const manual=!stats&&require('../rules/dnd-source-monsters-srd51.json').monsters.find(m=>m.id===actor.modelKey);
   Object.assign(element,{id:'source_'+require('node:crypto').randomUUID(),sourceInstance:actor.instance,...(stats?{hp:stats.hp,hpMax:stats.hp}:{manualRules:true,...(manual?{hp:manual.hp,hpMax:manual.hp,manualStats:{ac:manual.ac,speed:manual.speed,source:manual.source,sourcePages:manual.sourcePages,notes:manual.manual}}:{})})});
  }
  Object.assign(element,actor.at,{visible:true});
  R.placement(stage,element,room.state);
  if(stage.elements.length>=120)throw Error('地图棋子与道具数量已满');
  if(prior)prior.stage.elements=prior.stage.elements.filter(e=>e.id!==element.id);
  for(const e of stage.elements)if(definition.replaceProps?.includes(e.sourceId))e.visible=false;for(const d of stage.doors||[])if(definition.replaceDoorSources?.includes(d.sourceId)){d.state='open';d.revealed=true;}
  stage.elements.push(element);require('./source-movement').prepare(stage,scenario.scenes[scenario.current]);
  journal.gmSourceEncounters[actor.instance]={scene:scenario.current,operationId:b.operationId};
 }
 stage.revision=(stage.revision||0)+1;stage.pendingMoves={};delete stage.motion;
 return {stage,text:'主持确认遭遇 · '+definition.name};
}
module.exports={reveal};
