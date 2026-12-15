const fs=require('node:fs'),path=require('node:path'),{Resvg}=require('@resvg/resvg-js');
const N=require('../server/narrative-scenarios'),R=require('../src/narrative/stage-routing'),D=require('../src/narrative/stage-doors'),M=require('../src/narrative/stage-model');
const root=path.resolve(__dirname,'..'),out=path.join(root,'assets/maps/short-previews');
fs.mkdirSync(out,{recursive:true});
const palette={stone:'#415c4c',wood:'#67533c',forest:'#3e5538',cave:'#393538',tile:'#697367'};
const tiles={wall:'#829082',water:'#36797a',brush:'#416a3b',rubble:'#888574'};
const art=new Map();
function sprite(src){
 if(!art.has(src))art.set(src,'data:image/png;base64,'+new Resvg(fs.readFileSync(path.join(root,src)),{fitTo:{mode:'width',value:256}}).render().asPng().toString('base64'));
 return art.get(src);
}
for(const adventure of require('../tests/fixtures/legacy.cjs').catalog.filter(v=>/^short-[5-8]$/.test(v.id))){
 for(const [i,scene] of adventure.scenes.entries()){
  const s=N.stageFor(adventure,i),grid=R.grid(s),unit=48,w=unit*grid.cols,h=unit*grid.rows;
  let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">';
  const texture=({forest:'forest-ground',cave:'native-mine-floor',tile:'stone-floor-continuous',stone:'native-crypt-floor'})[s.theme];
  if(texture)svg+='<image width="'+w+'" height="'+h+'" href="data:image/png;base64,'+fs.readFileSync(path.join(root,'assets/style/fantasy',texture+'.png')).toString('base64')+'"/>';
  const cells=R.effectiveTiles(s);
  for(let y=0;y<grid.rows;y++)for(let x=0;x<grid.cols;x++){
   const type=cells[x+','+y],fill=tiles[type]||palette[s.theme];
   svg+='<g transform="translate('+x*unit+' '+y*unit+')"><rect width="48" height="48" fill-opacity="'+(texture&&!tiles[type]?.length ? .24 : 1)+'" fill="'+fill+'" stroke="#c4c2ab" stroke-opacity=".15"/>';
   if(type==='wall')svg+='<path d="M0 0h48M0 16h48M0 32h48M24 0v16M12 16v16M24 32v16" stroke="#354635" stroke-width="2"/>';
   if(type==='water')svg+='<path d="M5 11h18M25 34h14" stroke="#81b5ac"/>';
   if(s.theme==='wood'&&!type)svg+='<path d="M0 16h48M0 32h48M16 0v16M32 16v16M21 32v16" stroke="#403328"/>';
   svg+='</g>';
  }
  for(const e of s.elements.filter(e=>e.visible&&e.module).sort((a,b)=>a.y-b.y)){
   const src=M.modules.find(m=>m.id===e.module).src;
   svg+='<image x="'+(e.x-e.width/2)*w/100+'" y="'+(e.y-e.height/2)*h/100+'" width="'+e.width*w/100+'" height="'+e.height*h/100+'" href="'+sprite(src)+'"/>';
  }
  for(const d of D.view(s,false)){
   const p=D.position(s,d);
   svg+='<g transform="translate('+p.x*w/100+' '+p.y*h/100+') rotate('+D.rotation(d)+')">'+D.art(d).replace('<svg ','<svg x="-24" y="-24" width="48" height="48" ')+'</g>';
  }
  fs.writeFileSync(path.join(out,scene.id+'.png'),new Resvg(svg+'</svg>').render().asPng());
 }
}
