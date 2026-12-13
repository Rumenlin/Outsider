const a=require('node:assert/strict'),test=require('node:test');
const host=require('../server/strict-ai-host'),maps=require('../assets/maps/extra-maps.json');
test('COC 探索按玩家所在地图检定，忽略本地结算和失效场景',async()=>{
 const setup=require('../session-setup').validate({system:'coc',playMode:'exploration',hostMode:'ai'});
 const library=maps.find(m=>m.id==='town-library');
 const action={id:'a',uid:'p',type:'chat',text:'我检查桌面'};
 const room={setup,story:{locations:{p:library.id}},state:{system:'coc',playMode:setup.playMode,
 chars:[{id:'c',ownerUid:'p',name:'Ada',system:'coc',skills:[{name:'侦查',value:50}]}],
 messages:[action],map:{bg:{src:'town'},tokens:[]}},
 scenes:{[library.id]:{bg:{src:library.src},tokens:[{kind:'pc',cid:'c',x:3,y:4},{kind:'npc',name:'隐藏角色'}]}}};
 const answer={kind:'check',cid:'c',skill:'侦查',difficulty:'hard',reason:'光线微弱，可能漏看细节'};
 const {message}=await host.propose(room,action,async(_,ctx)=>{
  a.deepEqual(ctx.exploration,{map:library.name,positions:[{cid:'c',x:3,y:4}]});
  a(!JSON.stringify(ctx).includes('隐藏角色'));return answer;
 });
 a.equal(message.data.narrative.src,library.src);
 a.equal(room.state.map.bg.src,'town');
 a((await host.propose(room,action,async()=>({...answer,reason:'隐藏角色就在这里'}))).error);
 a((await host.propose(room,{...action,type:'rollcc'},a.fail)).skip);
 const roll={id:'r',uid:'p',type:'rollcc',data:{skill:'侦查',coc:{d:20,sv:50,difficulty:'hard'},narrative:{kind:'roll',requestId:message.id,cid:'c'}}};
 room.state.messages.push(message,roll);
 const result=await host.propose(room,roll,async(_,ctx)=>{a.equal(ctx.settled.success,true);return {kind:'result',text:'检查完成。'}});
 a.equal(result.message.data.narrative.kind,'result');
 delete room.scenes[library.id];
 a((await host.propose(room,roll,a.fail)).error);
});
