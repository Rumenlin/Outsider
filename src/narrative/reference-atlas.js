(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ReferenceAtlas=api;})(typeof window==='undefined'?globalThis:window,()=>{
'use strict';
const sizeNames={tiny:'微型',small:'小型',medium:'中型',large:'大型',huge:'巨型',gargantuan:'超巨型'},statNames={str:'力量',dex:'敏捷',con:'体质',int:'智力',wis:'感知',cha:'魅力'};
const oldKeys={'cultist-fanatic':'cult-fanatic','animated-flying-sword':'flying-sword','venomous-snake':'poisonous-snake'};
function modelKey(e){return 'dnd-'+(oldKeys[e.key]||e.key);}
function dragons(catalog){return catalog.entries.filter(e=>/^(?:(?:Young|Adult|Ancient) (?:Black|Blue|Brass|Bronze|Copper|Gold|Green|Red|Silver|White) Dragon|(?:Black|Blue|Brass|Bronze|Copper|Gold|Green|Red|Silver|White) Dragon Wyrmling)$/.test(e.name));}
function select(catalog,group,query=''){const q=query.toLowerCase().trim();return catalog.entries.filter(e=>(!group||e.group===group||group==='龙'&&dragons(catalog).includes(e))&&(!q||(e.name+' '+e.alias+' '+e.typeLine+' '+e.key).toLowerCase().includes(q)));}
function init(catalog,art){
 const host=document.getElementById('referenceAtlas');if(!host)return;
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};

 let group='龙',query='';
 const tools=el('nav',undefined,'atlas-tools');
 const count=el('span');const search=el('input');search.placeholder='搜索名称、龙年龄、类型';search.setAttribute('aria-label','搜索规则图册');
 for(const [id,label] of [['龙','龙 · 四年龄段'],['怪物','怪物'],['NPC模板','NPC模板'],['职业','职业'],['','全部生物']]){const b=el('button',label);b.onclick=()=>{group=id;render();};tools.append(b);}
 tools.append(search,count);host.append(tools);const grid=el('div',undefined,'atlas-grid');host.append(grid);
 function artView(key){const a=art[key];if(!a)return el('div','模型待制作','atlas-no-art');const wrap=el('div',undefined,'atlas-art'),img=el('img');img.src='/'+a.still;img.alt=key;wrap.append(img);return wrap;}
 function details(entry,key){document.getElementById('atlasDetails')?.remove();const d=el('dialog',undefined,'atlas-dialog');d.id='atlasDetails';const bar=el('div',undefined,'dialog-tools');bar.append(el('strong',(entry.alias||entry.name)));const close=el('button','关闭属性');close.onclick=()=>{d.close();d.remove();};bar.append(close);d.append(bar);if(key)d.append(artView(key));
 if(entry.abilities){d.append(el('p',entry.typeLine+' · AC '+entry.ac+' · HP '+entry.hp+' ('+entry.hitDice+') · CR '+entry.cr));const stats=el('div',undefined,'atlas-stats');for(const [k,a] of Object.entries(entry.abilities))stats.append(el('span',statNames[k]+' '+a.score+' · 调整值 '+(a.modifier>=0?'+':'')+a.modifier+' · 豁免 '+(a.save>=0?'+':'')+a.save));d.append(stats,el('p','速度 '+entry.speed));}
 d.append(el('p',entry.note||entry.automation));d.addEventListener('cancel',()=>d.remove());document.body.append(d);d.showModal();}
 function render(){grid.replaceChildren();const list=group==='职业'?catalog.classes.filter(e=>!query||(e.name+' '+e.english).toLowerCase().includes(query)):select(catalog,group,query);count.textContent=list.length+'条 · SRD 5.2.1';
 for(const entry of list){const card=el('article',undefined,'atlas-card'),key=entry.english?'hero-'+entry.key+'-male':modelKey(entry);card.append(artView(key),el('strong',entry.alias||entry.name),el('small',entry.english||entry.name));
 card.append(el('p',entry.english?'生命骰 '+entry.hitDie+' · 角色属性由角色卡决定':(sizeNames[entry.size]||entry.size)+' · AC '+entry.ac+' · HP '+entry.hp+' · CR '+entry.cr));
 const b=el('button','属性与能力');b.setAttribute('aria-label',(entry.alias||entry.name)+' 属性与能力');b.onclick=()=>details(entry,key);card.append(b);grid.append(card);}
 }
 search.oninput=()=>{query=search.value.toLowerCase().trim();render();};render();
 document.querySelectorAll('.specimen[data-model-key]').forEach(card=>{const key=card.dataset.modelKey;let entry;if(key.startsWith('hero-'))entry=catalog.classes.find(c=>key.startsWith('hero-'+c.key+'-'));else{entry=catalog.entries.find(e=>modelKey(e)===key);if(!entry&&key.startsWith('dnd-npc-')){const role=key.split('-')[2],base={guard:'guard',noble:'noble',priest:'priest'}[role]||'commoner';entry=catalog.entries.find(e=>e.key===base);}}if(entry){const b=el('button','属性与能力');b.onclick=()=>details(entry,key);card.append(b);}});
}
return {dragons,select,modelKey,init};
});
