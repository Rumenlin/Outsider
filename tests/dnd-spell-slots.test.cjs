const test=require('node:test'),a=require('node:assert/strict'),S=require('../src/dnd/spell-slots');
const hero=(name,level)=>({id:'pc',system:'dnd',ownerUid:'p',class:name,level});
test('SRD 5.1 单职业法术位，半施法者与契约魔法',()=>{
 for(const name of ['吟游诗人','牧师','德鲁伊','术士','法师']){
  a.deepEqual(S.profile(hero(name,1)).limits,[2]);
  a.deepEqual(S.profile(hero(name,5)).limits,[4,3,2]);
  a.deepEqual(S.profile(hero(name,20)).limits,[4,3,3,3,3,2,2,1,1]);
 }
 for(const name of ['圣武士','游侠']){
  a.equal(S.profile(hero(name,1)),null);
  a.deepEqual(S.profile(hero(name,2)).limits,[2]);
  a.deepEqual(S.profile(hero(name,9)).limits,[4,3,2]);
  a.deepEqual(S.profile(hero(name,20)).limits,[4,3,3,3,2]);
 }
 for(const [level,rank,max] of [[1,1,1],[2,1,2],[5,3,2],[9,5,2],[11,5,3],[17,5,4]]){
  const p=S.profile(hero('邪术师',level));a.equal(p.limits.length,rank);a.equal(p.limits.at(-1),max);
 }
 for(const c of [hero('战士',3),hero('法师',21),{...hero('法师',3),system:'coc'},{...hero('法师',3),multiclass:true}])a.equal(S.profile(c),null);
});
test('升环消耗只影响指定环阶，休息和补回不能溢出',()=>{
 const c=hero('法师',5),state={system:'dnd',chars:[c]},book=[],gm={role:'gm'},owner={uid:'p',role:'player'};
 let seq=0;
 const apply=(action,rank,who=gm,busy=false)=>S.change(book,state,{action,rank,operationId:'slot_test_'+seq++,cid:'pc',key:'法师-5',resetAt:0,revision:S.read(book,c).revision,confirmed:true},who,busy);
 a.throws(()=>apply('spend',4));a.throws(()=>apply('restore',1));
 apply('spend',3,owner);apply('spend',3,owner);a.throws(()=>apply('spend',3,owner));
 a.deepEqual(S.read(book,c).remaining,[4,3,0]);
 a.throws(()=>apply('restore',3,owner));a.throws(()=>apply('short'));a.throws(()=>apply('long',0,gm,true));
 apply('restore',3);a.deepEqual(S.read(book,c).remaining,[4,3,1]);
 apply('long');a.deepEqual(S.read(book,c).remaining,[4,3,2]);
});
test('契约魔法升级保持消耗，主持人确认短休后恢复',()=>{
 const c=hero('邪术师',2),state={system:'dnd',chars:[c]},book=[],gm={role:'gm'};
 const b={action:'spend',cid:c.id,key:'邪术师-2',rank:1,revision:0,resetAt:0,operationId:'warlock_1'};
 S.change(book,state,b,gm);c.level=3;
 a.deepEqual(S.read(book,c).remaining,[0,1]);
 const rest={...b,key:'邪术师-3',action:'short',operationId:'warlock_2',revision:1};
 a.throws(()=>S.change(book,state,rest,gm));S.change(book,state,{...rest,confirmed:true},gm);
 a.deepEqual(S.read(book,c).remaining,[0,2]);
});
