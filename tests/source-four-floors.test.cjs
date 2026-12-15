const a=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),S=require('../server/narrative-scenarios'),R=require('../src/narrative/stage-routing'),M=require('../src/narrative/stage-model');
const file=path.join(__dirname,'../server/source-adventures.local.json');
test('本机四层按原楼梯整队衔接，秘密门与锁门受控，原生遭遇占位合法', {skip:!fs.existsSync(file)},()=>{
 const narrative=JSON.parse(fs.readFileSync(file,'utf8'))[0];a(narrative.scenes.length>=4);narrative.current=0;narrative.journal={status:'open',clues:[],events:[]};
 const room={narrative,rev:0,state:{system:'dnd',chars:[{id:'party',system:'dnd'}],messages:[],map:{combat:{on:false}}}};room.stage=S.stageFor(narrative,0);room.stage.elements.push({id:'party',cid:'party',kind:'investigator',visible:true,size:'medium',modelKey:'hero-fighter-male',...R.point(room.stage,{x:1,y:9})});
 let seq=0;const move=index=>S.changeScene(room,{index,revision:room.rev,expectedScene:room.narrative.current,sceneEpoch:room.stage.epoch,operationId:'local_floor_'+(++seq)},{role:'gm'});
 const action=body=>{const out=S.transact(room,{...body,revision:room.rev,operationId:'local_action_'+(++seq)},{role:'gm',uid:'gm'});room.narrative=out.scenario;room.state=out.state;if(out.stage)room.stage=out.stage;room.rev++;return out;};
 const door=source=>{const d=room.stage.doors.find(d=>d.sourceId===source);a(d);room.stage=M.act(room.stage,{action:'doorEdit',target:d.id,state:'open',revision:room.stage.revision,operationId:'local_door_'+(++seq)},[], 'gm').stage;};
 const encounter=target=>action({action:'encounterReveal',target,confirmed:true,expectedScene:room.narrative.current,sceneEpoch:room.stage.epoch});
 move(1);move(2);a.equal(room.stage.elements.filter(e=>e.cid).length,1);a.throws(()=>move(3));
 encounter('source-animated-armor');a.equal(room.stage.elements.find(e=>e.sourceInstance==='death-house-armor').hp,33);a.equal(room.stage.elements.find(e=>e.sourceId==='death-house-third_armor').visible,false);
 door('death-house-third_secret-upper');const t=room.narrative.scenes[2].transitions.find(t=>t.secret);action({action:'transitionReveal',target:t.id,confirmed:true});a(room.stage.elements.find(e=>e.sourceId==='death-house-third_wood-stairs').visible);move(3);
 a.throws(()=>encounter('source-children'));door('death-house-attic_children-room');encounter('source-children');const children=room.stage.elements.filter(e=>e.sourceInstance?.startsWith('death-house-')&&e.variantId);a.equal(children.length,2);a(children.every(e=>e.hp===35&&e.size==='small'&&e.faction==='neutral'));for(const e of children)a(R.placement({...room.stage,elements:room.stage.elements.filter(v=>v.id!==e.id)},e,room.state));
 a.equal(S.publicView(room.narrative).scenes[3].encounters,undefined);move(2);move(1);move(0);move(1);move(2);a.equal(room.stage.elements.filter(e=>e.sourceInstance==='death-house-armor').length,1);
});
