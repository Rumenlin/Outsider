const fs=require('fs'),{PNG}=require('pngjs');
const dir='assets/style/fantasy/source-private/';
const preview=new PNG({width:268,height:128});
for(const open of [false,true]){
 const im=new PNG({width:128,height:128});let seed=137;
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 function box(x,y,w,h,c){
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)im.data.writeUInt32BE(parseInt(c+'ff',16),(j*128+i)*4);
 }
 function plank(x,y,w,h,vertical=false,shade=1){
  const draw=(a,b,u,v,c)=>vertical?box(x+b,y+a,v,u,c):box(x+a,y+b,u,v,c);
  const [l,d]=vertical?[h,w]:[w,h];
  draw(0,0,l,d,'251813');
  for(let b=1;b<d-1;b++){
   for(let a=1;a<l-1;){
    const size=Math.min(l-1-a,2+Math.floor(rnd()*21)),k=shade*(b===1?1.47:b===d-2?.54:.64+rnd()*.53);
    draw(a,b,size,1,[133,84,49].map(v=>Math.floor(v*k).toString(16).padStart(2,'0')).join(''));a+=size;
   }
  }
 }
 function iron(x,y,w,h){
  box(x,y,w,h,'211d1e');box(x+1,y+1,w-2,h-2,'585451');box(x+1,y+1,w-2,1,'b59e77');
  box(x+1,y+h-2,w-2,1,'373331');
  for(const i of [x+3,x+w-6]){box(i,y+3,3,3,'262123');box(i,y+3,2,2,'d1b486')}
 }
 box(7,8,114,114,'130f11');
 plank(8,8,112,12);plank(8,108,112,12,false,.8);
 for(const x of [8,108])plank(x,19,12,90,true);
 if(!open){
  for(let i=0;i<8;i++)plank(20+11*i,20,11,88,true,.84+rnd()*.32);
  for(const y of [34,85])plank(21,y,86,10,false,1.13);

  for(let i=0;i<39;i++){box(24+i*2,83-i,8,2,'704023');box(24+i*2,83-i,3,1,'bc8954')}
  for(const x of [27,80])iron(x,18,21,14);
  iron(51,85,26,12);
  for(let a=0;a<180;a++){const x=63+Math.round(Math.cos(a)*7),y=98+Math.round(Math.sin(a)*6);box(x,y,3,3,y<97?'e1bb75':'9d713d')}
 }else{
  for(let j=0;j<8;j++)for(let i=0;i<5;i++){
   const x=20+i*18,y=20+j*11;
   box(x,y,16,10,['3e342c','55463b','392e29'][Math.floor(rnd()*3)]);
   box(x,y,16,1,'81705a');
  }
  for(let i=0;i<13;i++)box(20+i,21+i,88-i*2,86-i*2,['49392c','3b3028','2a2321','171618'][Math.min(3,Math.floor(i/3))]);
  box(33,33,62,62,'090a0e');
  for(const x of [37,82])plank(x,36,9,70,true,.67);
  for(let i=0;i<5;i++)plank(38,41+i*13,52,7,false,.28+i*.23);
  for(const x of [35,79])iron(x,98,15,12);
  plank(15,9,98,18,false,.85);iron(26,17,23,10);iron(79,17,23,10);
 }
 for(const x of [7,105])for(const y of [9,109])iron(x,y,16,10);
 fs.writeFileSync(dir+'wood-trapdoor-'+(open?'open':'closed')+'.local.png',PNG.sync.write(im));
 PNG.bitblt(im,preview,0,0,128,128,open?140:0,0);
}
fs.writeFileSync('work/house-hatches.png',PNG.sync.write(preview));
