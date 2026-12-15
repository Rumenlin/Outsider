const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const scenarios=require('../server/narrative-scenarios');
const root=path.join(__dirname,'..');
test('retired DND adventures cannot be listed or selected',()=>{
 const ids=scenarios.allCatalog().map(s=>s.id);
 for(const {id} of [...require('./fixtures/legacy-short.json'),...require('./fixtures/legacy-public.json')]){
  assert.ok(!ids.includes(id));
  assert.throws(()=>scenarios.select(id,'dnd'));
 }
});
test('Death House uses local artwork on all six floors',{skip:!fs.existsSync(path.join(root,'server/source-adventures.local.json'))},()=>{
 const story=scenarios.select('local-source-map-draft','dnd');
 assert.equal(story.scenes.length,6);
 for(const {stage} of story.scenes){
  assert.ok(stage.elements.length);
  for(const {sourceArt} of stage.elements){
   assert.doesNotMatch(sourceArt,/kit-statue/);
   assert.ok(fs.existsSync(path.join(root,sourceArt)),sourceArt);
  }
 }
});
for(const id of ['dnd-lmop','dnd-doip']){
 test(id+' boards load, connect both ways and preserve edits on return',()=>{
  const s=scenarios.select(id,'dnd');
  const visited=new Set([0]);
  for(const i of visited){
   const scene=s.scenes[i],stage=scenarios.stageFor(s,i);
   assert.equal(stage.sceneKey,'scene:'+scene.id);
   assert.equal(stage.elements.length,scene.stage.elements.length);
   for(const e of stage.elements)if(e.sourceArt)assert.ok(fs.existsSync(path.join(root,e.sourceArt)),e.sourceArt);
   for(const j of scene.connections){
    assert.ok(s.scenes[j].connections.includes(i));
    visited.add(j);
   }
  }
  assert.equal(visited.size,8);
  const room={state:{chars:[],map:{bg:{},tokens:[]},messages:[]},narrative:s,stage:scenarios.stageFor(s,0)};
  scenarios.start(room.state,s);
  room.stage.elements[0].x=23;
  scenarios.switchStage(room,1);
  s.current=1;
  scenarios.switchStage(room,0);
  assert.equal(room.stage.elements[0].x,23);
 });
}
