const test=require('node:test'),assert=require('node:assert/strict'),Sight=require('../src/narrative/table-sight');
const scene=()=>({feetAcross:100,feetDown:65,elements:[{id:'a',visible:true,kind:'investigator',x:32.5,y:50},{id:'b',visible:true,kind:'monster',x:62.5,y:50}],drawings:[{kind:'wall',points:[{x:50,y:0},{x:50,y:100}]}],doors:[{x:10,y:6,edge:'west',state:'closed'}],hazards:[],effect:{source:'b',target:'a'}});
test('关门隐藏怪物与动作，开门仅露出门内视线，暗门需先揭露',()=>{
 const s=scene(),result=()=>Sight.filter(s,Sight.compute(s,'sight'));
 assert.equal(result().elements.length,1);assert.equal(result().effect,null);
 s.doors[0].state='open';assert.equal(result().elements.length,2);
 assert.ok(!Sight.compute(s,'sight').sees({x:62.5,y:20}));
 s.doors[0].secret=true;assert.equal(result().elements.length,1);
 s.doors[0].revealed=true;assert.equal(result().elements.length,2);
});
test('无玩家时全暗，远处灯光不能穿墙，移动或熄灯后重新遮挡',()=>{
 const s=scene(),far={x:87.5,y:50},hero=s.elements[0];
 const sees=()=>Sight.compute(s,'torch').sees(far);
 const light={...far,visible:true,kind:'light'};s.elements.push(light);
 assert.equal(sees(),false);s.doors[0].state='open';assert.ok(sees());
 light.visible=false;assert.equal(sees(),false);
 hero.x=62.5;assert.ok(sees());hero.visible=false;assert.equal(sees(),false);
});
test('墙格挡住视线，不能斜穿拐角',()=>{
 const s=scene();s.drawings=[];s.doors=[];s.terrain={'7,6':'wall'};
 const f=Sight.compute(s,'sight');assert.ok(!f.sees(s.elements[1]));assert.ok(!f.sees({x:37.5,y:58}));
});
