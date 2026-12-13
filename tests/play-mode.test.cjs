const a=require('node:assert/strict'),mode=require('../play-mode'),f=require('../exploration'),maps=require('../server/story-engine').maps(),field=require('../server/field');
a.equal(mode.get({}),'exploration');a.equal(mode.get({playMode:'narrative'}),'narrative');a.equal(mode.get({playMode:'narrative',scriptBrief:{playMode:'exploration'}}),'exploration');
for(const playMode of ['exploration','narrative']){const w=f.scriptWorld(maps,{...f.expeditions[0],sky:f.skies[0],playMode},'mode-test');a.equal(w.draft.playMode,playMode);a.equal(f.briefing(w,{}).playMode,playMode);a.equal(mode.get({scriptWorld:structuredClone(w)}),playMode);}
a.throws(()=>f.scriptWorld(maps,{...f.expeditions[0],sky:f.skies[0],playMode:'invalid'},'mode-test'),/模式/);
const before={tokens:[{id:'p',x:1,y:2}],bg:{src:'map'}},after={tokens:[{id:'p',x:9,y:9}]};
a.equal(mode.protectMap(after,before,'player','narrative'),before);a.equal(mode.protectMap(after,before,'gm','narrative'),after);a.equal(mode.protectMap(after,before,'player','exploration'),after);
a.throws(()=>field.act({state:{playMode:'narrative'}},{role:'player'},{action:'search'}),/主持人裁定/);
console.log('Mode persistence, defaults, invalid input, player map protection and field rejection passed');

for(const action of ['ask:调查桌面','bag:["talk"]','magic:cast:omen','search','door','portal'])a.equal(mode.rejectField({scriptWorld:{draft:{playMode:'narrative'}}},action,'player'),true);
for(const action of ['new-script','advance-script','share-fact','pitch'])a.equal(mode.rejectField({playMode:'narrative'},action,'gm'),false);
a.equal(mode.rejectField({playMode:'narrative'},'portal','gm'),false);a.equal(mode.rejectField({playMode:'exploration'},'search','player'),false);

a.equal(mode.terrain('exploration'),'pixel');a.equal(mode.terrain('narrative'),'line');
const monsters=[{id:'pc',kind:'pc'},{id:'hidden',kind:'npc'},{id:'shown',kind:'npc',presented:true}];a.deepEqual(mode.narrativeTokens(monsters,'player').map(t=>t.id),['pc','shown']);a.equal(mode.narrativeTokens(monsters,'gm').length,3);
