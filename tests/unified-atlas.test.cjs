const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),C=require('../rules/dnd-reference-atlas-zh.json'),D=require('../src/narrative/direction-catalog');
const vm=require('node:vm');
function atlasFixture(){
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.attributes={};this.textContent='';}
  append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  replaceWith(node){const i=this.parent.children.indexOf(this);this.parent.children[i]=node;node.parent=this.parent;}
  setAttribute(k,v){this.attributes[k]=v;}
  querySelectorAll(selector){const all=this.children.flatMap(e=>[e,...e.querySelectorAll('*')]);return selector==='*'?all:all.filter(e=>selector.startsWith('.')?e.className===selector.slice(1):e.tag===selector);}
  querySelector(s){return this.querySelectorAll(s)[0];}
 }
 const host=new Element('section'),document={getElementById:id=>id==='referenceAtlas'?host:null,createElement:tag=>new Element(tag)};
 const window={ReferenceAtlas:require('../src/narrative/reference-atlas')};
 vm.runInNewContext(fs.readFileSync('src/narrative/unified-atlas.js','utf8'),{window,document});window.UnifiedAtlas.init(C,D);return host;
}
test('职业图鉴每职业一张卡，详情可切换男女四向模型，共用职业规则',()=>{
 const host=atlasFixture();host.querySelectorAll('button').find(e=>e.textContent==='职业图鉴').onclick();
 const cards=host.querySelectorAll('.atlas-card');a.equal(cards.length,12);
 for(const cls of C.classes)for(const gender of ['male','female']){
  const key='hero-'+cls.key+'-'+gender,card=cards.find(e=>e.dataset.atlasKey===cls.key);a(card,key);a(D[key],key);a.equal(card.querySelector('img').src,'/'+D['hero-'+cls.key+'-male'].directions);a.equal(card.querySelectorAll('.atlas-views')[0].children.length,4);a.match(card.querySelector('p').textContent,new RegExp(cls.hitDie));
 }
 a.equal(cards[0].querySelector('strong').textContent,'野蛮人');a.match(cards[0].querySelector('p').textContent,/男女造型可切换/);cards[0].querySelectorAll('button').find(e=>e.textContent==='女造型').onclick();a.equal(cards[0].dataset.modelKey,'hero-barbarian-female');a.equal(cards[0].querySelector('img').src,'/'+D['hero-barbarian-female'].directions);
});
test('未打开详情时技能演示保持惰性模板，所有卡片具有同样的信息行',()=>{
 const html=fs.readFileSync('docs/dnd-model-effects-test.html','utf8');a.equal((html.match(/<template data-preview-title=/g)||[]).length,60);a(!html.includes('<iframe title='));
 const host=atlasFixture();for(const card of host.querySelectorAll('.atlas-card'))for(const tag of ['strong','p','small','button'])a(card.querySelector(tag));
});
test('人物模板每条仅一张卡，男女切换保持同一条规则；移除仅有模型筛选',()=>{
 const host=atlasFixture();host.querySelectorAll('button').find(e=>e.textContent==='人物图鉴').onclick();
 const cards=host.querySelectorAll('.atlas-card'),knights=cards.filter(e=>e.dataset.atlasKey==='knight');a.equal(knights.length,1);const card=knights[0],stats=card.querySelector('p').textContent;card.querySelectorAll('button').find(e=>e.textContent==='女造型').onclick();a.equal(card.dataset.modelKey,'dnd-npc-knight-female');a.equal(card.querySelector('p').textContent,stats);
 a(!host.querySelectorAll('input').some(e=>e.type==='checkbox'));a(!fs.readFileSync('src/narrative/unified-atlas.js','utf8').includes('只看已有模型'));
 host.querySelectorAll('button').find(e=>e.textContent==='下一页').onclick();const merchantKeys=C.models.filter(e=>e.key.includes('merchant')).map(e=>e.key);a.equal(host.querySelectorAll('.atlas-card').filter(e=>merchantKeys.includes(e.dataset.atlasKey)).length,1);
});
test('普通与巨型变种的规则属性、占用空间独立；完成独立造型后使用不同图',()=>{
 const host=atlasFixture(),search=host.querySelector('input');search.value='鳄鱼';search.oninput();
 const cards=host.querySelectorAll('.atlas-card');a.equal(cards.length,2);const normal=cards.find(e=>e.dataset.atlasKey==='crocodile'),giant=cards.find(e=>e.dataset.atlasKey==='giant-crocodile');a(normal);a(giant);if(D['dnd-giant-crocodile'])a.notEqual(normal.querySelector('img').src,giant.querySelector('img').src);a.notEqual(normal.querySelector('p').textContent,giant.querySelector('p').textContent);a.match(normal.querySelector('small').textContent,/占用 10尺/);a.match(giant.querySelector('small').textContent,/占用 15尺/);
});
test('统一中文图鉴包含全部330个核心生物、40个龙模型和12个职业；正文不残留英文介绍',()=>{a.equal(C.entries.length,330);a.equal(C.dragonKeys.length,40);a.equal(C.classes.length,12);for(const e of [...C.entries,...C.classes]){a(e.zh.name);a(!/[A-Za-z]{3}/.test(e.zh.name),e.key);a(!/[A-Za-z]{3}/.test(e.zh.text),e.key);a(!/[A-Za-z]/.test(e.zh.typeLine||''),e.key);}for(const k of C.dragonKeys)a(fs.existsSync(D['dnd-'+k].directions),k);const wizard=C.classes.find(e=>e.key==='wizard');a.match(wizard.zh.text,/主要属性：智力/);a.match(wizard.zh.text,/豁免熟练：智力、感知/);a.match(wizard.zh.text,/55金币/);});
test('怪物、模型与技能在同一区域，龙不作为顶级独立图鉴；新旧结算保持显式边界',()=>{const html=fs.readFileSync('docs/dnd-model-effects-test.html','utf8'),ui=fs.readFileSync('src/narrative/unified-atlas.js','utf8');a(html.includes('unified-atlas.js'));a(!html.includes('id="models"'));a(html.includes('id="effectStore" hidden'));a(html.includes('data-model-key="dnd-young-blue-dragon"'));a(ui.includes('怪物图鉴'));a(!ui.includes('巨龙成长'));a(ui.includes('同尺度对照'));a(ui.includes('等大查看'));a(ui.includes('/docs/skill-atlas.html?q='));a(ui.includes('技能图鉴采用官方SRD 5.2.1条文'));a(ui.includes("card(e)"));});
