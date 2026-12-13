const f=require('../exploration'),maps=require('../assets/maps/extra-maps.json'),a=require('node:assert/strict');
let keys=0,latches=0;
for(const m of maps)for(const d of f.doorMap(m).doors||[]){
 if(!d.keyId&&!d.latch)continue;
 const c={id:'p',system:'coc'},t={id:'t',cid:'p',...(d.latchSide||d.sides[0])},b={tokens:[t]},s={},book={};
 const meta=()=>f.doorMap(m,s,b),act=(op,n)=>f.changeDoor(meta(),s,b,t,false,d.edge,op,c,book,()=>n);
 if(d.keyId){
  keys++;a.throws(()=>act('open'));a.throws(()=>act('unlock'));a.match(act('pick',80),/失败/);a.throws(()=>act('pick',1));
  f.check(book,meta(),d.spot,c,'object:'+d.spot.x+','+d.spot.y,()=>1);a.equal(book[d.keyId].owner,c.id);
  act('unlock');act('close');
 }else{latches++;if(!d.closed)act('close')}
 act('lock');const old={...t};t.x=-1;a.ok(meta().doors.find(v=>v.edge===d.edge).locked);
 Object.assign(t,old);a.throws(()=>act('open'));act('unlock');
 if(d.keyId){act('close');act('lock');a.match(act('pick',1),/解锁/)}
 else{act('close');act('lock');Object.assign(t,d.sides.find(p=>p.x!==t.x||p.y!==t.y));a.throws(()=>act('unlock'))}
}
console.log({keys,latches})
