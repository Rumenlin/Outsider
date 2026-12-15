(function(root){
'use strict';
const rate=24000;
const kinds={slash:'swing',claw:'swing',pierce:'swing',tail:'swing',shot:'shot',bite:'bite',impact:'bite',fire:'magic',lightning:'magic',frost:'magic',arcane:'magic',acid:'magic'};
function samples(kind,pitch=1){
 const data=new Float32Array(rate*.44);
 let seed=7321;
 function layer(start,duration,level,frequency,end,noise=0,attack=.005){
  let phase=0,low=0;
  for(let i=0;i<duration*rate;i++){
   const t=i/rate,u=t/duration;
   phase+=2*Math.PI*pitch*(frequency+(end-frequency)*u)/rate;
   seed=(Math.imul(1664525,seed)+1013904223)>>>0;
   low+=noise*(seed/2147483648-1-low);
   const amp=Math.min(1,t/attack)*(1-u)**2;
   data[Math.round(start*rate)+i]+=level*amp*(noise?low:Math.sin(phase));
  }
 }
 switch(kind){
  case 'swing':layer(0,.29,.42,0,0,.18,.105);layer(.053,.19,.046,650,135,0,.062);break;
  case 'shot':layer(0,.11,.29,0,0,.7);layer(0,.15,.12,320,147);layer(.045,.27,.24,0,0,.22,.07);break;
  case 'bite':layer(0,.2,.43,0,0,.11,.05);layer(.075,.08,.27,0,0,.52);break;
  case 'magic':layer(0,.33,.24,0,0,.32,.095);layer(0,.37,.068,250,940,0,.11);break;
  case 'hit':layer(0,.23,.36,146,46);layer(0,.13,.43,0,0,.42);layer(.026,.25,.13,216,96);break;
 }
 return data;
}
function cues(effect){
 if(!effect||effect.previewFreeze)return [];
 return (effect.sequence?.length?effect.sequence:[effect]).flatMap((part,i)=>{
  const kind=kinds[part.kind],at=i*.42;
  if(typeof kind!=='string')return [];
  const list=[[kind,at]];
  if(part.hit===true)list.push(['hit',at+(kind==='shot'?.31:.22)]);
  return list;
 });
}
if(typeof module==='object'&&module.exports){module.exports={samples,cues,rate};return;}
const key='outsider-combat-sound',seen=new Set(),active=new Set();
let context,enabled=true,scene;
try{enabled=localStorage.getItem(key)!=='off';}catch{}
function unlock(){
 if(!enabled||!root.AudioContext||!document.getElementById('stageBoard'))return;
 try{
  context||=new AudioContext();
  if(context.state==='suspended')context.resume().catch(()=>{});
 }catch{}
}
for(const name of ['pointerdown','keydown'])document.addEventListener(name,unlock,true);
function stop(){for(const src of active)src.stop();active.clear();}
function play(kind,delay=0){
 if(!enabled||context?.state!=='running')return;
 const pcm=samples(kind,.94+Math.random()*.12);
 const buf=context.createBuffer(1,pcm.length,rate);
 buf.copyToChannel(pcm,0);
 const src=context.createBufferSource(),gain=context.createGain();
 src.buffer=buf;gain.gain.value=.42;
 src.connect(gain).connect(context.destination);
 active.add(src);src.onended=()=>active.delete(src);src.start(context.currentTime+delay);
}
function feedback(state,stage,damaged){
 const id=JSON.stringify([state.roomId,stage.src,stage.epoch,state.isGM]);
 if(scene!==id){stop();scene=id;}
 if(!state.isGM)return;
 const e=stage.effect;
 const visible=id=>stage.elements.some(u=>u.id===id&&u.visible);
 const fresh=e&&!seen.has(e.id)&&Date.now()-e.at<2500&&visible(e.source)&&visible(e.target);
 const queue=fresh?cues(e):[];
 if(fresh){
  seen.add(e.id);
  if(seen.size>128)seen.delete(seen.values().next().value);
  for(const [kind,delay] of queue)play(kind,delay);
 }
 if(damaged&&!queue.some(([kind])=>kind==='hit'))play('hit');
}
function button(){
 const b=document.createElement('button');b.className='btn';b.type='button';
 const paint=()=>{b.textContent=enabled?'战斗音效 · 开':'战斗音效 · 关';b.setAttribute('aria-pressed',String(enabled));};
 b.onclick=()=>{
  enabled=!enabled;
  if(enabled)unlock();else stop();
  try{localStorage.setItem(key,enabled?'on':'off');}catch{}
  paint();
 };
 paint();return b;
}
root.CombatSound={feedback,button,stop};
})(typeof window==='undefined'?globalThis:window);
