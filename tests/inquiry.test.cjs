const f=require('../exploration'),maps=require('../assets/maps/extra-maps.json'),a=require('node:assert/strict');
const event=f.buildEvidence(maps,'abc'),map=maps.find(m=>m.id===event.segments[0].map),t=event.segments[0].points[0];
let rolls=0;const book={},ask=(q,decision)=>f.resolveField(book,map,t,{id:'x',name:'测试',system:'coc'},'ask:'+q,()=>{rolls++;return 1},10,{tokens:[]},[],'abc',[event],null,decision);
a.match(ask('闻闻血迹的味道'),/铁锈/);
a.match(ask('检查足迹形状'),/鞋跟/);
a.match(ask('这是什么样的',{kind:'shape',focus:'source'}),/不能确定/);
a.equal(rolls,1);
console.log('ok',ask('检查房间'));
