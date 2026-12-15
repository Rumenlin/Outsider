/* Build only from the local official SRD 5.2.1; never import 2014 rule text. */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),pages=JSON.parse(fs.readFileSync(path.join(root,'work/tabletop-kit/srd521-columns.json'),'utf8'));
const names=require('../src/dnd/ability-names'),creatures=require('../rules/dnd-reference-atlas-zh.json');
for(const p of pages)p.text=p.text.replace(/\r/g,'').split('\n').map(s=>s.trim()).filter(Boolean).join('\n');
const normalize=s=>s.replace(/\u00ad/g,'').replace(/foot-\n/g,'foot-').replace(/-\n(?=[a-z])/g,'').replace(/\n/g,' ').replace(/\s+/g,' ').trim();
const raw=pages.map(p=>p.text).join('\n'),offsets=[];let offset=0;for(const p of pages){offsets.push({offset,page:p.page});offset+=p.text.length+1;}
const pageAt=n=>offsets.filter(p=>p.offset<=n).at(-1).page;
const entries=[],id=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const aliases={'Mirror Image':'镜像术','Arcanist’s Magic Aura':'奥术师的魔法灵光','Aura of Life':'生命灵光','Befuddlement':'心智迷乱','Charm Monster':'魅惑怪物','Chromatic Orb':'繁彩球','Commune with Nature':'问道自然','Dissonant Whispers':'不谐低语','Dragon’s Breath':'龙息术','Elementalism':'操纵元素','Ensnaring Strike':'诱捕打击','Heroes’ Feast':'英雄宴','Hex':'脆弱诅咒','Hunter’s Mark':'猎人印记','Ice Knife':'冰刃术','Meld into Stone':'融身入石','Mind Spike':'心灵尖刺','Pass without Trace':'行踪无迹','Phantasmal Force':'幻象之力','Power Word Heal':'律令疗愈','Protection from Energy':'防护能量','Ray of Sickness':'致病射线','Searing Smite':'炽焰斩','Shining Smite':'闪耀斩','Sorcerous Burst':'术法爆发','Starry Wisp':'星光微灵','Summon Dragon':'召唤巨龙','Tsunami':'海啸术','Vitriolic Sphere':'强酸球'};
const schools='Abjuration|Conjuration|Divination|Enchantment|Evocation|Illusion|Necromancy|Transmutation';
const spellPattern=new RegExp('^([^\\n]+)\\n((?:Level [0-9] (?:'+schools+')|(?:'+schools+') Cantrip)[^\\n]*(?:\\n[^\\n]*\\))?)\\nCasting Time:', 'gm');
const spells=[...raw.matchAll(spellPattern)];
for(let i=0;i<spells.length;i++){
 const m=spells[i],text=raw.slice(m.index,spells[i+1]?.index||raw.indexOf('Magic Items',m.index));
 const name=m[1].trim(),flat=normalize(text),range=flat.match(/Range: (.*?) Components:/)?.[1],duration=flat.match(/Duration: (.*?)(?= [A-Z][a-z]+ |$)/)?.[1];
 const header=normalize(m[2]),level=Number(header.match(/Level (\d)/)?.[1]||0),school=header.match(new RegExp(schools))?.[0];
 entries.push({id:'spell-'+id(name),name,alias:aliases[name]||names[name]||name,group:'法术',level,school,owners:header.match(/\((.*?)\)/)?.[1]?.split(',').map(x=>x.trim())||[],page:pageAt(m.index),range,casting:flat.match(/Casting Time: (.*?) Range:/)?.[1],duration:text.match(/^Duration: ([^\n]+)/m)?.[1],text:normalize(text)});
}
// Keep every named trait/action, including reactions and legendary actions, for all 330 core creatures.
const sectionNames={Traits:'特性',Actions:'动作','Bonus Actions':'附赠动作',Reactions:'反应','Legendary Actions':'传奇动作'};
const statHeads=[...raw.matchAll(/^([^\n]+)\n(?:Tiny|Small|Medium|Large|Huge|Gargantuan) [^\n]+\nAC /gm)];
for(const c of creatures.entries){
 const index=statHeads.findIndex(m=>m[1]===c.name);if(index<0)throw Error('Missing official creature '+c.name);
 const begin=statHeads[index].index,block=raw.slice(begin,statHeads[index+1]?.index||raw.length),sections={};
 const heads=[...block.matchAll(/^(Traits|Actions|Bonus Actions|Reactions|Legendary Actions)\n/gm)];
 for(let j=0;j<heads.length;j++)sections[heads[j][1]]=block.slice(heads[j].index+heads[j][0].length,heads[j+1]?.index||block.length);
 for(const [section,text] of Object.entries(sections)){
  const heads=[...text.matchAll(/^([A-Z][A-Za-z0-9 ’'’(),/+:–−-]{1,85}(?:\n[A-Za-z0-9 ’'’(),/+:–−-]{1,70}){0,2})\. /gm)].filter(m=>{
   const base=normalize(m[1]).split('(')[0].trim();return !/:/.test(base)&&! /^(?:Hit Points|Success|Failure|Half damage|D20 Test|Material|Points|Throw|DC |Origin|Terrain|Plane|Hit:)/.test(base)&&! /\bdamage\b/.test(base)&&base.split(/\s+/).every(w=>/^[A-Z0-9]/.test(w)||['of','the','to','with','and','from','after','a','an','in','or'].includes(w));
  });
  for(let i=0;i<heads.length;i++){const m=heads[i],name=normalize(m[1]),body=normalize(text.slice(m.index,heads[i+1]?.index||text.length));
   entries.push({id:'creature-'+c.key+'-'+id(section)+'-'+i,name,alias:names[name]||translateName(name),owner:c.zh.name,ownerKey:c.key,modelKey:c.modelKey||'dnd-'+c.key,size:c.size,group:'生物能力',section:sectionNames[section],page:pageAt(begin),text:body});
  }
 }
}
const classMap=Object.fromEntries(creatures.classes.map(c=>[c.english,c.name]));
const starts=creatures.classes.map(c=>({c,start:raw.indexOf('Core '+c.english+' Traits')})).sort((a,b)=>a.start-b.start);
for(let i=0;i<starts.length;i++){
 const {c,start}=starts[i],end=starts[i+1]?.start||raw.indexOf('Character Origins',start),block=raw.slice(start,end>start?end:raw.indexOf('Feats',start));
 const heads=[...block.matchAll(/^Level (\d+): ([^\n]+)\n/gm)];
 for(let j=0;j<heads.length;j++){const m=heads[j],name=m[2].trim();entries.push({id:'class-'+c.key+'-'+j,name,alias:names[name]||translateName(name),group:'职业能力',owner:c.name,ownerKey:c.key,modelKey:'hero-'+c.key+'-male',level:Number(m[1]),page:pageAt(start+m.index),text:normalize(block.slice(m.index,heads[j+1]?.index||block.length))});}
 const options=c.key==='warlock'?['Agonizing Blast','Armor of Shadows','Ascendant Step','Devil’s Sight','Eldritch Mind','Eldritch Smite','Eldritch Spear','Fiendish Vigor','Gaze of Two Minds','Gift of the Depths','Gift of the Protectors','Investment of the Chain Master','Lessons of the First Ones','Lifedrinker','Mask of Many Faces','Master of Myriad Forms','Misty Visions','One with Shadows','Otherworldly Leap','Pact of the Blade','Pact of the Chain','Pact of the Tome','Repelling Blast','Thirsting Blade','Visions of Distant Realms','Whispers of the Grave','Witch Sight']:c.key==='sorcerer'?['Careful Spell','Distant Spell','Empowered Spell','Extended Spell','Heightened Spell','Quickened Spell','Seeking Spell','Subtle Spell','Transmuted Spell','Twinned Spell']:[];
 const nested=options.map(name=>({name,match:[...block.matchAll(new RegExp('^'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\n','gm'))].at(-1)})).filter(e=>e.match).sort((a,b)=>a.match.index-b.match.index);
 for(let j=0;j<nested.length;j++){const {name,match}=nested[j];entries.push({id:'option-'+c.key+'-'+id(name),name,alias:names[name]||name,group:'职业能力',section:c.key==='warlock'?'魔能祈唤':'超魔选项',owner:c.name,ownerKey:c.key,modelKey:'hero-'+c.key+'-male',page:pageAt(start+match.index),text:normalize(block.slice(match.index,nested[j+1]?.match.index||Math.min(block.length,match.index+1600)))});}
}
function translateName(name){const words={'Multiattack':'多重攻击','Legendary Resistance':'传奇抗性','Magic Resistance':'魔法抗性','Amphibious':'两栖','Flyby':'掠飞','Regeneration':'再生','Tentacle':'触手','Slam':'猛击','Bite':'啮咬','Claw':'爪击','Claws':'爪击','Tail':'尾击','Fire Breath':'火焰吐息','Cold Breath':'寒冷吐息','Acid Breath':'强酸吐息','Poison Breath':'毒素吐息','Lightning Breath':'闪电吐息','Spellcasting':'施法','Unarmored Defense':'无甲防御','Weapon Mastery':'武器精通','Extra Attack':'额外攻击','Ability Score Improvement':'属性值提升','Epic Boon':'史诗恩惠','Danger Sense':'危险感知','Reckless Attack':'鲁莽攻击','Fast Movement':'快速移动','Sneak Attack':'偷袭','Divine Smite':'至圣斩','Wild Shape':'荒野形态','Channel Divinity':'引导神力','Rage':'狂暴'};let s=name;for(const [en,zh]of Object.entries(words).sort((a,b)=>b[0].length-a[0].length))s=s.replaceAll(en,zh);return /[a-z]{3}/i.test(s)?'规则能力 · '+name:s;}
const chinese=require('../src/dnd/skill-names');
for(const e of entries){
 const base=e.name.split('(')[0].trim(),sub=base.match(/^(\w+) Subclass$/),label=chinese[base]||aliases[base]||names[base]||translateName(base);
 e.alias=sub?(classMap[sub[1]]||sub[1])+'子职业':label;
 const suffix=e.name.slice(base.length).trim();
 if(suffix)e.alias+=' '+suffix.replace(/Recharge after a Short or Long Rest/g,'短休或长休后充能').replace(/Recharge/g,'充能').replace(/Day/g,'天').replace(/in Lair/g,'在巢穴中').replace(/\bor\b/g,'或').replace(/Requires Magic Rope/g,'需要魔法绳索').replace(/Object/g,'物件').replace(/Humanoid/g,'类人').replace(/Hybrid/g,'混合').replace(/Vampire/g,'吸血鬼').replace(/Bear/g,'熊').replace(/Boar/g,'野猪').replace(/Rat/g,'鼠').replace(/Tiger/g,'虎').replace(/Wolf/g,'狼').replace(/Bat/g,'蝙蝠').replace(/Form/g,'形态').replace(/Only/g,'限定').replace(/level/g,'等级').replace(/version/g,'版本');
}
const Profiles=require('../src/dnd/skill-effects');for(const e of entries){e.source='SRD 5.2.1';e.profile=Profiles.profile(e);if(e.name==='Darkness')e.profile.emanationOrigin='object';const wall=e.text.match(/up to (\d+) feet long, (\d+) feet high, and (\d+) foot? thick/);if(wall)e.profile.wall={length:Number(wall[1]),height:Number(wall[2]),thickness:Number(wall[3])};if(e.name==='Tsunami')e.profile.wall={length:300,height:300,thickness:50};if(e.name==='Wall of Stone'||e.name==='Wall of Force')e.profile.wall={length:100,height:10,panels:10,thickness:e.name==='Wall of Stone'?.5:1/48};e.ownerNames=e.owners?.map(x=>classMap[x]||x);}
for(const e of entries.filter(e=>e.group==='生物能力'&&e.name.startsWith('Multiattack'))){
 const siblings=entries.filter(x=>x.ownerKey===e.ownerKey&&x.group==='生物能力'&&x.name!==e.name),parts=[];
 for(const x of siblings){const base=x.name.split('(')[0].trim(),escaped=base.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),m=e.text.match(new RegExp('(one|two|three|four|five|six) '+escaped+' attacks?','i'));if(m)parts.push({id:x.id,name:x.alias,count:{one:1,two:2,three:3,four:4,five:5,six:6}[m[1].toLowerCase()]});}
 const m=e.text.match(/makes (two|three|four|five|six) attacks/i),count=parts.length?parts.reduce((n,x)=>n+x.count,0):m?{two:2,three:3,four:4,five:5,six:6}[m[1].toLowerCase()]:2;
 e.profile.composite=parts;e.profile.count=Math.min(6,count);e.profile.type='physical';e.profile.delivery='contact';e.profile.symbolic=false;e.profile.colors=Profiles.colors.physical;e.profile.visual='default';e.profile.sequence=parts.flatMap(part=>Array.from({length:part.count},()=>({name:part.name,kind:/啮咬|喙击/.test(part.name)?'bite':/爪|撕裂|触手/.test(part.name)?'claw':/尾/.test(part.name)?'tail':/锤|拳|猛击/.test(part.name)?'impact':'slash'})));if(!e.profile.sequence.length)e.profile.sequence=Array.from({length:e.profile.count},()=>({kind:'slash'}));
}
const result={source:'SRD 5.2.1',sourcePdf:'rules/DND_SRD5.2.1_官方.pdf',attribution:creatures.attribution,counts:{spells:entries.filter(e=>e.group==='法术').length,creatureAbilities:entries.filter(e=>e.group==='生物能力').length,classAbilities:entries.filter(e=>e.group==='职业能力').length,coreCreatures:creatures.entries.length},entries};
fs.writeFileSync(path.join(root,'rules/srd521-skills.json'),JSON.stringify(result));console.log(JSON.stringify(result.counts));
