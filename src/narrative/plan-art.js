(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./stage-modules'));
 else root.PlanArt=factory(root.STAGE_MODULES);
})(typeof window==='undefined'?globalThis:window,modules=>{
'use strict';
const cols=18,rows=12;
const entries={'tower-window':1.15,'tower-banner':1.12,'tower-torch':.63,'tower-cap':1,'tower-carpet':4.6,
 'kit-round-table':2.2,'kit-barrels':1.25,'kit-wood-crates':1.45,'kit-fountain':2.35,'kit-stairs':1.8,
 'kit-stone-pillar':1.25,'kit-altar':2,'kit-chest':1.22,'kit-brazier':1.1,'kit-statue':1.6,
 'kit-campfire':1.35,'kit-pine-tree':2.65,'kit-boulder':1.45,'kit-tent':2.5,'kit-bedroll':1.4,
 'kit-writing-desk':2,'kit-armchair':1.25,'kit-bookshelf':2,'kit-gaslamp':1.2};
function library(system){
 return Object.entries(entries).map(([id,w])=>{
  const m=modules.find(v=>v.id===id);
  return {...m,w,h:w*m.height/m.width};
 }).filter(m=>m.system==='通用'||m.system===system);
}
function elements(props=[],system){
 if(!Array.isArray(props)||props.length>120)throw Error('每幕最多摆放 120 件物品');
 const list=library(system);
 return props.map((item,i)=>{
  if(!item||typeof item!=='object')throw Error('地图摆件无效');
  const {id,x,y,rotation=0}=item;
  const m=list.find(v=>v.id===id);
  if(!m||!Number.isFinite(x)||!Number.isFinite(y)||![0,90,180,270].includes(rotation))throw Error('地图摆件无效');
  const [w,h]=rotation%180?[m.h,m.w]:[m.w,m.h];
  if(x<w/2||y<h/2||x>cols-w/2||y>rows-h/2)throw Error('摆件超出地图');
  const variant=item.variant??0;
  if(!Number.isInteger(variant)||variant<0||variant>=(m.variants?.length||1))throw Error('摆件外观无效');
  return {id:'decor_'+i,...(m.variants?{variant}:{}),module:id,label:m.name,visible:true,kind:'prop',x:x*100/cols,y:y*100/rows,width:m.w*100/cols,height:m.h*100/rows,rotation};
 });
}
const cache=new Map();
function image(src,refresh){
 let img=cache.get(src);
 if(!img){img=new Image();cache.set(src,img);img.src=src;}
 if(!img.complete){img.addEventListener('load',refresh,{once:true});return null;}
 return img.naturalWidth?img:null;
}
const symbols={'#':'wall','+':'door','~':'water',g:'grass',p:'trail',r:'cliff'};
function terrainFor(cells){
 const terrain={};
 for(let i=0;i<cells.length;i++)if(symbols[cells[i]])terrain[i%cols+','+Math.floor(i/cols)]=symbols[cells[i]];
 return terrain;
}
// Fill the gap between pointer events. Keep diagonal strokes linked on the rules grid.
function brush(cells,from,to,mark){
 const data=cells.split('');
 let [x,y]=from;
 const [a,b]=to,dx=Math.abs(x-a),dy=Math.abs(y-b);
 let u=1,v=1;
 while(true){
  const k=x+y*cols;
  if(mark==='.'||!['#','+'].includes(data[k]))data[k]=mark;
  if(x===a&&y===b)break;
  if(u*dy<=v*dx){x+=Math.sign(a-x);u+=2;}else{y+=Math.sign(b-y);v+=2;}
 }
 return data.join('');
}
const layers=new WeakMap();
function paintTerrain(ctx,terrain,type,texture){
 // Two display pixels per texture pixel. Blur only the mask, leaving the pixel art crisp.
 let cache=layers.get(ctx);
 if(!cache){cache={};layers.set(ctx,cache);}
 const coords=Object.keys(terrain).filter(k=>terrain[k]===type);
 const key=coords.join(';');
 if(cache[type]?.key!==key){
  const make=(pad=0)=>{const c=document.createElement('canvas');c.width=450+pad*2;c.height=300+pad*2;return c.getContext('2d',{willReadFrequently:true});};
  const pad=26,cells=make(pad),layer=make();
  for(const k of coords){
   const [x,y]=k.split(',').map(Number);
   cells.fillRect(x*25+(x===0?0:pad),y*25+(y===0?0:pad),
    25+(x===0||x===cols-1?pad:0),25+(y===0||y===rows-1?pad:0));
  }
  layer.filter=type==='cliff'?'blur(5px)':'blur(9px)';layer.drawImage(cells.canvas,-pad,-pad);layer.filter='none';
  const mask=layer.getImageData(0,0,450,300);
  for(let y=0;y<300;y++)for(let x=0;x<450;x++){
   const i=(y*450+x)*4,noise=((x*173+y*431+x*y*37)%101)/101;
   const fade=Math.sin(x*.24+y*.11)*14+Math.cos(y*.29-x*.08)*16+noise*39;
   const v=mask.data[i+3]+fade;
   const edge=type==='trail'?123:113;
   mask.data[i+3]=Math.min(255,Math.max(0,(v-edge+24)*5));
   if(mask.data[i+3]&&v<edge+37){
    const color=type==='water'?(v<edge+8?[126,108,72]:[64,112,106]):[27,28,32];
    mask.data.set(color,i);
   }
  }
  layer.putImageData(mask,0,0);
  layer.globalCompositeOperation='source-in';layer.drawImage(texture,0,0);
  if(type==='water'||type==='cliff'){
   const pixels=layer.getImageData(0,0,450,300);
   for(let i=0;i<pixels.data.length;i+=4)if(mask.data[i]){
    for(let j=0;j<3;j++)pixels.data[i+j]=(pixels.data[i+j]+2*mask.data[i+j])/3;
   }
   layer.putImageData(pixels,0,0);
  }
  cache[type]={key,canvas:layer.canvas};
 }
 ctx.drawImage(cache[type].canvas,0,0,ctx.canvas.width,ctx.canvas.height);
}
function floor(canvas,terrain,theme,refresh){
 const c=canvas.getContext('2d'),w=canvas.width/cols,h=canvas.height/rows;
 c.imageSmoothingEnabled=false;
 const tex=k=>image('assets/style/fantasy/'+k+'.png',refresh);
 const bg=tex(theme==='wild'?'brush-grass':theme==='forest'?'forest-ground':theme==='cave'?'native-mine-floor':theme==='stone'?'native-crypt-floor':'stone-floor-continuous'),brick=tex('stone-wall'),cap=tex('tower-cap');
 c.fillStyle='#34363c';c.fillRect(0,0,canvas.width,canvas.height);
 if(bg)c.drawImage(bg,0,0,canvas.width,canvas.height);
 if(theme==='wood'){
  let seed=230;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let y=0;y<rows*4;y++){
   for(let x=-rand()*w*3;x<canvas.width;){
    const len=Math.ceil((2+rand()*2)*w),top=y*h/4;
    c.fillStyle='hsla('+(24+rand()*9)+',38%,'+(22+rand()*11)+'%,.87)';c.fillRect(x,top,len,h/4);
    c.fillStyle='#160f0c88';c.fillRect(x,top,len,1);c.fillRect(x,top,2,h/4);
    for(let j=0;j<12;j++){c.fillStyle=j%2?'#e1b16820':'#25140b30';c.fillRect(x+rand()*len*.7,top+rand()*h/4,rand()*len*.27,1);}
    x+=len;
   }
  }
 }
 const tile=(x,y)=>terrain[x+','+y],link=(x,y)=>['wall','door','openDoor'].includes(tile(x,y));
 for(const [type,name] of [['grass','grass'],['trail','trail'],['water','river'],['cliff','cliff']]){
  if(!Object.values(terrain).includes(type))continue;
  const texture=tex('brush-'+name);
  if(texture)paintTerrain(c,terrain,type,texture);
 }
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(tile(x,y)==='wall'){
  c.fillStyle='#10142480';c.fillRect(x*w-2,y*h+5,w+5,h+4);
 }
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(tile(x,y)==='wall'){
  const horiz=link(x-1,y)||link(x+1,y),vert=link(x,y-1)||link(x,y+1);
  c.save();c.translate((x+.5)*w,(y+.5)*h);
  if(vert&&!horiz)c.rotate(Math.PI/2);
  if(horiz&&vert&&cap)c.drawImage(cap,-w/2,-h/2,w,h);
  else if(brick)c.drawImage(brick,((x+y*3)%6)*64,0,64,64,-w/2,-h/2,w,h);
  c.restore();
 }
}
return {floor,image,library,elements,cols,rows,terrainFor,brush};
});
