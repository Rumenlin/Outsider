(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SkillEffects=api;})(typeof window==='undefined'?globalThis:window,()=>{
'use strict';
const elements={Acid:'强酸',Bludgeoning:'钝击',Cold:'寒冷',Fire:'火焰',Force:'力场',Lightning:'闪电',Necrotic:'黯蚀',Piercing:'穿刺',Poison:'毒素',Psychic:'心灵',Radiant:'光耀',Slashing:'挥砍',Thunder:'雷鸣'};
const colors={acid:['#f4ffc1','#a9d53b','#497524'],fire:['#fff6bd','#ff9d35','#cf382c'],cold:['#f4fdff','#94deff','#4289c0'],lightning:['#ffffff','#aebfff','#6756d7'],poison:['#d9f7bc','#91b655','#3d6947'],necrotic:['#efc8ff','#9f72d7','#462855'],psychic:['#ffe0f9','#e480c2','#82439c'],radiant:['#fffce7','#ffe193','#d29150'],force:['#f6e6ff','#c3a6ff','#6554b7'],thunder:['#edfbff','#a6cbdf','#567caa'],heal:['#f2ffe2','#b2ef97','#4c996f'],shield:['#f3fbff','#aedfff','#567fb6'],utility:['#f1e4c5','#c9ae7c','#6b7b83'],physical:['#fff5de','#d4aa82','#7c5651']};
function profile(entry){
 const name=entry.name||'',text=(entry.text||'').split(/ (?:Draconic|Bestial|Celestial|Undead|Elemental|Fey|Fiendish|Construct|Aberrant) Spirit (?:Tiny|Small|Medium|Large|Huge|Gargantuan)/)[0],damages=[...new Set([...text.matchAll(/\b(Acid|Bludgeoning|Cold|Fire|Force|Lightning|Necrotic|Piercing|Poison|Psychic|Radiant|Slashing|Thunder) damage/g)].map(m=>m[1]))];
 let type=damages.find(x=>!['Bludgeoning','Piercing','Slashing'].includes(x))?.toLowerCase()||(damages.length?'physical':/regains? .*Hit Points|restores? .*Hit Points/i.test(text)?'heal':/shield|armor|resistance/i.test(name)?'shield':'utility');
 if(/^(?:Aura of Life|Protection from Energy|Protection from Poison|Absorb Elements|Resistance|Blade Ward|Stoneskin|Protection from Evil and Good|Death Ward|Shield of Faith|Shield|Mage Armor|Antilife Shell|Antimagic Field|Globe of Invulnerability|Sanctuary|Warding Bond|Fire Shield|Mind Blank|Heroes’ Feast|Aid)$/.test(name))type='shield';
 if(/^(?:Cure Wounds|Healing Word|Mass Cure Wounds|Mass Healing Word|Heal|Mass Heal|Power Word Heal|Prayer of Healing|Regenerate|Goodberry|Aura of Vitality)$/.test(name))type='heal';
 if(/^(?:Summon |Conjure |Animate |Find Familiar|Find Steed)/.test(name))type='utility';
 const geometryMatches=[...text.matchAll(/(\d+)-foot(?:-radius|-long)?(?:,? (\d+)-foot-?(wide|high|tall))? (Sphere|Cone|Line|Cube|Cylinder|Emanation)/gi)];
 const geometries=geometryMatches.filter((m,i)=>i===0||/Alternatively|\bor\b/.test(text.slice(geometryMatches[i-1].index+geometryMatches[i-1][0].length,m.index))&&!/exposed to fire|starts its turn in the fire/i.test(text.slice(m.index,m.index+160))).map(m=>({shape:m[4].toLowerCase(),feet:Number(m[1]),width:m[3]==='wide'?Number(m[2]):undefined,height:m[3]&&m[3]!=='wide'?Number(m[2]):undefined}));
 const cloud=text.match(/Cylinder that is (\d+) feet tall with a (\d+)-foot radius/i);if(!geometries.length&&cloud)geometries.push({shape:'cylinder',feet:Number(cloud[2]),height:Number(cloud[1]),role:'cloud'});
 const square=text.match(/(\d+)[- ]?foot square/i);if(!geometries.length&&square)geometries.push({shape:'square',feet:Number(square[1])});
 if(name==='Storm of Vengeance')geometries.splice(0,geometries.length,{shape:'cloud',feet:300,role:'cloud'});
 const area=geometries[0]||null,range=entry.range||text.match(/\b(?:reach|range) (\d+) (?:ft\.|feet)/i)?.[0]||'',attack=/Melee Attack Roll:|Ranged Attack Roll:|make (?:a|an|one|two|three|four|five|six) (?:ranged|melee) (?:spell )?attack|make a separate attack roll/i.test(text),self=range==='Self';
 let delivery=area?'area':self?'self':range==='Touch'?'contact':/\bRanged Attack Roll|ranged spell attack|glowing darts|bright streak|beam|ray|bolt/i.test(text+' '+name)?'projectile':entry.range&&/feet|mile/.test(range)?'attached':/Melee Attack Roll/.test(text)?'contact':entry.group==='职业能力'?'self':'attached';
 if(type==='heal'||type==='shield')delivery=self?'self':range==='Touch'?'contact':'attached';
 if(name==='Web')type='utility';
 if(name==='Shield Bash'){type='physical';delivery='contact';}
 if(entry.group==='生物能力'&&entry.section==='特性'&&!/Aura|Cloud|Death (?:Burst|Throes)|Heat|Stench|Spores/i.test(name))type='utility';
 if(name==='Vampiric Touch')delivery='contact';
 let visual={"Fireball":"fireburst","Freezing Sphere":"glacier-burst","Magic Missile":"force-darts","Guiding Bolt":"guiding-star","Vampiric Touch":"life-siphon","Finger of Death":"death-current","Disintegrate":"green-ray","Ice Knife":"ice-splinter",Thunderwave:'pressure-front',Shatter:'resonance','Glyph of Warding':'ward-inscription','Storm of Vengeance':'vengeance-storm','Ice Storm':'falling-hail','Lightning Bolt':'lightning-channel','Shocking Grasp':'contact-sparks','Color Spray':'prism-cone',Grease:'oil-slick',Silence:'quiet-field',Shield:'shield-disc','Misty Step':'mist-teleport','Mirror Image':'duplicates',Invisibility:'invisibility','Greater Invisibility':'invisibility',Darkness:'darkness','Fog Cloud':'fog',Web:'web','Acid Splash':'acid-bubble','Ray of Frost':'beam','Scorching Ray':'beam','Fire Bolt':'fire-mote','Meteor Swarm':'meteors','Sacred Flame':'descending-light','Moonbeam':'pillar','Flame Strike':'pillar','Call Lightning':'storm-bolt','Spirit Guardians':'guardian-spirits','Chain Lightning':'chain-bolt','Wall of Fire':'fire-wall','Wall of Stone':'stone-wall','Wall of Force':'force-wall',Tsunami:'water-wall',Entangle:'plants','Spike Growth':'thorns','Control Water':'water','Cloudkill':'gas','Mage Hand':'spectral-hand','Arcane Hand':'spectral-hand','Chill Touch':'skeletal-hand','Dancing Lights':'floating-lights',Light:'light-source','Faerie Fire':'outline',Blur:'blur'}[name.split(' (')[0]]||(/\bray\b|\brays\b/i.test(name)&&attack?'beam':'default');
 if(visual==='default'&&type==='utility')visual='status-note';
 if(visual==='default'&&type==='shield')visual='status-note';
 if(name==='Fire Shield')visual='flame-aura';
 if(name==='Shield of Faith')visual='shield-disc';
 if(/^(Engulf|Swallow)(?: \(|$)/.test(name))visual='engulf';
 if(/Darkness Aura/.test(name))visual='darkness';
 if(visual==='status-note'&&entry.group==='职业能力')delivery='self';
 if(visual==='status-note'&&entry.group==='生物能力'&&entry.section==='特性')delivery=area?'area':'self';
 if(visual==='mist-teleport')delivery='relocate';
 const dice=[...new Set([...text.matchAll(/\b\d+d\d+(?:\s*[+−-]\s*\d+)?\b/g)].map(m=>m[0]))],save=text.match(/(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) Saving Throw: DC (\d+)/i)||text.match(/(?:a|an) (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/i);
 const conditions=[...new Set([...text.matchAll(/\b(Blinded|Charmed|Deafened|Frightened|Grappled|Incapacitated|Invisible|Paralyzed|Petrified|Poisoned|Prone|Restrained|Stunned|Unconscious) condition/gi)].map(m=>m[1]))];
 const tier=entry.group==='法术'?entry.level>=8?'exceptional':entry.level>=6?'major':entry.level>=3?'standard':'restrained':entry.size==='gargantuan'?'major':['huge','large'].includes(entry.size)?'standard':'restrained';
 const presentation={restrained:{particles:22,glow:.12,brightness:.45},standard:{particles:40,glow:.18,brightness:.52},major:{particles:65,glow:.24,brightness:.62},exceptional:{particles:90,glow:.3,brightness:.7}}[tier];
 return {type,delivery,area,geometries,damages,dice,save:save?{ability:save[1],dc:save[2]?Number(save[2]):null}:null,conditions,attack,missAllowed:attack&&!/Magic Missile/.test(name),count:name==='Magic Missile'?3:name==='Scorching Ray'?3:name==='Meteor Swarm'?4:name==='Mirror Image'?3:1,launch:!['resonance','ward-inscription','vengeance-storm','falling-hail'].includes(visual)&&visual!=='acid-bubble'&&visual!=='meteors'&&!!area&&['sphere','cylinder'].includes(area.shape)&&/bright streak|hurl|throw|launch/i.test(text),symbolic:visual==='status-note'||type==='utility'&&visual==='default'||['imperceptible','force-wall'].includes(visual)||visual==='shield-disc'&&name==='Shield',multipleAreas:geometries.length>1,colors:colors[type]||colors.physical,tier,presentation,brief:entry.duration==='Instantaneous'||/Breath/.test(name),rangeFeet:visual==='mist-teleport'?30:entry.range==='Touch'?5:entry.range?.includes('mile')?Number(entry.range.match(/\d+/)?.[0]||1)*5280:Number(entry.range?.match(/^(\d+) feet/)?.[1]||(entry.range===undefined?text.match(/(?:within|range|reach) (\d+) (?:feet|ft\.)/i)?.[1]:0)||0),reach:Number(text.match(/reach (\d+) ft\./i)?.[1]||5),visual,motif:/teleport|misty step|dimension door/i.test(name)?'teleport':/summon|conjure|animate/i.test(name)?'summon':/invisibility|invisible/i.test(name)?'invisible':/hold|paralyz|restrain|web/i.test(name)?'bind':'status'};
}
function geometry(p,from,to,feetAcross=120){
 if(!p.area)return null;const a=p.area,unit=100/feetAcross,dx=to.x-from.x,dy=(to.y-from.y)*2/3,l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l;
 if(p.visual==='pressure-front'){
  const x=dx===0&&dy===0?1:ux,y=uy,side=a.feet*unit;
  const corner=(i,j)=>({x:from.x+side*(x*i-y*j),y:from.y+side*1.5*(y*i+x*j)});
  return {shape:'cube',from,end:corner(1,0),points:[corner(0,-.5),corner(1,-.5),corner(1,.5),corner(0,.5)]};
 }
 if(['cloud','sphere','cylinder','emanation'].includes(a.shape))return {shape:a.shape,center:a.shape==='emanation'&&p.emanationOrigin!=='object'?from:to,radius:a.feet*unit};
 if(['cube','square'].includes(a.shape))return {shape:a.shape,center:to,side:a.feet*unit};
 const length=a.feet*unit,half=(a.shape==='cone'?a.feet:a.width||5)*unit/2,origin=from,end={x:from.x+ux*length,y:from.y+uy*length*1.5},point=(x,y)=>({x,y});
 return {shape:a.shape,from:origin,end,points:a.shape==='cone'?[origin,point(end.x-uy*half,end.y+ux*half*1.5),point(end.x+uy*half,end.y-ux*half*1.5)]:[point(from.x-uy*half,from.y+ux*half*1.5),point(end.x-uy*half,end.y+ux*half*1.5),point(end.x+uy*half,end.y-ux*half*1.5),point(from.x+uy*half,from.y-ux*half*1.5)]};
}
return {elements,colors,profile,geometry};
});
