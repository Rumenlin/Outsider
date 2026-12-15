const test=require('node:test'),a=require('node:assert/strict'),n=require('../server/narrative-scenarios');
test('叙事战斗按版本推进，检定未结束、玩家操作、重放均不能越过行动者',()=>{
 const room={state:{system:'coc',map:{tokens:[]},chars:[{id:'a',name:'安',system:'coc',dex:70}],messages:[]},rev:2};
 room.narrative=n.start(room.state,n.select('short-1','coc'));
 const gm={uid:'g',role:'gm'};
 let seq=0;
 const command=(action,extra={})=>({action,operationId:'battle_'+(++seq),revision:room.rev,...extra});
 function run(b){
  const r=n.transact(room,b,gm);
  if(!r.duplicate){room.state=r.state;room.narrative=r.scenario;room.rev++}
  return r;
 }
 const rows=[{cid:'a',name:'错误名称',score:70},{name:'车站守卫',score:55,confirmed:true,skill:25,dodge:27,build:0,attacks:1}];
 const start=command('battleStart',{rows});
 a.throws(()=>n.transact(room,start,{role:'player'}),/主持人/);
 a.throws(()=>run(command('battleStart',{rows:[rows[0],rows[0]]})),/不同/);
 run(start);
 const battle=()=>room.narrative.journal.battle;
 a.deepEqual(battle().order,[{cid:'a',name:'安'},{name:'车站守卫'}]);
 a.throws(()=>run(command('finish')),/战斗/);
 room.state.messages.push({id:'q',role:'gm',data:{narrative:{kind:'request',cid:'a'}}});
 a.throws(()=>run(command('battleNext')),/检定/);
 room.state.messages.pop();
 const next=command('battleNext'),stale=command('battleNext');
 run(next);a.equal(run(next).duplicate,true);
 a.throws(()=>run(stale),/更新/);
 a.equal(battle().index,1);
 run(command('battleNext'));a.equal(battle().round,2);
 run(command('battleEnd'));a.equal(battle(),undefined);
 a.throws(()=>run(command('battleNext')),/没有战斗/);
});
