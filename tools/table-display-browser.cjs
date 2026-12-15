const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');

(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.context().on('page',tab=>tab.on('pageerror',err=>errors.push(err.message)));
  await page.goto(pathToFileURL(resolve(__dirname,'../index.html')).href+'?system=dnd&prepare=1');
  await page.evaluate(()=>{
   const state=EW.getState(),stage=state.narrativeStage;
   stage.weather={kind:'rain',light:'dim',visibility:'clear'};
   stage.hazards=[true,false].map((revealed,i)=>({id:'h'+i,revealed,name:'trap'+i,x:30,y:10,width:10,height:10,state:'armed'}));
   stage.elements=[true,false].map((visible,i)=>({visible,id:'unit'+i,kind:'object',label:'answer'+i,x:30+i*20,y:50}));
   NarrativeStage.render(state);
  });
  const toggle=()=>page.evaluate(()=>NarrativeStage.openDisplay());
  const [view]=await Promise.all([page.waitForEvent('popup'),toggle()]);
  await view.waitForFunction(()=>window.StageEffects&&window.StageMotion);
  assert.equal(await view.locator('.stage-element').count(),1);
  assert.equal(await view.locator('.stage-hazard').count(),1);
  assert.doesNotMatch(await view.locator('#stageBoard').innerHTML(),/answer|trap[01]/);
  const rain=await view.waitForSelector('.weather-rain');
  await page.evaluate(()=>{
   const state=EW.getState();
   state.narrativeStage.elements[0].x+=5;
   NarrativeStage.render(state);
  });
  assert.ok(await rain.evaluate(node=>node.isConnected));
  await toggle();
  assert.equal(await view.locator('#stageBoard').count(),0);
  await page.evaluate(()=>{
   const state=EW.getState();
   state.narrativeStage.elements[0].visible=false;
   NarrativeStage.render(state);
   document.querySelector('#stageBoard').style.setProperty('--camera-zoom',2);
  });
  assert.equal(await view.locator('#stageBoard').count(),0);
  await toggle();
  assert.equal(await view.locator('.stage-element').count(),0);
  assert.equal(await view.locator('#stageBoard').evaluate(b=>b.style.getPropertyValue('--camera-zoom')),'2');
  await view.close();
  await page.waitForFunction(()=>TableDisplay.label()==='投屏地图');
  assert.deepEqual(errors,[]);
  console.log('Player projection visibility, blackout, resume and close passed');
 }finally{await browser.close();}
})();

