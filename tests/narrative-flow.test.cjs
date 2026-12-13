const a=require('node:assert/strict'),f=require('../narrative-flow');
const chars=[{id:'c',system:'coc',ownerUid:'player'},{id:'d',system:'dnd',ownerUid:'other'}],src='map-a';
const request={id:'q',type:'chat',role:'gm',text:'检定',data:{narrative:{kind:'request',cid:'c',skill:'侦查',reason:'雨水冲淡脚印',src,difficulty:'hard',dc:10}}};
const roll={id:'r',type:'rollcc',data:{skill:'侦查',coc:{d:30,difficulty:'hard'},narrative:{kind:'roll',cid:'c',requestId:'q'}}};
const result={id:'result',type:'chat',role:'gm',text:'发现脚印通往仓库',data:{narrative:{kind:'result',requestId:'q'}}};
a.equal(f.authorize([request],[],chars,'gm','gm',src).length,1);a.equal(f.authorize([request],[],chars,'player','player',src).length,0);
a.equal(f.authorize([roll],[request],chars,'player','player',src).length,1);a.equal(f.authorize([roll],[request],chars,'player','other',src).length,0);a.equal(f.authorize([roll],[request],chars,'player','player','map-b').length,0);
a.equal(f.authorize([roll,{...roll,id:'r2'}],[request],chars,'player','player',src).length,1);a.equal(f.authorize([roll],[request,roll],chars,'player','player',src).length,0);
a.equal(f.authorize([{...roll,secret:true}],[request],chars,'player','player',src).length,0);a.equal(f.authorize([{...roll,data:{...roll.data,skill:'聆听'}}],[request],chars,'player','player',src).length,0);
a.equal(f.authorize([result],[request],chars,'gm','gm',src).length,0);a.equal(f.authorize([result],[request,roll],chars,'gm','gm',src).length,1);a.equal(f.authorize([result],[request,roll],chars,'player','player',src).length,0);
a.equal(f.state([request,roll,result],'q'),'resolved');a.equal(f.state([request,roll],'q'),'rolled');a.equal(f.command(request.data.narrative,'coc'),'/cc 侦查 hard');a.equal(f.command({skill:'调查',dc:15},'dnd'),'/check 调查 dc15');
const cancel={id:'cancel',type:'chat',role:'gm',text:'无需检定',data:{narrative:{kind:'cancel',requestId:'q'}}};
a.equal(f.authorize([cancel],[request],chars,'gm','gm',src).length,1);a.equal(f.authorize([roll],[request,cancel],chars,'player','player',src).length,0);
a.equal(f.authorize([{id:'normal',type:'chat',text:'我去询问报童'}],[request],chars,'player','player',src).length,1);
console.log('Narrative request ownership, duplicate rolls, stale scenes, cancellation and GM results passed');

a.equal(f.open([request]),true);a.equal(f.open([request,roll,result]),false);a.equal(f.open([request,cancel]),false);
a.equal(f.authorize([{...roll,data:{...roll.data,coc:{d:30,difficulty:'normal'}}}],[request],chars,'player','player',src).length,0);

const dq={...request,id:'dq',data:{narrative:{...request.data.narrative,cid:'d',skill:'调查',dc:15}}},dr={id:'dr',type:'rolldnd',data:{skill:'调查',dnd:{dc:15,total:17,mode:''},narrative:{kind:'roll',cid:'d',requestId:'dq'}}};
a.equal(f.authorize([dr],[dq],chars,'player','other',src).length,1);a.equal(f.authorize([{...dr,data:{...dr.data,dnd:{dc:5}}}],[dq],chars,'player','other',src).length,0);
a.equal(f.state(structuredClone([request,roll,result]),'q'),'resolved');

const failed={...roll,data:{...roll.data,coc:{...roll.data.coc,meetsDifficulty:false}}};
a.equal(f.canPush([request,failed],request),true);a.equal(f.canPush([request,{...failed,data:{...failed.data,coc:{...failed.data.coc,meetsDifficulty:true}}}],request),false);
const pushed={...request,id:'pq',data:{narrative:{...request.data.narrative,pushOf:'q',method:'改用撬棍撬开门',consequence:'守夜人听见响声并报警'}}};
a.equal(f.authorize([pushed],[request,failed],chars,'gm','gm',src).length,1);a.equal(f.authorize([pushed],[request,failed,pushed],chars,'gm','gm',src).length,0);a.equal(f.canPush([pushed,{...failed,data:{...failed.data,narrative:{kind:'roll',requestId:'pq'}}}],pushed),false);
for(const activity of ['combat','luck']){const q={...request,data:{narrative:{...request.data.narrative,activity}}};a.equal(f.canPush([q,failed],q),false);}
const bonus={...request,data:{narrative:{...request.data.narrative,modifier:2}}};a.equal(f.command(bonus.data.narrative,'coc'),'/cc 侦查 hard +2');a.equal(f.authorize([roll],[bonus],chars,'player','player',src).length,0);
const lucky={...request,data:{narrative:{...request.data.narrative,skill:'幸运',difficulty:'hard'}}};a.equal(f.authorize([lucky],[],chars,'gm','gm',src).length,0);

a.equal(f.authorize([{...request,data:{narrative:{...request.data.narrative,skill:'万能调查'}}}],[],chars,'gm','gm',src).length,0);

const aq={...dq,id:'aq',data:{narrative:{...dq.data.narrative,skill:'力量',checkType:'attack'}}},ar={...dr,data:{skill:'力量 攻击',dnd:{dc:15,mode:'',attack:true},narrative:{kind:'roll',cid:'d',requestId:'aq'}}};
a.equal(f.authorize([ar],[aq],chars,'player','other',src).length,1);a.equal(f.authorize([{...ar,data:{...ar.data,dnd:{dc:15,mode:'',attack:false}}}],[aq],chars,'player','other',src).length,0);
const sq={...aq,id:'sq',data:{narrative:{...aq.data.narrative,checkType:'save'}}},sr={...ar,data:{skill:'力量 豁免',save:true,dnd:{dc:15,mode:'',attack:false},narrative:{kind:'roll',cid:'d',requestId:'sq'}}};a.equal(f.command(sq.data.narrative,'dnd'),'/save 力量 dc15');a.equal(f.authorize([sr],[sq],chars,'player','other',src).length,1);
const rules=require('../rules-engine');a.equal(rules.d20([20],0,30).levelId,'failure');a.equal(rules.d20([1],30,10).levelId,'success');a.equal(rules.d20([20],0,30,{attack:true}).levelId,'critical');a.equal(rules.d20([1],30,10,{attack:true}).levelId,'fumble');a.equal(rules.d20([7,18],0,10,{adv:true,dis:true}).d20,7);a.equal(rules.deathSave({},1).failures,2);a.equal(rules.deathSave({},20).hp,1);
