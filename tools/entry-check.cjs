const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
const probe=require('node:net').createServer().listen(0,'127.0.0.1');
await require('node:events').once(probe,'listening');
const port=probe.address().port;
await new Promise(r=>probe.close(r));
fs.mkdirSync('work',{recursive:true});
const dir=fs.mkdtempSync(require('os').tmpdir()+'/act-map-');
const srv=require('child_process').spawn(process.execPath,['server/server.js'],{env:{...process.env,PORT:String(port),RPG_DATA_DIR:dir},windowsHide:true,stdio:'ignore'});
let b;
try{
 b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',ignoreDefaultArgs:['--disable-back-forward-cache']});
 const page=await b.newPage(),url='http://127.0.0.1:'+port+'/home.html';
 page.setDefaultTimeout(4500);page.on('pageerror',e=>console.log(e.message));
 for(let i=0;i<40;i++){try{await page.goto(url);break;}catch{await page.waitForTimeout(100);}}
 await page.click('.world-dnd');
 await page.click('#setupNext');
 await page.waitForURL('**/index.html*');
 await page.waitForSelector('#modalBackdrop.show #f_name');
 await page.goBack({waitUntil:'commit'});
 await page.locator('#setupNext:enabled').waitFor();
 await page.selectOption('#scenario','local-source-map-draft');
 await page.click('#setupNext');
 await page.waitForURL('**/index.html?room=*');
 assert.equal(await page.locator('#stageAdd').count(),0);
 await page.fill('#f_name','Rin');
 await page.selectOption('#f_class',{label:'法师'});
 await page.fill('#f_level','5');
 await page.fill('#knownAbilities input','火球术');
 await page.click('#knownAbilities button');
 await page.click('#btnSaveChar');
 await page.locator('#stageBoard .stage-module').first().waitFor();
 assert.match(await page.locator('body').innerText(),/死亡之屋/);
 await page.waitForSelector('.stage-casting');
 await page.waitForFunction(()=>EW.getState().chars[0]?.abilityIds?.length===1);
 const bounds=await page.locator('#stageBoard').boundingBox();
 await page.locator('#stageBoard').click({position:{x:bounds.width*.4,y:bounds.height*.5}});
 await page.waitForSelector('#stageBoard .stage-unit');
 await page.locator('#stageBoard .stage-unit').first().click({button:'right'});
 await page.waitForSelector('.pawn-skills .cast-results button');
 assert.equal(await page.locator('.pawn-skills .cast-results button').count(),1);
 await page.reload();
 await page.waitForSelector('#stageBoard .stage-unit');
 assert.equal(await page.locator('#modalBackdrop.show #f_name').count(),0);
 await page.locator('#stageBoard .stage-unit').first().click({button:'right'});
 await page.waitForSelector('.pawn-skills .cast-results button');
 await page.fill('.pawn-skills input','护盾术');
 assert.equal(await page.locator('.pawn-skills .cast-results button').count(),0);
 await page.fill('.pawn-skills input','火球术');
 await page.click('.pawn-skills .cast-results button');
 await page.click('#stageBoard .cast-target');
 await page.waitForFunction(()=>EW.getState().narrativeStage.effect?.abilityName==='Fireball');
 const cid=await page.evaluate(()=>EW.getState().chars[0].id);
 for(const index of [1,0]){
  await page.locator('[data-short-scene="'+index+'"]').first().click();
  await page.waitForFunction(([i,id])=>{
   const v=EW.getState(),s=v.narrativeStage;
   return v.narrativeScenario.current===i&&s.sceneKey==='scene:'+v.narrativeScenario.scenes[i].id&&s.elements.filter(e=>e.cid===id).length===1;
  },[index,cid]);
  await page.waitForFunction(()=>document.querySelector('#toast')?.textContent.includes('已抵达'));
  assert.equal(await page.locator('.travel-status').count(),0);
 }
 const heading=page.locator('#narrativeStage .stage-heading');
 assert.doesNotMatch(await heading.innerText(),/投屏|平移|展开大图|选中 |场景工具|显示网格/);
 await heading.screenshot({path:'work/ferry-toolbar.png'});
 await heading.getByText('布置',{exact:true}).click();
 await page.locator('#builderGrid').waitFor();
 await page.evaluate(()=>EW.closeModal());
 await heading.locator('summary').click();
 await heading.getByText('显示网格',{exact:true}).click();
 await heading.locator('summary').click();
 await heading.getByText('隐藏网格',{exact:true}).waitFor();
 await heading.locator('summary').click();
 await page.evaluate(()=>{
  const v=EW.getState();
  v.chars=[{id:'hero',system:'dnd',name:'Rin'}];v.activeCharId='hero';
  v.narrativeStage.elements.push({id:'rin',kind:'investigator',visible:true,modelKey:'hero-fighter-female',x:50,y:50,cid:'hero',label:'Rin'});
  NarrativeStage.render(v);
 });
 assert.equal(await heading.locator('#soloHero').count(),0);
 await heading.screenshot({path:'work/active-toolbar.png'});
 for(const width of [960,390]){
  await page.setViewportSize({width,height:820});if(await page.locator('#btnMapChatClose').isVisible())await page.click('#btnMapChatClose');
  await heading.locator('summary').click();
  assert.equal(await page.locator('#pawnActions').count(),0);
  const menu=heading.locator('.stage-edit-tools>div');
  const r=await menu.boundingBox(),board=await page.locator('#narrativeStage').boundingBox();
  console.log(width,r,board);
  assert.ok(r.x>=0&&r.x+r.width<=width);
  await heading.locator('summary').click();
 }
 await page.goto('http://127.0.0.1:'+port+'/home.html?world=coc');
 await page.click('#setupNext');
 await page.waitForSelector('#modalBackdrop.show #f_name');
 await page.fill('#f_name','Rob');
 await page.click('#btnSaveChar');
 await page.waitForSelector('.stage-casting');
 await page.locator('#stageBoard').click({position:{x:130,y:90}});
 await page.locator('#stageBoard .stage-unit').first().click({button:'right'});
 assert.match(await page.locator('#stageActionMenu').textContent(),/输入判定/);
 assert.doesNotMatch(await page.locator('#stageActionMenu').textContent(),/疾走|闪避|施法/);
 console.log('Free play, back, and re-entry into Death House passed');
}finally{await b?.close();srv.kill();}
})();

