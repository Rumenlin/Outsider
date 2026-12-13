(function(){
 const button=document.getElementById('diceMotion'),media=matchMedia('(prefers-reduced-motion: reduce)');
 let enabled=true;
 try{enabled=localStorage.getItem('dice-motion')!=='off'}catch{}
 function sync(){
  const active=enabled&&!media.matches;
  button.setAttribute('aria-pressed',String(active));
  button.title=media.matches?'已跟随系统减少动态效果':active?'关闭骰子动画':'开启骰子动画';
  document.body.classList.toggle('stillDice',!active);
  if(!active)document.querySelector('.die-strip')?.remove();
 }
 button.onclick=()=>{enabled=!enabled;try{localStorage.setItem('dice-motion',enabled?'on':'off')}catch{}sync()};
 media.addEventListener('change',sync);sync();
 function faces(data){
  const f=data.fieldRoll;
  const c=data.coc||data.san||(f&&!f.dnd?{d:f.roll,allTens:f.allTens}:null);
  if(c){
   const ones=c.d%10,ten=c.d%100-ones,tens=c.allTens?.length?c.allTens:[ten];
   return [...tens.map((n,i)=>[String(n).padStart(2,'0'),i===tens.indexOf(ten)]),[ones,true]];
  }
  if(data.dnd)return (data.dnd.rolls||[data.dnd.d20]).map((v,i,a)=>[v,i===a.indexOf(data.dnd.d20)]);
  if(f||data.death)return [[(f||data.death).roll,true]];
  if(data.contest)return [];
  return (data.parts||[]).flatMap(p=>p.rolls||[]).map(v=>[v,true]);
 }
 function play(box,data){
  if(!enabled||media.matches)return;
  const values=faces(data);
  if(!values.length)return;
  const strip=document.createElement('div');
  strip.className='die-strip';strip.setAttribute('aria-hidden','true');
  const limit=values.length>4?3:4;
  for(const [v,active] of values.slice(0,limit)){
   const die=document.createElement('span');
   die.className='gemDie'+(active?'':' discarded');
   die.innerHTML='<svg viewBox="0 0 52 52"><g stroke="#edc787" stroke-width="1" stroke-linejoin="round"><path fill="#45242c" d="M26 2 48 14 48 38 26 50 4 38 4 14Z"/><path fill="#85433b" d="M4 14 26 2 48 14 38 12 14 12Z"/><path fill="#64312f" d="M4 14 14 12 9 34 4 38Z"/><path fill="#361c24" d="M48 14 38 12 43 34 48 38Z"/><path fill="#291924" d="M4 38 9 34 26 41 43 34 48 38 26 50Z"/><path fill="#53252b" d="M14 12 38 12 43 34 26 41 9 34Z"/></g><text x="26" y="31" text-anchor="middle" fill="#fff2cf" font-weight="bold" font-size="17"></text></svg>';
   const number=die.querySelector('text');
   number.textContent=String(v);
   if(String(v).length>2)number.setAttribute('font-size','12');
   strip.append(die);
  }
  if(values.length>limit)strip.append('+'+(values.length-limit));
  const card=box.querySelector('.roll-card');
  if(card)card.querySelector('.roll-title')?.after(strip);
 }
 window.DiceMotion={play};
})();
