// Original, deterministic variations for the tabletop prop library.
const fs=require('node:fs'),{pixelSvg}=require('./pixel-svg.cjs');
const ink='#21202a';
const path=(d,c,s=ink,w=2)=>'<path d="'+d+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'"/>';
const line=(d,c,w=2)=>path(d,'none',c,w);
const oval=(x,y,w,h,c,s=ink)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+c+'" stroke="'+s+'" stroke-width="2"/>';
const rect=(x,y,w,h,c,s=ink)=>path('M'+x+' '+y+'h'+w+'v'+h+'h-'+w+'Z',c,s);
const group=(x,y,scale,art)=>'<g transform="translate('+x+' '+y+') scale('+scale+')">'+art+'</g>';
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
function pine(v){
 let seed=781+92*v;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const shades=[['#14282b','#1c3b36','#275340','#44724b','#739057'],['#142627','#213833','#355140','#5b7547','#9b9f60'],['#172733','#1d393e','#2b514e','#467168','#769384']][v];
 const top=[4,18,9][v],lean=[-3,11,-8][v],width=[41,53,36][v];
 let art=oval(68,114,38,8,'#10171677','none')+path('M57 118L63 94L68 28L73 100L81 119L69 115Z','#543826')+line('M63 114L67 90','#a17342',3);
 for(let j=5;j>=0;j--){
  const y=top+j*(97-top)/6,cx=68+lean*(1-j/6),r=width*(.29+j*.142);
  const length=(97-top)/6+10;
  for(const sign of [1,-1]){
   let x=cx+sign*r*(.84+random()*.25);
   art+=path('M'+cx+' '+y+'L'+x+' '+(y+length)+'l'+(-sign*r*.45)+' -4 -2 7 -8 -4L'+cx+' '+(y+length+6)+'Z',shades[1],'#132c28',1);
  }
  for(let k=0;k<13;k++){
   const t=(k-6)/6,x=cx+t*r*(.73+random()*.31),end=y+length-3+random()*9-Math.abs(t)*4;
   const shade=(t<0?2:1)+(random()>.42?1:0);
   const base=cx+t*r*.25;
   art+=path('M'+base+' '+(y+3)+'L'+(x-6)+' '+(end-4)+'l4 -1 -1 6 5 -5 6 2Z',shades[shade],'none');
   art+=line('M'+((base+x)/2)+' '+((y+end)/2)+'l'+(t*6)+' 5 -2 -1 2 4',shades[shade+1],1.7);
  }
 }
 return art;
}
function rock(v){
 const colors=[['#343338','#59575a','#777570','#a5a092'],['#2d3139','#51535a','#686c70','#94979a'],['#393436','#594f49','#847366','#a4967d']][v];
 const piece=path('M4 70L15 33L43 12L80 17L101 49L96 77L68 93L24 88Z',colors[1],ink,3)+
 path('M4 70L34 43L61 48L69 90L23 87Z',colors[2],'none')+
 path('M16 33L43 13L80 18L62 46L33 43Z',colors[3],'none')+
 path('M61 48L80 19L100 49L80 67L69 90Z',colors[1],'none')+
 path('M69 90L80 66L100 49L95 76Z',colors[0],'none')+
 line('M11 67L33 44L56 47M23 33L44 16L65 19','#c5bd9f',2)+
 line('M64 19L55 28L59 35L46 48L45 59L37 68M55 28L45 25','#443f3c')+
 repeat(28,i=>rect(22+(i*29)%59,33+(i*17)%42,2+i%4,2,i%2?'#d7caa346':'#161a273d','none'));
 const moss=repeat(26,i=>oval(18+i*17%35,28+i*13%14,3+i%4,2,['#616435','#485134','#898047'][i%3],'none'));
 return oval(68,106,58,12,'#13171a80','none')+[
  group(7,9,1.1,piece+moss)+group(89,82,.38,piece),
  group(42,20,.87,piece)+group(0,45,.78,piece)+group(68,74,.43,piece),
  group(7,22,.88,piece)+group(63,45,.68,piece+moss)
 ][v];
}
function crates(v){
 const box=path('M2 18L49 1L90 15V74L47 92L2 76Z','#5f3822',ink,3)+
 path('M2 18L47 32L90 15L49 1Z','#b37a43')+path('M2 18L47 32V92L2 76Z','#89502b')+
 repeat(3,i=>line('M'+(12+i*11)+' '+(23+i*3)+'v54M'+(58+i*10)+' '+(29-i*4)+'v53M'+(12+i*11)+' '+(16-i*4)+'l41 14','#482b21',2))+
 line('M6 24L42 36V86L6 73ZM52 35L86 21V71L52 85Z','#bc874b',5)+
 line('M6 72L42 37M53 36L86 70','#402420',9)+line('M6 72L42 37M53 36L86 70','#b27b43',6)+
 line('M5 21L46 34L88 17M6 69L42 34','#e2ad67',2)+
 repeat(4,i=>rect([4,39,4,39][i],[22,34,70,82][i],4,4,'#343138','none'));
 return oval(67,109,61,12,'#15131c77','none')+[group(15,5,1.2,box),group(52,13,.88,box)+group(3,46,.8,box),group(49,37,.85,box)+group(6,55,.7,box)+group(29,4,.72,box)][v];
}
function pillar(v){
 const slab=path('M-38 0L-21-9H22L38 0V11L21 18H-21L-38 11Z','#414554')+
 path('M-38 0L-21-9H22L38 0L21 8H-21Z','#82838a')+line('M-36 1L-20 8H20','#bfb79f',2);
 let art=oval(68,114,47,10,'#10141c88','none')+group(68,101,1.1,slab)+group(68,94,.89,slab);
 const top=[20,47,24][v];
 art+=rect(42,top,52,101-top,'#424658')+rect(44,top,33,99-top,'#83858b','none')+
 repeat(5,i=>line('M'+(47+i*10)+' '+top+'V98',i<3?'#565c6a':'#303448',4)+line('M'+(45+i*10)+' '+top+'V97',i<3?'#c3bca6':'#757783',2));
 if(v===1)return art+path('M41 62V24L53 40L64 34L74 51L95 39V62Z','#656875')+path('M41 24L58 27L69 19L87 28L95 39L74 51L64 34L53 40Z','#a49e91')+line('M74 49L63 64L68 73L58 82','#252838',3);
 art+=group(68,top,.88,slab)+group(68,top-10,1.05,slab);
 if(v===2)art+=path('M44 26H81V74L63 94L44 74Z','#243761')+line('M48 30V72L63 88L77 72V30M63 36L72 53L63 72L54 53ZM63 41V67','#d1a05c',2);
 return art;
}
for(const [name,draw] of Object.entries({'pine-tree':pine,boulder:rock,'wood-crates':crates,'stone-pillar':pillar})){
 for(let i=0;i<3;i++){
  const id=name+(i?'-'+(i+1):'');
  const src='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 136 128"><metadata>Original Outsider pixel artwork '+id+'</metadata>'+draw(i)+'</svg>';
  fs.writeFileSync('assets/modules/kit/'+id+'.svg',src);
  fs.writeFileSync('assets/modules/pixel/'+id+'.svg',pixelSvg(src,136));
 }
}
