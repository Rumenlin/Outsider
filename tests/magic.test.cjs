const f=require('../exploration'),magic=require('../magic'),assert=require('node:assert/strict'),maps=require('../assets/maps/extra-maps.json');
const w=f.scriptWorld(maps,{mode:'ritual',source:'town-library',destination:'old-chapel',entity:'外神化身',hour:12,sky:f.skies[0],title:'秘密结局',books:Object.keys(magic.spells),aldebaran:true},'A');
const book={},c={id:'pc',system:'coc',name:'Ada',pow:80,hp:10,mp:16,san:70,int:90};
const board={tokens:[]};
function doIt(id,op='study',extra='',point=null){
 const [,,,map,area]=magic.spells[id],m=maps.find(v=>v.id===(point?.map||map));
 const t=point||m.walkable.map(k=>k.split(',').map(Number)).map(([x,y])=>({x,y})).find(p=>f.site(m,p)===area);
 return f.resolveField(book,m,t,c,'magic:'+op+':'+id+extra,n=>1,10,board,[c],'A',null,w,{choice:'spoiler'});
}
assert.throws(()=>doIt('omen'),/手稿/);
for(const page of magic.manuscripts('A',maps,f.site)){
 const m=maps.find(v=>v.id===page.map);
 const take=()=>f.check(book,m,page,c,'object:'+page.x+','+page.y,()=>1,10,board,[c],'A',null,w);
 assert.match(take(),/背包/);
 assert.throws(take,/已调查/);
 assert.throws(()=>doIt(page.id),/初读/);
 if(['gate','seal'].includes(page.id)){
  assert.throws(()=>doIt(page.id,'read'),/技能/);
  c.skills.push({name:magic.tomes[page.id][0],value:50});
 }
 doIt(page.id,'read');
 assert.throws(()=>doIt(page.id,'read'));
 const k='reading|pc|'+page.id;
 magic.credit(book,k,1);
 Object.assign(book,JSON.parse(JSON.stringify(book)));
 assert.throws(()=>doIt(page.id),/初读/);
 magic.credit(book,k,1);
 doIt(page.id);
}
const msg=doIt('omen','cast');assert(!msg.includes('外神')&&!msg.includes('秘密结局'));const cost=c.mp;
doIt('omen','cast');assert.equal(cost,c.mp);book['story|origin']={found:'ok'};
doIt('omen','cast');assert.equal(cost-4,c.mp);
assert.match(doIt('gate','cast','',w.end),/视野内有/);
book['story|inspect']={found:'ok'};
doIt('seal','cast','',w.end);assert(w.sealed);assert.equal(c.pow,70);
const enemy={kind:'npc',id:'target',templateId:'coc-custom-1',hp:12,...w.end};board.tokens.push(enemy);
doIt('drain','cast',':2:target',w.end);assert.equal(enemy.hp,10);
book['old-chapel|钟楼|search']={found:'守钟人的铜哨',owner:c.id};
doIt('call','cast',':1:',{map:'town-square',x:0,y:0});assert(book['summon|byakhee']);
while(w.status==='open')f.advanceStory(w);assert.equal(w.status,'sealed');
const homes=new Set();
for(let i=0;i<100;i++){
 for(const m of maps.filter(m=>m.id==='family-home'))for(const r of m.rooms)assert(!/金币|怀表|药剂/.test(f.supply(m,r.name,String(i))));
 homes.add(f.supply({id:'villa-upper'},'书房',String(i)));
}
assert.equal(homes.size,3);console.log('Magic, omen, lockout, inventory OK');

assert.deepEqual(magic.available(null),[]);
const other={...w,books:[],status:'open'};
assert.deepEqual(magic.available(other),[]);
const k='spell|pc|gate';
book[k].cast=false;c.mp=10;
const attempt=op=>f.resolveField(book,maps[0],{x:0,y:0},c,'magic:'+op+':gate',n=>n,10,board,[c],'A',null,other);
assert.match(attempt('cast'),/重学/);
assert.throws(()=>attempt('cast'));
assert.match(attempt('push'),/严重后果/);
assert.equal(c.mp,8);assert(book['consequence|pc|gate']);assert(book[k].cast);
console.log('Push and payment OK')

magic.credit(book,'tome|pc|omen',4);
doIt('omen','full');
assert.equal(book['tome|pc|omen'].remaining,8);
assert.throws(()=>doIt('omen','full'));
const student={...c,id:'p2',san:40},lessons={};
magic.teach(lessons,student,'gate','npc','馆员',()=>2);
magic.credit(lessons,'reading|p2|gate',2);
f.resolveField(lessons,maps[0],{x:0,y:0},student,'magic:study:gate',()=>1,10,board,[student],'A');
assert(lessons['spell|p2|gate']);
magic.teach(lessons,student,'seal','entity','梦中来客',()=>1);
assert.equal(student.san,39);assert(lessons['spell|p2|seal']);
console.log('Language, full study and teaching passed');
