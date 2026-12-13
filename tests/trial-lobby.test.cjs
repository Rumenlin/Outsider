const test=require('node:test'),a=require('node:assert/strict'),{createLobby}=require('../server/trial-lobby');
test('试玩排队：队友加入、断线保护、依次放行、取消和过期',()=>{
 let time=0;
 const lobby=createLobby({now:()=>time,grace:60,ttl:90});
 const rooms=Object.fromEntries(['a','b','c','d'].map(k=>[k,{clients:new Set()}]));
 a.equal(lobby.admit(rooms,'a'),null);
 rooms.a.clients.add(1);time=100;
 const b=lobby.admit(rooms,'b',null,true),c=lobby.admit(rooms,'c',null,true);
 a.equal(b.position,1);a.equal(c.position,2);a.equal(lobby.admit(rooms,'a'),null);
 rooms.a.clients.clear();lobby.disconnected('a');time=155;
 a.equal(lobby.admit(rooms,'b',b.ticket,true).position,1);
 time=161;a.equal(lobby.admit(rooms,'c',c.ticket,true).position,2);
 a.equal(lobby.admit(rooms,'b',b.ticket,true),null);
 a.equal(lobby.allowed('a'),false);a.equal(lobby.allowed('b'),true);
 lobby.cancel(c.ticket);a.equal(lobby.admit(rooms,'d').position,1);
 time=300;a.equal(lobby.admit(rooms,'c'),null);
});
