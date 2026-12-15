(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.StageCamera=api;})(typeof window==='undefined'?globalThis:window,()=>{
const saved=new Map();
function clamp(p,z=1){
 const dx=Math.max(12,50*(z-1)),dy=Math.max(10,50*(z-1));
 return {x:Math.max(-dx,Math.min(dx,p.x)),y:Math.max(-dy,Math.min(dy,p.y))};
}
function zoomAt(offset,from,to,x=50,y=50){
 return clamp({x:x-50-(x-50-offset.x)*to/from,y:y-50-(y-50-offset.y)*to/from},to);
}
function center(point,zoom){
 return clamp({x:(50-point.x)*zoom,y:(50-point.y)*zoom},zoom);
}
function bind(board,button,key){if(!board||!board.querySelector('.stage-world')){if(button)button.disabled=true;return;}let zoom=saved.get(key)?.zoom||1,offset=saved.get(key)?.offset||{x:0,y:0},start=null,enabled=false;const controls=document.createElement('div');
controls.className='camera-controls';
controls.innerHTML='<button type="button" aria-label="缩小棋盘">−</button><button type="button" aria-label="复位棋盘视角" title="复位棋盘视角"></button><button type="button" aria-label="放大棋盘">＋</button>';
board.after(controls);
const [minus,reset,plus]=controls.children;
const paint=()=>{
 board.dataset.cameraZoom=zoom;
 board.style.setProperty('--camera-zoom',zoom);
 reset.textContent=Math.round(zoom*100)+'%';minus.disabled=zoom<=1;plus.disabled=zoom>=3;
 saved.set(key,{zoom,offset});if(saved.size>60)saved.delete(saved.keys().next().value);
 board.dataset.cameraX=offset.x;board.dataset.cameraY=offset.y;board.style.setProperty('--camera-x',offset.x+'%');board.style.setProperty('--camera-y',offset.y+'%');board.style.setProperty('--far-x',offset.x*.2+'%');board.style.setProperty('--far-y',offset.y*.2+'%');board.style.setProperty('--near-x',offset.x*1.2+'%');board.style.setProperty('--near-y',offset.y*1.2+'%');};
function scale(delta,x=50,y=50){
 const next=Math.max(1,Math.min(3,zoom+delta));
 offset=zoomAt(offset,zoom,next,x,y);zoom=next;paint();
}
minus.onclick=()=>scale(-.25);plus.onclick=()=>scale(.25);
reset.onclick=()=>{zoom=1;offset={x:0,y:0};paint();setEnabled(false);};
board.addEventListener('wheel',e=>{
 if(!e.altKey||e.ctrlKey||!e.deltaY)return;
 e.preventDefault();const r=board.getBoundingClientRect();
 scale(e.deltaY<0 ? .25 : -.25,(e.clientX-r.left)*100/r.width,(e.clientY-r.top)*100/r.height);
},{passive:false});
paint();const far=document.createElement('div');far.className='stage-camera-far';board.prepend(far);const near=document.createElement('div');near.className='stage-camera-near';board.append(near);
const setEnabled=value=>{enabled=!!value;board.classList.toggle('camera-mode',enabled);if(button){button.textContent=enabled?'结束平移':'平移';button.setAttribute('aria-pressed',String(enabled));}};if(button){button.disabled=false;button.onclick=()=>setEnabled(!enabled);}
board.focusPawn=point=>{
 if(!Number.isFinite(point.x)||!Number.isFinite(point.y))return;
 setEnabled(false);zoom=Math.max(zoom,1.75);offset=center(point,zoom);paint();
};
board.addEventListener('pointerdown',e=>{if(!enabled&&!e.shiftKey&&e.button!==1)return;e.preventDefault();e.stopImmediatePropagation();const r=board.getBoundingClientRect();start={x:e.clientX,y:e.clientY,offset:{...offset},w:r.width,h:r.height};board.setPointerCapture(e.pointerId);},true);
board.addEventListener('pointermove',e=>{if(!start)return;e.preventDefault();e.stopImmediatePropagation();offset=clamp({x:start.offset.x+(e.clientX-start.x)/start.w*100,y:start.offset.y+(e.clientY-start.y)/start.h*100},zoom);paint();},true);
for(const name of ['pointerup','pointercancel'])board.addEventListener(name,e=>{if(!start)return;e.preventDefault();e.stopImmediatePropagation();start=null;board.dataset.cameraDragged='1';},true);
board.addEventListener('click',e=>{if(enabled||board.dataset.cameraDragged){e.preventDefault();e.stopImmediatePropagation();delete board.dataset.cameraDragged;}},true);return {setEnabled};
}
return {bind,clamp,zoomAt,center};});
