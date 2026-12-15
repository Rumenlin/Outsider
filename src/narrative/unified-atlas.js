(function(root){'use strict';
const sizeNames={tiny:'微型',small:'小型',medium:'中型',large:'大型',huge:'巨型',gargantuan:'超巨型'},footprints={tiny:2.5,small:5,medium:5,large:10,huge:15,gargantuan:20},stats={str:'力量',dex:'敏捷',con:'体质',int:'智力',wis:'感知',cha:'魅力'};
function init(catalog,art){
 const host=document.getElementById('referenceAtlas');if(!host)return;
 const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const classModels=catalog.classes;
 const sceneModels=(catalog.models||[]).filter(e=>!e.key.endsWith('-female')).map(e=>({...e,zh:{...e.zh,name:e.zh.name.replace(/ · 男$/,'')},femaleModelKey:e.modelKey?.replace(/-male$/,'-female')}));
 const all=[...catalog.entries,...classModels,...sceneModels];let group='怪物',query='',typeFilter='',page=0;
 const key=e=>e.modelKey||(e.english?'hero-'+e.key+'-male':root.ReferenceAtlas.modelKey(e));
 const label=e=>(e.zh?.name||e.alias||e.name)+(e.gender?' · '+(e.gender==='male'?'男':'女'):'');
 const isDragon=e=>catalog.dragonKeys.includes(e.key),foot=e=>footprints[e.size]||5;
 const variants=e=>e.english?[['hero-'+e.key+'-male','男造型'],['hero-'+e.key+'-female','女造型']]:e.femaleModelKey?[[key(e),'男造型'],[e.femaleModelKey,'女造型']]:[];
 const closeDialog=d=>{d.close();d.remove();};
 function sprite(e,modelKey=key(e),sharedScale=false,onVariant,displayWidth=128){
  const a=art[modelKey],wrap=make('div',undefined,'atlas-art');
  const width=sharedScale?foot(e)*6:displayWidth,frame=make('span',undefined,'atlas-sprite'),img=make('img');frame.style.width=width+'px';frame.style.height=width*144/128+'px';frame.dataset.frame='1';
  if(a){img.src='/'+a.directions;img.alt=label(e);img.loading='lazy';frame.append(img);wrap.append(frame);}else wrap.append(make('span','模型待制作','atlas-no-art'));
  const controls=make('div',undefined,'atlas-views');for(const [i,name] of ['正面','右侧','背面','左侧'].entries()){const b=make('button',name);b.disabled=!a;b.setAttribute('aria-label',label(e)+' '+name+'模型');b.setAttribute('aria-pressed',String(!!a&&i===1));b.onclick=()=>{frame.dataset.frame=String(i);img.style.transform='translateX('+i*-25+'%)';controls.querySelectorAll('button').forEach(v=>v.setAttribute('aria-pressed',String(v===b)));};controls.append(b);}wrap.append(controls);
  const choices=make('div',undefined,'atlas-variants');for(const [model,name] of variants(e)){const b=make('button',name);b.setAttribute('aria-pressed',String(model===modelKey));b.onclick=()=>{wrap.replaceWith(sprite(e,model,sharedScale,onVariant,displayWidth));onVariant?.(model);};choices.append(b);}wrap.append(choices);return wrap;
 }

 function card(e,sharedScale=false){const c=make('article',undefined,'atlas-card');let activeKey=key(e);const info=make('small'),infoText=()=>e.english?'职业属性由角色卡确定':'占用 '+foot(e)+'尺'+(e.size==='gargantuan'?'以上':'')+' · '+(art[activeKey]?'四方向模型':'模型待制作');c.dataset.atlasKey=e.key;c.dataset.modelKey=activeKey;c.append(sprite(e,activeKey,sharedScale,model=>{activeKey=model;c.dataset.modelKey=model;info.textContent=infoText();}),make('strong',label(e)));
  c.append(make('p',e.english?'生命骰 '+e.hitDie+' · 男女造型可切换':(sizeNames[e.size]||'中型')+' · 护甲 '+e.ac+' · 生命 '+e.hp+' · 挑战 '+(e.cr==='None'?'无':e.cr)));
  info.textContent=infoText();c.append(info);
  const b=make('button','设定、属性与技能');b.setAttribute('aria-label',label(e)+' 设定、属性与技能');b.onclick=()=>details(e,activeKey);c.append(b);return c;
 }
 function family(e){document.getElementById('growthDialog')?.remove();const d=make('dialog',undefined,'atlas-dialog growth-dialog');d.id='growthDialog';const bar=make('div',undefined,'dialog-tools');bar.append(make('strong',e.family+' · 四阶段成长对照'));const equal=make('button','等大查看'),scale=make('button','同尺度对照'),close=make('button','关闭成长对照');close.onclick=()=>closeDialog(d);bar.append(equal,scale,close);d.append(bar,make('p','默认放大查看外形细节。切换同尺度对照后按占用空间显示：雏龙5尺、青年10尺、成年15尺、古龙20尺以上；不能据此推算身长。'));const row=make('div',undefined,'growth-row');const draw=shared=>{row.replaceChildren();for(const item of catalog.entries.filter(v=>v.family===e.family))row.append(card(item,shared));equal.setAttribute('aria-pressed',String(!shared));scale.setAttribute('aria-pressed',String(shared));};equal.onclick=()=>draw(false);scale.onclick=()=>draw(true);draw(false);d.append(row);d.addEventListener('cancel',()=>d.remove());document.body.append(d);d.showModal();}
 function details(e,activeKey=key(e)){document.getElementById('atlasDetails')?.remove();const d=make('dialog',undefined,'atlas-dialog');d.id='atlasDetails';const bar=make('div',undefined,'dialog-tools');bar.append(make('strong',label(e)));const close=make('button','关闭详情');close.onclick=()=>closeDialog(d);bar.append(close);d.append(bar);const overview=make('div',undefined,'atlas-overview'),summary=make('section',undefined,'atlas-summary'),effectPanel=make('section',undefined,'atlas-effects');
  overview.append(sprite(e,activeKey,false,model=>{activeKey=model;showEffects(model);},192),summary);d.append(overview);
  summary.append(make('h3','基本属性'));
  if(e.modelNote)summary.append(make('p',e.modelNote));
  if(e.english){summary.append(make('p','生命骰：'+e.hitDie),make('p','男女外观不改变职业规则。职业没有固定生命值、护甲或六项属性，应按等级、属性、装备和角色选择确定。'));}
  else{summary.append(make('p',(e.zh?.typeLine||sizeNames[e.size]||'')+' · 护甲等级 '+e.ac+' · 生命值 '+e.hp+' · 挑战等级 '+(e.cr==='None'?'无':e.cr)));const grid=make('div',undefined,'atlas-stats');for(const [k,v] of Object.entries(e.abilities||{}))grid.append(make('span',stats[k]+' '+v.score+' · 调整值 '+(v.modifier>=0?'+':'')+v.modifier+' · 豁免 '+(v.save>=0?'+':'')+v.save+(v.saveNote?'（待核对）':'')));summary.append(grid,make('p','速度：'+(e.zh?.speed||'以规则说明为准')));}
  if(e.lore){d.append(make('h3','外形与成长设定'),make('p',e.lore));const b=make('button','同族四阶段对照');b.onclick=()=>family(e);d.append(b);}
  d.append(make('h3','中文规则说明'),make('pre',e.zh?.text||e.note||'中文说明整理中'),make('p','技能图鉴采用官方SRD 5.2.1条文，演示不改变角色状态。'));
  function showEffects(model){effectPanel.replaceChildren();effectPanel.append(make('h3','技能图鉴与演示'));const link=make('a','查看全部技能与四向演示');link.href='/docs/skill-atlas.html?q='+encodeURIComponent(e.english?e.name:label(e));effectPanel.append(link);}

  showEffects(activeKey);d.append(effectPanel);
  if(e.loreUrl){const a=make('a','设定资料索引');a.href=e.loreUrl;a.target='_blank';a.rel='noopener';d.append(a);}d.addEventListener('cancel',()=>d.remove());document.body.append(d);d.showModal();
 }
 const tools=make('nav',undefined,'atlas-tools'),count=make('span'),search=make('input');search.placeholder='搜索名称、年龄、类型或职业';search.setAttribute('aria-label','搜索图册');
 for(const [id,name] of [['怪物','怪物图鉴'],['NPC','人物图鉴'],['职业','职业图鉴'],['','全部']]){const b=make('button',name);b.dataset.atlasGroup=id;b.setAttribute('aria-pressed',String(id===group));b.onclick=()=>{group=id;typeFilter='';typeSelect.value='';page=0;render();};tools.append(b);}
 const typeSelect=make('select');typeSelect.setAttribute('aria-label','筛选生物类型');for(const [id,name] of [['','全部类型'],['Dragon','龙类'],['Beast','野兽'],['Undead','不死生物'],['Monstrosity','怪兽'],['Elemental','元素'],['Fiend','邪魔'],['Humanoid','类人生物']]){const option=make('option',name);option.value=id;typeSelect.append(option);}typeSelect.onchange=()=>{typeFilter=typeSelect.value;page=0;render();};tools.append(typeSelect);
 tools.append(search,count);host.append(tools);
 const grid=make('div',undefined,'atlas-grid'),pager=make('nav',undefined,'atlas-pages');host.append(grid,pager);
 function render(){grid.replaceChildren();pager.replaceChildren();const list=all.filter(e=>(!group||group==='怪物'&&e.group==='怪物'||group==='NPC'&&['NPC模板','场景人物'].includes(e.group)||group==='职业'&&e.english)&&(!typeFilter||e.typeLine?.includes(typeFilter))&&(!query||(label(e)+' '+e.family+' '+e.zh?.typeLine+' '+e.key).toLowerCase().includes(query)));
 tools.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.atlasGroup===group)));typeSelect.disabled=group==='职业';
 count.textContent=list.length+'条';page=Math.min(page,Math.max(0,Math.ceil(list.length/24)-1));list.slice(page*24,page*24+24).forEach(e=>grid.append(card(e)));
 const prev=make('button','上一页'),next=make('button','下一页');prev.disabled=page===0;next.disabled=(page+1)*24>=list.length;prev.onclick=()=>{page--;render();};next.onclick=()=>{page++;render();};pager.append(prev,make('span','第'+(page+1)+'页／共'+Math.max(1,Math.ceil(list.length/24))+'页'),next);}
 search.oninput=()=>{query=search.value.toLowerCase().trim();page=0;render();};render();
}
root.UnifiedAtlas={init};
})(window);
