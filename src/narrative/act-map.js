(function(root){
'use strict';
const cols=18,rows=12,empty='.'.repeat(cols*rows);
function preview(plan,canvas,system){
 const list=PlanArt.library(system);
 const draw=()=>paint(canvas,plan,list,draw);
 draw();
}
function paint(canvas,{cells,theme,props=[]},list,refresh){
 const terrain=PlanArt.terrainFor(cells),c=canvas.getContext('2d');
 PlanArt.floor(canvas,terrain,theme,refresh);
 for(let i=0;i<cells.length;i++)if(cells[i]==='+'){
  const art=StageDoors.art({state:'closed',material:'wood'}).replace('<svg ','<svg width="120" height="120" ');
  const img=PlanArt.image('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(art),refresh);
  if(img){
   c.save();c.translate((i%cols+.5)*50,(Math.floor(i/cols)+.5)*50);
   if(cells[i-cols]!=='#'&&cells[i+cols]!=='#')c.rotate(Math.PI/2);
   c.drawImage(img,-25,-25,50,50);c.restore();
  }
 }
 for(const item of [...props].sort((a,b)=>depth(a)-depth(b))){
  const m=list.find(v=>v.id===item.id);if(!m)continue;
  const img=PlanArt.image(m.variants?.[item.variant]||m.src,refresh);if(!img)continue;
  c.save();c.translate(item.x*50,item.y*50);c.rotate(item.rotation*Math.PI/180);
  if(item.id==='tower-torch'){
   const glow=c.createRadialGradient(0,0,0,0,0,40);
   glow.addColorStop(0,'#ff9c38ad');glow.addColorStop(1,'#f9811c00');
   c.fillStyle=glow;c.fillRect(-40,-40,80,80);
  }
  c.shadowColor=item.id==='tower-torch'?'#ffa23b':'#060810c0';
  c.shadowBlur=item.id==='tower-torch'?18:5;c.shadowOffsetY=3;
  c.drawImage(img,-m.w*25,-m.h*25,m.w*50,m.h*50);c.restore();
 }
}
function depth(p){return p.id==='tower-carpet'?-1:p.y;}
function edit(plan,system,done){
 const d=document.createElement('dialog');d.setAttribute('aria-label','画地图');d.className='plan-editor';
 d.innerHTML='<header><strong>画地图</strong><select aria-label="套用地图模板"><option value="">套用模板</option></select><button type="button" data-cancel>取消</button></header><div class="plan-tools"></div><div class="plan-palette"></div><canvas width="900" height="600" aria-label="18列12行地图画布"></canvas><footer><span role="status"></span><button type="button" data-save>用这张地图</button></footer>';
 document.body.append(d);
 const canvas=d.querySelector('canvas'),tools=d.querySelector('.plan-tools'),note=d.querySelector('[role=status]');
 let cells=plan?.cells||empty,theme=plan?.theme||'stone',tool='room',start=null;
 const undo=[];
 let props=structuredClone(plan?.props||[]);
 const list=PlanArt.library(system),palette=d.querySelector('.plan-palette');
 const thumbnails=new Map();
 let override=null;
 function nextStyle(m){
  if(tool===m.id&&override!=null)return override;
  const last=props.findLast(p=>p.id===m.id);
  return last?((last.variant||0)+1)%m.variants.length:0;
 }
 function refreshStyles(){
  for(const [m,img] of thumbnails)img.src=m.variants[nextStyle(m)];
 }
 const draw=()=>paint(canvas,{cells,theme,props},list,draw);
 function choose(id,text,b){
  if(tool!==id)override=null;
  tool=id;refreshStyles();for(const el of d.querySelectorAll('[aria-pressed]'))el.setAttribute('aria-pressed',String(el===b));
  note.textContent=text;
 }
 for(const m of list){
  const b=document.createElement('button'),img=document.createElement('img');
  b.type='button';b.setAttribute('aria-pressed','false');img.src=m.src;img.alt='';
  if(m.variants)thumbnails.set(m,img);
  b.append(img,m.name);b.onclick=()=>{
   if(tool===m.id&&m.variants)override=(nextStyle(m)+1)%m.variants.length;
   choose(m.id,'点地图放置'+m.name+(m.variants?'，再点图标换款。':'，可连续摆放。'),b);
  };
  palette.append(b);
 }
 function locate(x,y){
  return props.map((p,i)=>({...p,i})).reverse().sort((a,b)=>depth(b)-depth(a)).find(p=>{
   const m=list.find(v=>v.id===p.id);
   if(!m)return false;
   const [w,h]=p.rotation%180?[m.h,m.w]:[m.w,m.h];
   return Math.abs(x-p.x)<w/2&&Math.abs(y-p.y)<h/2;
  });
 }
 function place(id,x,y,rotation=0,variant){
  const m=list.find(v=>v.id===id),[w,h]=rotation%180?[m.h,m.w]:[m.w,m.h];
  if(m.variants&&variant==null)variant=nextStyle(m);
  return {id,rotation,...(m.variants?{variant}:{}),x:Math.max(w/2,Math.min(cols-w/2,x)),y:Math.max(h/2,Math.min(rows-h/2,y))};
 }
 function restore(snapshot){cells=snapshot.cells;props=snapshot.props;theme=snapshot.theme;floor.textContent=themes[theme];override=null;refreshStyles();draw();}
 function remember(snapshot){undo.push(snapshot);if(undo.length>60)undo.shift();back.disabled=false;}

 function button(label,click){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=click;tools.append(b);return b;
 }
 const hints={move:'拖动摆件，轻点旋转。',room:'从一角拖到对角画房间，点一下放置小房间。','#':'拖动画直墙。','+':'点墙格放门。','~':'沿水流方向拖动，重复涂抹可加宽河道。',g:'拖动铺草地。',p:'拖动画泥路。',r:'拖动画岩壁，遮挡视线并阻挡通行。','.':'点按或拖动擦除。'};
 for(const [id,title] of [['room','房间'],['#','墙'],['+',system==='dnd'?'门':'门洞'],['p','泥路'],['~','河流'],['g','草地'],['r','岩壁'],['move','移动 / 旋转'],['.','橡皮']]){
  const b=button(title,()=>{
   choose(id,id==='+'&&system==='coc'?'点墙格留出通道。':hints[id],b);
  });b.dataset.tool=id;b.setAttribute('aria-pressed','false');
 }
 tools.firstChild.click();
 palette.onwheel=e=>{
  if(Math.abs(e.deltaX)>Math.abs(e.deltaY)||palette.scrollWidth<=palette.clientWidth)return;
  const old=palette.scrollLeft;palette.scrollLeft+=e.deltaY;
  if(old!==palette.scrollLeft)e.preventDefault();
 };
 const themes={stone:'石地板',wood:'木地板',forest:'林地旧版',wild:'林地'};
 const floor=button(themes[theme],()=>{
  remember({cells,theme,props});theme=({stone:'wood',wood:'wild',wild:'stone',forest:'stone'})[theme];
  floor.textContent=themes[theme];draw();
 });
 floor.title='切换地板材质';floor.setAttribute('aria-label','切换地板材质');
 const back=button('撤销',()=>{if(undo.length)restore(undo.pop());back.disabled=!undo.length;});back.disabled=true;
 const templates=d.querySelector('select');
 for(const [id,name] of ActTemplates.options(system))templates.add(new Option(name,id));
 templates.onchange=()=>{
  const id=templates.value;templates.value='';
  if(!id||start)return;
  const next=ActTemplates.build(id,system);
  remember({cells,theme,props});restore(next);
  tools.querySelector('[data-tool="move"]').click();
  note.textContent='拖动摆件调整位置，点撤销恢复上一张图。';
 };
 function position(e){
  const r=canvas.getBoundingClientRect();
  return [Math.max(0,Math.min(cols-1,Math.floor((e.clientX-r.left)*cols/r.width))),Math.max(0,Math.min(rows-1,Math.floor((e.clientY-r.top)*rows/r.height)))];
 }
 function stroke(e){
  if(!start||e.pointerId!==start.id)return;
  let [x,y]=position(e),[a,b]=start.at;
  props=start.props.slice();
  if(list.some(m=>m.id===tool)){
   if(props.length>=120){note.textContent='本幕已放满 120 件摆设';return;}
   props.push(place(tool,x+.5,y+.5));draw();return;
  }
  if(tool==='move'||tool==='.'){
   const obj=locate(a+.5,b+.5);
   if(obj){
    if(tool==='.')props.splice(obj.i,1);
    else props[obj.i]=place(obj.id,obj.x+x-a,obj.y+y-b,(obj.rotation+(x===a&&y===b?90:0))%360,obj.variant??0);
    draw();return;
   }
   if(tool==='move')return;
  }
  if(['p','~','g','r','.'].includes(tool)){
   cells=PlanArt.brush(cells,start.last||start.at,[x,y],tool);
   start.last=[x,y];draw();return;
  }
  if(tool==='#'){if(Math.abs(x-a)>Math.abs(y-b))y=b;else x=a;}
  if(tool==='room'&&a===x&&b===y){
   a=Math.max(0,Math.min(cols-6,a-3));b=Math.max(0,Math.min(rows-5,b-2));x=a+5;y=b+4;
  }
  const data=start.cells.split('');
  for(let j=Math.min(b,y);j<=Math.max(b,y);j++)for(let i=Math.min(a,x);i<=Math.max(a,x);i++){
   const k=j*cols+i;
   if(tool==='room'){
    if((i===a||i===x||j===b||j===y)&&data[k]!=='+')data[k]='#';
   }else if(tool==='+'){
    if(i===x&&j===y&&data[k]==='#')data[k]=system==='dnd'?'+':'.';
   }else data[k]=tool;
  }
  cells=data.join('');draw();
 }
 canvas.onpointerdown=e=>{if(start||e.button!==0)return;canvas.setPointerCapture(e.pointerId);start={id:e.pointerId,at:position(e),cells,props,theme};stroke(e);};
 canvas.onpointermove=stroke;
 canvas.onpointerup=e=>{
  if(!start||start.id!==e.pointerId)return;
  stroke(e);
  if(cells!==start.cells||JSON.stringify(props)!==JSON.stringify(start.props))remember(start);
  start=null;override=null;refreshStyles();
 };
 canvas.onpointercancel=e=>{if(start?.id===e.pointerId){restore(start);start=null;}};
 d.querySelector('[data-save]').onclick=()=>{
  if(start)return;
  if(cells.split('+').length>81||!/[.pg]/.test(cells)){note.textContent='请留出可站立的地面，门最多 80 扇。';return;}
  done({cells,theme,props});d.close();
 };
 d.querySelector('[data-cancel]').onclick=()=>d.close();d.onclose=()=>d.remove();
 draw();d.showModal();
}
root.ActMap={edit,preview};
})(window);
