// Derive paintable terrain from the approved forest floor. See assets/style/fantasy/README.md.
const fs=require('node:fs'),{PNG}=require('pngjs');
const dir='assets/style/fantasy/',src=PNG.sync.read(fs.readFileSync(dir+'forest-ground.png'));
const width=450,height=300;
let seed=1271;
function rand(){seed=seed*16807%2147483647;return seed/2147483647;}
const clamp=n=>Math.max(0,Math.min(255,Math.round(n)));
for(const kind of ['grass','trail','river','cliff']){
 const dst=new PNG({width,height});
 const stones=[];
 for(let y=-15;y<height+20;y+=13)for(let x=-15;x<width+30;x+=19)stones.push([x+rand()*16,y+rand()*10,rand()*23]);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const sx=Math.floor(x*src.width/width),sy=Math.floor(y*src.height/height);
  const read=(x,y)=>src.data.subarray((x+y*src.width)*4,(x+y*src.width)*4+3);
  let color=read(sx,sy);
  if(kind==='grass'){
   const offset=y+Math.sin(x*.09)*3+rand()*4;
   if(offset>102&&offset<196)color=read((sx+543)%src.width,Math.floor((offset-85)*3));
   color=[color[0]*.89,color[1]*1.1,color[2]*.94];
  }else if(kind==='trail'){
   const xx=(sx+Math.floor(y/13)*329)%src.width;
   const cy=src.height*(.50+.035*Math.sin(xx/src.width*6.28));
   color=read(xx,Math.floor(cy+(y%13-6)*3+rand()*4));
   const v=rand()>.985?42:0;color=[color[0]+v+7,color[1]+v+4,color[2]+v];
  }else if(kind==='river'){
   const wave=Math.sin(y*.85+Math.sin(x*.06)*2)+Math.cos(x*.085+y*.36);
   const v=wave*5+rand()*9+(wave>1.7&&rand()>.42?35:0);
   color=[20+v,64+v,74+v];
  }else{
   let first=Infinity,second=Infinity,hit;
   for(const p of stones){
    const dx=x-p[0],dy=(y-p[1])*1.25;
    if(Math.abs(dx)>32||Math.abs(dy)>32)continue;
    const d=Math.max(Math.abs(dx),Math.abs(dy),.68*(Math.abs(dx)+Math.abs(dy)));
    if(d<first){second=first;first=d;hit=p;}else if(d<second)second=d;
   }
   const edge=second-first;
   const v= edge<1?27:69+hit[2]+(edge<4?(y<hit[1]?37:-26):0)+(hit[1]-y)*1.5+rand()*14;
   color=[v*.97,v,v*1.06];
  }
  const i=(y*width+x)*4;dst.data.set([...color.map(clamp),255],i);
 }
 fs.writeFileSync(dir+'brush-'+kind+'.png',PNG.sync.write(dst));
}
