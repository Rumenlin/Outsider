const fs=require('node:fs');
const ink='#29252b',gold='#ba8c55',shine='#e3cda0';
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const path=(d,fill,stroke=ink,w=2)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
const line=(d,stroke,w=2)=>path(d,'none',stroke,w);
const oval=(x,y,a,b,fill,stroke=ink,w=2)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
const rect=(x,y,w,h,c,s=ink,t=2)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+t+'"/>';
const group=(x,y,art)=>'<g transform="translate('+x+' '+y+')">'+art+'</g>';
const gradient=(name,colors,side=false)=>'<linearGradient id="'+name+'" x2="'+(side?1:0)+'" y2="'+(side?0:1)+'">'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
const defs='<defs>'+gradient('oak',['#4b2923','#915f38','#714227','#432427'],true)+gradient('gold',['#63412b','#d1b887','#ac713c','#633d27'],true)+gradient('lid',['#50302b','#ad7848','#86522d','#402325'])+gradient('rock',['#aaa79a','#757783','#3f414e','#222834'])+gradient('cloth',['#ebc381','#a06737','#67362a'])+gradient('shade',['#333933','#57553f','#746038'])+gradient('red',['#c35e3c','#663737','#401f26'])+'</defs>';
const shadow=oval(68,105,57,12,'#0a101c77','none');
const leg=path('M-5 0H5L3 17H5V22H3V34H5V39H-5V34H-3V22H-5V17H-3Z','url(#oak)')+line('M-4 19H4M-4 35H4',gold);
const stool=group(-9,0,leg)+group(9,0,leg)+oval(0,10,17,11,'url(#oak)')+oval(0,6,17,11,'url(#red)',ink,3)+oval(0,5,13,8,'none',gold,1.5);
const cup=oval(1,4,6,3,'#1c1016a0','none')+path('M-5-5H5L3 3Q0 7-3 3Z','url(#gold)')+oval(0,-5,5,3,'#541e22',shine,1);
const art={};
art['round-table']=shadow+group(68,14,stool)+[36,98,49,85].map((x,i)=>group(x,i<2?57:77,leg)).join('')+
 oval(68,65,51,29,'url(#oak)',ink,3)+oval(68,58,52,29,'url(#lid)',ink,3)+oval(68,57,48,26,'none',gold)+
 repeat(5,i=>{const y=39+i*9,x=45*Math.sqrt(1-((y-57)/26)**2);return line('M'+(68-x)+' '+y+'h'+x*2,'#472220',1.5)})+
 path('M42 56L69 43L93 60L63 75Z','#d8bf89','#693c23')+line('M55 58l11-1 7 5 8-4M61 64l6 3m0-4-6 5','#904834')+
 group(39,50,cup)+group(94,65,cup)+group(75,40,cup)+group(24,79,stool)+group(112,79,stool);
art.chest=shadow+path('M13 53Q17 22 49 22H91Q116 22 124 48V100L99 115H13Z','url(#lid)',ink,4)+
 path('M99 60L124 48V100L99 115Z','#49272a')+rect(13,60,86,54,'url(#oak)',ink,3)+
 line('M15 75H98L123 62M15 91H98L123 78M15 105H98L123 92M18 43H95M25 32H89','#331e1f',3)+
 line('M17 78H98M17 94H98M24 35H91','#daa260',1.5)+
 [20,83].map(x=>group(x,0,path('M0 112V55Q3 28 24 23H35Q15 33 12 55V112Z','url(#gold)')+repeat(5,i=>oval(6,49+i*14,2,2,shine,ink,1)))).join('')+
 path('M12 56H98L125 44V55L99 68H12Z','#262738')+line('M14 59H98L124 47','#a6a3a0')+
 path('M42 52H70V74L56 84L42 74Z','url(#gold)',ink,3)+oval(56,64,5,5,ink)+line('M56 66V74',ink,5)+
 path('M106 73L118 68V79L106 85Z','none',gold,3);
const stone=path('M-10-4L-4-9L7-8L11-1L6 6L-6 6Z','url(#rock)')+line('M-8-4L-3-7H5','#ddd1b1',1.5);
const ring=start=>repeat(8,i=>{const a=(start+i)*Math.PI/8;return group(Math.round(68+48*Math.cos(a)),Math.round(91+22*Math.sin(a)),stone)});
const fire=path('M38 89Q24 72 46 48L44 66Q65 45 56 18Q85 39 77 59L92 36Q91 51 99 67Q106 95 75 101Z','#c9481b','#542329')+
 path('M45 86Q42 79 55 61L56 73Q71 64 67 39Q82 58 76 77L90 61Q98 81 80 94L59 98Z','#ff9724','none')+
 path('M56 88L66 69L68 80L80 65Q86 91 69 97Z','#ffec8c','none');
art.campfire=shadow+oval(68,91,51,24,'#261d20')+ring(8)+line('M32 80L99 102M30 101L97 76','#200f0a',13)+line('M32 79L99 101M30 100L97 75','#83442c',7)+fire+ring(0)+line('M51 34l-2-6M83 25l3-7M68 15V9M31 60l1-8','#ffc143',3);
art.tent=shadow+path('M10 101L50 26L92 15L126 90L83 111Z','url(#cloth)',ink,3)+
 path('M50 26L92 15Q101 57 126 90L83 111Z','url(#shade)')+
 path('M22 103L50 40L74 107Z','#35312d')+
 line('M36 96L49 57L52 93M40 101H65','#524337',3)+path('M50 27L34 85L13 98L33 54Z','#c29154','#553222')+
 line('M50 27L88 111M51 29L93 17L125 90M53 34L72 100','#c0ab80',3)+
 line('M59 27Q68 65 97 102M79 22Q90 65 115 94','#aa9858',2)+
 path('M44 36L52 28L92 17L88 25L51 37Z','#794335')+
 line('M50 22L8 104M93 12L131 97M93 15L120 76','#dabb82',1.5)+
 line('M6 100V111M129 92V104M50 29V17M92 19V8','#39261b',5)+line('M49 24V18M91 16V9',gold)+
 path('M50 17V4L72 10L51 15Z','#a33f2a')+oval(54,104,9,4,'#a57139','#493123');
const candle=rect(-4,-18,8,18,'#e5c98a')+path('M0-18Q-8-21 1-33Q8-20 0-18Z','#ffac2f','#ffdc70',1);
art.altar=shadow+path('M14 102L34 88H102L122 102V115H14Z','url(#rock)',ink,3)+rect(26,58,84,45,'url(#rock)')+
 rect(38,63,60,33,'#333440')+path('M5 46L25 28H111L131 46V64H5Z','url(#rock)',ink,3)+
 line('M7 47H130M14 103H122','#cbc0a5',3)+
 path('M44 35H92V100L68 114L44 100Z','url(#red)')+
 line('M49 36V96L68 107L87 96V36M68 50L80 74L68 93L56 74ZM68 55V90M54 74H82',gold)+
 oval(68,74,5,5,'#f6dc96','#683824')+group(25,43,candle)+group(110,43,candle);
for(const [id,body] of Object.entries(art)){
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 136 128" shape-rendering="geometricPrecision"><metadata>Original Outsider sprite-oriented '+id+'</metadata>'+defs+body+'</svg>';
 fs.writeFileSync('assets/modules/kit/'+id+'.svg',svg);
 fs.writeFileSync('assets/modules/pixel/'+id+'.svg',require('./pixel-svg.cjs').pixelSvg(svg,136));
}
