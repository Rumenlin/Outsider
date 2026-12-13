module.exports=function draw(color,type,index){
const dark='#070b10',bone='#cfc3a4',blood='#7d2027',edge='#667874',gold='#a8843f',skin='url(#skin)',iron='url(#iron)',glow=['#f45235','#8effe4','#ff8652','#ffbf54','#ff512e','#eb80ff','#ffba65'][index%7];
const mix=(hex,to,t)=>{const h=String(hex||'555555').replace('#','').padEnd(6,'5');const A=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)||0);const B=[0,2,4].map(i=>parseInt(to.slice(i,i+2),16));return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const p=(d,c=skin,s='none',w=1)=>`<path d="${d}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`;
const l=(d,c,w=1)=>p(d,'none',c,w);
const g=(a,t)=>`<g transform="${t}">${a}</g>`;
const mirror=a=>g(a,'translate(144 0) scale(-1 1)'),both=a=>a+mirror(a);
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const oval=(x,y,a,b,c)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"/>`;
const eye=both(p('M49 46L69 51 62 56 53 54Z',dark)+p('M51 48L66 52 60 54Z',glow)+l('M55 50L62 52','#fff6c4',1.4));
const teeth=(x,y,n,step,depth)=>rep(n,i=>p(`M${x+i*step} ${y+Math.sin(i)*1.4}l${step*.35} ${depth*(i%3?.55:1)} ${step*.6} ${-depth*(i%3?.55:1)}Z`,i%2?bone:'#a8977e'));
const jaw=p('M49 63L65 68 86 62 97 57 91 82 75 94 56 82Z',dark)+p('M54 71L68 74 90 65 80 86Z','#691c28')+g(teeth(50,64,9,5,14),'rotate(-7 70 65)')+teeth(61,83,6,4,-9)+p('M50 68L61 82 77 88 92 75 84 91 69 97 56 87Z',skin);
const head=p('M39 20L53 30 71 20 95 29 110 15 101 45 96 61 85 69 72 66 56 72 44 55Z',skin,dark,2)+p('M40 23L59 37 72 24 66 43 71 51 49 42Z','#'+color)+p('M72 24L99 30 85 39 72 60Z','#1c2226')+both(p('M38 36L69 49 55 46 47 59Z',dark)+p('M42 55L63 60 50 66Z',iron))+eye+p('M70 52L77 63 65 61Z',dark)+jaw;
const torso=both(p('M72 46L45 34 29 49 39 83 53 95 45 117 24 138 61 134 72 113Z',skin,dark,2)+p('M35 50L61 60 69 84 47 75Z','#'+color)+p('M42 77L64 87 71 115 51 103Z','#131922')+l('M30 137L45 124 51 113M38 134L55 123',edge,2))+p('M55 96L84 92 96 120 81 116 76 139 65 124 56 130Z',dark);
const claw=p('M44 40L24 41 8 72 17 67 10 98 18 117 23 99 33 85 31 68 44 63Z',skin,dark,2)+p('M24 42L11 68 25 59 30 78 39 47Z','#'+color)+p('M11 93L20 83 33 87 39 101 34 98 27 103 20 120Z',iron)+rep(4,i=>p(`M${12+i*6} ${95+i*2}q-5 18 ${6+i} ${31-i*2}q-5 -13 1 -26Z`,bone,dark,.8))+l('M10 86L16 72 20 70M19 91L26 87',bone,1.6);
const hood=p('M21 74L42 42 53 18 77 3 95 19 101 45 126 78 105 70 128 119 113 113 121 142 78 134 63 144 22 136 34 96 11 122Z',skin,dark,2)+p('M76 5L48 42 34 75 55 57 70 79 85 58 103 66 94 32Z',dark)+p('M43 46L57 20 76 5 65 31 48 58 60 68Z','#'+color)+p('M76 7L96 24 103 59 89 38Z',iron)+both(p('M38 66L64 83 48 119 54 92 26 127Z',dark)+l('M28 65L56 78 71 103',gold,2))+eye+p('M60 109L72 92 84 109 72 125Z',gold)+p('M65 109L72 101 78 109 72 118Z',dark);
const skull=p('M47 38L54 25 72 20 91 28 98 43 89 61 82 64 79 77 62 75 57 63 46 57Z',iron,dark,2)+p('M48 39L55 28 73 22 64 39 72 49Z',bone)+both(p('M50 43L68 49 63 59 53 57Z',dark))+eye+p('M71 54L76 64 66 63Z',dark)+teeth(58,66,7,4,10);
let a='';
if(type==='bear'){
 a=torso+claw+mirror(claw)+both(oval(42,28,15,16,skin))+oval(72,59,40,39,skin)+eye+oval(72,68,22,19,iron)+oval(72,60,14,8,dark)+g(jaw,'translate(-7 5) scale(1.1)');
}else if(type==='croc'){
 a=both(p('M65 120L23 133 37 112 9 103 28 90 10 80 41 55 15 30 44 39 72 12Z',skin))+p('M35 53L71 9 110 56 86 133 57 133Z',skin,dark,2)+eye+both(p('M38 62L55 120 61 95Z',dark))+oval(72,120,15,7,dark)+both(l('M42 65L55 113',bone,3));
}else if(type==='rat'){
 a=l('M93 113Q146 90 119 51T108 8',color===''?bone:'#b27c70',6)+ellRat();
 function ellRat(){return both(oval(38,48,21,26,skin)+oval(38,46,13,16,'#583039')+p('M69 37L29 59 41 96 18 131 66 119Z',skin)+l('M65 84L9 82M64 88L12 99',bone,1.5))+g(eye,'translate(0 13)')+p('M54 89L86 89 74 102Z',dark)+teeth(64,99,2,9,22)}
}else if(type==='hybrid'){a=hood+g(head,'translate(17 10) scale(.77)')+both(l('M36 46L49 56M33 55L48 65M34 65L47 73','#78c7b6',3));}
else if(['wolf','hound'].includes(type)){
 a=both(p('M65 55L20 37 35 67 12 88 33 86 21 116 14 134 51 137 72 100Z',skin,dark,2)+p('M36 84L19 99 35 98 24 122 49 105 63 79Z','#'+color)+teeth(16,128,4,7,10));
 a+=g(both(p('M72 27L48 26 16 3 26 48 9 63 35 61 21 84 52 77 45 106 72 89Z',skin,dark,2)+p('M24 16L42 33 32 43Z',dark)+p('M11 60L45 38 69 54 42 51Z','#'+color)+p('M32 73L60 54 55 67 45 91Z',dark))+eye+p('M61 52L83 53 100 74 88 99 56 94 43 69Z',skin)+p('M44 70L60 63 80 68 71 80 56 80Z',dark)+g(jaw,'translate(-8 1) scale(1.12 1.28)'),type==='wolf'?'rotate(-10 72 75)':'rotate(12 72 75)');
 if(type==='hound')a+=both(p('M17 51L10 30 26 48 33 55 23 83Z',blood)+l('M25 55L33 64 28 79',glow,2));
}else if(type==='spider'||type==='wing'){
 a=both(rep(4,i=>{let x=3+i*9,y=14+i*23;const d=`M62 ${62+i*11}L${x+15} ${y}L${x} ${y+43}L${x+5} ${y+59}L${x+6} ${y+35}L${x+16} ${y+16}L56 ${78+i*11}Z`;return p(d,skin,dark,2)+l(`M58 ${61+i*11}L${x+15} ${y}L${x+4} ${y+28}`,edge,1.8)}));
 if(type==='wing')a+=both(p('M66 67Q34 5 2 7L17 49 11 45 30 78Z',iron,dark,2)+l('M8 12L59 65 20 47M26 26L32 54 50 67',dark,2));
 a+=p('M72 8Q118 31 96 79L79 110 63 110 44 64Q37 24 72 8',skin,dark,3)+both(p('M72 15L52 33 68 30 58 53 72 67Z',type==='spider'?blood:'#d9ab94'))+p('M43 91L54 70 92 69 102 93 89 112 55 110Z',dark)+both(p('M49 95Q30 121 67 139L57 117 69 103Z',iron));
 a+=type==='wing'?rep(7,i=>l(`M${50+i*7} 81q${i*5-16} 18 0 32t-2 20`,i%2?'#d47e80':'#a84a61',4)):both(rep(4,i=>oval(50+i*6,82+i%2*9,2+i*.55,3+i*.5,glow)));
}else if(type==='void'){
 a=rep(12,i=>g(p('M69 73Q13 75 41 18Q22 68 67 54L88 68Z',skin,dark,1.5),'rotate('+i*30+' 72 76)'))+p('M22 64Q72 19 121 69Q69 135 22 64',dark)+p('M28 65Q66 35 113 68Q68 107 28 65',glow)+p('M72 46L81 67 69 93 62 66Z',dark)+both(p('M41 53L52 71 55 46Z',bone));
}else if(['robe','mitre','crown','mask','seal'].includes(type)){
 a=hood;
 if(type==='seal')a+=p('M44 43L73 22 99 44 76 83 55 70Z',dark)+l('M70 28V78M52 38L70 55 90 33M50 51L70 68 92 47',gold,3)+l('M37 98Q57 66 94 103M36 108Q79 75 105 111',bone,3);
 if(type==='mask')a+=p('M37 48L60 60 104 47 87 89 72 76 58 90Z',blood)+p('M40 49L92 56 63 66Z','#e56547')+p('M18 35L106 15 132 33 77 28Z',iron);
 if(type==='crown'||type==='mitre')a+=g(skull,'translate(8 11) scale(.89)')+p(type==='crown'?'M37 49L26 4 52 28 59 5 73 25 95 2 91 30 119 9 102 49 73 33Z':'M42 50L46 17 70 1 97 16 101 48 71 28Z',gold,dark,2)+p('M72 11L80 23 72 34 65 23Z',blood);
 if(type==='robe')a+=p('M55 57L72 62 90 56 70 88Z',iron)+l('M56 61L69 72 85 61',dark,2);
}else{
 a=torso+claw+g(mirror(claw),index===0||type==='dead'?'translate(-10 0) rotate(-21 105 56)':'rotate(-6 105 56)');
 if(type==='skull')a+=both(rep(5,i=>l(`M72 ${74+i*7}Q${26+i*4} ${54+i*9} ${44+i*2} ${81+i*7}`,bone,4)))+l('M72 72V109',bone,6)+g(skull,'translate(-12 -2) rotate(-9 72 51) scale(1.15)');
 else{
 let face=head;
 if(type==='fish')face=both(p('M45 20L14 9 25 37 8 33 31 71 12 76 51 86Z',skin,dark,2)+l('M20 17L42 46 16 39 39 64',edge,2))+head+rep(4,i=>l('M'+(49+i*11)+' 73q-16 17 1 37','#4caaa2',5));
 if(type==='goblin')face=both(p('M44 48L1 12 14 50 46 66Z',skin,dark,2)+p('M12 26L38 44 27 49Z',dark))+head+p('M69 42L84 71 63 63Z',skin);
 if(type==='troll'||type==='giant')face=both(p('M55 26L33 25 17 3 19 32 45 51Z',iron,dark,2))+head+both(p('M51 84L35 49 56 67Z',bone));
 if(type==='dead')face=skull+p('M44 30L83 9 94 30 73 45 51 39Z',skin)+p('M58 70L96 61 86 100 63 85Z',blood)+teeth(61,73,5,5,12);
 if(type==='ghast')face=both(p('M49 43L13 4 26 47 49 63Z',skin))+head+p('M63 78Q86 122 98 91Q87 134 65 100Z',blood);
 a+=g(face,index===0?'translate(-4 7) rotate(-14 72 54)':type==='giant'?'translate(15 13) scale(.8)':type==='dead'?'rotate(17 72 65)':'rotate(6 72 64)');
 }
}
return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 144 158"><defs>
<linearGradient id="skin" x2=".72" y2="1">
<stop stop-color="${mix(color,'#c2d0cb',.46)}"/><stop offset=".2" stop-color="${mix(color,'#8d9b95',.16)}"/>
<stop offset=".52" stop-color="${mix(color,'#12171d',.7)}"/><stop offset=".82" stop-color="#080b10"/>
<stop offset="1" stop-color="${mix(color,'#080b10',.55)}"/></linearGradient>
<linearGradient id="iron" x2=".65" y2="1">
<stop stop-color="${mix('#c49855','#dbe6e2',.42)}"/><stop offset=".42" stop-color="#635f58"/>
<stop offset=".8" stop-color="#16161a"/><stop offset="1" stop-color="${mix('#c49855','#08080c',.4)}"/></linearGradient>
<radialGradient id="mist" cx="50%" cy="38%" r="62%">
<stop offset="0%" stop-color="${mix(color,'#4d7069',.55)}" stop-opacity=".5"/>
<stop offset="62%" stop-color="#14201f" stop-opacity=".28"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="floor" cx="50%" cy="50%" r="50%">
<stop offset="0%" stop-color="#1d2a2a" stop-opacity=".9"/><stop offset="100%" stop-color="#000" stop-opacity=".0"/></radialGradient>
<filter id="drop" x="-40%" y="-40%" width="190%" height="190%">
<feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="b"/>
<feOffset in="b" dx="2" dy="5" result="o"/>
<feFlood flood-color="#000" flood-opacity=".78"/>
<feComposite in2="o" operator="in"/>
<feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="rim" x="-25%" y="-25%" width="150%" height="150%">
<feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="b"/>
<feFlood flood-color="#a9e8d9" flood-opacity=".85" result="f"/>
<feComposite in="f" in2="b" operator="in"/></filter>
<filter id="smoke"><feGaussianBlur stdDeviation="7"/></filter>
</defs>
<ellipse cx="72" cy="96" rx="72" ry="62" fill="url(#mist)" filter="url(#smoke)"/>
<ellipse cx="72" cy="140" rx="58" ry="15" fill="#05080b" opacity=".85"/>
<ellipse cx="72" cy="138" rx="46" ry="9" fill="url(#floor)" opacity=".9"/>
<g filter="url(#drop)">
<g transform="translate(-2.2 -3)" filter="url(#rim)" opacity=".5">${a}</g>
<g transform="translate(2.2 3)" opacity=".2" filter="url(#rim)">${a}</g>
${a}</g>
</svg>`;
};

