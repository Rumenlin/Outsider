const assert=require('node:assert/strict'),f=require('../exploration'),maps=require('../assets/maps/extra-maps.json'),m=maps.find(m=>m.id==='town-library'),seed='seed',npc=f.resident(m,seed),book={};
const w=f.scriptWorld(maps,{title:'借阅者',mode:'incident',entity:'深潜者',source:m.id,destination:'tide-gate',hour:4,sky:f.skies[0]},seed);
let rolls=0,visible,score=42;
function ask(id,q){
 visible=null;
 return f.resolveField(book,m,npc,{id,name:id,system:'coc',skills:[{name:'说服',value:70}]},'ask:对白·'+q,n=>{rolls++;return n===10?1:score},10,{tokens:[]},[],seed,null,w,null,r=>visible=r);
}
ask('a','你好');assert.equal(rolls,0);
const insight=ask('a','观察他的神情');assert(!visible);assert(!/骰|成功|失败|42/.test(insight));
assert.equal(insight,ask('a','心理学'));assert.equal(rolls,1);
w.people[npc.id].skills['心理学']=60;
ask('a','我劝他帮忙调查');assert(!visible.ok);assert.equal(rolls,2);assert.match(visible.detail,/35/);
ask('a','我恐吓他交代线索');assert.equal(rolls,2);
score=15;ask('a','孤注一掷，提出由我承担全部责任');assert(visible.ok);
assert.equal(f.modifier(book,m,npc.target,{id:'a',system:'coc'},'search',{}).mode,'bonus');
ask('a','孤注一掷，我愿意写一封保证书');assert.equal(rolls,3);
for(const [q,s] of [['我恐吓他交代线索','恐吓'],['我冒充警察要求他配合','话术'],['我套近乎让他帮忙','魅惑']]){
 ask(s,q);assert.equal(visible.skill,s);assert(!visible.allTens);
}
assert(!JSON.stringify(f.briefing(w,book)).includes('暗骰'));
