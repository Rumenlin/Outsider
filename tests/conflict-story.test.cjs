const f=require('../exploration'),maps=require('../assets/maps/extra-maps.json'),a=require('node:assert/strict');
for(const entity of ['修格斯','飞水螅','古老者','伊斯之伟大种族'])for(const destination of f.profiles[entity][4])for(const op of ['preserve','resolve']){
const w=f.scriptWorld(maps,{title:'测试',mode:'incident',source:'town-library',entity,destination,sky:f.skies[0],hour:6},'a'),book={};
const doIt=(v,p=w.end)=>f.storyAction(w,book,maps.find(m=>m.id===p.map),p,{id:'a'},v);
a.throws(()=>doIt('inspect'));doIt('origin',w.start);doIt('inspect');
if(w.conflict){a.throws(()=>doIt('resolve'));doIt('compare');doIt(op);a.throws(()=>doIt(op==='resolve'?'preserve':'resolve'));a.ok(w.outcome)}
else doIt('resolve');
a.equal(w.status,'solved');
}
console.log('22 story runs passed')
