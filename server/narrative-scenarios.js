const catalog=require('./narrative-scenarios.json');
function select(id,system){const s=catalog.find(s=>s.id===id&&s.system===system);if(!s)throw Error('请选择当前世界的叙事剧本');return structuredClone(s)}
function publicView(s){if(!s)return null;return {journal:s.journal||{clues:[],items:[],minutes:0,status:'open'},npcs:(s.npcs||[]).filter(n=>n.scene===(s.current||0)).map(({id,name,appearance})=>({id,name,appearance})),id:s.id,title:s.title,hook:s.hook,current:s.current||0,scenes:s.scenes.map(({id,name,src,description,connections})=>({id,name,src,description,connections}))}}
function start(state,s){s.current=0;s.journal={clues:[],items:[],minutes:0,status:'open',events:[],summary:null};state.playMode='narrative';state.sceneName=s.scenes[0].name;state.map.bg={src:s.scenes[0].src,fit:'contain',dim:0};state.map.tokens=[];state.map.fog={on:false,cells:{}};state.gmNotes='【主持专用】'+s.secret+'\n'+s.guidance+'\n'+s.scenes.map(v=>v.name+'：'+v.clue).join('\n')+'\n'+s.ending;state.messages.push({id:'opening_'+require('crypto').randomUUID(),type:'chat',role:'gm',uid:'ai-host',author:'主持',text:s.hook,secret:false,ts:Date.now(),time:new Date().toLocaleTimeString('zh-CN')});return s}
module.exports={catalog,select,publicView,start};

function transact(room,b,member){
 if(member?.role!=='gm'){
  const battle=room.narrative?.journal?.battle;
  const cid=battle?.order[battle.pending?.target]?.cid;
  if(b.action!=='battleDefend'||!cid||!member?.uid||!room.state.chars.some(c=>c.id===cid&&c.ownerUid===member.uid)||!['fight','dodge'].includes(b.mode))throw Error('只有主持人可确认调查结果');
 }
 if(!room.narrative)throw Error('当前没有叙事剧本');
 if(typeof b.operationId!=='string'||!/^[a-zA-Z0-9_-]{8,80}$/.test(b.operationId))throw Error('操作标识无效');
 if((room.narrative.receipts||[]).includes(b.operationId))return {duplicate:true};
 if(b.revision!==room.rev)throw Error('房间已更新，请重新确认');
 if(room.state.map.combat?.on||require('../narrative-flow').open(room.state.messages))throw Error('请先完成当前检定或战斗');
 const scenario=structuredClone(room.narrative),state=structuredClone(room.state);
 const j=scenario.journal||={clues:[],items:[],minutes:0,status:'open',events:[],summary:null};j.events||=[];
 if(j.status!=='open')throw Error('本团已结束，记录已锁定');
 let text='',inventory;
 if(j.battle||['battleStart','battleEnd','battleNext'].includes(b.action)){
  text=require('./narrative-battle')(scenario,state,b);
  if(['battleDamage','battleSave'].includes(b.action)){
   inventory=structuredClone(room.inventory||require('../src/narrative/gm-inventory').base());
   inventory.revision++;
  }
 }else if(b.action==='reveal'){
  const c=(scenario.clues||[]).find(c=>c.id===b.target&&c.scene===scenario.current);if(!c)throw Error('当前地点没有这条线索');
  if(j.clues.some(v=>v.id===c.id))throw Error('线索已记录');
  j.clues.push({id:c.id,title:c.title,text:c.text,scene:scenario.scenes[c.scene].name});text='发现线索 · '+c.title+'：'+c.text;
 }else if(b.action==='item'){
  const item=(scenario.items||[]).find(i=>i.id===b.target&&i.scene===scenario.current);if(!item)throw Error('当前地点没有此物品');
  const c=state.chars.find(c=>c.id===b.cid);if(!c)throw Error('请选择接收物品的角色');
  if(j.items.some(i=>i.id===item.id))throw Error('物品已发放');
  inventory=require('../src/narrative/gm-inventory').act(room.inventory,{action:'grant',name:item.name,description:item.description,reason:'主持确认在'+scenario.scenes[item.scene].name+'取得剧情物品',quantity:1,cid:c.id,sourceKey:scenario.id+':'+item.id,operationId:b.operationId,revision:(room.inventory?.revision||0)},state.chars,state.system||scenario.system,'gm').inventory;
  j.items.push({id:item.id,name:item.name,description:item.description,cid:c.id,owner:c.name});text='队伍物品 · '+item.name+'（保管：'+c.name+'）';
 }else if(b.action==='time'){
  if(![5,15,30].includes(b.minutes))throw Error('请选择5、15或30分钟');
  const before=j.minutes;j.minutes+=b.minutes;
  text='主持确认调查用时 · '+b.minutes+'分钟（累计'+j.minutes+'分钟）';
  for(const event of scenario.clockEvents||[])if(event.at>before&&event.at<=j.minutes){j.events.push({...event});text+='。'+event.text}
 }else if(b.action==='finish'){
  const end=(scenario.outcomes||[]).find(e=>e.id===b.target);if(!end)throw Error('请选择结局');
  if(!end.require.every(id=>j.clues.some(c=>c.id===id)))throw Error('尚未记录此结局所需的事实');
  if(typeof b.note!=='string'||!b.note.trim()||b.note.length>600)throw Error('请填写队伍选择与未解决事项（600字以内）');
  j.status='finished';j.summary={outcome:end.name,text:end.text,note:b.note.trim(),minutes:j.minutes,clues:j.clues.map(c=>c.title),items:j.items.map(i=>i.name+' · '+i.owner),finishedAt:Date.now()};text='结团 · '+end.name+'。'+end.text+'\n队伍记录：'+j.summary.note;
 }else throw Error('未知调查操作');
 scenario.receipts=[...(scenario.receipts||[]),b.operationId].slice(-500);
 state.messages.push({id:'journal_'+b.operationId,type:'chat',role:'gm',uid:member.uid,author:'调查记录',text,secret:false,ts:Date.now(),time:new Date().toLocaleTimeString('zh-CN')});state.messages=state.messages.slice(-500);
 return {scenario,state,inventory};
}
module.exports.transact=transact;
