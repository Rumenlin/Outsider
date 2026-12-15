(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.DndSlots=api;
})(globalThis,()=>{
 // SRD 5.1, single-class tables. Each digit is the maximum at one spell level.
 const pages={'吟游诗人':11,'牧师':15,'德鲁伊':19,'圣武士':30,'游侠':35,'术士':42,'邪术师':46,'法师':52};
 const full=['','2','3','42','43','432','433','4331','4332','43331','43332','433321','433321','4333211','4333211','43332111','43332111','433321111','433331111','433332111','433332211'];
 function profile(c){
  if(!c||c.system!=='dnd'||!Object.hasOwn(pages,c.class)||c.multiclass||c.classes?.length>1)return null;
  const level=Number(c.level??1);
  if(!Number.isInteger(level)||level<1||level>20)return null;
  const pact=c.class==='邪术师',half=['圣武士','游侠'].includes(c.class);
  if(half&&level===1)return null;
  let limits;
  if(pact){
   limits=Array(Math.min(5,Math.ceil(level/2))).fill(0);
   limits[limits.length-1]=level===1?1:level<11?2:level<17?3:4;
  }else limits=Array.from(full[half?Math.ceil(level/2):level],Number);
  return {limits,pact,page:pages[c.class],key:c.class+'-'+level};
 }
 function read(book,c){
  const p=profile(c);if(!p)return null;
  const entry=book?.find(v=>v.cid===c.id);
  const used=entry?.used||[];
  const spent=p.pact?[...p.limits.slice(0,-1),used.reduce((a,b)=>a+b,0)]:used;
  return {...p,revision:entry?.revision||0,remaining:p.limits.map((max,i)=>Math.max(0,max-(spent[i]||0))),focus:entry?.focus||null,last:entry?.last};
 }
 function view(book,chars,member){
  const allowed=new Set(chars.filter(c=>member.role==='gm'||(member.uid&&c.ownerUid===member.uid)).map(c=>c.id));
  return (book||[]).filter(v=>allowed.has(v.cid)).map(({receipts,...v})=>v);
 }
 // SRD 5.1 p.102. Called once per committed damage operation, never on general state sync.
 function unable(c,unit){
  return c.deathSaves?.dead||c.hp===0||unit?.conditions?.some(k=>['incapacitated','unconscious','stunned','paralyzed','petrified'].includes(k));
 }
 function damage(book,before,after,stage){
  if(!book?.length||before.system!=='dnd'||after.system!=='dnd')return;
  for(const row of book){
   if(!row.focus)continue;
   const c=after.chars.find(v=>v.id===row.cid),prev=before.chars.find(v=>v.id===row.cid);
   if(!c||!prev)continue;
   const unit=stage?.elements?.find(e=>e.cid===row.cid);
   const lost=prev.hp-c.hp;
   if(unable(c,unit)){
    row.last=row.focus.name+' · 失能或死亡，专注结束';row.focus=null;row.revision++;continue;
   }
   if(!Number.isInteger(lost)||lost<=0)continue;
   const dc=Math.max(10,Math.floor(lost/2));
   row.focus.checks.push({damage:lost,dc});
   row.last='专注待确认 · 体质豁免 DC '+dc;row.revision++;
  }
 }
 function change(book,state,b,member,battle){
  const c=state.chars.find(v=>v.id===b.cid),gm=member?.role==='gm';
  if(!c||(!gm&&(!member?.uid||member.uid!==c.ownerUid||!['spend','focus','release'].includes(b.action))))throw Object.assign(Error('无权调整该角色法术位'),{code:'DENIED'});
  const p=read(book,c);
  if(state.system!=='dnd'||!p)throw Error('仅支持 SRD 5.1 单职业施法者');
  if(typeof b.operationId!=='string'||!/^[a-zA-Z0-9_-]{8,80}$/.test(b.operationId))throw Error('操作标识无效');
  const old=book.find(v=>v.cid===c.id),receipts=old?.receipts||[];
  if(receipts.includes(b.operationId))return {duplicate:true};
  if(b.revision!==p.revision||b.key!==p.key||b.resetAt!==(state.resetAt||0))throw Error('法术位或角色已更新，请重新打开角色记录');
  const i=b.rank-1,rest=['short','long'].includes(b.action);
  let last,focus=p.focus?{...p.focus,checks:[...p.focus.checks]}:null;
  if(b.action==='focus'||b.action==='spend'&&b.spell!=null){
   const name=typeof b.spell==='string'?b.spell.trim():'';
   if(!name||name.length>60)throw Error('请填写专注法术名，最多 60 字');
   if(unable(c,state.narrativeStage?.elements?.find(e=>e.cid===c.id)))throw Error('失能或死亡时不能保持专注');
   if(focus&&b.replace!==true)throw Error('请先确认结束原专注');
   focus={name,checks:[]};
  }
  if(b.action==='focus'){
   last='开始专注 · '+focus.name;
  }else if(b.action==='release'){
   if(!focus)throw Error('当前没有专注法术');
   last='结束专注 · '+focus.name;focus=null;
  }else if(b.action==='resolve'){
   const check=focus?.checks[0];
   if(!check||!Number.isInteger(b.total)||Math.abs(b.total)>999)throw Error('请核对待处理的豁免和最终总值');
   const success=b.total>=check.dc;
   last=focus.name+' · 体质豁免 '+b.total+' / DC '+check.dc+(success?'，维持专注':'，专注结束');
   if(success)focus.checks.shift();else focus=null;
  }else if(b.action==='remind'){
   if(!focus||!Number.isInteger(b.damage)||b.damage<1||b.damage>9999)throw Error('请填写单一来源的实际伤害');
   const dc=Math.max(10,Math.floor(b.damage/2));
   focus.checks.push({dc,damage:b.damage});last='补记专注豁免 · DC '+dc;
  }else if(rest){
   if(focus?.checks.length)throw Error('请先处理待确认的专注豁免');
   if(battle||state.map?.combat?.on)throw Error('战斗中不能结算休息');
   if(b.confirmed!==true)throw Error('请主持人确认已完成有效休息');
   if(b.action==='short'&&!p.pact)throw Error('本职业不会因普通短休自动恢复法术位');
   if(!p.remaining.some((n,j)=>n<p.limits[j]))throw Error('法术位已满');
   p.remaining=p.limits.slice();last=(b.action==='short'?'短休':'长休')+'恢复法术位';
  }else{
   if(!Number.isInteger(b.rank)||!p.limits[i])throw Error('无此环阶法术位');
   if(b.action==='spend'){
    if(p.remaining[i]<1)throw Error('该环法术位已用尽');
    p.remaining[i]--;last='消耗 '+b.rank+' 环法术位'+(b.spell?' · 专注于'+focus.name:'');
   }else if(b.action==='restore'){
    if(p.remaining[i]>=p.limits[i])throw Error('该环法术位已满');
    p.remaining[i]++;last='主持人补回 '+b.rank+' 环法术位';
   }else throw Error('未知法术位操作');
  }
  const entry={cid:c.id,focus,revision:p.revision+1,used:p.limits.map((max,j)=>max-p.remaining[j]),last,receipts:[...receipts,b.operationId].slice(-100)};
  if(old)book[book.indexOf(old)]=entry;else book.push(entry);
  return {duplicate:false};
 }
 return {profile,read,view,change,damage};
});
