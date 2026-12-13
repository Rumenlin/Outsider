const a=require('node:assert/strict'),host=require('../server/strict-ai-host');
const char={id:'c',name:'Ada',system:'coc',ownerUid:'p',skills:[{name:'侦查',value:50}]};
const action={id:'a',uid:'p',role:'',type:'chat',text:'我查看桌面'},room={state:{system:'coc',sceneName:'图书馆',chars:[char],messages:[action],map:{bg:{src:'map'},tokens:[]}}};
(async()=>{
 const check=await host.propose(room,action,async()=>({kind:'check',cid:'c',skill:'侦查',difficulty:'hard',dc:10,modifier:0,reason:'桌面杂乱，遗漏会失去线索'}));a.equal(check.message.data.narrative.skill,'侦查');
 a((await host.propose(room,action,async()=>({kind:'check',cid:'c',skill:'万能术',difficulty:'normal',reason:'任意能力'}))).error);
 a((await host.propose(room,action,async()=>({kind:'narration',text:'造成 20 点伤害'}))).error);
 a((await host.propose(room,action,async()=>({kind:'unsupported',text:'职业特性'}))).error);
 a.equal((await host.propose(room,action,async()=>({kind:'narration',text:'馆员停下手中的工作，等你说明来意。'}))).message.type,'chat');
 const req=check.message,roll={id:'r',uid:'p',type:'rollcc',data:{skill:'侦查',coc:{d:20,sv:50,difficulty:'hard'},narrative:{kind:'roll',requestId:req.id,cid:'c'}}};room.state.messages=[action,req,roll];
 const result=await host.propose(room,roll,async(_,ctx)=>{a.equal(ctx.settled.success,true);return {kind:'result',text:'你找到了被夹在书页中的便签。'};});a.equal(result.message.data.narrative.kind,'result');
 a.equal(host.numericResult({data:{dnd:{rolls:[20],mod:0,dc:30,attack:true}}}).outcome,'critical');
 a(host.forbidden('深潜者正藏在那里',{state:{map:{tokens:[{kind:'npc',name:'深潜者 · 遭遇'}]}}}));
 console.log('Strict AI check validation, mechanical claims, unsupported rules, settled results and hidden monsters passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
