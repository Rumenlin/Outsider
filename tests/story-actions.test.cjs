const test=require('node:test'),a=require('node:assert/strict');
const N=require('../server/narrative-scenarios'),create=require('../server/custom-scenario'),A=require('../src/narrative/story-actions');
function setup(){
 const state={system:'dnd',map:{},chars:[],messages:[]};
 const input={title:'回声',notes:'幕后秘密',hook:'前往古墓',maps:['native-crypt-1','native-crypt-1'],
  acts:[{title:'门前',description:'风从门缝穿过',objective:'找到入口'},{title:'归来',description:'石门已经破裂',objective:'带回遗物'}]};
 const narrative=N.start(state,create(input,'dnd'));
 return {input,room:{state,narrative,stage:N.stageFor(narrative,0),rev:0}};
}
test('同图两幕只公开本幕描述和目标，场景仍须主持确认',()=>{
 const {room}=setup(),before=N.publicView(room.narrative);
 a.equal(before.scenes[0].objective,'找到入口');
 a(!/幕后秘密|石门已经破裂|带回遗物/.test(JSON.stringify(before)));
 a.equal(A.options(before)[0].draft,'我提议队伍前往「第2幕 · 归来」。');
 const request={index:1,revision:0,operationId:'next_act_1'};
 a.throws(()=>N.changeScene(room,request,{role:'player'}));
 N.changeScene(room,request,{role:'gm'});
 const after=N.publicView(room.narrative);
 a.equal(after.scenes[1].description,'石门已经破裂');
 a.equal(after.scenes[1].objective,'带回遗物');
 a.equal(after.scenes[0].description,'');
});
test('只列出本幕公开人物、已获线索和开放通路，战斗及结团时隐藏',()=>{
 const {room}=setup(),s=room.narrative;
 s.scenes[0].transitions=[{to:42}];
 s.npcs=[{scene:0,name:'守门人',id:'guard'},{scene:1,name:'旅人',id:'guest'}];
 s.mapPins=[{scene:0,clueId:'a',x:25,y:50},{scene:1,clueId:'b'},{scene:0,clueId:'secret'}];
 s.journal.clues=[{id:'a',title:'门锁'},{id:'b',title:'石碑'}];
 const view=N.publicView(s);
 a.deepEqual(A.options(view).map(v=>[v.type,v.id]),[['talk','guard'],['locate','a'],['discuss','a'],['discuss','b']]);
 view.journal.battle={};a.deepEqual(A.options(view),[]);
 delete view.journal.battle;view.journal.status='finished';a.deepEqual(A.options(view),[]);
});
test('发言保留手写草稿，连点不重复，超长不截断',()=>{
 const input={value:'等一下',maxLength:25,dispatchEvent(e){a.equal(e.type,'input')}};
 A.addDraft(input,'一起出发');A.addDraft(input,'一起出发');
 a.equal(input.value,'等一下\n一起出发');
 a.throws(()=>A.addDraft(input,'字'.repeat(30)));
 a.equal(input.value,'等一下\n一起出发');
});
test('自创剧本兼容旧地图列表，拒绝缺幕及超长描述',()=>{
 const {input}=setup();
 a.throws(()=>create({...input,acts:[]},'dnd'));
 a.throws(()=>create({...input,acts:[{description:'字'.repeat(321)},{}]},'dnd'));
 delete input.acts;
 const s=create(input,'dnd');a.equal(s.scenes[0].name,s.scenes[0].description);
});
test('少量行动直接点选，多项折叠，切幕后旧按钮不会写入草稿',()=>{
 const original=global.document;
 const element=tag=>({tag,children:[],append(child){this.children.push(child)}});
 const input={value:'先等一下',dispatchEvent(){},focus(){},setSelectionRange(){}};
 global.document={createElement:element,getElementById:id=>id==='chatInput'?input:null};
 try{
  const {room}=setup(),s=N.publicView(room.narrative),state={narrativeScenario:s,narrativeStage:{epoch:'a'}};
  let opened=0,message='';
  const render=()=>{const box=element('section');A.render(box,s,()=>state,()=>opened++,v=>message=v);return box.children.at(-1).children[0]};
  const button=render();a.equal(button.tag,'button');button.onclick();
  a.equal(opened,1);a.match(input.value,/先等一下\n我提议/);
  s.npcs=[{id:'a',name:'守门人'},{id:'b',name:'访客'}];
  const menu=render();a.equal(menu.tag,'details');a.equal(menu.children.length,4);
  menu.open=true;menu.children[1].onclick();a.equal(menu.open,false);
  const draft=input.value;state.narrativeStage.epoch='b';menu.children[2].onclick();
  a.equal(input.value,draft);a.match(message,/重新选择/);
  s.journal.battle={};const empty=element('section');A.render(empty,s,()=>state);a.equal(empty.children.length,0);
 }finally{if(original)global.document=original;else delete global.document}
});
