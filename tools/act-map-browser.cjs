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
 b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
 const page=await b.newPage(),url='http://127.0.0.1:'+port+'/home.html?world=dnd&scenario=custom';
 page.setDefaultTimeout(4500);page.on('pageerror',e=>console.log(e.message));
 for(let i=0;i<40;i++){try{await page.goto(url);break;}catch{await page.waitForTimeout(100);}}

 await page.selectOption('#scenario','custom');
 await page.fill('#storyTitle','雾灯客栈');await page.fill('#storyHook','旅人推开木门。');
 await page.click('#acts button');
 const canvas=page.locator('dialog canvas'),r=await canvas.boundingBox();
 const pt=(x,y)=>[r.x+(x+.5)*r.width/18,r.y+(y+.5)*r.height/12];
 await page.mouse.move(...pt(1,1));await page.mouse.down();await page.mouse.move(...pt(9,9));await page.mouse.up();
 await page.mouse.click(...pt(12,5));
 await page.getByRole('button',{name:'门',exact:true}).click();
 await page.mouse.click(...pt(9,5));
 await page.mouse.click(...pt(1,7));
 const put=async(name,x,y)=>{
  await page.getByRole('button',{name,exact:true}).click();
  await page.mouse.click(...pt(x,y));
 };
 await put('尖拱窗',2,2);await put('高塔旗帜',5,2);await put('尖拱窗',8,2);
 await put('壁火',3,3);await put('壁火',7,3);await put('金边蓝毯',5,5);
 await put('圆桌与座椅',5,5);await put('石柱',2,7);await page.getByRole('button',{name:'石柱',exact:true}).click();
 assert.ok((await page.getByRole('button',{name:'石柱',exact:true}).locator('img').getAttribute('src')).endsWith('stone-pillar-3.svg'));
 await page.mouse.click(...pt(8,7));
 await put('符文祭坛',12,4);await put('铁箍宝箱',13,6);
 await put('移动 / 旋转',13,6);
 await page.getByRole('button',{name:'撤销'}).click();
 await page.mouse.move(...pt(13,6));await page.mouse.down();await page.mouse.move(...pt(11,6));await page.mouse.up();
 await page.getByRole('button',{name:'房间',exact:true}).click();
 await page.locator('.plan-palette').evaluate(e=>e.scrollLeft=0);
 await page.waitForTimeout(250);
 await page.locator('dialog').screenshot({path:'work/act-map.png'});
 const pick=page.getByLabel('套用地图模板');
 const snapshot=()=>canvas.evaluate(el=>el.toDataURL());
 const original=await snapshot();
 for(const id of ['forest','camp','inn','crypt']){
  await pick.selectOption(id);
  await page.waitForTimeout(240);
  await canvas.screenshot({path:'work/template-'+id+'.png'});
 }
 for(let i=0;i<4;i++)await page.getByRole('button',{name:'撤销'}).click();
 assert.ok(await snapshot()===original,'undo templates without losing custom map');
 await page.click('[data-save]');
 await page.click('#addAct');
 await page.locator('#acts button').last().click();
 await page.locator('dialog [aria-label="切换地板材质"]').click({clickCount:2});
 const box=await canvas.boundingBox();
 const stroke=async(name,...points)=>{
  await page.getByRole('button',{name,exact:true}).click();
  for(let i=0;i<points.length;i++){
   const [x,y]=points[i];
   await page.mouse.move(box.x+(x+.5)*box.width/18,box.y+(y+.5)*box.height/12);
   if(!i)await page.mouse.down();
  }
  await page.mouse.up();
 };
 await stroke('泥路',[0,6],[4,6],[6,5],[8,5],[10,4],[12,4],[16,6],[17,6]);
 await stroke('河流',[0,10],[3,8],[7,9],[11,9],[15,7],[17,7]);
 await stroke('河流',[0,11],[3,9],[7,10],[11,10],[15,8],[17,8]);
 await stroke('岩壁',[0,0],[0,3],[1,4],[2,4]);
 await stroke('草地',[13,6],[14,6]);
 await stroke('岩壁',[0,0],[17,11]);
 await page.getByRole('button',{name:'撤销'}).click();
 
 const camp=async(name,...points)=>{
  await page.getByRole('button',{name,exact:true}).click();
  for(const [x,y] of points)await page.mouse.click(box.x+(x+.5)*box.width/18,box.y+(y+.5)*box.height/12);
 };
 await page.waitForTimeout(350);
 const draftPixels=await canvas.evaluate(c=>c.toDataURL());
 await camp('苍松',[1,2],[2,3],[4,1],[13,1],[15,2],[16,4],[14,3],[2,9],[3,10],[15,10],[13,9]);
 await camp('风化巨石',[3,4],[14,7],[5,9]);
 await camp('帆布帐篷',[6,3],[9,2],[11,4]);
 await camp('营火',[8,5]);
 await camp('行旅铺盖',[7,7],[10,6]);
 await camp('堆叠货箱',[5,5]);
 await page.waitForTimeout(350);
 await canvas.screenshot({path:'work/act-camp.png'});
 await page.click('[data-save]');
 await page.reload();await page.selectOption('#scenario','custom');
 assert.equal(await page.locator('#acts select').first().inputValue(),'sketch');
 await page.click('#setupNext');
 await page.fill('#f_name','Rin');
 await page.selectOption('#f_class','战士');
 await page.click('#btnSaveChar');
 await page.waitForSelector('.stage-casting');
 await page.keyboard.press('Escape');

 await page.waitForSelector('#stageBoard .stage-door');
 await page.waitForSelector('#stageBoard .stage-module');
 assert.equal(await page.locator('#stageBoard .stage-module').count(),11);
 assert.ok(await page.evaluate(()=>EW.getState().narrativeStage.elements.some(e=>e.module==='kit-chest'&&Math.abs(e.x-11.5*100/18)<.01&&e.rotation===0)));
 await page.waitForTimeout(300);
 await page.locator('#stageBoard').screenshot({path:'work/act-map-play.png'});
 assert.equal(await page.locator('#stageBoard .stage-door').count(),2);
 assert.equal(await page.locator('#stageBoard img[src$="stone-pillar-3.svg"]').count(),1);
 await page.locator('[data-short-scene="1"]').first().click();
 await page.waitForFunction(()=>EW.getState().narrativeStage.theme==='forest');
 await page.waitForTimeout(350);
 assert.equal(await page.locator('#stageBoard .stage-module').count(),21);
 const pines=await page.locator('#stageBoard img[src*="pine-tree"]').evaluateAll(images=>images.map(img=>img.getAttribute('src')));
 assert.equal(pines.length,11);
 assert.equal(new Set(pines).size,3);
 assert.equal(pines[0],pines[3]);
 assert.ok(await page.evaluate(()=>{const s=EW.getState().narrativeStage;return s.plainForest&&['grass','trail','water','cliff'].every(v=>Object.values(s.terrain).includes(v))}));
 await page.locator('#stageBoard').screenshot({path:'work/act-camp-play.png'});
 const [screen]=await Promise.all([page.waitForEvent('popup'),page.evaluate(()=>NarrativeStage.openDisplay())]);
 await screen.waitForFunction(()=>document.querySelector('.stage-world canvas')&&[...document.images].every(i=>i.complete));
 await screen.waitForTimeout(550);
 const pixels=canvas=>canvas.toDataURL();
 const boardPixels=await page.locator('#stageBoard .stage-world canvas').first().evaluate(pixels);
 assert.ok(draftPixels===boardPixels,'编辑器地形应与桌面一致');
 assert.ok(boardPixels===await screen.locator('#stageBoard .stage-world canvas').first().evaluate(pixels),'投屏地形应与桌面一致');
 await screen.locator('#stageBoard').screenshot({path:'work/terrain-projection.png'});
 await screen.close();
 await page.locator('[data-short-scene="0"]').first().click();
 await page.waitForFunction(()=>EW.getState().narrativeStage.theme==='stone');
 assert.equal(await page.locator('#stageBoard .stage-module').count(),11);
 await page.goto(url.replace('world=dnd','world=coc'));
 await page.selectOption('#scenario','custom');
 await page.click('#acts button');
 for(const id of ['inn','study','store']){
  await pick.selectOption(id);await page.waitForTimeout(220);
  await canvas.screenshot({path:'work/coc-'+id+'.png'});
 }
 await page.click('[data-save]');
 assert.equal(await page.locator('#acts select').first().inputValue(),'sketch');
 console.log('custom map passed');
}finally{await b?.close();srv.kill();}
})();
