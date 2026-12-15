const test=require('node:test'),a=require('node:assert/strict'),S=require('../src/dnd/spell-slots');
const gm={role:'gm'},pc={role:'player',uid:'p'};
function fixture(){
 const book=[],c={system:'dnd',id:'a',ownerUid:'p',class:'法师',level:5,hp:90};
 const state={system:'dnd',chars:[c]};
 let n=0;
 const read=()=>S.read(book,c);
 function send(action,fields={},actor=gm){
  return S.change(book,state,{action,cid:c.id,operationId:'focus_op_'+(++n),key:read().key,revision:read().revision,resetAt:0,...fields},actor);
 }
 function hit(amount,conditions=[]){
  const before=structuredClone(state);c.hp-=amount;
  S.damage(book,before,state,{elements:[{cid:'a',conditions}]});
 }
 return {read,send,hit,book,c};
}
test('同一施法原子扣位，重复不扣，专注替换需确认，法术位用完不覆盖原专注',()=>{
 const {read,send}=fixture(),cast={rank:3,spell:'飞行术',operationId:'cast_once',revision:0};
 send('spend',cast,pc);a(send('spend',cast,pc).duplicate);
 a.deepEqual(read().remaining,[4,3,1]);
 a.throws(()=>send('spend',{rank:3,spell:'加速术'},pc));
 a.equal(read().focus.name,'飞行术');
 send('spend',{rank:3,spell:'加速术',replace:true},pc);
 a.throws(()=>send('spend',{rank:3,spell:'飞行术',replace:true},pc));
 a.equal(read().focus.name,'加速术');
 send('release',{},pc);a.equal(read().focus,null);a.equal(read().remaining[2],0);
});
test('逐次计算专注 DC，零伤害和治疗不触发，成功只处理一项，失败终止专注',()=>{
 const {read,send,hit}=fixture();
 send('focus',{spell:'侦测魔法'},pc);
 hit(0);hit(-1);hit(4);hit(25);hit(30);
 a.deepEqual(read().focus.checks.map(x=>x.dc),[10,12,15]);
 a.throws(()=>send('resolve',{total:12},pc));a.throws(()=>send('resolve',{total:null}));
 const revision=read().revision;
 send('resolve',{total:10});a.equal(read().focus.checks.length,2);
 a.throws(()=>send('resolve',{total:20,revision}));
 send('resolve',{total:11});a.equal(read().focus,null);a.match(read().last,/专注结束/);
 a.deepEqual(read().remaining,[4,3,2]);
});
test('失能、归零、权限隔离和跨体系防护',()=>{
 for(const [amount,status] of [[0,['stunned']],[90,[]]]){
  const {read,send,hit,book,c}=fixture();
  a.throws(()=>send('focus',{spell:'幻术'},{role:'player',uid:'other'}));
  send('focus',{spell:'幻术'},pc);
  a.deepEqual(S.view(book,[c],{role:'player',uid:'other'}),[]);
  S.damage(book,{system:'coc',chars:[c]},{system:'coc',chars:[{...c,hp:1}]});
  a.equal(read().focus.checks.length,0);
  hit(amount,status);a.equal(read().focus,null);
 }
});
