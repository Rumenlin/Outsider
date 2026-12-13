const assert=require('node:assert/strict');
const f=require('../exploration'),field=require('../server/field'),gm=require('../server/gm-service');
const room={state:{system:'coc',map:{tokens:[]},messages:[],playMode:'narrative'},members:[{uid:'seed'}],teamApi:{apiKey:'mock'},story:{aiHost:{enabled:true}}};
const draft={title:'守夜',mode:'incident',entity:'深潜者',sky:f.skies[0],source:'town-library',destination:'tide-gate',hour:2};
const old=gm.available;
try{
 gm.available=cfg=>cfg===room.teamApi;
 const ai=field.script(room,{...draft,hostMode:'ai',playMode:'narrative'},0);
 assert.equal(ai.story.aiHost.enabled,true);
 assert.equal(field.script(room,{...draft,hostMode:'ai',playMode:'exploration'},0).state.playMode,'exploration');
 const manual=field.script(room,{...draft,hostMode:'human',playMode:'exploration'},0);
 assert.equal(manual.story.aiHost.enabled,false);
 assert.equal(manual.state.playMode,'exploration');
 assert.equal(room.state.playMode,'narrative');
}finally{gm.available=old}
