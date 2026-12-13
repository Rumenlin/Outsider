'use strict';
const {randomUUID}=require('node:crypto');
function createLobby({grace=60000,ttl=90000,now=Date.now}={}){
 const line=new Map();
 let active=null,until=0;
 function sweep(rooms){
  const time=now();
  for(const [id,item] of line)if(item.expires<=time)line.delete(id);
  if(active&&(!rooms[active]||(!rooms[active].clients?.size&&time>=until)))active=null;
 }
 function admit(rooms,id,ticket,creating=false){
  sweep(rooms);
  const group=creating?'create':'join:'+id;
  const item=line.get(ticket);
  const valid=item&&item.group===group;
  if(active===id||(!active&&(!line.size||valid&&line.keys().next().value===ticket))){
   if(valid)line.delete(ticket);
   if(!creating)for(const [key,v] of line)if(v.group===group)line.delete(key);
   active=id;until=now()+grace;
   return null;
  }
  if(!valid&&line.size>=300)return {error:'排队人数已达上限，请稍后再试'};
  const key=valid?ticket:randomUUID();
  line.set(key,{group,expires:now()+ttl});
  const position=Array.from(line.keys()).indexOf(key)+1;
  return {queued:true,position,ticket:key,retryMs:4000,error:'试玩服务器占用中，排队第 '+position+' 位'};
 }
 function disconnected(id){if(active===id)until=now()+grace}
 return {admit,disconnected,allowed:id=>active===id,cancel:ticket=>line.delete(ticket)};
}
module.exports={createLobby};
