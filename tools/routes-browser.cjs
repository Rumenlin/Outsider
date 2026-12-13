const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const a=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),net=require('node:net');
const servers=[],errors=[];
async function start(){
 const probe=net.createServer().listen(0,'127.0.0.1');
 await require('node:events').once(probe,'listening');
 const port=probe.address().port;
 await new Promise(resolve=>probe.close(resolve));
 const srv=require('node:child_process').spawn(process.execPath,['server/server.js'],{cwd:require('node:path').resolve(__dirname,'..'),env:{...process.env,PORT:String(port),RPG_DATA_DIR:fs.mkdtempSync(os.tmpdir()+'/connect-'),PUBLIC_BASE_URL:'',RPG_FRIENDS:'0'},windowsHide:true,stdio:'ignore'});
 servers.push(srv);
 const base='http://127.0.0.1:'+port;
 for(let i=0;i<70;i++){
  if(await fetch(base).then(r=>r.ok,()=>false))return base;
  await new Promise(r=>setTimeout(r,100));
 }
 throw Error('startup failed');
}
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const local=await start(),remote=await start();
 async function open(){
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(5500);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(local);return page;
 }
 const gm=await open();
 const choose=async(page,value)=>page.locator('input[value="'+value+'"]').evaluate(el=>el.click());
 await choose(gm,'dnd');await choose(gm,'online');await choose(gm,'remote');
 await gm.fill('#gameServer',remote);await gm.click('#setupNext');
 await gm.waitForURL(remote+'/home.html?create=dnd');
 a(await gm.isChecked('input[value=dnd]'));a(await gm.isChecked('input[value=online]'));
 await gm.selectOption('#players','4');await gm.click('#setupNext');
 await gm.waitForURL('**/index.html?**');const invite=gm.url();
 for(const full of [true,false]){
  const p=await open();await p.click('#quickJoin');
  await p.fill('#roomInput',full?invite:new URL(invite).searchParams.get('room'));
  if(!full)await p.fill('#gameServer',remote);
  await p.fill('#nickInput',full?'Alpha':'Beta');
  p.once('dialog',d=>d.accept());
  await p.click('#setupNext');await p.waitForURL(remote+'/index.html?**');
  await p.locator('#netStatus').filter({hasText:'在线'}).waitFor();
  a(!p.url().includes('nick'));
 }
 const v=await open();
 let overlay=['http://100.100.3.9:8787/'];
 await v.route('**/api/server-info',r=>r.fulfill({json:{webFriends:true,addresses:[],overlay}}));
 await v.reload();await choose(v,'coc');await choose(v,'online');await v.check('#vpnChoice input');
 a.equal(await v.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
 await v.click('#setupNext');await v.waitForURL('**/index.html?**');
 await v.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.testInvite=value}}}));
 await v.click('#netCopy');await v.waitForFunction(()=>!!window.testInvite);
 a.equal(new URL(await v.evaluate(()=>window.testInvite)).origin,'http://100.100.3.9:8787');
 overlay=[];await v.click('#netCopy');await v.getByText(/网卡已离线/).first().waitFor();
 a.deepEqual(errors,[]);console.log('PASS: remote creation, join URL, join code, virtual interface, offline warning, mobile width');
 }finally{for(const srv of servers)srv.kill();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
