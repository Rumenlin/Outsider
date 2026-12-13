'use strict';
const allowed=new Set(['交谈','发现','调查进展']);
function share(room,user,{factId,recipient}){
 if(user.role!=='gm')throw Error('只有守秘人能分发线索');
 const w=room.story?.world;
 const fact=w?.facts?.[factId];
 if(!fact||fact.id!==factId||!allowed.has(fact.type)||typeof fact.data?.detail!=='string')throw Error('此项不能分发');
 const char=room.state.chars.find(c=>c.id===recipient&&c.ownerUid);
 if(!char)throw Error('请选择有归属的调查员');
 const key=JSON.stringify([factId,recipient]);
 if(w.grants?.[key])return false;
 (w.grants||={})[key]={factId,recipient,minute:Math.round(w.elapsed*60)};
 return true;
}
function read(w,chars,uid){
 const ids=new Set(chars.filter(c=>c.ownerUid===uid).map(c=>c.id));
 return Object.values(w?.grants||{}).filter(g=>ids.has(g.recipient)).map(g=>{
  const f=w.facts[g.factId];
  return {owner:g.recipient,map:f.map,minute:g.minute,type:f.type,speaker:w.people?.[f.data.npc]?.name,text:f.data.detail};
 });
}
module.exports={share,read};
