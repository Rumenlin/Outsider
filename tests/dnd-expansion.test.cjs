const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const lib=require('../monster-data'),snapshot=require('../rules/dnd-expansion-srd.json');
const dice=/^\d+d\d+(?:[+-]\d+)?(?:\+\d+d\d+(?:[+-]\d+)?)*$/;
for(const raw of snapshot.monsters){
 const m=lib.dnd.find(m=>m.id==='dnd-'+raw.index);
 a(m,raw.index+' missing');
 a.equal(m.hp,raw.hit_points,m.id+' HP');a.equal(m.ac,raw.armor_class[0].value,m.id+' AC');a.equal(m.dex,raw.dexterity,m.id+' DEX');
 a.equal(m.size,raw.size.toLowerCase(),m.id+' size');a.deepEqual(m.speed,raw.speed);
 const attacks=raw.actions.filter(x=>x.attack_bonus!=null&&x.damage?.some(d=>d.damage_dice));
 a.equal(m.attacks.length,attacks.length);
 attacks.forEach((x,i)=>{a.equal(m.attacks[i].bonus,x.attack_bonus);a.equal(m.attacks[i].damage,x.damage.map(d=>d.damage_dice).filter(Boolean).join('+'))});
 for(const action of m.specialActions){
  a.equal(action.bonus,undefined,'saving throws must not be rolled as attacks');
  a(['str','dex','con','int','wis','cha'].includes(action.save.ability));a(action.save.dc>=1&&action.save.dc<=30);
  if(action.damage)a(dice.test(action.damage),action.name+' damage');
 }
}
const red=lib.dnd.find(m=>m.id==='dnd-adult-red-dragon');
const breath=red.specialActions.find(s=>s.name==='火焰吐息');
a.deepEqual(breath.save,{ability:'dex',dc:21,half:true});a.equal(breath.damage,'18d6');a.equal(breath.recharge,'5–6');
a.equal(lib.dnd.find(m=>m.id==='dnd-wyvern').specialActions[0].damage,'7d6');
const maps=require('../src/narrative/stage-catalog').filter(m=>/^line-[5-8]-/.test(m.id));
a.equal(maps.length,16);
const drawings=maps.map(m=>fs.readFileSync(path.join(__dirname,'..',m.src),'utf8'));
a.equal(new Set(drawings).size,16,'DND scenes must have distinct drawings');
for(const s of drawings){a(s.includes('<title')&&s.includes('<desc'));a(!s.replace(/data:image\/webp;base64,[a-zA-Z0-9+/=]+/g,'').includes('NaN'))}
console.log('12 SRD creatures, saving-throw abilities and 16 DND maps verified');
