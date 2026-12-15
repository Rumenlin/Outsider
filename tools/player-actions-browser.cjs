const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const page=await browser.newPage();
 page.setDefaultTimeout(2300);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL('index.html').href+'?system=dnd&prepare=1');
 await page.evaluate(()=>{
 const v=EW.getState(),s=v.narrativeStage;
 v.isGM=false;v.narrativeScenario=null;
 v.map.bg.src=s.src=s.sceneSrc='assets/maps/adventures/native-frontier-1.svg';
 s.feetAcross=100;s.feetDown=65;s.system='dnd';
 v.chars=[{id:'p',ownerUid:window.EW_UID,system:'dnd',name:'Rin',class:'法师',ac:13,abilityIds:DndAbilityReference.uiEntries().filter(e=>['Fireball','Shield'].includes(e.name)).map(e=>e.id),hp:14,hpMax:14,speed:30,weapons:[{name:'A'}]}];
 s.elements=[{id:'pc',cid:'p',modelKey:'hero-fighter-female',kind:'investigator',label:'Rin',x:42.5,y:50},
 ...['first','enemy'].map((id,i)=>({id,label:id,modelKey:'dnd-goblin',kind:'monster',x:62.5+i*10,y:50}))].map(u=>({...u,size:'medium',visible:true,facing:'right'}));
 v.sessionBattle={revision:1,ownResources:{p:{speed:30,move:20}},journal:{battle:{round:1,index:0,order:[{name:'Rin',cid:'p',stageId:'pc'},{name:'enemy',stageId:'enemy'}]}}};
 NarrativeStage.render(v);SessionBattleUI.render(v);
 document.getElementById('chatInput').value='draft';
 });
 const click=selector=>page.locator(selector).evaluate(b=>b.click());
 const known=await page.evaluate(()=>{
  const key=DndAbilityReference.uiEntries().find(e=>e.modelKey&&e.text.includes('The fanatic is a 4th-level')).modelKey;
  return AbilityPanel.available({modelKey:key},EW.getState()).filter(e=>e.group==='法术').map(e=>e.name);
 });
 assert.ok(known.includes('Shield of Faith')&&!known.includes('Shield'));
 await click('[data-stage-element="pc"]');
 assert.equal(await page.locator('#pawnActions,.stage-casting').count(),0);
 const right=()=>page.locator('[data-stage-element="pc"]').click({button:'right'});
 await right();
 const dock=page.locator('#stageActionMenu');
 assert.match(await dock.textContent(),/攻击.*疾走.*撤离.*闪避/);
 assert.equal(await dock.locator('#stageRemove').count(),0);
 await page.evaluate(()=>{document.getElementById('chatInput').value='';});
 await dock.screenshot({path:'work/pawn-actions.png'});
 await page.evaluate(()=>{document.getElementById('chatInput').value='draft';});
 const setState=async(spent,hp)=>page.evaluate(([spent,hp])=>{
  const v=EW.getState();v.sessionBattle.ownResources.p.action=spent;v.chars[0].hp=hp;
  v.sessionBattle.revision++;NarrativeStage.render(v);
 },[spent,hp]).then(right);
 await setState(true,14);
 assert.match(await dock.textContent(),/动作已用/);
 assert.doesNotMatch(await dock.textContent(),/攻击|疾走/);
 await setState(false,0);
 assert.match(await dock.textContent(),/无法行动/);
 assert.equal(await dock.locator('.stage-casting').count(),0);
 await setState(false,14);
 await page.fill('.pawn-skills input','护盾术');
 await click('.pawn-skills .cast-results button:first-child');
 assert.equal(await page.locator('.cast-target').count(),1);
 assert.equal(await page.locator('.cast-target').getAttribute('data-stage-element'),'pc');
 await page.keyboard.press('Escape');
 await right();await page.fill('.pawn-skills input','火球术');
 await click('.pawn-skills .cast-results button:first-child');
 await click('[data-stage-element="enemy"]');
 assert.match(await page.evaluate(()=>EW.getState().messages.at(-1).text),/enemy.*火球术/);
 assert.equal(await page.locator('#proposalReason').count(),0);
 assert.equal(await page.locator('#stageActionMenu').count(),0);
 await right();await click('.pawn-skills > button:first-child');
 await page.fill('#abilitySearch','火球术');
 await click('[data-ability-entry]:first-child');
 assert.equal(await page.locator('.cast-target').count(),3);
 await page.keyboard.press('Escape');
 assert.equal(await page.inputValue('#chatInput'),'draft');
 await page.evaluate(()=>EW.closeModal());
 await click('.player-turn-tools button:first-child');
 assert.equal(await page.evaluate(()=>NarrativeStage.selectedId()),'pc');
 const pawn=id=>page.locator('[data-stage-element="'+id+'"]');
 for(const id of ['pc','enemy']){
  if(await page.evaluate(()=>NarrativeStage.selectedId())!==id)await pawn(id).click();
  assert.equal(await page.evaluate(()=>NarrativeStage.selectedId()),id);
  await pawn(id).click();
  assert.equal(await page.evaluate(()=>NarrativeStage.selectedId()),null);
  assert.equal(await page.locator('.stage-unit.selected,#stageActionMenu').count(),0);
 }
 await pawn('pc').click();
 await pawn('enemy').click({button:'right'});
 await click('#stageActionMenu button:first-of-type');
 assert.equal(await page.inputValue('#characterAttackTarget'),'enemy');
 await page.evaluate(()=>EW.closeModal());
 const grid=await page.getAttribute('#stageGrid','aria-pressed');
 for(const key of ['a','f','g','/'])await page.keyboard.press(key);
 assert.equal(await page.locator('#modalBackdrop.show').count(),0);
 assert.equal(await page.getAttribute('#stageGrid','aria-pressed'),grid);
 assert.equal(await page.evaluate(()=>document.activeElement.id==='chatInput'),false);
 await page.fill('#chatInput','查看脚印');
 await page.keyboard.type('agf');
 assert.equal(await page.getAttribute('#stageGrid','aria-pressed'),grid);
 await page.click('#chatActionCheck');
 assert.equal(await page.evaluate(()=>EW.getState().messages.at(-1).data.narrative.reason),'查看脚印agf');
 assert.equal(await page.inputValue('#chatInput'),'');
 const preview=(x=.75)=>page.evaluate(x=>{
  const board=document.getElementById('stageBoard'),r=board.getBoundingClientRect();
  board.dispatchEvent(new PointerEvent('pointermove',{clientX:r.left+r.width*x,clientY:r.top+r.height*.50}));
  return document.getElementById('stageMovePreview').textContent;
 },x);
 assert.match(await preview(.62),/移动后剩/);
 assert.match(await preview(),/超出移动额度/);
 await page.evaluate(()=>{
  const v=EW.getState();v.sessionBattle.journal.battle.index=1;
  v.sessionBattle.revision++;NarrativeStage.render(v);
 });
 assert.match(await preview(),/请等待该棋子的回合/);
 await right();assert.doesNotMatch(await dock.textContent(),/攻击|疾走|撤离|闪避/);
 assert.match(await dock.textContent(),/等待回合/);
 await page.evaluate(async()=>{
  const v=EW.getState(),p=v.messages.find(m=>m.data?.narrative?.cast).data.narrative.cast;
  v.isGM=true;v.sessionBattle=null;
  NarrativeStage.render(v);
  await NarrativeStage.approveCast(p);
 });
 assert.equal(await page.evaluate(()=>EW.getState().narrativeStage.effect?.abilityName),'Fireball');
 assert.equal(await page.locator('#stageEffects').count(),0);
 assert.deepEqual(errors,[]);
 console.log('Player actions OK');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});


