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
