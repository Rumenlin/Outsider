(function(root){
'use strict';
// Read only the public projection. Never consult the GM notebook for destinations.
function options(s){
 const scene=s.scenes[s.current],j=s.journal||{},result=[];
 if(j.status==='finished'||j.battle||!scene)return result;
 for(const npc of s.npcs||[])result.push({type:'talk',id:npc.id,label:'询问 '+npc.name,draft:'我想问'+npc.name+'：'});
 for(const clue of j.clues||[]){
  const pin=s.mapPins?.find(p=>p.scene===s.current&&p.clueId===clue.id);
  if(pin)result.push({type:'locate',id:clue.id,label:'定位 '+clue.title,point:{x:pin.x,y:pin.y}});
  result.push({type:'discuss',id:clue.id,label:'讨论 '+clue.title,draft:'关于「'+clue.title+'」，我想确认'});
 }
 for(const index of scene.connections||[]){
  const to=s.scenes[index];
  if(to&&index!==s.current)result.push({type:'travel',id:index,label:'提议前往 '+to.name,draft:'我提议队伍前往「'+to.name+'」。'});
 }
 return result;
}
function addDraft(input,text){
 if(input.value.endsWith(text))return;
 const next=input.value+(input.value&&!input.value.endsWith('\n')?'\n':'')+text;
 if(input.maxLength>0&&next.length>input.maxLength)throw Error('输入框已有较长的草稿，请先整理后再试');
 input.value=next;input.dispatchEvent(new Event('input',{bubbles:true}));
}

function render(container,s,getState,openChat,toast){
 const scene=s.scenes[s.current],choices=options(s),epoch=getState().narrativeStage?.epoch;
 if(!scene||s.journal?.status==='finished'||s.journal?.battle)return;
 if(scene.objective){
  const goal=document.createElement('span');goal.className='act-goal';goal.textContent='目标 · '+scene.objective;container.append(goal);
 }
 if(!choices.length)return;
 const wrap=document.createElement('div');wrap.className='act-actions';
 const compact=choices.length<=2&&choices.every(v=>v.label.length<=16);
 const list=compact?wrap:document.createElement('details');
 if(!compact){
  const summary=document.createElement('summary');summary.textContent='场景互动';
  list.append(summary);wrap.append(list);
 }
 for(const choice of choices){
  const button=document.createElement('button');button.type='button';button.className='btn';
  button.textContent=choice.label;
  button.title=choice.point?'在地图上定位':'写入发言草稿，由你确认发送';
  button.onclick=()=>{if(!compact)list.open=false;run(choice);};
  list.append(button);
 }
 function run(choice){
  const state=getState(),now=state.narrativeScenario;
  const item=now&&now.id===s.id&&now.current===s.current&&state.narrativeStage?.epoch===epoch&&
    options(now).find(v=>v.type===choice.type&&v.id===choice.id);
  if(!item)return toast('场景或行动已变化，请重新选择');
  if(item.point){
   const board=document.getElementById('stageBoard');
   const pin=Array.from(board?.querySelectorAll('.stage-story-pin')||[]).find(el=>el.dataset.storyClue===item.id);
   if(!pin)return toast('当前地图尚未显示这条线索');
   board.focusPawn?.(item.point);pin.focus({preventScroll:true});
   pin.classList.add('story-pin-focus');setTimeout(()=>pin.classList.remove('story-pin-focus'),2500);
   return;
  }
  const input=document.getElementById('chatInput');
  try{addDraft(input,item.draft);}catch(err){return toast(err.message);}
  openChat();input.focus();input.setSelectionRange(input.value.length,input.value.length);
 };
 container.append(wrap);
}
const api={options,addDraft,render};
if(typeof module==='object'&&module.exports)module.exports=api;else root.StoryActions=api;
})(typeof window==='undefined'?{}:window);
