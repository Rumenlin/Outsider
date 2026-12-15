// Decorative layers only. Terrain, doors and editable props stay in the stage model.
const rect=(x,y,w,h,fill,alpha=1)=>'<rect x="'+Math.round(x)+'" y="'+Math.round(y)+'" width="'+w+'" height="'+h+'" fill="'+fill+'" opacity="'+alpha+'"/>';
function trail(rng){
 const out=['<rect width="1024" height="683" fill="#3c5141"/>',rect(0,0,1024,683,'#22422f',.52)];
 const center=x=>330+38*Math.sin(x/147-.3)+9*Math.cos(x/54);
 for(let x=0;x<1024;x+=4){
  const y=center(x),r=62+6*Math.sin(x/42)+4*Math.cos(x/18);
  for(let i=-22;i<=22;i++){
   const d=i*4,v=Math.abs(d),wheel=Math.abs(v-20-Math.sin(x/37)*3);
   if(v>r+rng()*24)continue;
   const color=v>r-6?['#595736','#70633a','#454928']:wheel<5?['#60452d','#74583b','#896844']:['#9e8053','#a18254','#95744c','#90714b'];
   out.push(rect(x,y+d,5,5,color[Math.floor(rng()*color.length)],v>r?.55:.88));
  }
 }
 for(let i=0;i<1050;i++){
  const x=rng()*1024,y=center(x)+(rng()-.5)*168,w=2+Math.floor(rng()*6);
  out.push(rect(x,y,w,2,rng()>.52?'#f7cb83':'#463526',.38));
  if(i%5===0)out.push(rect(x,y+2,w+1,3,'#423628',.53));
 }
 for(let i=0;i<255;i++){
  const x=rng()*1024,y=center(x)+(i%2?1:-1)*(70+rng()*175);
  for(let j=0;j<8;j++){
   const u=x+rng()*24,v=y+rng()*12;
   out.push(rect(u,v,6,5,'#1b3121',.86),rect(u,v-2,4,4,j%3?'#5d7435':'#9e9549',.77));
  }
 }
 return out.join('');
}
function floor(scene,stage,rng){
 if(scene.theme==='forest')return '';
 const out=[],mine=scene.layout.startsWith('native-mine'),crypt=scene.id.includes('crypt');
 const wall=(x,y)=>stage.terrain[x+','+y]==='wall';
 for(let y=0;y<21;y++)for(let x=0;x<32;x++){
  if(stage.terrain[x+','+y])continue;
  const u=x*32,v=y*32;
  if(mine)out.push(rect(u,v,32,32,'#6d4c31',.39));
  for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
   if(!wall(x+dx,y+dy))continue;
   for(let i=0;i<4;i++){
    const n=4+i*4;
    out.push(rect(u+(dx>0?32-n:0),v+(dy>0?32-n:0),dx?n:32,dy?n:32,'#06131d',.19));
   }
   for(let j=0;j<13;j++){
    const a=dx?u+(dx>0?26:0)-dx*rng()*10:u+rng()*27,b=dy?v+(dy>0?26:0)-dy*rng()*10:v+rng()*27;
    out.push(rect(a,b,3+j%4,2+j%3,mine?'#ad8661':crypt?'#55907c':'#ac9265',.38));
   }
  }
 }
 if(mine){
  // Flat, disused rails follow a single walkable corridor on each map.
  const [left,right,row]=scene.layout.endsWith('entry')?[2,17,6]:[4,27,5];
  for(let x=left;x<right;x++){
   if(stage.terrain[x+','+row])continue;
   const y=row*32;
   for(const d of [3,19])out.push(rect(x*32+d,y+2,6,28,'#33261c'),rect(x*32+d,y+2,4,26,'#805534'));
   for(const d of [7,23])out.push(rect(x*32,y+d,32,4,'#281f1c'),rect(x*32,y+d,32,2,'#b39b7a'));
  }
 }else if(crypt){
  const sites=scene.layout==='panopticon'?[[512,336,112],[171,336,76],[850,336,76]]:[[256,326,107],[736,160,70],[736,500,70]];
  for(const [x,y,r] of sites){
   out.push('<g transform="translate('+x+' '+y+')" opacity=".57">');
   for(const d of [r,r-6,r-23])out.push('<circle r="'+d+'" fill="none" stroke="#b0a578" stroke-width="2"/>');
   for(let i=0;i<16;i++)out.push('<g transform="rotate('+i*22.5+')"><path d="M-4 '+(r-15)+'l4 -6 4 6-4 6Z" fill="#bba57d"/><path d="M0 -5 L-7 -18 0 -'+(i%4?32:r-26)+' 7 -18Z" fill="#76aa9f" stroke="#223938"/></g>');
   out.push('</g>');
  }
 }else{
  out.push(rect(444,48,136,576,'#482434',.84));
  for(const x of [448,568]){
   out.push(rect(x,48,6,576,'#c69a56',.65));
   for(let y=56;y<620;y+=16)out.push(rect(x-2,y,10,6,'#e2bc72',.68));
  }
 }
 return out.join('');
}
function rock(stage){
 const out=[];
 let seed=9863;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(const [key,type] of Object.entries(stage.terrain)){
  if(type!=='wall')continue;
  const [x,y]=key.split(',').map(Number),u=x*32,v=y*32;
  const rim=[[0,1],[0,-1],[1,0],[-1,0]].some(([a,b])=>stage.terrain[(x+a)+','+(y+b)]!=='wall');
  out.push(rect(u,v,32,32,rim?'#26212a':'#1d1b23'));
  for(let j=0;j<(rim?7:10);j++){
   const a=u+Math.floor(rand()*(rim?18:30)),b=v+Math.floor(rand()*(rim?18:30)),w=7+Math.floor(rand()*(rim?8:16));
   out.push('<path d="M'+a+' '+(b+5)+'l4 -5h'+(w-5)+'l2 8-5 5h-'+(w-4)+'Z" fill="'+(rim?['#4f4241','#674f45','#483c3d']:['#22232b','#29262e','#1e1d26'])[j%3]+'"/>');
   out.push(rect(a+4,b,w-5,2,rim?'#987660':'#302b34'));
   if(rim&&rand()<.055)out.push(rect(a+4,b+4,5,5,'#b77b36'),rect(a+5,b+3,3,3,'#ffd87e'));
  }
 }
 return out.join('');
}
module.exports={trail,floor,rock};
