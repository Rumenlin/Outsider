'use strict';
const {buildLayout}=require('./short-stages');
// Each board is an original encounter area, not a scale reproduction of the published map.
function adventure(code,title,hook,rows,links){
 const scenes=rows.map(([key,name,description,clue,...layout])=>{
  const scene={id:code+'-'+key,name,description,clue,connections:[],src:'assets/maps/stage/blank.svg'};
  scene.stage=buildLayout(scene,layout);
  scene.stage.planArt=true;
  const details={
   'kit-altar':['stone-altar','石祭台'],'kit-iron-cage':['rusty-shackles','镣铐'],
   'kit-stairs':['earth-stairs','石阶'],'kit-bedroll':['straw-pallet','草铺'],
   'kit-chest':['wood-chest','木箱'],'kit-throne':['standing-armor','陈列甲胄'],
   'kit-mining-cart':key==='gnomes'?['wheel-mechanism','传动轮']:['torch-crate','矿工工具箱'],
   'kit-fate-board':key==='well'?['well-bucket','井口']:['window-frame','委托栏']
  };
  for(const e of scene.stage.elements){
   const detail=details[e.module];
   if(detail){e.sourceArt='assets/style/fantasy/source-private/'+detail[0]+'.local.png';e.label=detail[1];}
  }
  return scene;
 });
 for(const [a,b] of links){scenes[a].connections.push(b);scenes[b].connections.push(a);}
 const url='https://www.dndbeyond.com/sources/dnd/'+code;
 return {id:'dnd-'+code,title:title+' · 战术场景',system:'dnd',hook,minutes:0,players:'由主持人安排',
  source:{kind:'encounter-boards',url},secret:'主持参考 '+url,
  guidance:'每张图选取一个交锋区域重新布置，每格五尺。按原书安排人物、线索与遭遇。',
  ending:'由主持人按原书和队伍选择收束冒险。',npcs:[],clues:[],items:[],scenes};
}
module.exports=[
 adventure('lmop','凡戴尔的失落矿坑','送往凡达林的补给车停在林道上。前方的车辙突然偏出了道路。',[
 ['ambush','三猪小径 · 伏击弯道','林道在巨石间收窄，两侧的树冠遮住了坡顶。','先确认车队顺序和负责警戒的人。','forest','trail:0:5:18 trail:0:6:18 brush:6:3:5 brush:10:8:5','pine-tree:1:2:3 pine-tree:4:2:3 boulder:7:4:2 pine-tree:12:1:3 pine-tree:16:3:3 rain-wagon:3:5:2 wood-crates:5:6 pine-tree:2:10:3 boulder:11:7:2 pine-tree:14:9:3 pine-tree:7:10:3'],
 ['hideout','克拉格巢穴 · 地下溪流','急流冲过石滩。水声盖住了上游的动静。','队伍渡水前确认光源和行进顺序。','cave','rim water:1:4:6 water:1:5:6 water:6:3:5 water:10:2:7 v:12:5:6 door:12:8 rubble:2:8:3','boulder:4:2:3 boulder:7:7:2 barrels:15:6 campfire:14:9 bedroll:15:8 wood-crates:10:9 boulder:9:4'],
 ['town','凡达林 · 货场','货栈门前留着车辙，北侧巷口能看到一排旧木箱。','让玩家决定先交付货物还是打探消息。','forest','trail:0:6:18 trail:0:7:18 h:2:4:5 door:4:4 v:6:1:3 h:11:4:5 door:13:4 v:11:1:3','barrels:3:2 wood-crates:5:3 rain-wagon:13:8:2 pine-tree:1:9:3 pine-tree:7:10:3 barrels:12:2 wood-crates:15:3 pine-tree:16:10:3'],
 ['redbrands','红标帮据点 · 地窖','酒桶后传来脚步声。两扇门隔开了地窖与内室。','确认队伍接近哪扇门。','stone','rim v:6:1:10 door:6:7 h:7:5:10 door:13:5','barrels:2:2 barrels:3:2 wood-crates:4:3 stairs:2:9:2 stone-pillar:9:7 stone-pillar:14:8 iron-cage:9:2:2 iron-cage:11:2:2 chest:15:3'],
 ['well','老猫头鹰井 · 断墙','一圈残墙围着井口，帐篷的门帘随风起伏。','先确定来客走出掩体的位置。','forest','h:4:2:7 v:4:3:4 h:8:9:6 rubble:5:7:2 brush:13:3:3','boulder:3:7:2 fate-board:8:5:2 tent:13:6:3 campfire:11:6 barrels:15:8 stone-pillar:5:3 pine-tree:1:3:3 pine-tree:16:2:3'],
 ['ruins','雷树镇 · 塌陷街巷','野草侵入街心，断墙后露出一段通往高处的台阶。','留意队伍是否分散到不同废屋。','forest','v:6:1:4 h:1:4:5 h:11:7:6 v:11:8:3 trail:8:5:10 rubble:3:6:3 brush:12:2:4','pine-tree:2:2:3 pine-tree:6:9:3 stairs:15:3:2 boulder:12:4:2 stone-pillar:9:2 pine-tree:1:10:3 pine-tree:15:10:3'],
 ['castle','克拉格城堡 · 破门大厅','倒塌的外墙敞着缺口，内厅只剩两列残柱。','区分可穿行的碎石和完整墙体。','stone','rim v:5:1:4 v:5:7:4 v:13:1:10 door:13:6 rubble:3:5:3 h:6:3:7 door:9:3','stone-pillar:7:5 stone-pillar:11:5 stone-pillar:7:8 stone-pillar:11:8 brazier:14:4 throne:15:6:2 barrels:2:2 wood-crates:3:9'],
 ['echo','潮音洞穴 · 失落锻炉','潮声在岩缝里回荡，旧轨道尽头的炉台蒙着灰。','确认进入炉室的顺序和照明范围。','cave','rim v:10:1:10 door:10:6 rubble:4:3:4 water:1:9:6 water:1:10:7','mining-cart:4:6:2 boulder:8:2:3 boulder:8:8:2 wood-crates:2:3 brazier:14:4 altar:14:6:2 brazier:14:8 stone-pillar:12:2 stone-pillar:12:9']
 ],[[0,1],[0,2],[1,2],[2,3],[2,4],[2,5],[2,6],[5,6],[6,7],[2,7]]),
 adventure('doip','冰峰之龙','凡达林的委托板前聚起了人群。北边的山脊上掠过一道白影。',[
 ['notice','凡达林 · 委托广场','驮车停在广场边。镇民们在争论哪条路还安全。','按原书进度提供委托，地图出口仅表示可调取的地点。','forest','trail:0:4:18 trail:0:5:18 h:5:8:8 door:9:8 brush:13:1:4','pine-tree:2:2:3 pine-tree:6:1:3 fate-board:9:7:2 barrels:7:7 wood-crates:11:7 rain-wagon:3:7:2 pine-tree:15:9:3 pine-tree:1:10:3 barrels:5:10'],
 ['hill','安布里奇山 · 风车脚下','山风卷起麦秆，风车门前散落着几只空桶。','让玩家选择从坡面还是门前接近。','forest','h:10:2:6 h:10:7:6 door:12:7 v:10:3:4 v:15:3:4 trail:8:8:6 brush:2:5:5','boulder:3:3:2 boulder:7:6:2 pine-tree:1:8:3 barrels:11:4 wood-crates:14:6 barrels:15:8 boulder:5:10:2'],
 ['dig','矮人挖掘场 · 神殿前室','石粉覆盖了旧祭台，墙角堆着刚挖出的碎石。','核对玩家靠近的遗迹和调查方式。','stone','rim h:1:4:7 h:10:4:7 v:4:5:6 door:4:8 rubble:12:7:4 rubble:5:2:2','altar:9:2:2 stone-pillar:6:6 stone-pillar:11:6 stone-pillar:6:9 stone-pillar:11:9 mining-cart:2:6:2 wood-crates:2:9 boulder:14:2:2'],
 ['gnomes','侏儒城 · 瀑布工坊','水雾飘进洞室，机器的震动从脚下传来。','让玩家说明准备接触哪一台装置。','cave','rim water:7:1:3 water:7:2:3 water:7:3:3 water:8:4:2 water:8:7:2 water:8:8:3 water:9:9:3 water:9:10:3 h:11:6:6 door:14:6','boulder:3:2:3 barrels:3:7 barrels:3:8 wood-crates:5:9 mining-cart:13:2:2 chest:15:4 wood-crates:13:9:2 boulder:6:3:2'],
 ['camp','伐木营地 · 河滩','河边的营火还没熄灭，装满补给的车却没有人看守。','根据队伍的观察方向描述营地。','forest','water:0:9:18 water:0:10:18 water:0:11:18 brush:7:1:5 trail:0:6:8','pine-tree:1:2:3 pine-tree:4:2:3 pine-tree:15:2:3 tent:6:4:3 tent:11:4:3 campfire:8:6 rain-wagon:14:7:2 wood-crates:4:7 barrels:12:7'],
 ['shrine','萨弗拉斯神殿 · 回廊','残破的回廊围着一片石庭，入口两边的柱子布满裂纹。','确认谁留在庭院、谁进入内殿。','tile','rim h:1:4:16 door:8:4 v:4:5:4 v:13:5:4 rubble:1:8:3 rubble:14:6:3','stone-pillar:6:6 stone-pillar:11:6 stone-pillar:6:9 stone-pillar:11:9 altar:8:2:2 brazier:5:2 brazier:12:2 stairs:15:2:2'],
 ['circle','雷鸣之环 · 山顶石阵','林木在山顶让开一圈空地，雷声越过竖石滚向谷底。','请玩家指出进入石阵的方向。','forest','brush:1:4:3 brush:14:8:3 trail:7:10:4','stone-pillar:5:4:2 stone-pillar:12:4:2 stone-pillar:9:8:2 boulder:6:7 pine-tree:1:2:3 pine-tree:4:10:3 pine-tree:15:2:3 pine-tree:16:10:3'],
 ['hold','冰峰堡 · 露天城垛','寒风掠过城垛。石阶尽头是一整片无遮蔽的屋顶。','为大型生物保留中央落点，根据原书决定是否出现。','tile','h:0:0:18 v:0:1:10 v:17:1:10 h:0:11:7 h:11:11:7 rubble:2:2:3 rubble:13:9:3','stairs:2:8:2 stone-pillar:4:4 stone-pillar:13:4 stone-pillar:4:8 stone-pillar:13:8 boulder:15:2:2']
 ],[[0,1],[0,2],[0,3],[0,4],[0,5],[0,6],[0,7],[4,6]])
];
