/* Full description/metadata audit. This is not a claim of individual visual approval. */
const fs=require('node:fs'),path=require('node:path'),C=require('../rules/srd521-skills.json'),D=require('../src/narrative/direction-catalog');
const root=path.resolve(__dirname,'..'),checks={
 Shield:{visual:'shield-disc',type:'shield',notAttack:true,note:'不可见力场采用用户指定的圆形半透明示意；AC＋5与魔法飞弹防护不变。'},
 'Ray of Frost':{visual:'beam',type:'cold',note:'蓝白冷冻射线，不是飞行冰球。'},
 'Scorching Ray':{visual:'beam',type:'fire',count:3,note:'基础环阶三道火焰射线；每道各自进行攻击检定。'},
 'Acid Splash':{visual:'acid-bubble',type:'acid',shape:'sphere',feet:5,noLaunch:true,note:'酸泡在选定点生成并破裂，不从施放者射出。'},
 'Mirror Image':{visual:'duplicates',count:3,notAttack:true,note:'三个自身幻象，处于施放者的空间内。'},
 'Misty Step':{visual:'mist-teleport',delivery:'relocate',notAttack:true,note:'银雾、消失与抵达；示例位置在30尺内。'},
 Invisibility:{visual:'invisibility',notAttack:true,note:'目标隐去；残留轮廓仅供预览辨认位置。'},
 Darkness:{visual:'darkness',shape:'sphere',feet:15,note:'黑暗区域不套用发光爆炸；物件扩散选项从物件位置开始。'},
 'Fog Cloud':{visual:'fog',shape:'sphere',feet:20,note:'浓雾区域，不使用毒液或攻击弹道。'},
 Web:{visual:'web',type:'utility',shape:'cube',feet:20,note:'黏性蛛网；5尺燃烧片段不是另一个施法范围。'},
 'Summon Dragon':{type:'utility',noArea:true,notAttack:true,note:'召唤动作不等同于召唤物后续的吐息或攻击。'},
 'Meteor Swarm':{visual:'meteors',count:4,shape:'sphere',feet:40,note:'四个不同落点，每处40尺半径；多区重叠不重复伤害。'},
 Moonbeam:{visual:'pillar',shape:'cylinder',feet:5,height:40,note:'银色月光向下照射，5尺半径、40尺高。'},
 'Flame Strike':{visual:'pillar',shape:'cylinder',feet:10,height:40,note:'从上方落下的火焰柱；同时包含火焰与光耀伤害。'},
 'Call Lightning':{visual:'storm-bolt',note:'云层与落雷分开；云层半径不作为单次落雷伤害半径。'},
 'Spirit Guardians':{visual:'guardian-spirits',shape:'emanation',feet:15,note:'灵体围绕施放者；光耀／黯蚀形式依条文选择。'},
 Entangle:{visual:'plants',shape:'square',feet:20,note:'地面长出的抓握植物；20尺方形不是20尺立方体。'},
 'Spike Growth':{visual:'thorns',shape:'sphere',feet:20,note:'地面荆棘，不套用冲击波或火焰爆炸。'}
};
const records=C.entries.map(e=>{const p=e.profile,failures=[];if(e.source!=='SRD 5.2.1')failures.push('规则版本');if(!p.colors?.length)failures.push('配色缺失');if(!e.page||e.page>364)failures.push('来源页码');if(e.modelKey&&!D[e.modelKey])failures.push('生物模型缺失');for(const g of p.geometries){if(!(g.feet>0))failures.push('无效范围');if(g.height!==undefined&&!(g.height>0))failures.push('无效高度');}
 const expected=e.group==='法术'?checks[e.name]:null;if(expected){for(const key of ['visual','type','delivery','count'])if(expected[key]!==undefined&&p[key]!==expected[key])failures.push(key+' 与描述不一致');if(expected.notAttack&&p.missAllowed)failures.push('非攻击能力误提供未命中');if(expected.noLaunch&&p.launch)failures.push('错误发射');if(expected.noArea&&p.area)failures.push('混入附属生物范围');for(const [key,prop]of [['shape','shape'],['feet','feet'],['height','height']])if(expected[key]!==undefined&&p.area?.[prop]!==expected[key])failures.push('范围 '+key);}
 return {id:e.id,name:e.alias,owner:e.owner,group:e.group,source:e.source,page:e.page,recipe:p.visual,delivery:p.delivery,range:e.range,geometries:p.geometries,review:p.symbolic?'状态／位置示意':p.visual==='default'?'元素或武器通用表现':'专用描述表现',checked:'全量描述与参数检查',visualApproval:'未逐项人工验收',note:expected?.note||(p.symbolic?'示意不声称还原完整具体形态，不改变规则状态。':'配色与粒子为美术表达；作用方式与参数保留原文。'),failures};});
const summary={total:records.length,source:C.source,failures:records.filter(r=>r.failures.length),dedicated:records.filter(r=>r.review==='专用描述表现').length,general:records.filter(r=>r.review==='元素或武器通用表现').length,schematic:records.filter(r=>r.review==='状态／位置示意').length,individualVisualApproval:false};
fs.writeFileSync(path.join(root,'docs/skill-effects-audit.json'),JSON.stringify({summary,records},null,2));console.log(JSON.stringify(summary));if(summary.failures.length)process.exitCode=1;
