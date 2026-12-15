const test=require('node:test'),assert=require('node:assert/strict');
const {samples,cues}=require('../src/narrative/combat-sound');
test('命中才追加受击音，预览静音，多次攻击逐次判定',()=>{
 assert.deepEqual(cues({kind:'shot',hit:false}),[['shot',0]]);
 assert.deepEqual(cues({kind:'slash'}),[['swing',0]]);
 assert.deepEqual(cues({kind:'bite',hit:true,previewFreeze:true}),[]);
 assert.deepEqual(cues({kind:'heal'}),[]);
 assert.deepEqual(cues({sequence:[{kind:'shot',hit:true},{kind:'claw',hit:false}]}),[['shot',0],['hit',.31],['swing',.42]]);
});
test('各音效有声、无削波并平滑结束',()=>{
 for(const kind of ['swing','shot','bite','magic','hit']){
  const pcm=samples(kind);
  assert.ok(pcm.some(x=>Math.abs(x)>.02));
  assert.ok(pcm.every(x=>Math.abs(x)<1));
  assert.equal(pcm.at(-1),0);
 }
});
