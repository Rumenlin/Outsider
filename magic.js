(function(root){
'use strict';
const spells={
 omen:['占卜术','旧礼拜堂 · 祈祷室','4 MP · 1D2 SAN · 5 分钟','old-chapel','祈祷室'],
 gate:['寻找时空门','小镇图书馆 · 档案室','1 MP · 1D3 SAN · 30 分钟','town-library','档案室'],
 seal:['旧印术','旧礼拜堂 · 祭台','永久消耗 10 POW · 1 小时','old-chapel','祭台'],
 drain:['萎缩术','老疗养院 · 器械室','每 2 MP 消耗 1 SAN · 即时','old-sanatorium','器械室'],
 call:['召唤拜亚基','小镇图书馆 · 珍本室','每 MP 5 分钟 · 1D4 SAN · 另计抵达时间','town-library','珍本室']
};
const sources={
 omen:['《梦象札记》','留意戏院、旅馆和礼拜堂的私人笔记。',[['grand-theatre','镜框舞台'],['roadside-inn','101 客房'],['old-chapel','祈祷室']]],
 gate:['《折叠空间测绘稿》','检查与测绘、研究有关的档案。',[['town-library','档案室'],['underground-lab','实验室'],['riverside-villa','书房']]],
 seal:['《星纹封石拓本》','寻找教会或古迹的石刻拓片。',[['old-chapel','祭台'],['forgotten-crypt','祭司墓'],['town-library','书库']]],
 drain:['《异常衰败病例》','检查被封存的异常病例与证物。',[['old-sanatorium','病房甲'],['police-station','证物室'],['underground-lab','隔离间']]],
 call:['《毕宿五夜航谱》','寻找旧航海日志、星图或钟楼乐谱。',[['cape-light','环形灯室'],['town-library','阅览大厅'],['old-chapel','钟楼']]]
};
function available(w){
 if(!w)return [];
 if(Array.isArray(w.books))return w.books;
 if(w.draft.mode==='ritual')return w.draft.entity==='外神化身'?['gate','seal']:['gate','omen'];
 return ({'米·戈':['gate'],'飞水螅':['gate'],'伊斯之伟大种族':['omen'],'食尸鬼':['drain'],'古老者':['seal']})[w.draft.entity]||[];
}
// 暮港原创手稿的版本、研究周数、神话评级和深入研究增量
const tomes={omen:['译本',4,12,2],gate:['德语',10,25,4],seal:['拉丁语',12,30,5],drain:['译本',8,20,3],call:['译本',6,16,3]};
function teach(book,c,id,method,teacher,random){
 if(!c||c.system!=='coc'||!Object.hasOwn(spells,id)||!['npc','entity'].includes(method)||!teacher?.trim()||teacher.length>40)throw Error('请核对传授者、调查员和法术');
 const key='spell|'+c.id+'|'+id,rk='reading|'+c.id+'|'+id;
 if(book[key]||book[rk])throw Error('该法术已学习或已有研读进度');
 const name=spells[id][0],source=teacher.trim()+' · '+name;
 if(method==='npc'){
  const days=random(8);
  book[rk]={owner:c.id,id,found:source,remaining:days,teacher:teacher.trim()};
  return source+' · 需单独指导 '+days+' 天';
 }
 const loss=random(6),roll=random(100);
 c.san=Math.max(0,c.san-loss);
 const success=roll===1||roll<=c.int&&roll<100&&!(c.int<50&&roll>=96);
 const found=source+' · 神话传授，损失 '+loss+' SAN，智力检定 '+roll+' / '+c.int+(success?'，掌握法术':'，未能留住知识')+(loss>=5?'。请守密人处理疯狂检定':'');
 if(success)book[key]={owner:c.id,found:name,cast:false};
 book['vision|'+c.id+'|'+id]={owner:c.id,found};
 return found;
}
function credit(book,key,weeks){
 const r=book[key];
 if(!/^(reading|tome)\|/.test(key)||!r?.remaining||!Number.isInteger(weeks)||weeks<1||weeks>r.remaining)throw Error('请核对研读进度');
 if(!r.teacher&&!Object.values(book).some(v=>v.owner===r.owner&&v.manuscript===r.id&&!v.spent))throw Error('手稿不在研读者手中');
 r.remaining-=weeks;
}
function manuscripts(seed,maps,site){
 return Object.entries(sources).map(([id,[title,hint,places]])=>{
  let hash=2166136261;
  for(const ch of id+'|'+seed)hash=Math.imul(hash^ch.charCodeAt(0),16777619)>>>0;
  const [map,area]=places[hash%places.length],m=maps.find(v=>v.id===map);
  const items=m?.objects?.filter(v=>!v.chain&&!v.requires&&site(m,v)===area&&m.walkable.includes(v.x+','+v.y))||[];
  const obj=items[(hash>>>8)%items.length];
  if(!obj)throw Error('手稿落点缺失：'+map+' / '+area);
  return {id,title,hint,map,area,x:obj.x,y:obj.y,object:obj.name,location:m.name,key:[map,area,'manuscript',id,'search'].join('|')};
 });
}
function hints(w,book={}){
 if(!w||w.status!=='open')return null;
 const phase=!book['story|origin']?'start':!book['story|inspect']?'journey':w.conflict&&!book['story|compare']?'compare':'decision';
 const ritual=w.draft.mode==='ritual';
 const choices={
 start:['一只手掀起纸角，下面还压着另一联。','纸面已经褪色，侧光下却还看得见笔压。'],
 journey:['墨水洇开了，交接联末尾的房间名仍很清楚。','一扇门后传来翻纸声。纸上写着收件的地方。'],
 compare:['两幅拓片在梦里重叠，边缘恰好相接。','同一处表面，有的痕迹压住了另一些。'],
 decision:ritual?['钟面掠过眼前，星历上有一处被反复描过。','一道影子缓缓爬过刻度，声音和它并不同步。']:w.conflict?['委托书在一只手里，另一只手托着证物。两手向相反方向拉扯。','你想起委托的措辞，尤其是交付的那一行。']:['失物在视野里慢慢清晰，周围的景象却暗了下去。','一张交接联翻到了最后一页，签收栏还空着。']
 }[phase];
 return {phase,choices,key:'omen|'+phase};
}
function perform({book,m,t,c,action,random,board,world:w,site,packed,advanceStory,clock,onRoll,decision}){
 const [,op,id,amount,targetId]=action.split(':');
 if(c.system!=='coc'||!Object.hasOwn(spells,id)||!['read','study','cast','push','relearn','full'].includes(op)||c.hp<=0)throw Error('当前角色不能执行该行动');
 const [name,,cost,map,room]=spells[id],key='spell|'+c.id+'|'+id,known=book[key];
 const spendTime=n=>{if(n&&w?.status==='open')advanceStory(w,n)};
 const test=(label,score)=>{
  const roll=random(100),ok=roll===1||roll<=score&&roll<100&&!(score<50&&roll>=96);
  const detail=label+' '+roll+' / '+score+(ok?' 成功':' 失败');
  onRoll?.({skill:name,roll,detail,ok});return {ok,detail};
 };
 const rk='reading|'+c.id+'|'+id,reading=book[rk];
 const tk='tome|'+c.id+'|'+id,tome=book[tk],hasPage=packed(book,c).some(([,v])=>v.manuscript===id);
 const [language,duration,rating,fullGain]=tomes[id];
 if(op==='full'){
  if(board.combat?.on||!hasPage||!tome||tome.remaining)throw Error('须持有已完成研读的典籍');
  const skill=c.skills.find(v=>v.name==='克苏鲁神话');
  if(!skill)throw Error('请检查神话技能');
  const gain=skill.value<rating?fullGain:1,loss=random(3);
  skill.value=Math.min(99,Number(skill.value)+gain);c.san=Math.max(0,Math.min(c.san-loss,99-skill.value));
  tome.duration*=2;tome.remaining=tome.duration;
  return name+' · 深入研究完成，神话 +'+gain+'，损失 '+loss+' SAN。再次研究需 '+tome.duration+' 周。';
 }
 if(['read','study','relearn'].includes(op)){
  if(board.combat?.on||(!hasPage&&!reading?.teacher)||known&&!known.retry&&op!=='read')throw Error('需要持有相应手稿并处于战斗外');
  if(op==='read'||op==='relearn'){
   if(op==='read'&&tome||op==='relearn'&&!known?.retry)throw Error('研读状态已改变');
   if(op==='read'&&language!=='译本'){
    const skill=c.skills.find(v=>v.name.includes(language));
    if(!skill?.value)throw Error('需要角色卡上的'+language+'技能');
    const attempt='language|'+c.id+'|'+id;
    if(book[attempt])throw Error('阅读失败，需守密人裁定新的阅读机会');
    const r=test(language,skill.value);
    if(!r.ok){book[attempt]={owner:c.id,found:r.detail};return r.detail;}
   }
   const weeks=reading?.teacher?random(8):random(6)+random(6);
   let note='';
   if(op==='read'){
    // 暮港原创译本的初读条目，消耗与知识增量为剧本数据。
    const loss=random(3);
    c.skills||=[];
    let myth=c.skills.find(v=>v.name==='克苏鲁神话');
    if(!myth){myth={name:'克苏鲁神话',value:0};c.skills.push(myth);}
    myth.value=Math.min(99,Number(myth.value||0)+1);
    c.san=Math.max(0,Math.min(99-myth.value,c.san-loss));
    book[tk]={owner:c.id,id,found:sources[id][0]+' · 深入研究',duration,remaining:duration};
    note='初读损失 '+loss+' SAN，克苏鲁神话增加 1。';
   }else delete book[key];
   if(op==='read'&&(known||reading))return note+'已可深入研究。';
   book[rk]={owner:c.id,id,teacher:reading?.teacher,found:sources[id][0]+' · '+name,remaining:weeks};
   return note+'发现 '+name+'，研读需 '+weeks+(reading?.teacher?' 天':' 周')+'，进度由守密人确认。';
  }
  if(!reading||reading.remaining||known)throw Error('请先初读并完成研读时间');
  const r=test('困难智力',Math.floor(c.int/2));
  if(r.ok)book[key]={owner:c.id,found:name,cast:false};
  else reading.remaining=reading.teacher?14:2;
  return c.name+' · '+name+' · '+r.detail+(r.ok?'，已掌握':'，继续研读两周再试。若要孤注一掷，请向守密人说明理由并由其裁定。');
 }
 if(!known||known.owner!==c.id||!!known.retry!==(op==='push'))throw Error('请先掌握法术或选择重学、孤注一掷');
 if(board.combat?.on&&id!=='drain')throw Error('战斗中无法完成长仪式');
 const rules=typeof module!=='undefined'?require('./rules-engine'):root.RulesEngine;
 const visible=p=>rules.visibleCell(t,p,m)&&(!board.fog?.on||board.fog.cells?.[p.x+','+p.y]);
 const gate=w?.draft.mode==='ritual'&&w.status==='open'&&m.id===w.end.map&&visible(w.end);
 let mp=0,san=0,minutes=0,target,enemy,oracle;
 if(id==='omen'){
  oracle=hints(w,book);
  if(!oracle)throw Error('当前没有进行中的自定义剧本');
  if(book[oracle.key])return book[oracle.key].found;
  mp=4;san=2;minutes=5;
 }
 if(id==='gate'){mp=1;san=3;minutes=30;}
 if(id==='seal'){
  if(!gate||w.sealed||w.draft.entity!=='外神化身'||Math.hypot(t.x-w.end.x,t.y-w.end.y)>1||!book['story|inspect'])throw Error('需要在已查验的外神化身仪式通道旁刻印');
  if(c.pow<=10)throw Error('意志不足，需主持人裁定');
  minutes=60;
 }
 if(id==='drain'||id==='call'){
  mp=Number(amount);
  if(!Number.isInteger(mp)||mp<1||mp>99)throw Error('请选择投入的魔法值');
  if(id==='drain'){
   if(mp%2)throw Error('当前按偶数 MP 投入');
   target=board.tokens.find(v=>v.kind==='npc'&&v.id===targetId&&v.hp>0&&visible(v));
   const catalog=typeof module!=='undefined'?require('./monster-data'):root.MonsterLibrary;
   enemy=catalog.coc.find(v=>v.id===target?.templateId)?.stats?.[5];
   if(!target||!Number.isFinite(enemy))throw Error('需要视线内有意志数据的存活怪物');
  }else{
   if(!w||w.status!=='open'||!w.aldebaran||m.id!=='town-square'||!packed(book,c).some(([,v])=>v.found==='守钟人的铜哨')||book['summon|byakhee'])throw Error('需要毕宿五可见的夜晚、露天广场及铜哨，且本场尚未召来拜亚基');
   minutes=mp*5;san=4;
   if(w.elapsed+minutes/60>10)throw Error('吟唱结束时星象已过');
  }
 }
 if(!Number.isFinite(c.mp)||c.mp<mp||!Number.isFinite(c.pow)||!Number.isFinite(c.san))throw Error('魔法值不足或角色属性不完整');
 const loss=id==='drain'?mp/2:san?random(san):0;
 const first=known.cast?null:test('首次施法 · 困难意志',Math.floor(c.pow/2));
 c.mp-=mp;c.san=Math.max(0,c.san-loss);
 if(id==='seal'){c.pow-=10;c.mp=Math.min(c.mp,Math.floor(c.pow/5));}
 spendTime(minutes);
 const prefix=(first&&!first.ok&&op==='push'?'孤注一掷失败，法术仍结算，严重后果由守密人裁定。':'')+c.name+' · '+name+' · '+(first?first.detail+' · ':'')+(id==='seal'?'永久 POW −10':'MP −'+mp+' · SAN −'+loss)+'。';
 if(first&&!first.ok&&op!=='push'){known.retry=true;return prefix+'未生效，可重学或再次支付代价孤注一掷。';}
 if(first&&!first.ok){
  book['consequence|'+c.id+'|'+id]={owner:c.id,found:name+' · 孤注一掷失败，法术仍生效，严重后果待守密人裁定'};
 }
 known.retry=false;
 known.cast=true;
 if(id==='omen'){
  const r=test('解读预兆',c.pow);
  const found=w.status!=='open'?'交会已过，预兆消散。':r.ok?oracle.choices[decision?.choice===1?1:0]:'预兆散去，无法解读。';
  book[oracle.key]={owner:c.id,found};return prefix+r.detail+'。'+found;
 }
 if(id==='gate')return prefix+(gate&&w.status==='open'?'视野内有时空门，位于 '+String.fromCharCode(65+w.end.x)+(w.end.y+1)+'。':'视野内没有可辨认的活动时空门。');
 if(id==='seal'){
  if(w.status!=='open')return prefix+'仪式已经结束，未能赶在交会前完成。';
  w.sealed=true;return prefix+'旧印已激活，封闭此处的降临通路。';
 }
 if(id==='drain'){
  const rank=(n,p)=>n===1?5:n===100||p<50&&n>=96?-1:n<=p/5?4:n<=p/2?3:n<=p?2:0;
  const x=random(100),y=random(100),a=rank(x,c.pow),b=rank(y,enemy);
  const win=a>b||a===b&&c.pow>enemy;
  if(win){target.hp=Math.max(0,target.hp-mp);target.t=board.at=Date.now();}
  return prefix+'意志对抗 '+x+' / '+y+'。'+(win?'目标损失 '+mp+' HP。':a===b&&c.pow===enemy?'平局，交主持人裁定。':'目标抵抗成功。');
 }
 const r=test('召唤',Math.min(95,mp*10));
 if(!r.ok)return prefix+r.detail;
 const wait=random(10)+random(10);spendTime(wait);
 const found='拜亚基在吟唱结束 '+wait+' 分钟后抵达广场。尚未束缚，由主持人裁定反应与目击理智检定。';
 book['summon|byakhee']={owner:c.id,found};return prefix+r.detail+'。'+found;
}
const api={teach,tomes,available,credit,spells,hints,perform,sources,manuscripts};
if(typeof module!=='undefined')module.exports=api;else root.TownMagic=api;
})(globalThis);

