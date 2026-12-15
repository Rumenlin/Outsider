(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.StageKits=api;})(typeof window==='undefined'?globalThis:window,()=>{
'use strict';
const source='DND 5e SRD 5.1 · Traps · 第196–198页';
const hazards=[
 {id:'roof',system:'dnd',name:'坍塌屋顶',category:'机械陷阱',icon:'collapse',spot:10,disable:15,save:15,ability:'dex',source,trigger:'碰到连接支柱的绊线；也可主动推倒支柱。',effect:'区域内生物作DC15敏捷豁免：失败4d10钝击，成功减半；坍塌后地面成为困难地形。',notes:'盗贼工具DC15敏捷检定拆除；没有工具可用利器劣势尝试，失败触发。区域由主持人指定。'},
 {id:'net',system:'dnd',name:'落网',category:'机械陷阱',icon:'net',spot:10,disable:15,save:10,ability:'str',source,trigger:'碰到绊线，释放隐藏在蛛网或树叶中的网。',effect:'覆盖10尺正方形。区域内生物被束缚；DC10力量豁免失败还会倒地。',notes:'用动作作DC10力量检定可解救自己或触及内生物。网AC10、HP20；5点挥砍摧毁一块5尺网。'},
 {id:'fire',system:'dnd',name:'喷火雕像',category:'魔法陷阱',icon:'fire',spot:15,save:13,ability:'dex',source,trigger:'隐藏压力板承受超过20磅重量，雕像喷出30尺锥形火焰。',effect:'火焰范围内生物DC13敏捷豁免：失败4d10火焰伤害，成功减半。',notes:'楔住压力板可阻止触发；对雕像成功施放解除魔法（DC13）可摧毁陷阱。'},
 {id:'pit',system:'dnd',name:'简易坑洞',category:'坑洞',icon:'pit',spot:10,source,trigger:'踩上覆着泥土与碎屑的遮盖布，跌入坑洞。',effect:'根据坑深计算坠落伤害，常见坑深10尺。每10尺1d6钝击，至多20d6（SRD第86页）；坠落通常倒地。',notes:'深度不是固定值，由主持人填写。'},
 {id:'hidden-pit',system:'dnd',name:'隐藏坑洞',category:'坑洞',icon:'pit',spot:15,source,trigger:'踏上与周围地板相同材质的盖板，掉入坑中。',effect:'DC15感知（察觉）可发现缺乏足迹；DC15智力（调查）可确认陷阱。坠落伤害取决于深度。',notes:'只有这里的规则说明提及足迹；平台不自动生成或调查足迹。发现后可楔住盖板。'},
 {id:'locking-pit',system:'dnd',name:'锁闭坑洞',category:'坑洞',icon:'pit',source,trigger:'踏入带弹簧盖板的隐藏坑洞，盖板随后锁闭。',effect:'坠落伤害依坑深；DC20力量检定可撬开盖板。可触及且看得见内部机构时，可用盗贼工具作DC15敏捷检定拆除。',notes:'盖板也可击碎；具体机关、可见性与内部操作由主持人按条文裁定。'},
 {id:'spiked-pit',system:'dnd',name:'尖刺坑洞',category:'坑洞',icon:'pit',source,trigger:'跌入简易、隐藏或锁闭坑洞，撞上底部尖刺。',effect:'除坠落伤害外再受2d10穿刺。若尖刺带毒，再作DC13体质豁免：失败4d10毒素，成功减半。',notes:'坑深、盖板种类与是否涂毒须主持人确认，本模板不猜测这些参数。'},
 {id:'darts',system:'dnd',name:'毒镖',category:'机械陷阱',icon:'darts',spot:15,save:15,ability:'con',source,trigger:'压力板承受超过20磅重量，发射四枚毒镖。',effect:'每镖+8远程攻击，对压力板10尺内随机目标；命中1d4穿刺并作DC15体质豁免：失败2d10毒素，成功减半。',notes:'目标选择、范围、护甲与抗性须确认。楔住压力板或堵住镖孔可阻止触发。'},
 {id:'needle',system:'dnd',name:'毒针锁',category:'机械陷阱',icon:'needle',spot:20,disable:15,save:15,ability:'con',source,trigger:'不用正确钥匙开锁；失败的开锁尝试也触发。',effect:'针伸出3英寸。范围内生物受1穿刺及2d10毒素，DC15体质豁免失败则中毒1小时。',notes:'DC20智力（调查）发现；盗贼工具DC15敏捷检定拆除。不要把此豁免误写为毒素伤害减半。'},
 {id:'sphere',system:'dnd',name:'滚石机关',category:'复杂陷阱',icon:'boulder',spot:15,source,trigger:'压力板承受20磅或更多重量，释放直径10尺滚石。',effect:'滚石先攻+8，回合中直行60尺。进入生物空间或生物进入滚石空间时，DC15敏捷豁免失败受10d10钝击并倒地。',notes:'碰墙停止，不能直接转直角；具体移动与效果由主持人按条文裁定。'},
 {id:'annihilation',system:'dnd',name:'湮灭之球石脸',category:'魔法陷阱',icon:'void',activation:'interaction',source,spot:20,trigger:'生物或物体实际进入石脸口中的湮灭之球；不是走近石脸就触发。',effect:'DC20智力（奥秘）可识别；具体接触效果依湮灭之球魔法物品条目处理。某些版本另有吸引生物进入的魔法效果。',notes:'附加吸引效果可用解除魔法（DC18）移除；不能把所有接近都判为即死。由主持人核对完整物品及法术条文。'},
 {id:'coc-collapse',system:'coc',name:'结构坍塌',category:'场景危险',icon:'collapse',source:'守密人自定义场景；检定参照 Chaosium COC7 Quick-Start · Skill Rolls',trigger:'由守密人描述不稳定结构与触发原因。',effect:'由守密人指定检定、风险与后果；不套用DND豁免或伤害。',notes:'暂无通用官方陷阱数值，需明确场景依据。'},
 {id:'coc-wire',system:'coc',name:'绊线／警报',category:'场景危险',icon:'darts',source:'守密人自定义场景；侦查、机械维修等按具体意图裁定',trigger:'守密人确认是否碰到警报或绊线。',effect:'可请求适用技能的D100检定；警报、拆除与失败后果由守密人确认。',notes:'不自动搜查或揭示；成功等级不使用DND的DC。'},
 {id:'coc-lock',system:'coc',name:'封锁与机关',category:'障碍',icon:'needle',source:'守密人自定义场景；COC7 Quick-Start · Skill Rolls',trigger:'玩家描述开门、开锁或检查机关的方法。',effect:'守密人判断可能性、适用技能和成功等级。',notes:'没有指定规则时不自动发物、扣HP或宣布发现。'},
 {id:'coc-horror',system:'coc',name:'恐怖与异象',category:'叙事事件',icon:'fire',source:'Chaosium COC7 Quick-Start · Sanity，第12页；事件内容与损失为守密人设定',trigger:'守密人确认角色实际看见或遭遇恐怖。',effect:'按事件指定的成功／失败理智损失处理，可从对话栏发起正式理智检定。',notes:'不是碰格即扣理智。隐藏图标不会自行引发理智检定。'}
];
const presets=[
 {id:'crypt',system:'dnd',name:'三室地下墓穴',description:'石墙、连接门、祭坛、石柱与宝箱。',theme:'stone',rooms:3,props:['altar','stone-pillar','chest','iron-gate']},
 {id:'tavern',system:'dnd',name:'旅店与酒窖',description:'大厅、储物间、酒桶与铺盖。',theme:'wood',rooms:3,props:['barrels','wood-crates','bedroll','writing-desk']},
 {id:'shrine',system:'dnd',name:'遗迹祭殿',description:'石柱、祭坛、碎石与侧廊。',theme:'stone',rooms:3,props:['stone-pillar','altar','boulder','chest']},
 {id:'forest',system:'dnd',name:'林地遭遇',description:'松树、岩石、营火与密集灌木。',theme:'forest',props:['pine-tree','boulder','campfire','bedroll']},
 {id:'bridge',system:'dnd',name:'河桥与岗哨',description:'水域、通行桥面、货箱与岩石。',theme:'forest',props:['bridge','wood-crates','boulder','campfire']},
 {id:'cave',system:'dnd',name:'矿洞与岩窟',description:'石墙、通道、岩石与矿工营地。',theme:'cave',rooms:3,props:['boulder','wood-crates','campfire','stairs']},
 {id:'manor',system:'coc',name:'1920年代宅邸',description:'会客厅、书房、连通门与留声机。',theme:'wood',rooms:3,props:['armchair','writing-desk','bookshelf','phonograph']},
 {id:'hospital',system:'coc',name:'医院夜班',description:'病区、诊室、药品库与实验台。',theme:'tile',rooms:3,props:['ward-bed','laboratory','writing-desk','gaslamp']},
 {id:'warehouse',system:'coc',name:'码头仓库',description:'货箱、酒桶、办公室与车辆。',theme:'wood',rooms:3,props:['wood-crates','barrels','writing-desk','car']},
 {id:'archive',system:'coc',name:'档案馆',description:'阅览区、库房、书架与灯光。',theme:'tile',rooms:3,props:['bookshelf','writing-desk','gaslamp','armchair']}
];
function build(id,grid,operationId){const kit=presets.find(p=>p.id===id);if(!kit)throw Error('场景模板不存在');const {cols,rows}=grid,cells={};
 const put=(x,y,t)=>{if(x>=0&&y>=0&&x<cols&&y<rows)cells[x+','+y]=t;};
 for(let x=0;x<cols;x++){put(x,0,'wall');put(x,rows-1,'wall');}for(let y=0;y<rows;y++){put(0,y,'wall');put(cols-1,y,'wall');}
 if(kit.rooms){const middle=Math.floor(cols/2),cross=Math.floor(rows/2);for(let y=1;y<rows-1;y++)put(middle,y,'wall');put(middle,Math.floor(rows/3),kit.system==='dnd'?'door':'openDoor');for(let x=middle+1;x<cols-1;x++)put(x,cross,'wall');put(Math.floor(cols*.75),cross,kit.system==='dnd'?'door':'openDoor');}
 if(id==='forest'){for(let y=2;y<rows-2;y+=3)for(let x=2;x<cols-2;x+=4)put(x,y,'brush');}
 if(id==='bridge'){const mid=Math.floor(cols/2),cross=Math.floor(rows/2);for(let y=1;y<rows-1;y++)if(Math.abs(y-cross)>1)for(let x=mid-2;x<=mid+1;x++)put(x,y,'water');}
 if(id==='shrine'||id==='cave')for(let y=2;y<rows-2;y+=4)put(3,y,'rubble');
 const anchors=[[.25,.3],[.25,.7],[.75,.3],[.75,.75]];
 const elements=kit.props.map((p,i)=>({id:operationId+'_prop_'+i,kind:'prop',module:'kit-'+p,label:p,x:anchors[i][0]*100,y:anchors[i][1]*100,width:({chest:4,'stone-pillar':5,altar:8,'round-table':7,'wooden-table':8,bookshelf:7,bed:6,'operating-table':7}[p]||6),height:({chest:4,'stone-pillar':5,altar:8,'round-table':7,'wooden-table':8,bookshelf:7,bed:6,'operating-table':7}[p]||6)*1.5,rotation:0,visible:true}));
 return {system:kit.system,theme:kit.theme,terrain:cells,elements,name:kit.name};
}
return {hazards,presets,build};
});
