const test=require('node:test'),assert=require('node:assert/strict'),N=require('../server/narrative-scenarios');
function table(){
 const state={system:'dnd',chars:[{id:'hero',system:'dnd',name:'薇拉',dex:14,hp:7,hpMax:7,speed:30}],messages:[],map:{combat:{on:false}}};
 const narrative=N.start(state,require('./fixtures/legacy.cjs').select('short-5','dnd')),stage=N.stageFor(narrative,0);
 stage.elements.push({kind:'investigator',id:'actor',cid:'hero',modelKey:'hero-wizard-female',label:'薇拉',visible:true,x:35,y:40},
  ...['g1','g2','g3','g4'].map((id,i)=>({id,kind:i===2?'npc':'monster',label:'地精',modelKey:'dnd-goblin',visible:i!==3,x:50+i*6,y:50,hp:5,hpMax:7})));
 return {state,narrative,stage,rev:0};
}
function execute(r,action,extra={}){
 const b={action,operationId:'quick_battle_'+r.rev,sceneEpoch:r.stage.epoch,revision:r.rev,...extra};
 const out=N.transact(r,b,{role:'gm',uid:'gm'});
 if(!out.duplicate){r.narrative=out.scenario;r.state=out.state;r.stage=out.stage||r.stage;r.rev++;}
 return b;
}
test('剧本一键开战只纳入可见玩家和敌对棋子，伤势与回合联动',()=>{
 const r=table();
 const b=execute(r,'battleStart',{quick:true,rows:[]});
 assert(N.transact(r,b,{role:'gm'}).duplicate);
 const order=r.narrative.journal.battle.order;
 assert.deepEqual(order.map(p=>p.stageId).sort(),['actor','g1','g2']);
 assert.equal(new Set(order.map(p=>p.name)).size,3);
 assert.equal(r.stage.rulesLedger.on,true);
 assert.equal(r.state.narrativeStage,undefined);
 const target=order.findIndex(p=>p.stageId==='g1');
 execute(r,'battleDamage',{target,amount:2});
 assert.equal(r.stage.elements.find(e=>e.id==='g1').hp,3);
 assert.equal(r.stage.elements.find(e=>e.id==='g2').hp,5);
 execute(r,'battleNext');assert.equal(r.stage.rulesLedger.index,1);
 execute(r,'battleEnd');assert.equal(r.stage.rulesLedger.on,false);
});
test('拒绝旧棋盘、隐藏单位、错误角色归属和重复单位',()=>{
 const r=table();
 assert.throws(()=>execute(r,'battleStart',{quick:true,sceneEpoch:'stale'}));
 const hero={cid:'hero',stageId:'actor'},mob={stageId:'g1',modelKey:'dnd-goblin',name:'地精'};
 for(const rows of [[hero,{...mob,stageId:'g4'}],[{...hero,stageId:'g2'},mob],[mob,{...mob,name:'复制'}]])assert.throws(()=>execute(r,'battleStart',{rows}));
 assert.equal(r.rev,0);
});
function playerTable(){
 const r=table();r.state.chars[0].ownerUid='user';
 execute(r,'battleStart',{quick:true});
 for(let n=0;n<3&&r.narrative.journal.battle.order[r.narrative.journal.battle.index].cid!=='hero';n++)execute(r,'battleNext');
 return r;
}
for(const kind of ['dash','dodge','disengage'])test('剧本玩家只在自己的回合使用一次 '+kind,()=>{
 const r=playerTable(),member={role:'player',uid:'user'};
 const b={action:kind==='dash'?'battleSlot':'battleDndAction',...(kind==='dash'?{slot:'dash'}:{kind}),actorId:'actor',operationId:'pc_turn_action',revision:r.rev,expectedScene:r.narrative.current,sceneEpoch:r.stage.epoch};
 const attempt=(extra={},who=member)=>N.transact(r,{...b,...extra},who);
 assert.throws(()=>attempt({},{role:'player',uid:'other'}));
 assert.throws(()=>attempt({actorId:'g1'}));
 assert.throws(()=>attempt({expectedScene:99}));
 assert.throws(()=>attempt({sceneEpoch:'other'}));
 assert.throws(()=>attempt({revision:r.rev-1}));
 assert.throws(()=>attempt({action:'battleNext'}));
 assert.throws(()=>attempt({action:'battleSlot',slot:'reaction'}));
 const out=attempt();
 const row=out.scenario.battleStats[out.scenario.journal.battle.index];
 assert(row[kind]);assert(row.used);
 if(kind!=='dash')assert(out.stage.rulesLedger.creatures.actor[kind]);
 Object.assign(r,{narrative:out.scenario,state:out.state,stage:out.stage||r.stage,rev:r.rev+1});
 assert(attempt().duplicate);
 assert.throws(()=>attempt({operationId:'another_action',revision:r.rev}));
 execute(r,'battleNext');
 assert.throws(()=>attempt({operationId:'wrong_turn',revision:r.rev}));
});
test('自创剧本重复地图按幕校验，倒下角色不能疾走',()=>{
 const create=require('../server/custom-scenario'),r=table();
 const actors=r.stage.elements.filter(e=>['actor','g1'].includes(e.id));
 r.narrative=N.start(r.state,create({title:'双幕',hook:'出发',notes:'',maps:['native-crypt-1','native-crypt-1']},'dnd'));
 r.stage=N.stageFor(r.narrative,0);r.stage.elements.push(...actors);r.state.chars[0].ownerUid='user';
 execute(r,'battleStart',{quick:true});
 if(r.narrative.journal.battle.order[0].cid!=='hero')execute(r,'battleNext');
 const b={action:'battleSlot',slot:'dash',actorId:'actor',operationId:'custom_pc_dash',revision:r.rev,expectedScene:0,sceneEpoch:r.stage.epoch};
 const use=fields=>N.transact(r,{...b,...fields},{role:'player',uid:'user'});
 assert.throws(()=>use({expectedScene:1}),/场景/);
 r.state.chars[0].hp=0;assert.throws(()=>use({}),/状态/);
 r.state.chars[0].hp=7;const result=use({});
 assert(result.scenario.battleStats[result.scenario.journal.battle.index].dash);
});
test('玩家回合栏从当前幕发送闪避，连点只发送一次，提交后显示已使用',async()=>{
 const r=playerTable(),vm=require('node:vm'),fs=require('node:fs');
 const session=require('../src/shared/session-battle'),member={role:'player',uid:'user'};
 const state={...r.state,roomRevision:r.rev,narrativeScenario:N.publicView(r.narrative),narrativeStage:r.stage};
 function apply(book){
  state.sessionBattle=session.view({...book,revision:r.rev},state,'user',false);
 }
 apply(r.narrative);
 const element=()=>({dataset:{},children:[],prepend(x){this.children.unshift(x)},append(x){this.children.push(x)},querySelector(){return null}});
 let calls=0;
 const sandbox={document:{createElement:element},window:{EW_UID:'user',StateSync:{operationId:()=> 'player_ui_test'}},fetch:async(url,opts)=>{
  calls++;assert.equal(url,'api/narrative-action');
  const result=N.transact(r,JSON.parse(opts.body),member);
  apply(result.scenario);
  return {ok:true,json:async()=>({ok:true})};
 }};
 vm.runInNewContext(fs.readFileSync('src/narrative/battle.js','utf8'),sandbox);
 function render(){
  const root=element();
  sandbox.renderStoryBattle(root,state.narrativeScenario.journal,false,{state,esc:x=>x,roomHeaders:()=>({}),toast:msg=>assert.fail(msg)});
  return root.children[0].children.find(el=>el.className==='player-turn-tools');
 }
 const tools=render(),dodge=tools.children.find(b=>b.dataset.turnMove==='dodge');
 assert.match(tools.children[0].textContent,/你的回合/);
 await Promise.all([dodge.onclick(),dodge.onclick()]);
 assert.equal(calls,1);
 const after=render();
 assert.match(after.children[0].textContent,/已闪避/);
 assert(after.children.slice(1).every(b=>b.disabled));
 sandbox.window.EW_UID='other';assert(!render());
});
