const test=require('node:test'),a=require('node:assert/strict'),C=require('../rules/srd521-skills.json'),E=require('../src/dnd/skill-effects');
const spell=name=>C.entries.find(e=>e.group==='法术'&&e.name===name);
test('5.2.1技能库独立收录339法术、330生物具名能力和12职业，不使用旧版正文',()=>{
 a.equal(C.counts.spells,339);a.equal(C.counts.coreCreatures,330);a.equal(new Set(C.entries.map(e=>e.id)).size,C.entries.length);
 for(const e of C.entries){a.equal(e.source,'SRD 5.2.1');a(e.name&&e.alias&&e.text&&e.page>=1&&e.page<=364,e.id);a(!/[A-Za-z]{3}/.test(e.alias),e.alias);a(e.profile.colors.length===3);}
 const creatures=require('../rules/dnd-reference-atlas-zh.json');for(const c of creatures.entries)a(C.entries.some(e=>e.group==='生物能力'&&e.ownerKey===c.key),c.key);
 for(const c of creatures.classes)a(C.entries.some(e=>e.group==='职业能力'&&e.ownerKey===c.key),c.key);
});
test('5.2.1疗伤术与酸液飞溅保留新版骰式、范围；分栏提取不混入坐骑数据',()=>{
 const cure=spell('Cure Wounds');a.match(cure.text,/equal to 2d8 plus your spellcasting ability modifier/);a.equal(cure.profile.type,'heal');a.equal(cure.range,'Touch');a.equal(cure.profile.missAllowed,false);
 const acid=spell('Acid Splash');a.deepEqual(acid.profile.area,{shape:'sphere',feet:5});a.equal(acid.profile.save.ability,'Dexterity');
 const fire=spell('Fireball');a.equal(fire.range,'150 feet');a.equal(fire.profile.area.feet,20);a.match(fire.text,/8d6 Fire/);a(!fire.text.includes('Otherworldly Steed'));a.equal(fire.profile.launch,true);
});
test('魔法飞弹三枚同时命中、不提供普通未命中；射线保留攻击检定',()=>{
 a.equal(spell('Magic Missile').profile.count,3);a.equal(spell('Magic Missile').profile.missAllowed,false);a.match(spell('Magic Missile').text,/all strike simultaneously/);
 a.equal(spell('Scorching Ray').profile.count,3);a.equal(spell('Scorching Ray').profile.missAllowed,true);
});
test('球形半径、锥形末端宽度和线形宽度保持规则尺度与地图3:2比例',()=>{
 let p=E.profile({name:'Fireball',text:'20-foot-radius Sphere',range:'150 feet'}),g=E.geometry(p,{x:20,y:50},{x:60,y:50},100);a.equal(g.radius,20);a.deepEqual(g.center,{x:60,y:50});
 p=E.profile({text:'60-foot Cone'});g=E.geometry(p,{x:20,y:50},{x:60,y:50},100);a.equal(g.end.x,80);a.equal(Math.abs(g.points[1].y-g.points[2].y)*2/3,60);
 p=E.profile({text:'90-foot-long, 5-foot-wide Line'});g=E.geometry(p,{x:10,y:50},{x:30,y:50},100);a.equal(g.end.x,100);a.equal(Math.abs(g.points[1].y-g.points[2].y)*2/3,5);
});
test('复杂能力保留全条文与多个可选范围，状态示意不伪造成直接伤害',()=>{
 const p=E.profile({name:'Alarm',range:'30 feet',text:'20-foot Cube. The alarm alerts you.'});a.equal(p.symbolic,true);a.equal(p.damages.length,0);
 a(C.entries.some(e=>e.profile.geometries.length>1));a(C.entries.some(e=>e.group==='生物能力'&&e.section==='传奇动作'));
});
test('技能图鉴将七彩喷射、油腻术、沉默术按条文投射到不同区域',()=>{
 for(const [name,visual,shape,feet] of [['Color Spray','prism-cone','cone',15],['Grease','oil-slick','square',10],['Silence','quiet-field','sphere',20]]){
  const e=spell(name);
  for(const p of [e.profile,E.profile(e)]){
   a.equal(p.visual,visual);a.equal(p.delivery,'area');a.equal(p.area.shape,shape);a.equal(p.area.feet,feet);
  }
 }
});
test('独立施法动画使用不同绘制过程，图鉴与棋盘共用同一套映射',()=>{
 const {SpellMotion:m}=require('../src/narrative/spell-motion'),patterns=new Set();
 for(const [name,visual] of m.styles){
  const e=spell(name),p=E.profile(e);
  a.equal(e.profile.visual,visual);a.equal(p.visual,visual);a.equal(p.launch,['Fireball','Freezing Sphere'].includes(name));
  const ops=[],ctx=new Proxy({},{get:(_,k)=>(...args)=>{ops.push(k);a(args.every(Number.isFinite));if(k==='createRadialGradient')return {addColorStop(){}};}});
  for(const t of [.32,.75,1.35,2,2.7])m.draw(ctx,name,t,{x:10,y:10},{x:80,y:50},3);
  a(ops.includes('stroke')||ops.includes('arc'));patterns.add(ops.join(','));
 }
 a.equal(patterns.size,m.styles.size);
 const from={x:20,y:40},to={x:80,y:40};
 const g=E.geometry(spell('Thunderwave').profile,from,to,100);
 a.deepEqual(g.points.map(q=>q.x),[20,35,35,20]);
 a.equal(E.geometry(spell('Shatter').profile,from,to,100).radius,10);
 a.equal(E.geometry(spell('Storm of Vengeance').profile,from,to,100).radius,300);
});
test('未命中仍有冰刃爆裂，曳光弹不留标记，吸血鬼之触不回流',()=>{
 const {SpellMotion:m}=require('../src/narrative/spell-motion');
 function effects(name,hit){
  const ops=[];
  const ctx=new Proxy({},{get:(_,k)=>(...args)=>{
   if(k==='createRadialGradient')return {addColorStop(){}};
   if(k==='arc'||k==='stroke')ops.push([k,...args]);
  }});
  m.draw(ctx,name,.8,{x:70,y:50},{x:100,y:50},6,hit);
  return ops;
 }
 const burst=effects('Ice Knife',false);
 a.deepEqual(burst,effects('Ice Knife',true));
 a(burst.some(([op,x,y,r])=>op==='arc'&&r===5));
 a.equal(effects('Guiding Bolt',false).length,0);
 a(effects('Guiding Bolt',true).length>0);
 a(!effects('Vampiric Touch',false).some(([op])=>op==='arc'));
 a(effects('Vampiric Touch',true).some(([op])=>op==='arc'));
});
test('法术环阶只控制装饰强度，保留实际范围与飞弹数量',()=>{
 const {SpellMotion:m}=require('../src/narrative/spell-motion');
 for(let i=1;i<=9;i++)for(const k of ['opacity','halo','density','tail']){
  a(m.intensity(i)[k]>m.intensity(i-1)[k],i+' '+k);
 }
 a.equal(m.intensity(undefined).opacity,1);
 a.equal(m.intensity(9).opacity,1);
 for(const level of [0,1,3,6,9]){
  const dots=[],context=new Proxy({},{get:(_,k)=>(...args)=>{
   if(k==='createRadialGradient')return {addColorStop(){}};
   if(k==='arc')dots.push(args);
  }});
  m.draw(context,'Magic Missile',.3,{x:0,y:10},{x:80,y:10},2,true,level);
  a.equal(dots.filter(q=>q[2]===.61).length,3);
  const p=E.profile({...spell('Fireball'),level});
  a.equal(E.geometry(p,{x:0,y:10},{x:80,y:10},100).radius,20);
 }
});
