const a=require('node:assert/strict'),S=require('../../server/narrative-scenarios');
const gm={uid:'gm',role:'gm'},player={uid:'p',role:'player'};
function make(){const state={chars:[{id:'c',name:'艾伦',ownerUid:'p'}],messages:[],map:{tokens:[],combat:{on:false}}};return {state,narrative:S.start(state,S.select('short-1','coc')),rev:0}}
let room=make(),seq=0;function act(action,target,extra={}){const b={action,target,revision:room.rev,operationId:'operation_'+(++seq),...extra},r=S.transact(room,b,gm);if(!r.duplicate){room.state=r.state;room.narrative=r.scenario;if(r.inventory)room.inventory=r.inventory;room.rev++;}return b}
a.throws(()=>S.transact(room,{action:'reveal'},player));a.throws(()=>act('reveal','manifest'));a.equal(room.rev,0);
const b=act('reveal','roster');a.equal(S.transact(room,b,gm).duplicate,true);a.equal(room.narrative.journal.clues.length,1);a.throws(()=>act('reveal','roster'));a.throws(()=>S.transact(room,{action:'time',minutes:15,revision:0,operationId:'stale_op1'},gm));
room.narrative.current=1;act('reveal','ticket');act('time',null,{minutes:30});a.equal(room.narrative.journal.events.length,1);
room.narrative.current=2;act('reveal','manifest');act('reveal','route');act('item','key',{cid:'c'});a.throws(()=>act('item','key',{cid:'c'}));a.equal(room.narrative.journal.items.length,1);
a.throws(()=>act('finish','rescue',{note:'证人尚未救出'}));room.narrative.current=3;act('reveal','testimony');act('item','copy',{cid:'c'});act('time',null,{minutes:30});
room=JSON.parse(JSON.stringify(room));a.equal(room.narrative.journal.clues.length,5);act('finish','cooperate',{note:'带走伊莱，记录马丁合作；魏斯去向待查。'});a.equal(room.narrative.journal.status,'finished');a.equal(room.narrative.journal.summary.items.length,2);a.equal(room.inventory.items.length,2);a.throws(()=>act('time',null,{minutes:5}));
const pub=S.publicView(room.narrative);a(!('secret'in pub));a(pub.npcs.every(n=>!('knows'in n)));a(!('clues'in pub));a.equal(pub.journal.summary.outcome,'保护证人与合作人');
room=make();act('finish','withdraw',{note:'队伍因风险撤离，伊莱仍待救援'});a.equal(room.narrative.journal.summary.outcome,'撤离并保留疑点');
room=make();room.state.messages=[{id:'q',role:'gm',data:{narrative:{kind:'request'}}}];a.throws(()=>act('time',null,{minutes:15}));a.equal(room.narrative.journal.minutes,0);
console.log('Full investigation: two routes, clues, team items, time events, save/restore, endings, permissions, duplicate/stale and pending checks passed');
