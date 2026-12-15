(function(root){
'use strict';
// Dimensions in feet, shared by the atlas and the tabletop. Only visual feedback.
const styles=new Map([
 ["Fireball","fireburst"],
 ["Freezing Sphere","glacier-burst"],
 ["Magic Missile","force-darts"],
 ["Guiding Bolt","guiding-star"],
 ["Vampiric Touch","life-siphon"],
 ["Finger of Death","death-current"],
 ["Disintegrate","green-ray"],
 ["Ice Knife","ice-splinter"],
 ['Thunderwave','pressure-front'],['Shatter','resonance'],['Glyph of Warding','ward-inscription'],
 ['Storm of Vengeance','vengeance-storm'],['Ice Storm','falling-hail'],
 ['Lightning Bolt','lightning-channel'],['Shocking Grasp','contact-sparks']
]);
// Base spell level controls decoration only. Never scale reach, templates or missile count.
const levels=[0,1,2,3,4,5,6,7,8,9].map(level=>Object.freeze({
 opacity:[.43,.51,.59,.68,.74,.80,.86,.91,.96,1][level],
 density:[.36,.45,.55,.65,.73,.81,.9,1,1.08,1.16][level],
 halo:[.45,.54,.64,.74,.81,.89,1,1.08,1.14,1.2][level],
 tail:[.48,.56,.65,.74,.8,.9,1,1.04,1.09,1.15][level]
}));
const neutral=Object.freeze({opacity:1,density:1,halo:1,tail:1});
function intensity(level){return Number.isInteger(level)&&levels[level]||neutral;}
function draw(c,name,t,s,z,unit,hit=true,level){
 const power=intensity(level);
 const storm=name==='Storm of Vengeance',duration=storm?3.05:1.65;
 if(t>=duration||t<=0)return;
 const tau=Math.PI*2,clamp=x=>Math.min(1,Math.max(0,x)),angle=Math.atan2(z.y-s.y,z.x-s.x);
 const start=['Thunderwave','Lightning Bolt'].includes(name)?s:z;
 c.save();c.translate(start.x,start.y);c.scale(unit,unit);
 const opacity=clamp(t*12)*clamp((duration-t)*3);
 c.lineCap='round';c.lineJoin='round';
 function stroke(points,color,width,alpha=1){
  c.globalAlpha=opacity*clamp(alpha);c.strokeStyle=color;c.lineWidth=width;c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
 }
 function disc(x,y,r,color,alpha){
  c.globalAlpha=opacity*clamp(alpha);c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
 }
 function halo(x,y,r,color,alpha){
  if(r<=0||alpha<=0)return;
  r*=power.halo;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(.38,color+'80');g.addColorStop(1,color+'00');
  disc(x,y,r,g,alpha);
 }
 function bolt(x,y,X,Y,width,seed){
  const points=Array.from({length:17},(_,i)=>{
   const u=i/16,n=Math.sin(i*43+seed+Math.floor(t*19))*Math.sin(Math.PI*u)*width;
   return [x+(X-x)*u+n*(Y===y?0:1),y+(Y-y)*u+n*(Y===y?1:0)];
  });
  stroke(points,'#7974ff',width*.95,.55);stroke(points,'#ecffff',width*.26);
 }
 // For target-centered effects work in a frame with the caster at (-distance,0).
 const distance=Math.hypot(z.x-s.x,z.y-s.y)/unit;
 const flight=clamp(t/.52),age=t-.52;
 function trail(point,u,span,color,width,alpha=1){
  const points=Array.from({length:13},(_,i)=>point(clamp(u-span*power.tail*(1-i/12))));
  stroke(points,color,width,alpha);
 }
 const straight=u=>[(u-1)*distance,0];
 if(name==='Magic Missile'){
  c.rotate(angle);
  // Three base-level darts; the curved paths all reach the target at the same instant.
  for(let i=-1;i<=1;i++){
   const arc=u=>[(u-1)*distance,Math.sin(u*Math.PI)*i*Math.min(9,distance*.32)];
   const q=arc(flight);
   trail(arc,flight,.24,'#635aec',1.1,clamp(1-age*9));
   trail(arc,flight,.15,'#c2caff',.31,clamp(1-age*9));
   halo(...q,3.8,'#8276ff',1);disc(...q,.61,'#f3f7ff',clamp(1-age*6));
   if(age>0)disc(Math.cos(i*tau/3)*age*5,Math.sin(i*tau/3)*age*5,.78,'#cdc2ff',1-age*3);
  }
 }else if(name==='Fireball'||name==='Freezing Sphere'){
  c.rotate(angle);
  const ice=name==='Freezing Sphere',radius=ice?60:20;
  if(age<0){
   const q=straight(flight);
   trail(straight,flight,.32,ice?'#92e6ff':'#ffaf46',ice?1.3:.42);
   disc(...q,ice?2.2:.82,ice?'#89dcff':'#ffd060',.86);
   disc(...q,ice?1.3:.42,'#fffeef',1);
  }else{
   const u=clamp(age/(ice?.46:.21)),r=radius*(1-(1-u)**3),fade=clamp(1-age/(ice?1.06:.68));
   halo(0,0,r,ice?'#568fcb':'#ff5721',fade*.92);
   for(let i=0;i<Math.round(48*power.density);i++){
    const a=i*2.4,d=r*(.35+.64*((i*47)%53)/53);
    c.save();c.rotate(a);
    if(ice){
     const b=Math.min(d,r*.19);
     c.globalAlpha=opacity*fade*.74;c.fillStyle=i%2?'#6ca8e5':'#aae9ff';
     c.beginPath();c.moveTo(d,0);c.lineTo(d-b,-b*.19);c.lineTo(d-b*.72,b*.13);c.closePath();c.fill();
     stroke([[d-b,0],[d,0]],'#dcfaff',.44,fade);
     stroke([[d-b*.56,-b*.22],[d-b*.28,0],[d-b*.56,b*.22]],'#82deff',.35,fade);
    }else{
     const size=Math.min(r-d,3.6*(1+Math.sin(i+age*16)*.37));
     halo(d,0,Math.min(r-d,size*2.1),i%3?'#ff6321':'#ffb13b',fade*.82);
     stroke([[d*.87,0],[d,0]],'#ffda70',.23,fade);
    }
    c.restore();
   }
   halo(0,0,r*.75,ice?'#bfffff':'#fff4bd',clamp(1-age*4));
  }
 }else if(name==='Ice Knife'){
  c.rotate(angle);
  if(age<0){
   const x=(flight-1)*distance;
   stroke([[x-3,0],[x-1,-.55],[x,0],[x-1,.55],[x-3,0]],'#c0f5ff',.32);
  }else{
   // A missed piercing attack still explodes within five feet.
   const r=5*clamp(age*4);
   const shards=Math.round(16*power.density);
   for(let i=0;i<shards;i++){
    c.rotate(tau/shards);
    stroke([[r*.5,0],[r,0],[r*.68,.23]],'#a9eaff',.18,1-age*1.7);
   }
   disc(0,0,r,'#92eaff',.28*(1-age));
  }
 }else if(name==='Guiding Bolt'){
  c.rotate(angle);
  const ray=u=>[(u-1)*distance,hit?0:5*u];
  if(age<0){
   trail(ray,flight,.34,'#ffbe51',1.25,.64);trail(ray,flight,.21,'#fffde5',.48);
   halo(...ray(flight),5,'#ffc548',.96);disc(...ray(flight),.93,'#fff5cc',1);
  }else if(hit){
   const sparks=Math.round(8*power.density);
   for(let i=0;i<sparks;i++){
    c.rotate(tau/sparks);
    const d=3.6+Math.sin(t*6+i)*.4;
    stroke([[d-.72,0],[d+.72,0]],'#ffe79d',.22);
    stroke([[d,-.44],[d,.44]],'#fffbd8',.17);
   }
  }
 }else if(name==='Vampiric Touch'){
  c.rotate(angle);
  for(let i=-2;i<=2;i++){
   const tendril=u=>[(u-1)*distance,Math.sin(u*Math.PI)*(i*.47+Math.sin(t*9+u*6)*.23)];
   trail(tendril,clamp(t*3)*(hit?1:.55),1,'#75438a',.27,1-t);
   if(hit&&t>.33){
    const u=clamp(1-(t-.33)*1.4+Math.abs(i)*.06);
    halo(...tendril(u),.68,'#f22e65',1);disc(...tendril(u),.16,'#ed7599',.9);
   }
  }
 }else if(name==='Finger of Death'){
  c.rotate(angle);
  for(let i=-2;i<=2;i++){
   const current=u=>[(u-1)*distance,Math.sin(u*Math.PI)*(i+Math.cos(16*u-t*9)*.8)];
   const q=current(flight);
   for(let j=0;j<5;j++){
    const u=flight-j*.062;
    if(u>0)halo(...current(u),2.2,'#b21e68',.23-age*.36);
   }
   halo(...q,3.4,'#8b2159',.54-age);
   trail(current,flight,.67,'#822c64',.87,1-age*3);
   trail(current,flight,.28,'#ffc3de',.24,1-age*4);
   disc(...q,.38,'#ffe2fb',1-age*5);
   if(age>0){
    c.save();c.rotate(i*tau/5+age*3);
    const r=5*clamp(1-age*1.5);
    stroke([[r,0],[r*.6,r*.4],[0,0]],'#953c67',.4,1-age);c.restore();
   }
  }
 }else if(name==='Disintegrate'){
  c.rotate(angle);
  // A ray does not imply that the target was reduced to zero HP.
  const u=clamp(t*6);halo(...straight(u),3,'#77fc57',1-t);
  for(let i=1;i<=12;i++){
   const x=-distance*(1-u*i/12);
   halo(x,0,2.1,'#65dd40',.32*(1-t));
  }
  stroke([[-distance,0],straight(u)],'#51e156',.82,.42*(1-t));
  stroke([[-distance,0],straight(u)],'#a8ff87',.19,1-t);
 }else if(name==='Thunderwave'){
  c.rotate(angle);
  for(let i=0;i<4;i++){
   const u=clamp((t-i*.075)/.55),x=15*(1-(1-u)**2);
   if(u===0)continue;
   const front=Array.from({length:25},(_,j)=>[x*(1-.045*((j-12)/12)**2),j*.625-7.5]);
   stroke(front,'#6ca4d6',1.3,clamp(1.18-u)*.43);stroke(front,'#e1fbff',.21,1-u);
  }
  for(let i=0;i<Math.round(26*power.density);i++){
   const y=Math.sin(i*71)*7,x=15*clamp(t*1.7-i%5*.06);
   stroke([[Math.max(0,x-2),y],[x,y]],'#dce5cf',.14,1-t);
  }
 }else if(name==='Shatter'){
  // Sound pressure at a point, with transient interference rather than destroyed scenery.
  const r=10*clamp(t*3.4);
  disc(0,0,r,'#bba3ff',.24*clamp(1-t));
  const spokes=Math.round(22*power.density);
  for(let i=0;i<spokes;i++){
   const a=i*tau/spokes,amp=.55+.4*Math.sin(i*73);
   c.rotate(a);
   stroke(Array.from({length:10},(_,j)=>[r*j/10,Math.sin(j*4+t*54+i)*amp*Math.sin(j*.31)]),'#e3d8ff',.17,1-t*.86);
   c.rotate(-a);
  }
  disc(0,0,2.4*clamp(1-t*2),'#fffaff',.9);
 }else if(name==='Glyph of Warding'){
  // Casting only. No assumption about the stored spell or the trigger.
  for(let i=0;i<8;i++){
   c.rotate(tau/8);const u=clamp(t*10-i);
   stroke([[0,-1],[.52*u,-1-.7*u],[0,-1-1.45*u],[-.52*u,-1-.7*u],[0,-1]],'#f5d68b',.1,u);
  }
 }else if(name==='Lightning Bolt'){
  c.rotate(angle);if(t<.88)bolt(0,0,100*clamp(t*5),0,1.7,7);
 }else if(name==='Shocking Grasp'){
  c.rotate(angle);if(t<.8)bolt(-Math.min(5,Math.hypot(z.x-s.x,z.y-s.y)/unit),0,0,0,.65,5);
  const arcs=Math.round(7*power.density);
  for(let i=0;i<arcs&&t<1;i++){c.rotate(tau/arcs);bolt(.2,0,1.5+Math.sin(t*14+i)*.7,0,.38,i);}
 }else if(storm||name==='Ice Storm'){
  const r=storm?300:20,phase=storm?Math.min(4,Math.floor(t/.59)):3;
  c.scale(r,r);
  c.beginPath();c.arc(0,0,1,0,tau);c.clip();
  if(storm){
   for(let i=0;i<30;i++){
    const a=i*2.4+t*.54,d=.34+Math.sqrt(i/30)*.60;
    halo(Math.cos(a)*d,Math.sin(a)*d,.46,i%2?'#536687':'#141932',.31);
    const curl=Array.from({length:9},(_,j)=>{
     const theta=a+j*.08,radius=d*(.86+j*.018);
     return [Math.cos(theta)*radius,Math.sin(theta)*radius];
    });
    stroke(curl,'#9baed6',.009,.52);
   }
   if(phase===0)disc(0,0,clamp(t*1.9),'#cbd6ff',.24);
   if(phase===2)for(let i=0;i<6;i++){
    const x=Math.cos(i*tau/6)*.66,y=Math.sin(i*tau/6)*.66;
    if(t>1.18+i*.065&&t<1.39+i*.065)bolt(x-.12,y-.65,x,y,.072,i);
   }
  }
  if([1,3,4].includes(phase))for(let i=0;i<Math.round(78*power.density);i++){
   const x=Math.sin(i*43)*.96,y=Math.cos(i*71)*.93,u=(t*2.8+i*.618)%1;
   if(phase===3){
    stroke([[x,y-.52*(1-u)-.14],[x,y-.52*(1-u)]],'#abdbff',.016,.5);
    disc(x,y-.52*(1-u),.037,'#d3f2ff',.92);
    if(u>.78)stroke([[x-.08,y-.05],[x,y],[x+.06,y-.076]],'#a6ddff',.018,1);
   }else{
    const wind=phase===4?.7:.08,X=x+wind*(u-.5),Y=y+.54*(u-.5);
    stroke([[X-wind*.25,Y-.135],[X,Y]],phase===1?'#cce278':'#bce8ff',.012,.78);
   }
  }
 }
 c.restore();
}
function play(board,e,feetAcross){
 if(!styles.has(e.abilityName)||!e.from||!e.to||!board.clientWidth||!board.clientHeight)return false;
 const layer=document.createElement('canvas'),w=board.clientWidth,h=board.clientHeight;
 const dpr=Math.min(2,window.devicePixelRatio||1);
 layer.width=w*dpr;layer.height=h*dpr;layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:35';
 const c=layer.getContext('2d');if(!c)return false;
 const point=q=>({x:q.x*w/100,y:q.y*h/100}),s=point(e.from),z=point(e.to);
 layer.style.opacity=intensity(e.spellLevel).opacity;
 board.append(layer);c.scale(dpr,dpr);
 const start=performance.now();
 function tick(now){
  const t=(now-start)/1000;
  if(!layer.isConnected||t>(e.abilityName==='Storm of Vengeance'?3.05:1.65)){layer.remove();return;}
  c.clearRect(0,0,w,h);draw(c,e.abilityName,t,s,z,w/(feetAcross||120),true,e.spellLevel);requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);return true;
}
root.SpellMotion={styles,draw,play,intensity};
})(typeof window==='undefined'?module.exports:window);
