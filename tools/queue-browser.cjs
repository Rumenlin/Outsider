// Run with Playwright and Microsoft Edge. Set PLAYWRIGHT_MODULE for an external installation.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {once}=require('node:events');
(async()=>{
const probe=require('node:net').createServer().listen(0,'127.0.0.1');
await once(probe,'listening');
const port=probe.address().port;
await new Promise(resolve=>probe.close(resolve));
const dir=require('fs').mkdtempSync(require('os').tmpdir()+'/train-');
const srv=require('child_process').spawn(process.execPath,['server/server.js'],{cwd:require('path').resolve(__dirname,'..'),env:{...process.env,PORT:String(port),RPG_TRIAL_QUEUE:'1',RPG_REJOIN_MS:'1200',PUBLIC_BASE_URL:'https://play.example.org',RPG_DATA_DIR:dir},windowsHide:true,stdio:'ignore'});
let browser;
try{
browser=await chromium.launch({channel:'msedge',headless:true});
const errors=[];
for(let i=0;i<80;i++){
 if(srv.exitCode!==null)throw Error('Test server stopped');
 if(await fetch('http://127.0.0.1:'+port+'/').then(r=>r.ok,()=>false))break;
 await new Promise(r=>setTimeout(r,100));
}
const gm=await browser.newPage(),p=await browser.newPage();
async function enter(page,room){
 page.setDefaultTimeout(8000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+port+'/');
 const click=v=>page.locator('input[value="'+v+'"]').evaluate(el=>el.click());
 await click('coc');await click('online');
 if(room){await click('join');await page.fill('#roomInput',room);await page.fill('#nickInput','林');}
 else{await click('narrative');await page.selectOption('#scenario','short-1');}
 await page.click('#setupNext');await page.waitForURL('**/index.html?**');await page.waitForTimeout(600);
}
await enter(gm);await enter(p,new URL(gm.url()).searchParams.get('room'));

const assert=require('node:assert/strict');
await gm.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.testInvite=value}}}));
await gm.click('#netCopy');
await gm.waitForFunction(()=>!!window.testInvite);
const link=new URL(await gm.evaluate(()=>window.testInvite));
assert.equal(link.host,'play.example.org');
assert.equal(link.searchParams.get('room'),new URL(gm.url()).searchParams.get('room'));
assert.deepEqual([...link.searchParams.keys()],['room','system']);
const other=await browser.newPage(),third=await browser.newPage();
for(const [idx,page] of [other,third].entries()){
 page.setDefaultTimeout(12000);
 await page.goto('http://127.0.0.1:'+port+'/');
 for(const v of ['coc','online'])await page.locator('input[value="'+v+'"]').evaluate(el=>el.click());
 await page.click('#setupNext');
 await page.locator('dialog').filter({hasText:'当前排第 '+(idx+1)+' 位'}).waitFor();
}
await third.getByText('退出排队',{exact:true}).click();
await third.locator('dialog').waitFor({state:'detached'});
await gm.close();await other.waitForTimeout(4500);
assert(await other.locator('dialog').isVisible());
await p.close();
await other.waitForURL('**/index.html?**');
await other.locator('#netStatus').filter({hasText:'在线'}).waitFor();
assert.deepEqual(errors,[]);
console.log('PASS: invitation, party join, FIFO, withdrawal, last disconnect and automatic admission');
}finally{srv.kill();await browser?.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
