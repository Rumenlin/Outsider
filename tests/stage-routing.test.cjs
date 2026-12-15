const test=require('node:test'),a=require('node:assert/strict'),R=require('../src/narrative/stage-routing'),M=require('../src/narrative/stage-model');
function fixture(){return {...M.base('blank'),elements:[{id:'hero',cid:'c',kind:'investigator',modelKey:'hero-fighter-female',size:'medium',x:12.5,y:18.75,visible:true}]};}
test('点击落点计算完整路线，困难地形计入消耗，不要求逐格发送',()=>{
 const s=fixture(),dest=R.point(s,{x:4,y:2});
 a.equal(R.route(s,'hero',dest).cost,10);
 s.terrain={};for(let y=0;y<R.grid(s).rows;y++)s.terrain['3,'+y]='rubble';
 a.equal(R.route(s,'hero',dest).cost,15);
 const out=M.act(s,{action:'move',target:'hero',...dest,expected:{x:12.5,y:18.75},revision:0,operationId:'move_test_01'},[],'player',['c']);
 a.equal(out.stage.elements[0].x,dest.x);a.equal(M.act(out.stage,{action:'move',target:'hero',...dest,revision:0,operationId:'move_test_01'},[],'player',['c']).duplicate,true);
 a.throws(()=>M.act(s,{action:'move',target:'hero',...dest,revision:0,operationId:'move_test_02'},[],'player',['someone']),/自己的/);
});
test('墙线阻挡、矩形边界与大型怪物占格；不能斜穿墙角',()=>{
 const s=fixture();s.terrain={};for(let y=0;y<R.grid(s).rows;y++)s.terrain['3,'+y]='wall';
 a.throws(()=>R.route(s,'hero',R.point(s,{x:4,y:2})),/阻挡/);
 s.elements[0].modelKey='dnd-young-red-dragon';s.elements[0].kind='monster';s.terrain={};
 a.throws(()=>R.route(s,'hero',R.point(s,{x:19,y:2})),/阻挡/);
 a.throws(()=>M.act(s,{action:'terrainPaint',x:3,y:3,kind:'wall',revision:0,operationId:'paint_test_1'},[],'gm'),/棋子/);
 const small=fixture();small.terrain={'3,2':'wall','2,3':'wall'};
 const route=R.route(small,'hero',R.point(small,{x:3,y:3}));a(route.cost>5);
});
test('场景保存包含比例与地形，玩家不能看到隐藏棋子及其动画',()=>{
 const s=fixture();s.feetAcross=150;s.terrain={'5,5':'rubble'};
 let out=M.act(s,{action:'layoutSave',label:'战场',revision:0,operationId:'layout_save_1'},[],'gm').stage;
 out.feetAcross=100;out.terrain={};out=M.act(out,{action:'layoutLoad',target:'layout_save_1',revision:1,operationId:'layout_load_1'},[],'gm').stage;
 a.equal(out.feetAcross,150);a.deepEqual(out.terrain,{'5,5':'rubble'});
 out.elements[0].visible=false;out.motion={id:'hidden_motion',target:'hero',path:[{x:1,y:2}]};
 a.equal(M.view(out,false).elements.length,0);a.equal(M.view(out,false).motion,null);
});
