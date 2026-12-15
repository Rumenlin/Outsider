const a=require('node:assert/strict'),test=require('node:test');
const host=require('../server/strict-ai-host'),maps=require('../assets/maps/extra-maps.json');
test('COC 旧探索设置迁移后，AI只按共享桌面正式检定回应',async()=>{
 const setup=require('../session-setup').validate({system:'coc',playMode:'exploration',hostMode:'ai'});
 const library=maps.find(m=>m.id==='town-library');
 const action={id:'a',uid:'p',type:'chat',text:'我检查桌面'};
 const room={setup,story:{locations:{p:library.id}},state:{system:'coc',playMode:setup.playMode,
 chars:[{id:'c',ownerUid:'p',name:'Ada',system:'coc',skills:[{name:'侦查',value:50}]}],
 messages:[action],map:{bg:{src:'town'},tokens:[]}},
 scenes:{[library.id]:{bg:{src:library.src},tokens:[{kind:'pc',cid:'c',x:3,y:4},{kind:'npc',name:'隐藏角色'}]}}};
 const answer={kind:'check',cid:'c',skill:'侦查',difficulty:'hard',reason:'光线微弱，可能漏看细节'};
 const {message}=await host.propose(room,action,async(_,ctx)=>{
  a.equal(ctx.exploration,undefined);a.equal(setup.playMode,'narrative');
  a(!JSON.stringify(ctx).includes('隐藏角色'));return answer;
 });
 a.equal(message.data.narrative.src,'town');
 a.equal(room.state.map.bg.src,'town');
 room.state.map.tokens.push({kind:'npc',name:'隐藏角色'});a((await host.propose(room,action,async()=>({...answer,reason:'隐藏角色就在这里'}))).error);
 a((await host.propose(room,{...action,type:'rollcc'},async()=>({kind:'unsupported',text:'缺少正式请求'}))).error);
 const roll={id:'r',uid:'p',type:'rollcc',data:{skill:'侦查',coc:{d:20,sv:50,difficulty:'hard'},narrative:{kind:'roll',requestId:message.id,cid:'c'}}};
 room.state.messages.push(message,roll);
 const result=await host.propose(room,roll,async(_,ctx)=>{a.equal(ctx.settled.success,true);return {kind:'result',text:'检查完成。'}});
 a.equal(result.message.data.narrative.kind,'result');
 delete room.scenes[library.id];
 a((await host.propose(room,roll,async()=>({kind:'result',text:'检查完成。'}))).message);
});
