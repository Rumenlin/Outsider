(function(root){
'use strict';
const names={blinded:'目盲',charmed:'魅惑',deafened:'耳聋',frightened:'恐慌',grappled:'被擒抱',incapacitated:'失能',invisible:'隐形',paralyzed:'麻痹',petrified:'石化',poisoned:'中毒',prone:'倒地',restrained:'束缚',stunned:'震慑',unconscious:'昏迷',exhaustion:'力竭'};
function snapshot(state,unit,canControl){
 const pc=unit.cid?state.chars.find(c=>c.id===unit.cid):null;
 const dnd=state.system==='dnd',canRead=!!state.isGM||!!(pc&&canControl);
 const hp=canRead?(pc||unit).hp:undefined;
 const down=dnd&&canRead&&(hp===0||unit.dead);
 const label=down?(pc?.deathSaves?.dead?'死亡':pc?.deathSaves?.stable?'稳定':pc?'昏迷':'倒下'):'';
 const tags=canRead&&dnd?[...new Set([label,...(unit.conditions||[]).filter(c=>!(down&&c==='unconscious')).map(c=>Object.hasOwn(names,c)?names[c]:c)].filter(Boolean))]:[];
 if(pc&&canRead&&dnd&&root.DndSlots?.read(state.slotBook,pc)?.focus)tags.push('专注');
 return {hp:Number.isFinite(hp)?hp:null,down:!!down,tags};
}
function change(previous,next){
 return Number.isFinite(previous?.hp)&&Number.isFinite(next.hp)?next.hp-previous.hp:0;
}
let history=new Map(),lastScene;
function reset(){root.CombatSound?.stop();history.clear();lastScene=undefined;}
function paint(board,state,stage,control){
 if(!board)return;
 const scene=JSON.stringify([state.system,state.roomId,state.resetAt,stage.epoch,stage.src,state.isGM]);
 if(lastScene!==scene){reset();lastScene=scene;}
 let damaged=false;
 const fresh=new Map(),units=new Map(stage.elements.map(u=>[u.id,u]));
 for(const button of board.querySelectorAll('.stage-unit[data-stage-element]')){
  const u=units.get(button.dataset.stageElement);
  if(!u)continue;
  const key=JSON.stringify([u.id,u.cid,u.modelKey]),data=snapshot(state,u,control(u));
  const delta=change(history.get(key),data);
  if(u.visible!==false)fresh.set(key,data);
  const phase=[...u.id].reduce((n,ch)=>(n*31+ch.charCodeAt(0))%4093,0);
  button.style.setProperty('--idle-phase',-phase+'ms');
  button.classList.toggle('unit-down',data.down);
  let tag=button.querySelector('.unit-state');
  if(data.tags.length){
   if(!tag){tag=document.createElement('b');tag.className='unit-state';button.append(tag);}
   tag.textContent=data.tags[0]+(data.tags.length>1?' +'+(data.tags.length-1):'');
  }else tag?.remove();
  const description=[u.label,...data.tags].join(' · ');
  button.setAttribute('aria-label',description);button.title=description;
  if(!delta||u.visible===false)continue;
  if(delta<0)damaged=true;
  button.querySelector('.unit-change')?.remove();
  const value=document.createElement('b');
  value.className='unit-change '+(delta>0?'gain':'loss');
  value.textContent=(delta>0?'+':'−')+Math.abs(delta);
  button.append(value);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!reduced){
   value.animate([{translate:'0 0',opacity:1},{translate:'0 -16px',opacity:1,offset:.65},{translate:'0 -22px',opacity:0}],{duration:1050,fill:'forwards'});
   if(delta<0&&!data.down)button.querySelector('.mini-art')?.animate([{translate:'0'},{translate:'-2px'},{translate:'2px'},{translate:'0'}],{duration:175});
  }
  setTimeout(()=>value.remove(),1150);
 }
 root.CombatSound?.feedback(state,stage,damaged);
 history=fresh;
}
const api={paint,reset,snapshot,change};
if(typeof module==='object'&&module.exports)module.exports=api;else root.StageFeedback=api;
})(typeof window==='undefined'?{}:window);
