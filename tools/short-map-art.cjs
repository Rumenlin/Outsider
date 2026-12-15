const fs=require('node:fs'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const N=require('../server/narrative-scenarios');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const page=await browser.newPage({viewport:{width:1600,height:1050}});
 page.on('pageerror',e=>{throw e});
 await page.route('**/*',route=>{
  const file=decodeURIComponent(new URL(route.request().url()).pathname.slice(1));
  return file&&!file.includes('..')&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.abort();
 });
 await page.goto('http://localhost/index.html?system=dnd&prepare=1');
 await page.addStyleTag({content:`#stageBoard{width:900px!important;height:600px!important;max-height:none!important;max-width:none!important}#stageBoard small,#stageMovePreview,#stageBoard>.stage-grid{visibility:hidden!important}#stageBoard *{animation:none!important}`});
 for(let n=5;n<=8;n++){
 const story=N.start({system:'dnd',chars:[],map:{},messages:[]},N.select('short-'+n,'dnd'));
 for(let i=0;i<4;i++){
 const stage=N.stageFor(story,i);
 if(process.argv.includes('--statues')&&!stage.elements.some(e=>e.module==='kit-statue'))continue;
 await page.evaluate(async s=>{
 const v=EW.getState();v.map.bg.src=s.src;v.narrativeStage=s;
 NarrativeStage.render(v);
 await Promise.all([...document.querySelectorAll('#stageBoard .stage-module img')].map(img=>img.decode()));
 },stage);
 await page.evaluate(async()=>{await Promise.all([...document.images].filter(img=>img.closest('#stageBoard')).map(img=>img.decode()));});await page.waitForTimeout(400);
 const shot=await page.locator('#stageBoard').screenshot({path:'work/'+story.scenes[i].id+'.png'});
 if(!process.argv.includes('--write'))return;
 const preview=await page.evaluate(async url=>{const img=new Image();img.src=url;await img.decode();const c=document.createElement('canvas');c.width=864;c.height=576;c.getContext('2d').drawImage(img,0,0,864,576);return c.toDataURL().split(',')[1]},'data:image/png;base64,'+shot.toString('base64'));
 fs.writeFileSync('assets/maps/short-previews/'+story.scenes[i].id+'.png',Buffer.from(preview,'base64'));
 const data=await page.evaluate(async url=>{const img=new Image();img.src=url;await img.decode();const c=document.createElement('canvas');c.width=900;c.height=600;c.getContext('2d').drawImage(img,0,0);return c.toDataURL('image/webp',.94)},'data:image/png;base64,'+shot.toString('base64'));
 fs.writeFileSync(stage.src,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600"><title>${story.scenes[i].name}</title><desc>Outsider · ${story.scenes[i].id}</desc><image width="900" height="600" href="${data}"/></svg>`);
 }
 }
 }finally{await browser.close()}
})();

