const assert=require('node:assert/strict'),f=require('../exploration'),rules=require('../rules-engine');
const maps=require('../server/story-engine').maps().map(m=>f.doorMap(f.decorate(m)));
for(const m of maps){
 const book={},c={id:'a',system:'coc',name:'Ada'},board={fog:{on:true,cells:{}}};
 const lamps=f.lamps(m,book,'test');
 assert.equal(lamps.length,m.id==='town-square'?4:m.id==='old-chapel'?5:1,m.id);
 for(const l of lamps){
  const pos=l.x+','+l.y,act='lamp:'+pos;
  const run=(action,pc=c)=>f.check(book,m,l,pc,action,null,10,board,[],'test');
  board.fog.cells={[pos]:1};
  run(act);
  if(!l.fixed){
   assert.throws(()=>run(act,{...c,id:'b'}));
   const use='bag:'+JSON.stringify(['use',l.key]);
   run(use);
   assert.throws(()=>run(use));
   if(l.name.includes('手电筒')){
    assert.equal(book[l.key].charge,2);
    book[l.key].charge=0;board.fog.cells={[pos]:1};
    assert.throws(()=>run(use));
    const cell=book['battery|search']={owner:c.id,found:'备用干电池'};
    run(use);assert(cell.spent);assert.equal(book[l.key].charge,2);
   }
  }
  for(const k of Object.keys(board.fog.cells)){
   const [x,y]=k.split(',').map(Number);assert(rules.visibleCell(l,{x,y},m));
  }
 }
}
console.log(maps.length,'maps passed');
