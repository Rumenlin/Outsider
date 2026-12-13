// Run with Playwright and Microsoft Edge. Set PLAYWRIGHT_MODULE for an external installation.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {once}=require('node:events');
(async()=>{
const probe=require('node:net').createServer().listen(0,'127.0.0.1');
await once(probe,'listening');
const port=probe.address().port;
await new Promise(resolve=>probe.close(resolve));
const dir=require('fs').mkdtempSync(require('os').tmpdir()+'/train-');
const srv=require('child_process').spawn(process.execPath,['-e',"const fs=require('fs'),exists=fs.existsSync;fs.existsSync=x=>String(x).endsWith('cloudflared.exe')||exists(x);require('./server/friends-tunnel').start=(guest,host,ready)=>{require('fs').writeFileSync(require('path').join(process.env.RPG_DATA_DIR,'guest-port'),String(guest));ready('https://test-link.trycloudflare.com')};require('./server/server')"],{cwd:require('path').resolve(__dirname,'..'),env:{...process.env,PORT:String(port),RPG_FRIENDS:"0",RPG_DATA_DIR:dir},windowsHide:true,stdio:'ignore'});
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
 await page.check('#shareOnline');await page.click('#setupNext');await page.waitForURL('**/index.html?**');await page.waitForTimeout(600);
}
await enter(gm);
const verify=require('node:assert/strict');
await gm.locator('#shareFriends').filter({hasText:'关闭异地'}).waitFor();
const guestPort=require('fs').readFileSync(require('path').join(dir,'guest-port'),'utf8');
const target='http://127.0.0.1:'+guestPort;
await gm.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.testInvite=value}}}));
await gm.click('#netCopy');
await gm.waitForFunction(()=>!!window.testInvite);
const invite=new URL(await gm.evaluate(()=>window.testInvite));
verify.equal(invite.origin,'https://test-link.trycloudflare.com');
verify.deepEqual([...invite.searchParams.keys()],['room','system']);
verify.equal((await fetch(target+'/api/rooms',{method:'POST',body:JSON.stringify({action:'create'})})).status,403);
p.setDefaultTimeout(8000);
p.on('pageerror',e=>errors.push(e.message));
await p.goto(target+invite.pathname+invite.search);
await p.locator('#netStatus').filter({hasText:'在线'}).waitFor();
verify.equal(await p.locator('[data-tab=gm]:visible').count(),0);
console.log('PASS: local mock tunnel, separate player listener, copy & join');

const assert=require('node:assert/strict');
await p.click('#btnAddChar');
await p.fill('#f_name','车站守卫');
await p.fill('#f_dex','50');
await p.click('#btnSaveChar');
await gm.getByText('车站守卫',{exact:true}).first().waitFor();
await gm.getByText('发起战斗',{exact:true}).click();
await gm.click('#battleAdd');
await gm.getByLabel('公开称呼').fill('神秘旅客');
await gm.getByLabel('敏捷',{exact:true}).fill('75');
await gm.locator('#battleConfirm').click();
const turn=async text=>p.locator('.story-battle strong').filter({hasText:text}).waitFor();
await turn('第 1 轮 · 神秘旅客 行动');
assert.equal(await p.locator('.story-battle button').count(),0);
await gm.getByText('近战',{exact:true}).click();
await p.getByText('车站守卫 · 近战应对',{exact:true}).waitFor();
await p.locator('.story-battle').getByText('闪避',{exact:true}).click();
await gm.locator('.story-battle [data-next]').waitFor();
const readHP=async()=>Number((await p.locator('.vital-bar[title^="HP "]').first().getAttribute('title')).split(' ')[1].split('/')[0]);
const initialHP=await readHP();
await gm.getByText('扣除伤害',{exact:true}).click();
await gm.getByLabel('实际扣除 HP').fill('1');
await gm.click('#battleConfirm');
await p.getByText(/车站守卫 受到 1 点伤害/).first().waitFor();
assert.equal(await gm.locator('[data-short-scene]').count(),0);
await gm.locator('.story-battle [data-next]').click();
await turn('第 1 轮 · 车站守卫 行动');
await p.reload();
await turn('第 1 轮 · 车站守卫 行动');
assert.equal(await readHP(),initialHP-1);
await gm.locator('.story-battle [data-next]').click();
await turn('第 2 轮 · 神秘旅客 行动');
await gm.locator('.story-battle [data-end]').click();
await gm.locator('#battleConfirm').click();
await p.locator('.story-battle').waitFor({state:'detached'});
console.log('PASS: initiative, player view, reload, round rollover and end');
await gm.getByText('主持专用 · 人物、线索与失败后续',{exact:true}).click();
const a=require('node:assert/strict'),body=()=>p.locator('body').innerText();
a(!/改装的信号继电器|确认发现并公开|报失设备清单/.test(await body()));
await gm.getByText('确认发现并公开',{exact:true}).first().click();
const confirm=()=>gm.getByText('确认',{exact:true}).last().click();
await confirm();await p.getByText(/队伍记录 · 1条/).waitFor();
await gm.getByText('带队前往 候车室',{exact:true}).click();await p.getByText(/末班列车 · 候车室/).waitFor();

async function reveal(count){
const btn=gm.getByText('确认发现并公开',{exact:true}).first();
if(!await btn.isVisible())await gm.getByText('主持专用 · 人物、线索与失败后续',{exact:true}).click();
await btn.click();await confirm();await p.getByText(new RegExp('队伍记录 · '+count+'条')).waitFor();}
await p.reload();await p.getByText(/末班列车 · 候车室/).waitFor();a((await body()).includes('副本留信号塔'));
await reveal(2);await gm.getByText('带队前往 信号塔',{exact:true}).click();await p.getByText(/末班列车 · 信号塔/).waitFor();
await reveal(3);await gm.getByText('结团',{exact:true}).click();

await gm.locator('#shortNote').last().fill('伊莱已获救，后续交由警方调查。');
await confirm();await p.getByText(/救援并报案/).first().waitFor();await p.reload();await p.getByText(/救援并报案/).first().waitFor();
a((await body()).includes('队伍记录 · 3条线索'));
a((await body()).includes('伊莱已获救，后续交由警方调查。'));
await gm.getByText(/已结团/).first().waitFor();
a.equal(await gm.getByText(/^带队前往/).count(),0);
gm.once('dialog',d=>d.accept());
await gm.click('#shareFriends');
await gm.locator('#shareFriends').filter({hasText:'开启异地'}).waitFor();
await a.rejects(fetch(target));
console.log('PASS: web close');
a.deepEqual(errors,[]);
console.log('PASS: GM + player, clue disclosure, travel, reload, rescue and ending lock');
}finally{
 srv.kill();
 await browser?.close();
}
})().catch(e=>{console.error(e);process.exitCode=1});
