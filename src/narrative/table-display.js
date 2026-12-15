(() => {
 let screen,observer,latest,latestScene,paused=false;
 let mode='full',entryFrame;
 function selector(redraw){
  const input=document.createElement('select');
  input.setAttribute('aria-label','投屏视野');
  for(const [value,title] of [['full','全图'],['sight','队伍视野'],['torch','火光视野']]){
   input.add(new Option('投屏 · '+title,value));
  }
  input.value=mode;
  input.title='视野跟随公开的冒险者，灯光标记可照亮远处。无冒险者时暗场。仅影响投屏。';
  input.onchange=()=>{mode=input.value;redraw();};
  return input;
 }
 function label(){
  return !screen||screen.closed?'投屏地图':paused?'恢复投屏':'暂时暗场';
 }
 function refresh(){
  const button=document.getElementById('stageLarge');
  if(button)button.textContent=label();
 }
 function close(){
  observer?.disconnect();
  if(screen&&!screen.closed)screen.close();
  screen=latest=null;paused=false;
 }
 function open(stage,markup,system,hazardMarker,chars,paintFloor){
  if(screen&&!screen.closed){
   paused=!paused;
   if(paused){
    observer?.disconnect();
    latest=null;
    screen.document.getElementById('stageBoard')?.remove();
   }else update({...stage,motion:null,effect:null},markup,system,hazardMarker,chars,paintFloor);
   refresh();
   return;
  }
  paused=false;
  screen=window.open('','_blank','popup,width=1200,height=800');
  if(!screen)return alert('请允许此站点打开弹窗，再点投屏地图。');
  refresh();
  const doc=screen.document;
  doc.title='界外 · 玩家地图';
  for(const link of document.querySelectorAll('link[rel="stylesheet"]')){
   const copy=doc.createElement('link');
   copy.rel='stylesheet';copy.href=link.href;doc.head.append(copy);
  }
  const style=doc.createElement('style');
  style.textContent=`
   body{margin:0;background:#080c10;display:grid;place-items:center;height:100dvh;overflow:hidden}
   #stageBoard{width:min(100vw,calc(100dvh * var(--stage-aspect)))!important;aspect-ratio:var(--stage-aspect);height:auto!important;min-height:0;max-height:none;margin:0;pointer-events:none;container-type:inline-size;overflow:hidden}
   #expand{position:fixed;right:12px;bottom:12px;z-index:99999;opacity:0}
   #expand:hover,#expand:focus{opacity:1}
   body:fullscreen #expand{display:none}
  `;
  doc.head.append(style);
  const expand=doc.createElement('button');
  expand.id='expand';expand.className='btn';expand.textContent='双击地图全屏';
  const toggle=()=>doc.fullscreenElement?doc.exitFullscreen():doc.body.requestFullscreen();
  expand.onclick=toggle;doc.body.ondblclick=toggle;doc.body.append(expand);
  expand.focus();
  screen.setTimeout(()=>expand.blur(),2600);
  screen.addEventListener('pagehide',()=>{if(screen?.document===doc){observer?.disconnect();screen=latest=null;paused=false;refresh();}},{once:true});
  const scripts=[];
  for(const source of document.scripts){
   if(!/\/(effect-placement|spell-motion|stage-effects|stage-motion|stage-weather)\.js($|\?)/.test(source.src))continue;
   const script=doc.createElement('script');
   script.async=false;script.src=source.src;
   scripts.push(new Promise(resolve=>{script.onload=script.onerror=resolve;}));
   doc.head.append(script);
  }
  Promise.all(scripts).then(()=>{if(screen?.document===doc&&latest)animate(doc,latest);});
  update(stage,markup,system,hazardMarker,chars,paintFloor);
 }
 function animate(doc,s){
  const win=doc.defaultView;
  if(win.StageWeather)win.StageEffects?.weather(s);
  if(s.effect)win.StageEffects?.play(s.effect,s.feetAcross);
  const e=s.elements.find(e=>e.id===s.motion?.target);
  if(!e||!win.StageMotion)return;
  const unit=doc.querySelector('[data-stage-element="'+CSS.escape(e.id)+'"]');
  const g=StageRouting.grid(s);
  if(unit)win.StageMotion.run(unit,{...s.motion,path:StageRouting.visualPath(s,e,s.motion.path)},
   {step:g.stepX,aspect:g.aspect,reduced:win.matchMedia('(prefers-reduced-motion: reduce)').matches});
 }
 function update(stage,markup,system,hazardMarker,chars,paintFloor){
  if(!screen||screen.closed||paused)return;
  const doc=screen.document,source=document.getElementById('stageBoard');
  const field=system==='dnd'&&mode!=='full'?TableSight.compute(stage,mode):null;
  const shared=StageModel.view({...stage,system},false);
  const s=field?TableSight.filter(shared,field):shared;
  latest=s;
  const template=doc.createElement('template');
  // Keep investigation answers in the GM view, including image fallback text.
  const elements=s.elements.map(e=>e.cid||e.kind==='investigator'?e:{...e,label:''});
  template.innerHTML=markup({...s,elements},false);
  const fresh=template.content.firstElementChild,previous=doc.getElementById('stageBoard');
  const sameScene=previous&&latestScene===s.src;
  latestScene=s.src;
  const board=sameScene?previous:fresh,world=doc.createElement('div');
  world.className='stage-world';
  world.append(...fresh.children);
  if(sameScene){
   board.className=fresh.className;
   board.querySelector('.stage-world').replaceWith(world);
  }else{
   previous?.remove();
   board.append(world);
   doc.body.prepend(board);
  }
  board.classList.add('source-aspect');board.classList.toggle('plan-art',!!s.planArt);
  board.style.setProperty('--stage-aspect',StageRouting.grid(s).aspect);
  paintFloor(world,s);
  board.dataset.theme=s.theme||'';
  board.dataset.terrain=s.terrainKind||'';
  for(const node of world.querySelectorAll('.selected'))node.classList.remove('selected');
  // Only the pose is public. Never attach HP or condition details to the projection.
  if(system==='dnd'){
   const down=new Set(stage.elements.filter(unit=>{
    const actor=unit.cid?chars?.find(c=>c.id===unit.cid):unit;
    return unit.visible&&(actor?.hp===0||unit.dead);
   }).map(unit=>unit.id));
   for(const node of world.querySelectorAll('.stage-unit')){
    node.classList.toggle('unit-down',down.has(node.dataset.stageElement));
   }
  }
  for(const hazard of s.hazards)world.append(hazardMarker({...hazard,name:''}));
  for(const tag of world.querySelectorAll('.stage-element small,.stage-hazard small')){
   if(!tag.textContent.trim()||tag.closest('.stage-hazard'))tag.remove();
  }
  for(const door of s.doors){
   const p=StageDoors.position(s,door),b=doc.createElement('button');
   b.className='stage-door door-'+door.state;
   b.style.cssText='left:'+p.x+'%;top:'+p.y+'%;width:'+p.width+'%;height:'+p.height+'%;--door-rotation:'+StageDoors.rotation(door)+'deg';
   b.innerHTML=StageDoors.art(door);world.append(b);
  }
  for(const node of world.querySelectorAll('button'))node.tabIndex=-1;
  // Frame the party once on large converted floors. A manual camera change takes priority.
  const scene=s.sceneKey||s.src;
  if(!field||!s.sceneKey||entryFrame?.scene!==scene)entryFrame=null;
  const party=s.elements.filter(e=>e.kind==='investigator'&&e.modelKey);
  if(entryFrame&&!entryFrame.manual&&party.some(e=>
   Math.abs((e.x-50)*entryFrame.zoom+entryFrame.x)>48||
   Math.abs((e.y-50)*entryFrame.zoom+entryFrame.y)>48
  ))entryFrame=null;
  if(field&&s.sceneKey&&party.length&&!entryFrame){
   const {cols,rows}=StageRouting.grid(s);
   const xs=party.map(e=>e.x),ys=party.map(e=>e.y);
   const x=(Math.max(...xs)+Math.min(...xs))/2,y=(Math.max(...ys)+Math.min(...ys))/2;
   const zoom=Math.max(1,Math.min(2.5,Math.max(cols,rows)/9,70/(Math.max(...xs)-Math.min(...xs)),70/(Math.max(...ys)-Math.min(...ys))));
   entryFrame={scene,zoom,...StageCamera.center({x,y},zoom)};
  }
  const camera=()=>{
   const manual=Number(source.dataset.cameraZoom)!==1||Number(source.dataset.cameraX)!==0||Number(source.dataset.cameraY)!==0;
   if(entryFrame&&manual)entryFrame.manual=true;
   if(entryFrame&&!entryFrame.manual&&entryFrame.zoom>1){
    board.style.setProperty('--camera-zoom',entryFrame.zoom);
    board.style.setProperty('--camera-x',entryFrame.x+'%');
    board.style.setProperty('--camera-y',entryFrame.y+'%');
    return;
   }
   for(const key of ['--camera-x','--camera-y','--camera-zoom'])board.style.setProperty(key,source.style.getPropertyValue(key));
  };
  observer?.disconnect();observer=new MutationObserver(()=>{if(entryFrame)entryFrame.manual=true;camera();});
  observer.observe(source,{attributes:true,attributeFilter:['style']});camera();

  board.querySelector('.table-shadow')?.remove();
  board.style.backgroundColor=field?'#080c12':'';
  if(field)TableSight.paint(board,field);
  animate(doc,s);
 }
 window.addEventListener('pagehide',close);
 window.TableDisplay={open,update,close,label,selector};
})();
