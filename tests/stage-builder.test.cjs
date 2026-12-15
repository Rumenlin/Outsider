const test=require('node:test'),a=require('node:assert/strict'),M=require('../src/narrative/stage-model'),R=require('../src/narrative/stage-routing'),K=require('../src/narrative/stage-kits'),L=require('../src/narrative/stage-library'),Local=require('../src/narrative/local-scenes'),catalog=require('../src/narrative/stage-catalog'),fs=require('node:fs');
test('地图元素按名称、类别及多个关键词搜索，DND与COC目录分别筛选',()=>{
 const dnd=L.entries('dnd'),coc=L.entries('coc');
 a(L.search(dnd,'石柱').some(e=>e.key==='kit-stone-pillar'));
 a(L.search(coc,'档案 书架').some(e=>e.key==='kit-bookshelf'));
 a(L.search(dnd,'红龙','怪物','龙类').length>=2);
 a.equal(L.search(dnd,'病床').length,0);
 a.equal(L.search(coc,'毒针锁').length,0);
 a.equal(L.search(dnd,'','场景模板').length,6);a.equal(L.search(coc,'','场景模板').length,4);
 for(const e of [...dnd,...coc])if(e.src)a(fs.existsSync(e.src));
});
test('完整场景模板同时建立地形与物件，旧版本构造拒绝且不跨规则体系',()=>{
 const s=M.base('blank');const body={action:'construct',target:'crypt',revision:0,operationId:'construct_map_01'};
 const out=M.act(s,body,catalog,'gm');a(Object.keys(out.stage.terrain).length>50);a.equal(out.stage.elements.length,4);
 a.equal(M.act(out.stage,body,catalog,'gm').duplicate,true);
 a.throws(()=>M.act(out.stage,{...body,operationId:'construct_map_02'},catalog,'gm'),/更新/);
 a.throws(()=>M.act(s,{...body,target:'manor'},catalog,'gm'),/体系/);
 a.throws(()=>M.act(s,body,catalog,'player'),/主持人/);
});
test('隐藏陷阱不出现在玩家数据或寻路中，公开和处理分别由主持人操作',()=>{
 let s={...M.base('blank'),elements:[{id:'pc',kind:'investigator',modelKey:'hero-fighter-male',cid:'c',size:'medium',x:12.5,y:18.75,visible:true}]};
 const before=R.route(s,'pc',R.point(s,{x:4,y:2}));
 s=M.act(s,{action:'hazardAdd',preset:'needle',x:20,y:20,revision:0,operationId:'hazard_needle_1'},catalog,'gm').stage;
 const h=s.hazards[0];a.equal(h.spot,20);a.equal(h.disable,15);a.equal(h.save,15);
 a(!JSON.stringify(M.view(s,false)).includes('毒针'));a.equal(R.route(s,'pc',before.to).cost,before.cost);
 a.throws(()=>M.act(s,{action:'hazardReveal',target:h.id,revision:1,operationId:'hazard_player_1'},catalog,'player',['c']),/主持人/);
 s=M.act(s,{action:'hazardReveal',target:h.id,revision:1,operationId:'hazard_reveal_1'},catalog,'gm').stage;
 const publicHazard=M.view(s,false).hazards[0];a.equal(publicHazard.name,'毒针锁');a(!('spot' in publicHazard));a(!('notes' in publicHazard));
 s=M.act(s,{action:'hazardTrigger',target:h.id,revision:2,operationId:'hazard_trigger_1'},catalog,'gm').stage;
 a.equal(s.hazards[0].state,'triggered');a.throws(()=>M.act(s,{action:'hazardTrigger',target:h.id,revision:3,operationId:'hazard_trigger_2'},catalog,'gm'),/已处理/);
 const coc={...M.base('blank'),system:'coc'};a.throws(()=>M.act(coc,{action:'hazardAdd',preset:'needle',x:20,y:20,revision:0,operationId:'hazard_wrong_01'},catalog,'gm'),/当前世界/);
 a(K.hazards.filter(h=>h.system==='coc').every(h=>h.spot===undefined&&h.save===undefined));
});
test('本地保存和导出仅包含场景，导入验证素材、规则体系、隐藏信息与版本',()=>{
 let s=M.act(M.base('blank'),{action:'construct',target:'crypt',revision:0,operationId:'construct_save_1'},catalog,'gm').stage;
 s=M.act(s,{action:'hazardAdd',preset:'net',x:25,y:30,revision:1,operationId:'hazard_save_01'},catalog,'gm').stage;s.roomToken='secret';s.messages=[{text:'private chat'}];s.elements[0].cid='old-player';
 const record=Local.pack(s,'地下墓穴','dnd');a(!JSON.stringify(record).includes('secret'));a(!JSON.stringify(record).includes('private chat'));a(!JSON.stringify(record).includes('old-player'));
 const reloaded=M.importScene(Local.unpack(JSON.parse(JSON.stringify(record))).scene,catalog,'dnd');a.equal(reloaded.hazards[0].revealed,false);a.equal(reloaded.elements.length,4);
 a.throws(()=>Local.unpack({...record,version:999}),/支持/);a.throws(()=>M.importScene({...record.scene,src:'javascript:alert(1)'},catalog,'dnd'),/底图/);
 a.throws(()=>M.importScene(record.scene,catalog,'coc'),/体系/);
 const loaded=M.act(s,{action:'sceneImport',scene:record.scene,revision:2,operationId:'scene_import_01'},catalog,'gm').stage;a.equal(loaded.revision,3);a(loaded.receipts.includes('scene_import_01'));
});
test('COC移动采用平面距离辅助，不套用DND困难地形费用或生物体型通行规则',()=>{
 const s={...M.base('blank'),system:'coc',elements:[{id:'pc',kind:'investigator',modelKey:'coc-investigator',x:12.5,y:18.75,visible:true}],terrain:{'3,2':'rubble'}};
 const route=R.route(s,'pc',R.point(s,{x:4,y:2}),{system:'coc'});a.equal(route.unit,'米');a.equal(route.cost,3);a.equal(route.ruling,true);
});
