const test=require('node:test'),a=require('node:assert/strict'),B=require('../src/shared/session-battle');
const initial=()=>({system:'dnd',map:{bg:{src:'blank'}},chars:[{id:'hero',name:'战士',ownerUid:'p',system:'dnd',dex:14,hp:20,hpMax:20,speed:30}],messages:[]});
test('桌面战斗：速度、疾走、分次移动、回合刷新、权限及重复请求',()=>{
 let state=initial(),book;let seq=0;const gm={role:'gm',uid:'g'};
 const command=(action,extra={})=>({action,operationId:'battle_test_'+(++seq),sceneSrc:'blank',revision:book?.revision||0,...extra});
 const run=b=>{const out=B.act(state,book,b,gm);state=out.state;book=out.book;return out;};
 const start=command('battleStart',{rows:[{cid:'hero',total:20},{name:'敌人',score:10,total:10,speed:30,stageId:'enemy'}]});
 a.throws(()=>B.act(state,book,start,{role:'player',uid:'p'}),/主持人/);run(start);a.equal(run(start).duplicate,true);
 const e={id:'pc',cid:'hero'};book=B.move(state,book,e,{x:0,y:0},{x:5,y:0},'move_1',100,20);
 a.throws(()=>B.move(state,book,e,{x:5,y:0},{x:20,y:0},'move_2',100,15),/移动额度/);
 run(command('battleSlot',{slot:'dash'}));book=B.move(state,book,e,{x:5,y:0},{x:20,y:0},'move_3',100,30);
 a.equal(book.battleStats[0].move,50);a.equal(book.battleStats[0].used,1);
 a.throws(()=>B.move(state,book,{id:'enemy'},{x:0,y:0},{x:5,y:0},'wrong_turn',100,5),/回合/);
 a.equal(B.view(book,state,'p',false).ownResources.hero.move,50);
 const stale=command('battleNext');run(command('battleNext'));a.throws(()=>run(stale),/更新/);run(command('battleNext'));
 a.equal(book.battleStats[0].move,0);a.equal(book.battleStats[0].dash,undefined);
});
