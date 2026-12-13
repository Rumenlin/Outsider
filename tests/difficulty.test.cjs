const a=require('node:assert/strict'),f=require('../exploration'),maps=require('../server/story-engine').maps();
const preset=f.expeditions[0];
const draft={...preset,sky:f.skies[0]};
for(const [difficulty,expected] of [['normal',true],['hard',true],['extreme',true]]){
 const w=f.scriptWorld(maps,{...draft,difficulty},'difficulty-test');
 a.equal(w.draft.difficulty,difficulty);a.equal(f.briefing(w,{}).difficulty,difficulty);
 const m=maps.find(m=>m.id===w.start.map),t=w.start;let result;
 f.check({},m,t,{id:'p',name:'测试',system:'coc',skills:[{name:'侦查',value:80}]},'search',()=>60,10,{tokens:[]},[],'difficulty-test',null,w,null,r=>result=r);
 a.equal(result.ok,expected);
}
a.throws(()=>f.scriptWorld(maps,{...draft,difficulty:'invalid'},'test'),/难度/);
console.log('Difficulty persistence, briefing, validation and task thresholds remain unchanged passed');

