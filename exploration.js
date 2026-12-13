(function(root){
function supply(m,area,seed=''){
 let n=7;for(const ch of String(seed)+m.id+area)n=(Math.imul(n,31)+ch.charCodeAt(0))>>>0;
 const pick=(...a)=>a[n%a.length];
 if(m.id==='rural-clinic'&&/药房|处置室|诊室/.test(area))return area==='药房'?'封装药剂 · 诊所药房配发':pick('医用纱布','消毒药液','急救绷带');
 if(m.id==='old-sanatorium'&&/病房|护士站|器械室/.test(area))return pick('过期药瓶 · 仅供调查','旧病历夹','空药盒');
 if(m.id==='villa-upper'&&area==='书房'){
  const owner=Array.from(String(seed)).reduce((v,ch)=>v+ch.charCodeAt(0),0)%3;
  return ['旧账册 · 普通租户的水电支出','刻纹银怀表 · 落魄贵族的继承清单附有同款草图','未申报的金币 · 官员回扣账本夹层留有收据'][owner];
 }
 if(m.id==='old-chapel'&&area==='钟楼')return '守钟人的铜哨';
 if(m.id==='fault-vault')return /营地/.test(area)?pick('测绘纸','石墨铅笔','备用干电池'):pick('方解石碎片','石灰岩薄片','湿砂');
 if(m.id==='mine-hoist'||m.id==='mine-drift')return /交班|信号/.test(area)?pick('工时卡','铅笔头','备用干电池'):pick('半盒粉笔','旧帆布手套','麻绳');
 if(/^sewer-|^tide-gate$/.test(m.id))return /巡检|观测|工具|泵房/.test(area)?pick('油布手套','备用干电池','水位记录纸'):pick('锈蚀的垫圈','麻绳','贝壳碎片');
 const specific={
  'grand-theatre':[/放映/,'空胶片盒','放映日志','镜头布', '旧票根','节目单','缝衣线'],
  'cape-light':[/灯/,'航道信号表','备用干电池','透镜擦布'],
  'railway-station':[/行李|站台/,'行李牌','捆扎带','货运存根','时刻表','站台票','失物招领单'],
  'police-station':[/证物|档案|办公室/,'旧案编号卡','空证物袋','复写纸','值班表','访客登记单','短铅笔'],
  'old-chapel':[/祭台|祈祷|礼拜/,'祈祷卡','蜡烛头','旧诗歌页','礼拜日程','黄铜烛托','棉手套'],
  'wine-cellar':[/酒库|封存/,'褪色酒标','软木塞','空酒瓶','麻布袋','旧木楔','蜡封碎片'],
  'castle-gatehouse':[/塔|门厅/,'巡更簿','旧城导览图','煤油手提灯','粗布','干燥的火柴盒','一截麻绳'],
  'stone-prison':[/牢房/,'缺口锡杯','粗麻毯','划痕木片','换岗表','煤油灯罩','一串空钥匙环'],
  'forgotten-crypt':[/墓/,'拓印纸','残破祭带','石刻碎屑','蜡烛头','香灰袋','一截麻绳'],
  'underground-lab':[/实验|隔离|冷藏/,'标本标签','空试管架','记录纸带','钥匙交接簿','备用干电池','棉手套'],
  'town-square':[/街|广场|路/,'旧报纸','招贴残页','有轨电车票','碎砖','空汽水瓶','湿纸袋']
 }[m.id];
 if(specific)return pick(...specific.slice(specific[0].test(area)?1:4,specific[0].test(area)?4:7));
 if(/前厅|门厅|玄关|接待|候诊/.test(area))return pick('访客便笺','旧雨伞','折叠街区图');
 if(/儿童房/.test(area))return pick('蜡笔','手绘明信片','破布玩偶');
 if(/客厅|茶室|会客/.test(area))return pick('茶叶罐','旧报刊','家用火柴盒');
 if(/储物|储藏/.test(area))return pick('麻布袋','一截麻绳','备用干电池');
 if(/矿工宿舍/.test(area))return pick('工时卡','饭盒','旧手套');
 if(/厨房|餐厅|宴会厅/.test(area))return pick('干燥的火柴盒','密封的饮用水','干面包');
 if(/盥洗|卫生|浴室/.test(area))return pick('毛巾','肥皂');
 if(/书房|书库|阅览|档案|珍本|检索/.test(area))return pick('铅笔和便笺','旧书签','带批注的索引卡');
 if(/码头|仓库|矿|维修|工具|装卸|机房/.test(m.name+area))return pick('一截麻绳','煤油手提灯','备用干电池','半盒粉笔');
 if(/卧|客房|起居|衣帽|布草/.test(area))return pick('旧手帕','针线包','换洗衣物');
 if(/礼拜|祭台|祈祷/.test(area))return pick('蜡烛头','干燥的火柴盒','旧诗歌页');
 return pick('铅笔和便笺','折旧的报纸','半盒火柴','棉布手帕');
}
function site(m,t){
 const r=m.rooms.find(r=>t.x>=r.x&&t.y>=r.y&&t.x<r.x+r.w&&t.y<r.y+r.h);
 return r?.name||('区域 '+String.fromCharCode(65+Math.floor(t.x/5))+(1+Math.floor(t.y/5)));
}
function decorate(m,plans){
 const plan=plans?.[m?.id]||m?.defaultPlan;return plan?{...m,objects:[...(m.objects||[]),...plan.objects]}:m;
}
function recordFact(w,id,type,who,map,data){
 if(!w)return;
 w.facts||={};
 if(Object.hasOwn(w.facts,id))return w.facts[id];
 const row={id,type,who,map,minute:Math.round(w.elapsed*60),data};
 w.facts[id]=row;
 return row;
}
function npcProfile(w,m,npc){
 const id=npc.id||'resident:'+m.id;
 w.people||={};
 return w.people[id]||=( {id,name:npc.name,map:m.id,x:npc.x,y:npc.y,
  role:npc.name.split(' · ')[1],skills:socialSkills(npc.name.split(' · ')[1]),relations:{},memory:[]} );
}
function recall(w,m,npc,c,kind,detail,identity=kind){
 if(!w)return null;
 const person=npcProfile(w,m,npc),ref='pc:'+c.id;
 const relation=person.relations[ref]||={name:c.name,trust:0,suspicion:0,fear:0,hostility:0};
 const id=JSON.stringify([person.id,ref,identity]);
 if(!w.facts?.[id]){
  const fact=recordFact(w,id,kind,c.id,m.id,{npc:person.id,detail});
  person.memory.push(fact.id);
  if(kind==='易物'||kind==='出示交接联')relation.trust++;
 }
 return relation;
}
const yardId='essex-burying',homeId='gravekeeper-cottage';
const shifts={short:[7,19],standard:[8,20],late:[10,22],night:[18,6]};
function onDuty(shift,elapsed){
 const [start,end]=shifts[shift],hour=(18+elapsed)%24;
 return start<end?hour>=start&&hour<end:hour>=start||hour<end;
}
function initSchedules(w,maps){
 for(const n of Object.values(w.people)){
  n.shift=/夜班|守灯|巡警|护士/.test(n.role)?'night':/旅馆|检票|演员|客房/.test(n.role)?'late':/报童|理货/.test(n.role)?'short':'standard';
  n.activity='当值';
 }
 const yard=maps.find(v=>v.id===yardId),home=maps.find(v=>v.id===homeId);
 if(!yard||!home)return;
 const engine=typeof module!=='undefined'?require('./rules-engine'):root.RulesEngine;
 const path=(m,target)=>{
  const gate=m.portals.find(p=>p.target===target);
  return gate&&engine.route(m,{x:4,y:4},gate,m.portals.filter(v=>v!==gate));
 };
 const out=path(yard,homeId),back=path(home,yardId);
 if(!out||!back)return;
 const route=[...out.map(p=>({...p,map:yardId})),...back.reverse().map(p=>({...p,map:homeId}))];
 const n=npcProfile(w,yard,{id:'keeper:cemetery',name:'威廉 · 守墓人',x:4,y:4});
 Object.assign(n,{shift:'standard',activity:'当值',route,index:0,goal:'核对登记簿后回家'});
}
function runSchedules(w,start,end){
 for(const n of Object.values(w.people||{})){
  if(!n.shift)continue;
  for(let minute=start+1;minute<=end;minute++){
   const scheduled=onDuty(n.shift,minute/60),prev=n.activity;
   const work=minute<n.overrideUntil?n.overrideWork:scheduled;
   if(n.route){
    const last=n.route.length-1;
    n.index=Math.min(last,Math.max(0,n.index+(work?-8:8)));
    Object.assign(n,n.route[n.index]);
    n.activity=n.index===0?'当值':n.index===last?'在家':work?'上班途中':'回家途中';
   }else n.activity=work?'当值':'离岗';
   if(prev!==n.activity){
    const id='shift:'+n.id+':'+minute;
    const row=recordFact(w,id,'日程',n.id,n.map,{npc:n.id,detail:n.activity});
    row.minute=minute;
   }
  }
 }
}
function resident(m,seed,world){
 if(!m||!seed)return null;
 if(m.id===yardId||m.id===homeId){
  const k=world?.people?.['keeper:cemetery']||world?.keeperPosition;
  if(!k||k.map!==m.id)return null;
  const target=m.objects.find(v=>/登记簿|账本/.test(v.name))||m.objects[0]||m.portals[0];
  return {id:'keeper:cemetery',name:'威廉 · 守墓人',x:k.x,y:k.y,target,voice:k.activity==='在家'?'我已下班，只能说我见过的。':'我负责看管墓园。'};
 }
 const profile=world?.people?.['resident:'+m.id];
 if(profile?.activity==='离岗'||world?.offDuty?.includes(m.id))return null;
 if(!m||!seed)return null;
 let n=17;for(const ch of seed+m.id)n=(Math.imul(n,31)+ch.charCodeAt(0))>>>0;
 const roles={
 'town-square':['报童','夜班邮差'],'roadside-inn':['旅馆侍者','钢琴调律师'],'grand-theatre':['检票员','替补演员'],'cape-light':['守灯人','测绘员'],'town-library':['编目员','抄写员'],'railway-station':['行李员','查票员'],'rural-clinic':['护士','药剂师'],'police-station':['文员','巡警'],'harbor-warehouse':['理货员','货运代理'],'old-chapel':['司钟人','管风琴师'],'inn-upper':['客房侍者','旅行作家']
 }[m.id];
 if(!roles)return null;
 const possible=m.walkable.map(k=>k.split(',').map(Number)).filter(([x,y])=>![...m.portals,...m.objects||[]].some(o=>o.x===x&&o.y===y)&&m.rooms.some(r=>x>=r.x&&y>=r.y&&x<r.x+r.w&&y<r.y+r.h&&(/前厅|门厅|大厅|走廊|接待|站厅|街|灯室|广场|装卸/.test(r.name))));
 if(!possible.length)return null;
 const [x,y]=possible[(n>>>6)%possible.length];
 const name=['艾达','诺亚','玛莎','西蒙','露西','埃文','奥利弗','莉迪亚'][(n>>>2)%8]+' · '+roles[n%2];
 const target=m.objects?.find(o=>o.chain&&o.index===0)||m.objects?.find(o=>!o.requires)||m.portals[n%m.portals.length];
 return {id:'resident:'+m.id,x,y,name,target,voice:['我快交班了，长话短说。','小声点，这里传音。','你也在查那件事？','我只说我亲眼见过的。'][(n>>>12)%4]};
}
// 每行依次为历史地点、起讫房间、行动者、事由、连续特征、起点与终点的物证。
const caseRoutes={
 '退潮后的点名册':['roadside-inn','储物室','harbor-warehouse','办公室','接头人','熄灯前将住客名单送往仓库','左跟外沿磨平的沾盐鞋印','柜底留下夹有旅馆抬头的复写纸。','压纸板下的装船联沿用了旅馆的房号。'],
 '失窃的讣告':['town-library','档案室','珍本室','鼠怪','撕走讣告后沿旧墓图索引寻找藏页','带墨的小爪印','讣告册的破口还粘着黑色短毛。','墓园索引卡背后卡着同样宽的讣告纸条。'],
 '无声标本':['old-sanatorium','病房乙','器械室','值班护工','把发声标本转移到器械柜','沾白色矿粉的胶底印','床旁只剩一个标着十七号的空托架。','器械柜的封签写着十七号，封蜡里夹着白色矿粉。'],
 '矿井下的黑潮':['abandoned-mine','深层矿室','工具间','封堵回水道的矿工','封好回水道后归还工具','沾黑泥的钉靴印','回水道封条完整，没有被揭开。','挂钩下的工具袋里有与封条同批的蜡片。'],
 '空王的守夜人':['forgotten-crypt','西墓室','主墓厅','巡逻的守卫','按换岗路线返回王座前','磨出双线的金属靴印','墙上刻有换岗次序。','换岗台上有一处空缺的印玺凹槽。'],
 '钟楼密约':['old-chapel','祭台','西侧廊','换账簿的人','趁唱诗将旧账簿交给放风者','夹有红色封蜡的细跟印','账簿书脊的蜡封断裂。','长椅下留着有同色封蜡的旧账页。'],
 '山口的路税':['castle-gatehouse','西塔','守卫厅','放哨者','将索要食物的清单带给同伙','沾面粉的小号鞋印','瞭望孔旁有收粮记号。','空粮袋下压着列有面包数量的清单。'],
 '消失的车队':['abandoned-mine','矿道甲','西矿室','巨蜘蛛','将车队遗下的货包拖回巢边','两侧分布细长点痕的拖痕','石棱上挂着裹有车队布纤维的蛛丝。','同色货包嵌在成层的蛛网中。'],
 '空货单':['harbor-warehouse','装卸区','办公室','走私者','把改过的空货单送往办公室','沾靛蓝颜料的方跟印','空箱背后有未干的蓝色货号。','桌下货单把同一蓝色货号的数量改成了零。']
};
function caseEvidence(maps,title,seed){
 const row=caseRoutes[title];
 if(!row)throw Error('没有对应的案卷路线');
 const cross=row.length===9;
 const [source,from,dest,to,actor,cause,mark,origin,final]=cross?row:[row[0],row[1],row[0],...row.slice(2)];
 const rules=typeof module!=='undefined'?require('./rules-engine'):root.RulesEngine;
 const get=id=>maps.find(m=>m.id===id);
 const entry=(m,id)=>{
  const all=m.portals.filter(p=>p.target===id);
  if(all.length!==1)throw Error('案卷出入口不匹配：'+title);
  return all[0];
 };
 function anchor(m,area){
  const candidates=m.walkable.map(k=>k.split(',').map(Number)).map(([x,y])=>({x,y})).filter(p=>site(m,p)===area&&!m.portals.some(q=>p.x===q.x&&p.y===q.y));
  if(!candidates.length)throw Error('找不到案卷房间：'+area);
  return candidates[Array.from(String(seed)+area).reduce((n,v)=>(n*31+v.charCodeAt(0))>>>0,0)%candidates.length];
 }
 const a=get(source),b=get(dest),town=get('town-square'),start=anchor(a,from),end=anchor(b,to);
 const legs=cross?[[a,start,entry(a,town.id)],[town,entry(town,a.id),entry(town,b.id)],[b,entry(b,town.id),end]]:[[a,start,end]];
 return compileEvent({id:title,actor,cause,mark,origin,final},legs,rules);
}
// 事发时普通门可开启；开团后的门状态只限制当前调查者。
// 暮港原创剧情素材，未把这些现场描写当作规则书数值。
// 历史关系取自原著；人物、物证和结局均为暮港原创。
const feuds={
 '修格斯':{other:'古老者',source:'《疯狂山脉》',motive:'试图摆脱旧有支配，压碎了用来传递指令的装置',counter:'古老者希望恢复控制，留下另一半指令',
 first:'有五道刻线的石片被压进地面。交接员备注：录音里有人学我说话，可那时我还没开口。',
 second:'半透明胶质盖住了三角形印记。断裂的石片还在随墙后的低鸣轻颤。',
 reveal:'把两枚石片的断面对齐，刻线组成一串指令。印记在下，胶质在上。后来的东西追着传令者，试图毁掉指令。委托人却要求把两片拼好带回。',
 choice:'分开两片指令石',safe:'低鸣断了。模仿人声的东西退进深处。委托人拒付尾款，但失踪的录音师终于敢从夹层出来。',take:'带回石片',cost:'委托人拼好石片。留声机里又响起那句指令，这次回声来自调查员脚下。'},
 '飞水螅':{other:'伊斯之伟大种族',source:'《超越时间之影》',motive:'借地底气流探寻囚禁自己的通道',counter:'伊斯之伟大种族曾封闭通道，档案留下了封闭程序',
 first:'玻璃罩完好，里面的沙粒却压成了一圈。交接联反面写着「别在无风时开盖」。',
 second:'气流从地板下向上吹。金属圆盘边缘有三处旧卡痕，最新的擦痕却从底面向外。',
 reveal:'档案拓印与圆盘重合后露出剖面图。所谓藏品是封盖的配重。档案的主人从上面封闭它，下面的东西一直在试着把它顶开。',
 choice:'复位配重',safe:'气流止住了。最后一页记录被压在盖下，失踪者的姓名也随之封存。',take:'取走配重',cost:'配重底面刻着失踪者的姓名。回程时，镇上每一扇窗都向外鼓起。'}
};
const profiles={
 '修格斯':['夹有碎石的宽幅胶质拖痕','仍在收缩的胶质','摧毁控制装置','指令石片',['underground-lab','abandoned-mine','wine-cellar','sewer-pump']],
 '飞水螅':['尘土中间断的环形压痕','从地底吹起的逆向沙纹','探寻地底通路','圆盘配重',['forgotten-crypt','abandoned-mine','underground-lab','fault-vault']],
 '古老者':['有条纹的三角印迹','五重对称的星形残片','抢救被拆散的地层记录','地层刻板',['underground-lab','old-sanatorium']],
 '伊斯之伟大种族':['宽大的环状底印','按非线性日期排列的金属记录片','回收一份错置年代的记忆档案','记忆索引',['old-sanatorium','underground-lab','old-chapel']],
 '深潜者':['蹼趾间嵌着青色盐粒的湿印','退潮后留下的鳃状薄片','追索被带离海岸的潮汐石','潮汐石',['harbor-warehouse','cape-light','old-chapel','tide-gate','sewer-main']],
 '米·戈':['交错的针孔与紫灰色粉屑','带编号的空标本夹','回收被误送的矿物样本','矿物样本',['old-sanatorium','rural-clinic','underground-lab','abandoned-mine','mine-drift']],
 '食尸鬼':['带墓土的犬形足印','混有棺木碎屑的灰土','追查被盗的墓穴拓片','墓穴拓片',['old-chapel','forgotten-crypt','wine-cellar']],
 '无形眷族':['贴地的黑色流痕','缝隙中凝固的黏膜','循着裂开的封印残片移动','封印残片',['abandoned-mine','underground-lab','wine-cellar']],
 '外神化身':['逆着光源延伸的影子','不随视角改变的暗斑','回应仪式','观星镜',['old-chapel','cape-light','old-sanatorium']]
};
const expeditions=[
 {title:'风井里的第二声',entity:'飞水螅',mode:'incident',source:'abandoned-mine',destination:'fault-vault',hour:6,hook:'北井封工后，停转的风井里仍有回声。失踪测绘员的妹妹带来一张未兑付的工票，请你们查明他最后去了哪里。',end:'同心石台',via:['mine-hoist','mine-drift'],clues:['卷扬缆上的测线钉与失踪者的工票编号相同，井口的石粉向外散开。','路旁的石缝中塞着测绘员留下的剖面图拓印，圆形缺口朝向断层。']},
 {title:'倒流的潮汐表',entity:'深潜者',mode:'ritual',source:'harbor-warehouse',destination:'tide-gate',hour:3,hook:'码头理货员收到一张明天的潮汐表。有人划掉了所有潮高，只留下一行星历和泵站的检修号。',end:'潮蚀石座',via:['sewer-pump','sewer-main'],clues:['泵站的检修联只写着潮闸编号，纸背沾有和交接联相同的银粉。','桥面上的银粉延伸到东岸，一张浸湿的校准纸露出海堤绞盘的草图。']},
 {title:'酒窖下的录音',entity:'修格斯',mode:'incident',source:'wine-cellar',destination:'sewer-pump',hour:6,hook:'录音师在地下酒库失踪。最后一卷蜡筒录下两遍完全相同的求救声，第二遍混着泵房的轴承声。',end:'二号离心泵',via:['sewer-main'],clues:['沾着胶质的蜡筒纸套被压在石缝中，纸套上画着二号泵的检修夹层。']}
];
const skies=['双星重叠','月影遮住北辰','彗尾穿过天顶'];
function scriptWorld(maps,draft,seed){
 const {title,entity,mode,source,destination,sky,hour}=draft;
 const difficulty=draft.difficulty||'normal';
 const playMode=draft.playMode||'exploration';
 if(!['exploration','narrative'].includes(playMode))throw Error('游玩模式无效');
 if(!['normal','hard','extreme'].includes(difficulty))throw Error('游戏难度无效');
 const profile=Object.hasOwn(profiles,entity)&&profiles[entity],ritual=mode==='ritual';
 if(!profile||!['ritual','incident'].includes(mode)||!ritual&&entity==='外神化身'||!profile[4].includes(destination))throw Error('生物、事件与终点不相容');
 if(typeof title!=='string'||!title.trim()||title.length>36||!skies.includes(sky)||!Number.isInteger(hour)||hour<1||hour>12)throw Error('请核对标题、星象与时刻');
 const a=maps.find(m=>m.id===source),b=maps.find(m=>m.id===destination);
 if(!a||!b||a===b)throw Error('起点与终点必须不同');
 const preset=expeditions.find(v=>v.title===title&&v.mode===mode&&v.entity===entity&&v.source===source&&v.destination===destination);
 const todo=[[a]],visited=new Set([a.id]);
 let chain;
 for(const path of todo){
  const m=path.at(-1);
  if(m===b){chain=path;break;}
  for(const gate of m.portals){
   const next=maps.find(v=>v.id===gate.target);
   if(next&&!visited.has(next.id)&&next.portals.some(v=>v.target===m.id)){visited.add(next.id);todo.push([...path,next]);}
  }
 }
 if(preset){
  chain=[a,...preset.via.map(id=>maps.find(m=>m.id===id)),b];
  if(chain.some((m,i)=>!m||i&&(!m.portals.some(p=>p.target===chain[i-1].id)||!chain[i-1].portals.some(p=>p.target===m.id))))throw Error('剧本指定通路中断');
 }
 if(!chain)throw Error('事件地点之间没有双向通路');
 const pick=m=>{
  const items=m.objects?.filter(o=>m.walkable.includes(o.x+','+o.y)&&!m.portals.some(v=>v.x===o.x&&v.y===o.y));
  if(!items?.length)throw Error('缺少可调查的现场物件');
  return items[Array.from(seed+title+m.id+entity).reduce((n,v)=>(31*n+v.charCodeAt(0))>>>0,0)%items.length];
 };

 const start=pick(a),end=b.objects?.find(o=>o.name===preset?.end)||pick(b);
 const legs=chain.map((m,i)=>[m,i?m.portals.find(v=>v.target===chain[i-1].id):start,m===b?end:m.portals.find(v=>v.target===chain[i+1].id)]);
 const when=clock(hour);
 let conflict=ritual?null:feuds[entity];
 if(preset&&entity==='飞水螅')conflict={...conflict,
  first:'箱底压着一圈石粉。交接联背后写着「别在无风时开盖」。',
  second:'石台下有气流向上吹。配重底面刻着失踪测绘员的名字，边缘还粘着新鲜的封蜡。',
  reveal:'把工票上的圆形印记对准石台，才看出配重封住的是风道。测绘员在夹层内留下了最后一页记录，风声里传来微弱的敲击。',
  safe:'配重复位，气流止住了。救援队循敲击声找到被困的测绘员，他手中的记录只剩半页。',
  cost:'配重带回了镇上，名字与工票相符。救援队却被逆风挡在狭缝外，敲击声渐渐听不见了。'};
 const item=ritual?'校星盘':profile[3];
 const event=compileEvent({id:'script',actor:ritual?'仪式筹备者':entity,cause:ritual?'携校星盘前往'+b.name+'，试图在'+when+sky+'时召唤'+entity:conflict?conflict.motive+'。'+conflict.counter+'。历史背景见'+conflict.source+'，本案为原创':profile[2],
  mark:ritual?'鞋钉缺一枚、沾有银粉的靴印':profile[0],
  origin:(ritual?'银粉下压着一页星历，圈出了'+when+'的'+sky:conflict?conflict.first:profile[1])+'。残留的交接联写着「'+item+' · '+b.name+' / '+site(b,end)+'」。',
  final:ritual?(b.category==='地下'?'校星盘的刻槽与星历时刻相合，盘旁的怀表仍在走动。':'校星盘对准天窗，刻槽与星历上的时刻相合。'):conflict?conflict.second:'在此找到'+item+'，旁边留有'+profile[1]+'。'},
  legs,typeof module!=='undefined'?require('./rules-engine'):root.RulesEngine);
 preset?.clues.forEach((clue,i)=>{
  const points=event.segments[i+1].points;
  points[Math.floor(points.length/2)].clue=clue;
 });
 const world={conflict,books:Array.isArray(draft.books)?['omen','gate','seal','drain','call'].filter(id=>draft.books.includes(id)):undefined,aldebaran:draft.aldebaran===true,draft:{title,entity,mode,source,destination,sky,hour,difficulty,playMode},events:[event],elapsed:0,status:'open',delayed:false,
  lead:(preset?preset.hook+' ':'')+'委托人报称'+a.name+'的'+item+'不见了。先检查'+site(a,start)+'的'+start.name+'（'+coordinate(start)+'）。',
  start:{map:a.id,x:start.x,y:start.y},end:{map:b.id,x:end.x,y:end.y},item};
 for(const m of maps){
  const npc=resident(m,seed);
  if(npc)npcProfile(world,m,npc);
 }
 initSchedules(world,maps);
 recordFact(world,'case:initial','开场设定','keeper',a.id,{entity,mode,item,source:world.start,destination:world.end});
 return world;
}
function coordinate(p){
 let col='',x=p.x;
 do{col=String.fromCharCode(65+x%26)+col;x=Math.floor(x/26)-1;}while(x>=0);
 return col+(p.y+1);
}
function clock(n){
 const mins=1080+Math.round(n*60);
 return (mins>=1440?'次日 ':'')+String(Math.floor(mins/60)%24).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');
}
function daylight(hours){
 const t=(1080+Math.round(hours*60))%1440;
 const [id,name,next,edge]=t<300?['night','夜晚','黎明',300]:t<360?['dawn','黎明','白天',360]:t<1080?['day','白天','黄昏',1080]:t<1200?['dusk','黄昏','入夜',1200]:['night','夜晚','黎明',1740];
 return {id,name,next,minutes:edge-t};
}
function advanceStory(w,minutes=60){
 if(!w||w.status!=='open'||(!Number.isInteger(minutes)||minutes<1||minutes>720))throw Error('当前无法推进时间');
 const start=Math.round(w.elapsed*60);
 if(w.ritualActor)require('./server/npc-time').tick(w,start,Math.min(start+minutes,w.draft.hour*60),api);
 runSchedules(w,start,w.draft.mode==='ritual'?Math.min(start+minutes,w.draft.hour*60):start+minutes);
 w.elapsed=(start+minutes)/60;
 if(w.draft.mode!=='ritual'||w.elapsed<w.draft.hour)return;
 w.elapsed=w.draft.hour;
 // 仪式必须在交会前完成一小时的校准，扰乱后需重新校准。
 w.status=w.sealed?'sealed':(w.ritualActor&&w.ritualActor.progress<60||w.delayed&&w.readyAt>w.draft.hour)?'failed':'manifest';
 if(w.ritualActor)require('./server/npc-time').finish(w);
 if(w.status==='manifest'){
  const event=w.events[0],last=event.segments.at(-1).points.at(-1);
  last.clue='校星盘已经熔毁，周围留下'+profiles[w.draft.entity][1]+'。';
 }
}
function resolveField(book,m,t,c,action,random,dc,board,chars,seed,evidence,w,decision,onRoll){
 if(board?.combat?.on&&board.combat.cur!==t?.id)throw Error('战斗中请等待自己的行动');
 // 全队共享剧情节点。只在首次写入节点时推进，重复查看和普通探索没有时间成本。
 const key=action.startsWith('story:')?'story|'+action.slice(6):null;
 const fresh=key&&w?.status==='open'&&!book[key];
 const message=check(book,m,t,c,action,random,dc,board,chars,seed,w?.events||evidence,w,decision,onRoll);
 if(w&&fresh&&book[key])recordFact(w,key,'调查进展',c.id,m.id,{detail:book[key].found});
 if(!fresh||!book[key])return message;
 if(w.status==='open')advanceStory(w,15);
 return message+' · 世界时间 '+clock(w.elapsed)+' · '+briefing(w,book).phase;
}
function briefing(w,book){
 if(!w)return null;
 const phase=w.ending|| (w.status==='sealed'?'旧印封住通道，降临受阻':w.status==='failed'?'星象已过，校准未完成，召唤失败':w.status==='manifest'?w.draft.sky+' · 召唤成功':w.status==='stopped'?'校星盘已移除，召唤中止':w.status==='solved'?'失物已找回':w.delayed&&w.elapsed<w.readyAt?'校星盘正在重新校准':'调查中');
 const k=w.people?.['keeper:cemetery'];
 return {playMode:w.draft.playMode||'exploration',difficulty:w.draft.difficulty||'normal',offDuty:Object.values(w.people||{}).filter(v=>v.activity==='离岗').map(v=>v.map),keeperPosition:k?{map:k.map,x:k.x,y:k.y,activity:k.activity}:null,remainingMinutes:book?.['story|origin']&&w.draft.mode==='ritual'?Math.max(0,Math.round((w.draft.hour-w.elapsed)*60)):null,daylight:daylight(w.elapsed),elapsed:w.elapsed,aldebaran:w.aldebaran,seal:w.sealed,omenKey:typeof module!=='undefined'?require('./magic').hints(w,book)?.key:root.TownMagic.hints(w,book)?.key,dilemma:w.conflict&&book?.['story|inspect']?{compared:!!book['story|compare'],choice:w.conflict.choice,take:w.conflict.take}:null,outcome:w.outcome,title:w.draft.title,lead:w.lead,phase,time:clock(w.elapsed),inspected:!!book?.['story|inspect'],delayed:w.delayed,deadline:book?.['story|origin']&&w.draft.mode==='ritual'?clock(w.draft.hour)+' '+w.draft.sky:'',start:w.start,end:book?.['story|origin']?w.end:null,status:w.status,ritual:w.draft.mode==='ritual'};
}
function storyAction(w,book,m,t,c,op){
 if(!w||!t||!c||!m)throw Error('缺少场景或角色');
 const source=op==='origin',point=source?w.start:w.end;
 if(!['origin','inspect','resolve','delay','compare','preserve'].includes(op)||point.map!==m.id||site(m,t)!==site(m,point)||Math.hypot(t.x-point.x,t.y-point.y)>1)throw Error('请走到对应现场');
 if(!source&&!book['story|origin'])throw Error('尚未核对交接联');
 const event=w.events[0],key='story|'+op;
 if(!source&&w.status==='manifest')return event.segments.at(-1).points.at(-1).clue;
 if(!source&&w.status==='sealed')return '星光消退，旧印仍在封闭通道。';
 if(!source&&w.status==='failed')return '交会已经结束，未校准的星盘停在错误刻度。';
 if(book[key])return book[key].found;
 let found=source?event.origin:event.final;
 if(['compare','preserve'].includes(op)||op==='resolve'&&w.conflict){
  if(!w.conflict||!book['story|inspect']||w.status!=='open')throw Error('请先核对现场，已结案的选择不能撤销');
  if(op==='compare')found=w.conflict.reveal;
  else{
   if(!book['story|compare'])throw Error('请先比对两处物证');
   w.status='solved';w.ending=op==='preserve'?w.conflict.choice:w.conflict.take;
   found=w.outcome=op==='preserve'?w.conflict.safe:w.conflict.cost;
  }
 }else if(op==='delay'){
  if(!book['story|inspect']||w.status!=='open'||w.draft.mode!=='ritual'||w.delayed)throw Error('当前不能干扰校准');
  if(w.ritualActor)w.ritualActor.progress=0;
  w.delayed=true;w.readyAt=w.elapsed+1;
  found='拨偏刻度，重新校准预计到 '+clock(w.readyAt)+'。';
 }else if(op==='resolve'){
  if(!book['story|inspect']||w.status!=='open')throw Error('请先检查现场并确认时机');
  w.status=w.draft.mode==='ritual'?'stopped':'solved';
  found=w.status==='stopped'?'取走校星盘，仪式失去必要条件。':'找回'+w.item+'，可向委托人交差。';
 }
 if(w.ritualActor&&w.status!=='open'&&typeof module!=='undefined')require('./server/npc-time').finish(w);
 book[key]={owner:c.id,found};
 return found;
}
function buildEvidence(maps,seed,title){
 if(title)return caseEvidence(maps,title,seed);
 const rules=typeof module!=='undefined'?require('./rules-engine'):root.RulesEngine;
 const byId=id=>maps.find(m=>m.id===id);
 const town=byId('town-square'),dock=byId('harbor-warehouse'),clinic=byId('rural-clinic');
 if(!town||!dock||!clinic)throw Error('缺少事件地图');
 const gate=(m,next)=>{
  const links=m.portals.filter(p=>p.target===next.id);
  if(links.length!==1)throw Error('出入口缺失或不唯一：'+m.id+' → '+next.id);
  return links[0];
 };
 let n=17;for(const ch of String(seed))n=(Math.imul(n,31)+ch.charCodeAt(0))>>>0;
 const crates=dock.objects.filter(o=>o.name==='货运箱');
 const start=crates[n%crates.length],end=clinic.objects.find(o=>site(clinic,o)==='处置室');
 if(!start||!end)throw Error('缺少事故起点或处置地点');
 return compileEvent({id:'dock-injury-v1',actor:'搬运工',cause:'在货运箱旁擦伤，前往诊所处置',mark:'右鞋跟缺了一角的鞋印',origin:'木箱裂口夹着沾血的工装布丝。',final:'处置台上有写着码头外伤的挂号联。'},[[dock,start,gate(dock,town)],[town,gate(town,dock),gate(town,clinic)],[clinic,gate(clinic,town),end]],rules);
}
function compileEvent(event,legs,rules){
 event.segments=[];
 let step=0;
 for(const [m,a,b] of legs){
  const eq=(v,w)=>v.x===w.x&&v.y===w.y;
  const route=rules.route(m,a,b,m.portals.filter(v=>!eq(v,a)&&!eq(v,b)));
  if(!route||route.length<2)throw Error('事件路线不可达：'+m.name);
  const points=route.map((v,i)=>{
   const next=route[i+1],prev=route[i-1];
   if(prev&&(Math.abs(prev.x-v.x)+Math.abs(prev.y-v.y)!==1||!rules.visibleCell(prev,v,m)))throw Error('路线穿墙或跳格');
   const direction=next?(next.x>v.x?'东':next.x<v.x?'西':next.y>v.y?'南':'北'):'';
   return {...v,step:step++,area:site(m,v),direction,blood:event.id==='dock-injury-v1'&&m.id!=='town-square'&&i%3===0};
  });
  if(!step||!points.length)throw Error('空事件');
  if(!event.segments.length)points[0].clue=event.origin;
  if(m===legs.at(-1)[0])points.at(-1).clue=event.final;
  event.segments.push({map:m.id,points,exit:b.label||''});
 }
 return event;
}
function trailReport(event,m,t){
 if(Array.isArray(event))return event.map(e=>trailReport(e,m,t)).filter(Boolean).join(' / ');
 const segment=event?.segments?.find(v=>v.map===m.id);
 if(!segment)return '';
 const rules=typeof module!=='undefined'?require('./rules-engine'):root.RulesEngine;
 const points=segment.points.filter(v=>v.area===site(m,t)&&rules.visibleCell(t,v,m));
 if(!points.length)return '';
 const coord=coordinate;
 const runs=[];
 for(const v of points){
  const last=runs.at(-1);
  if(last&&last.direction===v.direction&&last.end.step+1===v.step)last.end=v;
  else runs.push({start:v,end:v,direction:v.direction});
 }
 const marks=points.filter(v=>v.blood).map(coord);
 const path=runs.map(r=>coord(r.start)+(r.direction?' 向'+r.direction:segment.exit?' 延伸至'+segment.exit:' 在此中断')).join('，');
 const clues=points.filter(v=>v.clue).map(v=>coord(v)+' '+v.clue).join(' ');
 return event.mark+'。走向：'+path+'。'+(marks.length?'暗红血滴位置：'+marks.join('、')+'。'+(marks.length>1?'分布顺序与鞋印一致。':'单滴不足以判断方向。'):'')+clues;

}
// Fixtures use existing walkable cells and never participate in evidence generation.
function lamps(m,book={},seed){
 if(!m?.walkable||!m.portals?.length)return [];
 const town=m.id==='town-square',chapel=m.id==='old-chapel';
 const entry=m.portals[0],npc=resident(m,seed);
 const taken=new Set([...m.portals,...(m.objects||[]),...(m.doors||[]).flatMap(d=>d.sides||[]),npc].filter(Boolean).map(p=>p.x+','+p.y));
 const room=m.rooms.find(r=>/^(护士站|值班室|值班大厅|维修间|放映室|工具间|守卫厅|守卫通道|机房|书房|前厅|厨房|储物间)$/.test(r.name)) || (m.rooms.length===1 && m.rooms[0].name!==site(m,entry) ? m.rooms[0] : null);
 const anchor=room?[room.x+room.w-1,room.y+room.h-1]:[entry.x+(entry.x<10?2:-2),entry.y];
 const points=town?[[6,7],[12,7],[6,9],[12,9]]:chapel?[[6,7],[13,7],[6,12],[13,12],[8,17]]:[anchor];
 const out=[];
 points.forEach(([x,y],i)=>{
  const fixed=town||chapel&&i<4;
  const name=town?'铸铁街灯':fixed?'黄铜烛台':/police|clinic|station|sanatorium|lab|library|theatre|mine|sewer|tide-gate|fault/.test(m.id)?'金属筒干电池手电筒':'煤油手提灯';
  const key=m.id+'|'+name+'|lamp'+i+'|search';
  for(let r=0;r<=3;r++)for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++){
   const p={x:x+dx,y:y+dy},k=p.x+','+p.y;
   if(Math.abs(dx)+Math.abs(dy)!==r||taken.has(k)||!m.walkable.includes(k))continue;
   if(!fixed&&m.rooms.length&&site(m,p)!==(room?.name||site(m,entry)))continue;
   taken.add(k);
   if(!book[key])out.push({...p,key,name,fixed});
   return;
  }
 });
 return out;
}
function reveal(board,m,t,radius){
 if(!board?.fog?.on)throw Error('当前未启用迷雾，无需照明');
 const rules=typeof module!=='undefined'?require('./rules-engine'):globalThis.RulesEngine;
 const cells={...board.fog.cells};let count=0;
 for(const k of m.walkable){
  const [x,y]=k.split(',').map(Number);
  if(!cells[k]&&Math.hypot(x-t.x,y-t.y)<=radius&&rules.visibleCell(t,{x,y},m)){cells[k]=1;count++}
 }
 if(!count)throw Error('附近没有可揭示区域，未消耗物资');
 board.fog.cells=cells;board.at=Date.now();return count;
}
function lightRange(name){return /手电筒/.test(name)?5:/手提灯/.test(name)?4:/火柴/.test(name)?2:0;}
function packed(book,c){
 return Object.entries(book).filter(([key,v])=>key.endsWith('|search')&&v.found&&v.owner===c.id&&!v.spent);
}
function interact(book,m,t,c,action,board,chars,seed,world,decision){
 const [op,key,to]=JSON.parse(action.slice(4)),npc=resident(m,seed,world);
 const near=p=>p&&site(m,t)===site(m,p)&&Math.abs(t.x-p.x)+Math.abs(t.y-p.y)<=1;
 const coord=coordinate;
 const record=[m.id,'交谈',c.id].join('|');
 if(op==='talk'||op==='trade'||op==='showReceipt'){
  if(!near(npc)||board?.fog?.on&&!board.fog.cells?.[npc.x+','+npc.y])throw Error('对方已离开或不可见，请重新靠近。');
  if(op==='showReceipt'){
   if(!world||!book['story|origin']||!book[record])throw Error('请先核对交接联并和对方交谈');
   const person=npcProfile(world,m,npc);
   const known=person.memory.some(id=>world.facts[id]?.type==='出示交接联');
   const detail='交接联注明'+world.item+'的去向，未证实签收人。';
   recall(world,m,npc,c,'出示交接联',detail);
   return npc.name+'：“'+(known?'这张交接联我已经看过了。':'我记下了这张交接联。')+'纸上写的是去向，谁收的货我可没看见。”';
  }
  if(op==='talk'){
   const witness=world?.director&&world.start.map===m.id&&world.director.npc===npc.name;
   const target=witness?m.objects.find(o=>o.x===world.start.x&&o.y===world.start.y):npc.target;
   const prior=world?.people?.[npc.id]?.relations?.['pc:'+c.id];
   const person=world?.people?.[npc.id];
   const minute=Math.round((world?.elapsed||0)*60);
   if(person&&decision?.npcId===npc.id&&decision.minute===minute&&person.lastDecision!==minute){
    person.lastDecision=minute;
    person.tone=decision.tone;
    let detail='照常当值';
    if(person.route&&person.activity==='当值'&&['home','wait'].includes(decision.action)){
     const end=shifts[person.shift][1]*60;
     const remaining=(end-(1080+minute)%1440+1440)%1440;
     person.overrideWork=decision.action==='wait';
     person.overrideUntil=minute+remaining+(person.overrideWork?60:0);
     detail=person.overrideWork?'延长值守一小时':'提前回家';
    }
    recordFact(world,'decision:'+npc.id+':'+minute,'居民决定',c.id,m.id,{npc:npc.id,detail});
   }
   const plan=person?.route&&minute<person.overrideUntil&&person.activity==='当值'?(person.overrideWork?'今晚我会多留一个钟头。':'我要回小屋了。'):'';
   const tone=person?.tone==='guarded'?'我只说亲眼见到的。':person?.tone==='friendly'?'你慢慢问。':'';
   const greeting=prior?.trust?'又见面了，谢谢你上次的帮助。':prior?'上次说的我还记得。':'';
   const testimony=witness?world.director.testimony:npc.voice;
   recall(world,m,npc,c,'交谈',testimony);
   const note=npc.name+'：“'+greeting+tone+testimony+plan+'去'+site(m,target)+'看看'+(target.name||target.label)+'，就在 '+coord(target)+'。我还可以用一盒火柴换一份别的补给。”';
   book[record]={owner:c.id,found:note};return note;
  }
 }
 const item=packed(book,c).find(([k])=>k===key)?.[1];
 if(!item)throw Error('物品已不在当前背包');
 if(op==='give'){
  const other=chars.find(v=>v.id===to&&to!==c.id);
  if(!other||!near(board.tokens.find(v=>v.kind==='pc'&&v.cid===to)))throw Error('接收人必须在同一房间相邻格');
  item.owner=to;return c.name+' 将'+item.found+'交给了'+other.name;
 }
 if(op==='trade'){
  if(item.manuscript)throw Error('手稿只能转交同伴');
  if(item.doorKey)throw Error('钥匙只能交给同伴');
  if(!book[record])throw Error('请先与对方交谈');
  const tag=m.id+'|易物|search';
  if(book[tag]||item.found==='干燥的火柴盒')throw Error('每位商人只有一盒火柴，需用其他物资交换');
  recall(world,m,npc,c,'易物',item.found+'换火柴');
  item.spent=true;book[tag]={found:'干燥的火柴盒',owner:c.id};
  return c.name+' 用'+item.found+'向'+npc.name+'换到一盒火柴';
 }
 const radius=lightRange(item.found);
 if(op!=='use'||!radius)throw Error('该物资可转交或易物');
 const electric=item.found.includes('手电筒');
 const battery=electric&&!item.charge&&packed(book,c).find(([,v])=>/^(备用)?干?电池$/.test(v.found))?.[1];
 if(electric&&!item.charge&&!battery)throw Error('请先找一组备用干电池');
 const count=reveal(board,m,t,radius);
 if(battery)battery.spent=true;
 if(electric)item.charge=(item.charge||3)-1;
 if(radius===2)item.spent=true;
 return c.name+' 使用'+item.found+'，照亮了 '+count+' 格'+(battery?' · 已换干电池':'');
}

// 场景约定：相邻同伴分享刚才的调查经验，战斗造成干扰。
function modifier(book,m,t,c,action,board,chars=[]){
 if(!t||!m||c.system!=='coc'||!['search','track','listen'].includes(action))return {};
 const area=site(m,t), prior=book?.[[m.id,area,action].join('|')];
 const rules=typeof module!=='undefined'?require('./rules-engine'):root.RulesEngine;
 const guided=action==='search'&&book?.[[m.id,area,'指引',c.id].join('|')]?.unused;
 const help=!prior?.found && board?.tokens?.some(v=>v.kind==='pc'&&v.cid!==c.id&&
   prior?.attempts?.includes(v.cid)&&chars.some(a=>a.id===v.cid&&a.hp!==0)&&
   Math.hypot(v.x-t.x,v.y-t.y)<=1&&site(m,v)===area&&rules.visibleCell(t,v,m));
 const busy=board?.combat?.on;
 if(guided)return busy?{reason:'居民指引与战斗干扰抵消'}:{mode:'bonus',reason:'奖励骰 · 居民指引'};
 if(help&&busy)return {reason:'同伴协助与战斗干扰抵消'};
 if(help)return {mode:'bonus',reason:'奖励骰 · 相邻同伴已调查此处'};
 if(busy)return {mode:'penalty',reason:'惩罚骰 · 战斗干扰'};
 return {};
}
// 社交目标和 NPC 数值为暮港设计。检定采用七版难度分级。
const socialBase={'魅惑':15,'话术':5,'说服':10,'恐吓':15,'心理学':10};
function socialSkills(role){
 const experienced=/巡警|药剂师|护士|守墓人|货运代理/.test(role);
 const outgoing=/侍者|检票员|查票员|演员|作家/.test(role);
 return {'魅惑':outgoing?50:20,'话术':outgoing?45:20,'说服':experienced?45:30,'恐吓':role==='巡警'?60:20,'心理学':experienced?55:outgoing?40:25};
}
function socialIntent(q,decision){
 if(/不要|不想|不会|不打算|然后|接着|同时|并且|再去|别让/.test(q))return;
 if(/^(?:我要|我想|我)?孤注一掷[，,：: ]?/.test(q))return 'push';
 if(/心理学|是不是在说谎|是不是在撒谎|是否.*(?:撒谎|说谎|隐瞒)|有没有.*(?:撒谎|说谎|隐瞒)|观察.{0,10}(?:眼神|神情|表情|反应)|看穿|判断.*心思/.test(q))return '心理学';
 if(/^(?:你好|打招呼|问路|和.{1,10}交谈|打听消息)[！。？!？?]*$/.test(q))return 'greet';
 if(/恐吓|威胁|威吓|逼问|吓唬/.test(q))return '恐吓';
 if(/冒充|假称|谎称|假扮|诈称|话术|骗他|骗她/.test(q))return '话术';
 if(/魅惑|讨好|套近乎|恭维|博取好感/.test(q))return '魅惑';
 if(/说服|劝说|劝他|劝她|让他相信|请求.{0,10}协助/.test(q))return '说服';
 if(decision?.kind==='social'&&Object.hasOwn(socialBase,decision.skill))return decision.skill;
}
function socialCheck({world,book,m,t,c,seed,board,random,onRoll,query,skill}){
 const npc=resident(m,seed,world);
 if(!npc||site(m,t)!==site(m,npc)||Math.abs(t.x-npc.x)+Math.abs(t.y-npc.y)>1||board?.fog?.on&&!board.fog.cells?.[npc.x+','+npc.y])throw Error('请先走到可见的居民身边。');
 const say=line=>npc.name+'：“'+line+'”';
 if(skill==='greet')return interact(book,m,t,c,'bag:["talk"]',board,[],seed,world);
 const person=npcProfile(world,m,npc);
 const stats=person.skills||=socialSkills(person.role);
 const rel=person.relations['pc:'+c.id]||={name:c.name,trust:0,suspicion:0,fear:0,hostility:0};
 const by=JSON.stringify([npc.id,c.id]),attempts=world.social||={},prev=attempts[by];
 const witness=world.director&&world.start.map===m.id&&world.director.npc===npc.name;
 const target=witness?m.objects.find(o=>o.x===world.start.x&&o.y===world.start.y):npc.target;
 const talked=book[[m.id,'交谈',c.id].join('|')];
 const pushed=skill==='push';
 if(pushed){
  if(!prev||prev.ok||prev.closed)return '目前没有可以孤注一掷的社交检定。';
  const reason=query.replace(/^(?:我要|我想|我)?孤注一掷[，,：: ]?/,'').trim();
  if(reason.length<5||reason===prev.query||/^(继续|再试|重新|再来|再说)/.test(reason))return '请说明新的尝试方法。再失败会使对方拒绝本次调查的后续请求。';
  skill=prev.skill;
 }
 const hidden=skill==='心理学';
 if(hidden&&!talked&&!prev)return say('你还没听我说过什么呢。');
 if(!hidden&&!pushed&&!/协助|配合|帮助|帮我|帮忙|带路|指路|线索|实话|告诉|交代|作证|证词|隐瞒|说出|开口|透露|调查|消息|证言/.test(query))return '你希望对方提供证言，还是协助搜查？请说清请求。';
 if(!hidden&&/交出|开锁|放行|钥匙|开门|杀死|自杀|背叛|自首|档案|翻墙|挖坟/.test(query))return '这项要求涉及其他权限或行动，需守秘人另行裁定。';
 if(!hidden&&prev&&!pushed)return prev.ok?prev.reply:prev.closed?say('这件事我不想再谈了。'):'已经尝试过。若改变方法，可输入“孤注一掷，……”；失败后对方将拒绝继续协助。';
 const insight=person.insight||={};
 if(hidden&&insight[by])return insight[by];
 const resist=hidden?Math.max(stats['话术'],stats['魅惑']):Math.max(stats['心理学'],stats[skill]);
 const div=resist>=90?5:resist>=50?2:1;
 const value=Number(c.skills?.find(s=>s.name===skill)?.value??socialBase[skill]);
 const threshold=Math.floor(value/div);
 const proof=witness&&person.memory.some(id=>world.facts[id]?.who===c.id&&world.facts[id]?.type==='出示交接联');
 const good=!!(!hidden&&proof&&skill==='说服'),bad=!hidden&&(rel.hostility>0||rel.suspicion>=2);
 let roll=random(100),allTens,mod='';
 if(good!==bad){
  const rules=typeof module!=='undefined'?require('./rules-engine'):root.RulesEngine;
  const ones=roll%10;allTens=[roll%100-ones,(random(10)-1)*10];
  roll=rules.percentile(ones,allTens,good?'bonus':'penalty').d;
  mod=good?'交接联佐证 · 奖励骰':'关系紧张 · 惩罚骰';
 }
 const fumble=roll===100||threshold<50&&roll>=96;
 const ok=!fumble&&(roll===1||roll<=threshold);
 if(hidden){
  const text=ok?(rel.fear?'他一直留意着你的动作，显得十分戒备。':rel.trust?'提到你们之前的交往时，对方的语气缓和了。':person.tone==='guarded'?'对方斟酌着措辞，似乎不愿多谈。':'对方说话时没有明显迟疑，仅凭神情无法证实这段话。'):'对方短暂移开视线。你无法确定那是紧张还是分神。';
  insight[by]=text;
  recordFact(world,'insight:'+by,'心理学暗骰',c.id,m.id,{npc:npc.id,detail:roll+' / '+threshold+' · '+text});
  return text;
 }
 const detail=[pushed?'孤注一掷':'',mod,skill+({1:'普通',2:'困难',5:'极难'})[div],roll+' / '+threshold,roll===1?'大成功':fumble?'大失败':ok?'成功':'失败'].filter(Boolean).join(' · ');
 onRoll?.({skill,roll,allTens,detail,dnd:false,ok});
 if(skill==='恐吓'){rel.fear++;rel.hostility++}
 if(!ok)rel.suspicion++;
 if(ok&&['魅惑','说服'].includes(skill))rel.trust++;
 const closed=!ok&&(pushed||fumble);
 if(closed)rel.hostility++;
 const area=site(m,target),aid=[m.id,area,'指引',c.id].join('|');
 let reply;
 if(ok){
  book[aid]={owner:c.id,found:npc.name+'指出了'+area+'的'+(target.name||target.label)+'（'+coordinate(target)+'）。',unused:true};
  reply=say((witness?world.director.testimony:'')+'我能帮你缩小范围。去'+area+'，先看'+(target.name||target.label)+'。')+' '+coordinate(target)+' · 该区域下次搜查获得奖励骰。';
 }else reply=closed?say('够了，我不会再帮你查这件事。'):say('你给的理由还不够。')+' 可输入“孤注一掷，……”说明新的方法。再次失败将失去此次协助。';
 attempts[by]={skill,query,ok,closed,reply};
 recall(world,m,npc,c,pushed?'社交推骰':'社交检定',detail+' '+reply);
 return detail+'。'+reply;
}
function questionType(q){
 if(/然后|接着|同时|再去|并且|不想|不要/.test(q))return 'clarify';
 if(/气味|味道|闻|嗅|腥/.test(q))return 'smell';
 if(/方向|朝向|走向|去哪/.test(q))return 'direction';
 if(/脚印|鞋印|足迹|形状|爪印|印子/.test(q))return 'shape';
 if(/血/.test(q))return 'blood';
 if(/房间|现场|发生|这里|屋内|四周/.test(q))return 'room';
 return 'clarify';
}
function inquire(book,m,t,c,q,random,dc,board,chars,seed,evidence,world,decision,onRoll){
 const kind=decision?.kind||questionType(q),area=site(m,t);
 const result=text=>c.name+' · '+area+' · '+q+'\n'+text;
 if(kind==='clarify'||/然后|接着|同时|并且|不要|不想/.test(q))return result('请说一个具体的现场动作，例如观察印子的轮廓。');
 const rules=typeof module!=='undefined'?require('./rules-engine'):root.RulesEngine;
 const events=Array.isArray(evidence)?evidence:[evidence];
 const traces=events.flatMap(e=>(e?.segments?.find(s=>s.map===m.id)?.points||[]).filter(p=>p.area===area&&rules.visibleCell(t,p,m)).map(p=>({p,e,d:Math.hypot(p.x-t.x,p.y-t.y)}))).sort((a,b)=>a.d-b.d);
 const blood=kind==='blood'||kind==='smell'||/血/.test(q);
 const candidates=traces.filter(v=>!blood||v.p.blood);
 const closest=candidates[0];
 if(!closest)return result(blood?'视线内没有可供检查的血迹。':'没有辨出与事件相连的连续痕迹，不能据此排除有人来过。');
 const key=[m.id,area,'track'].join('|');
 let prefix='';
 const observe=decision?.check==='observe'&&closest.d===0&&['shape','blood','smell'].includes(kind)&&!book[key]?.attempts?.length;
 if(!book[key]?.found&&!observe){
  const roll=check(book,m,t,c,'track',random,dc,board,chars,seed,evidence,world,decision,onRoll);
  if(!book[key]?.found)return result(roll);
  prefix=roll.split('。')[0]+'。\n';
 }
 const {p,e,d}=closest;
 if(kind==='room'||kind==='direction'&&!blood)return result(prefix+trailReport(evidence,m,t));
 if(d>1)return result(prefix+'请先走近 '+coordinate(p)+'，在同格或相邻格检查。');
 let detail;
 if(kind==='smell')detail='近处能闻到一丝铁锈般的气味。只凭气味无法确定来源或留下的时间。';
 else if(kind==='blood')detail='地面有暗红色滴状斑点。仅凭外观不能确认是谁留下的。';
 else if(kind==='direction'){
  const drops=candidates.filter(v=>v.e===e).sort((a,b)=>a.p.step-b.p.step);
  detail=drops.length<2?'只有一处可辨认的血滴，无法判断方向。':'沿印迹可见血滴依次分布在 '+drops.map(v=>coordinate(v.p)).join(' → ')+'。';
 }else detail=e.mark+'。'+(decision?.focus==='source'?'仅凭这一处印迹还不能确定是谁留下的。':p.direction?'延伸方向朝'+p.direction+'。':'印迹在这里中断。');
 const note=coordinate(p)+' · '+detail;
 book[[m.id,area,'observation',kind,p.step,c.id].join('|')]||={owner:c.id,found:note};
 return result(prefix+note);
}
function manuscriptAt(m,item,c,seed,world){
 if(c.system!=='coc'||!seed)return;
 const server=typeof module!=='undefined';
 const magic=server?require('./magic'):root.TownMagic;
 const maps=server?require('./assets/maps/extra-maps.json'):root.EXTRA_MAPS;
 return magic.manuscripts(seed,maps,site).find(v=>magic.available(world).includes(v.id)&&v.map===m.id&&v.x===item.x&&v.y===item.y);
}
function collectPage(book,page,c){
 if(!page||book[page.key])return '';
 book[page.key]={found:page.title,owner:c.id,manuscript:page.id};
 return ' 夹层内收有'+page.title+'，已放入背包，可从术法手册研读。';
}
function check(book,m,t,c,action,random,dc=10,board,chars=[],seed="",evidence,world,decision,onRoll){
 if(!t||!c||!m||!m.walkable.includes(t.x+','+t.y))throw Error('请先在可通行的格子放置自己的角色');
 if(action.startsWith('magic:')){
  const magic=typeof module!=='undefined'?require('./magic'):root.TownMagic;
  return magic.perform({book,m,t,c,action,random,board,world,site,packed,advanceStory,clock,onRoll,decision});
 }
 if(world&&action.startsWith('ask:')){
  const dialog=action.startsWith('ask:对白·');
  const query=action.slice(dialog?7:4,dialog?127:124).trim();
  const skill=c.system==='coc'&&!/^(我)?(告诉|转告|告訴)/.test(query)&&socialIntent(query,decision);
  if(skill)return socialCheck({world,book,m,t,c,seed,board,random,onRoll,query,skill});
  const speech=query.match(/^(?:我)?(?:(?:告诉|告訴|转告)(?:他|她|对方|证人|居民|店主|守墓人|NPC)|对(?:他|她|对方|证人|居民|店主|守墓人|NPC)说)[：:，,\s“「]*(.+?)["”」]?$/i);
  const repeat=/^(?:还记得)?我(?:上次|之前|刚才)(?:跟你|对你|和你)?说(?:过|了)?什么[吗？?。]*$/.test(query);
  if(speech||repeat){
   const npc=resident(m,seed,world);
   if(!npc||board?.fog?.on&&!board.fog.cells?.[npc.x+','+npc.y]||site(m,t)!==site(m,npc)||Math.abs(t.x-npc.x)+Math.abs(t.y-npc.y)>1)throw Error('请先走到同一房间的居民身边');
   const person=npcProfile(world,m,npc);
   const memories=person.memory.map(id=>world.facts[id]).filter(v=>v.type==='转述（未核实）'&&v.who===c.id);
   if(repeat)return npc.name+'：“'+(memories.length?'你上次说的是「'+memories.at(-1).data.detail+'」。这只是你的说法。':'我没听你说过这件事。')+'”';
   const words=speech[1].trim();
   if(!words||words.length>80||/[<>\r\n]/.test(words))throw Error('请用一句不超过 80 字的话告诉对方');
   if(memories.at(-1)?.data.detail===words)return npc.name+'：“你刚才已经说过了。”';
   if(memories.length>=40)throw Error('这位居民暂时记不下更多口信');
   recall(world,m,npc,c,'转述（未核实）',words,'speech:'+memories.length);
   return c.name+' 向'+npc.name+'转述：“'+words+'”。对方听见了，尚未核实。';
  }
 }
 if(action.startsWith('ask:对白·')){
  const q=action.slice(7,127).trim();
  if(/你好|晚上好|早上好|看见|看到|目击|听见|知道|线索|发生|怎么走|打招呼|问路/.test(q))return interact(book,m,t,c,'bag:["talk"]',board,chars,seed,world);
  return world?'请说明你要询问的事，或用“我告诉他……”留下一句口信。':'当前未建立剧本，可以打招呼、询问线索或易物。';
 }
 if(action.startsWith('ask:'))return inquire(book,m,t,c,action.slice(4,124),random,dc,board,chars,seed,evidence,world,decision,onRoll);
 if(action.startsWith('story:'))return storyAction(world,book,m,t,c,action.slice(6));
 if(action.startsWith('lamp:')){
  const lamp=lamps(m,book,seed).find(p=>action==='lamp:'+p.x+','+p.y);
  if(!lamp||c.system!=='coc'||Math.abs(t.x-lamp.x)+Math.abs(t.y-lamp.y)>1||site(m,t)!==site(m,lamp)||board.fog?.on&&!board.fog.cells[lamp.x+','+lamp.y])throw Error('灯具不在身边或已被取走');
  if(lamp.fixed)return lamp.name+' · 照亮周围 '+reveal(board,m,lamp,3)+' 格';
  book[lamp.key]={owner:c.id,found:lamp.name,charge:3};
  return c.name+' 收起了'+lamp.name+'，可在背包中使用';
 }
 if(action.startsWith('bag:'))return interact(book,m,t,c,action,board,chars,seed,world,decision);
 if(action.startsWith('object:')){
  const item=m.objects?.find(o=>action==='object:'+o.x+','+o.y);
  if(!item||site(m,t)!==site(m,item)||Math.abs(t.x-item.x)+Math.abs(t.y-item.y)>1)throw Error('请将自己的棋子移到物件所在格或同房间相邻格');
  const id=o=>[m.id,site(m,o),'object',o.x,o.y].join('|')+(o.chain?'|'+o.chain:'');
  const key=id(item);
  if(item.chain&&[0,3].includes(item.index)&&board){
   const group=m.objects.filter(o=>o.chain===item.chain);
   if(book[id(group[3])]){
    if(board.combat?.on)throw Error('战斗中不能使用暗道');
    const dest=group[3-item.index];
    if(board.tokens.some(v=>v.id!==t.id&&v.x===dest.x&&v.y===dest.y))throw Error('暗道另一端有人');
    t.x=dest.x;t.y=dest.y;t.t=board.at=Date.now();
    const rules=typeof module!=='undefined'?require('./rules-engine'):globalThis.RulesEngine;
    board.fog=rules.exploration(board.fog,[t],board.size,m);
    return c.name+' 通过暗道抵达 '+site(m,dest)+' · '+dest.name;
   }
  }
  const page=manuscriptAt(m,item,c,seed,world);
  if(book[key]){
   const extra=collectPage(book,page,c);
   if(extra)return c.name+extra;
   throw Error('已调查：'+book[key].found);
  }
  for(const name of (item.requires||'').split('|').filter(Boolean)){
   const prerequisite=m.objects.find(o=>o.name===name);
   if(!prerequisite||!book[id(prerequisite)])throw Error('还需要先调查：'+name);
  }
  const door=m.doors?.find(d=>d.spot&&d.spot.x===item.x&&d.spot.y===item.y);
  let extra=collectPage(book,page,c);
  if(door&&!book[door.keyId]){
   book[door.keyId]={owner:c.id,found:door.to+'钥匙',doorKey:true};
   extra+=' 发现并收起了'+door.to+'钥匙。';
  }
  book[key]={owner:c.id,found:item.name+' · '+item.result,attempts:[c.id]};
  return c.name+' · '+m.name+' / '+site(m,t)+' · '+item.verb+'。'+item.result+extra;
 }
 let furniture;
 if(action.startsWith('searchAt:')){
  furniture=m.objects?.find(o=>action==='searchAt:'+o.x+','+o.y);
  if(!furniture||site(m,t)!==site(m,furniture)||Math.abs(t.x-furniture.x)+Math.abs(t.y-furniture.y)>1)throw Error('请先走近调查目标');
  action='search';
 }
 const push=action==='push',observe=action==='observe';
 if(push&&c.system==='dnd'||observe&&c.system!=='dnd')throw Error('该行动不适用于当前规则');
 if(push||observe)action='search';
 if(!['search','track','listen'].includes(action))throw Error('未知行动');
 const trail=action==='track'?trailReport(evidence,m,t):'';
 if(action==='track'&&!trail){
  const record=[m.id,site(m,t),'check',t.x,t.y,'track'].join('|');
  book[record]||={owner:c.id,found:'此处没有可辨认的连续踪迹。'};
  return c.name+' · '+site(m,t)+' · '+book[record].found;
 }
 const area=site(m,t),key=[m.id,area,action].join('|'),used=book[key]||{attempts:[]};
 if(used.found&&action==='track')return c.name+' · 复核记录 · '+used.found;
 if(used.found)throw Error('这里已有发现：'+used.found);
 if(push){
  if(!used.attempts.includes(c.id)||used.pushed?.includes(c.id))throw Error('仅可在普通搜索失败后彻查一次');
  (used.pushed||=[]).push(c.id);
 }
 if(!push&&used.attempts.includes(c.id))throw Error('本角色已检定过，请换区域或请同伴协助');
 const dnd=c.system==='dnd',i=['search','track','listen'].indexOf(action);
 const skill=observe?'察觉':(dnd?['调查','生存','察觉']:['侦查','追踪','聆听'])[i];
 const s=c.skills?.find(v=>v.name===skill||skill==="聆听"&&v.name==="听觉");
 const npc=resident(m,seed,world);
 const audible=npc&&site(m,npc)===area;
 if(i===2&&!audible)return c.name+' · '+area+' · 周围没有可辨认的声源。';
 let roll=random(dnd?20:100);
 let ok,detail,allTens;
 if(dnd){
  const mod=Math.floor(((c[i||observe?'wis':'int']??10)-10)/2)+(s?.proficient?(c.profBonus||2):0);
  ok=roll+mod>=dc;detail='D20 '+roll+' '+(mod>=0?'+':'')+mod+' = '+(roll+mod)+' / DC '+dc+(ok?' 成功':' 失败');
 }else{
  const {mode,reason}=modifier(book,m,t,c,action,board,chars);
  const aid=book[[m.id,area,'指引',c.id].join('|')];
  if(action==='search'&&aid)aid.unused=false;
  let note=reason?reason+' · ':'';
  if(mode){
   const rules=typeof module!=='undefined'?require('./rules-engine'):root.RulesEngine;
   const ones=roll%10,tens=[roll%100-ones,(random(10)-1)*10];
   allTens=tens;
   note+='候选 '+roll+' / '+((tens[1]+ones)||100)+' → ';
   roll=rules.percentile(ones,tens,mode).d;
  }
  const base=s?.value??[25,10,20][i];
  const divisor=1;
  const v=Math.floor(base/divisor);
  ok=roll===1||roll<=v&&roll<100&&!(v<50&&roll>=96);
  detail=note+({1:'标准',2:'困难',5:'严酷'}[divisor])+' · D100 '+roll+' / '+v+' '+(roll===1?'大成功':!ok?(roll===100||v<50&&roll>=96?'大失败':'失败'):roll<=v/5?'极限成功':roll<=v/2?'困难成功':'普通成功');
 }
 onRoll?.({skill,roll,allTens,detail,dnd,ok});
 let result=push?'彻查耗费了额外时间。由守密人根据现场裁定后果。':'没有新发现';
 if(push)detail='孤注一掷 · 花额外时间彻查 · '+detail;
 if(ok){
  const planned=world?.director?.stock[m.id];
  result=i===0?(planned?.area===area?planned.item:supply(m,area,seed)):i===1?trail:'从 '+coordinate(npc)+' 附近传来轻微的呼吸声';
  used.found=result;used.owner=c.id;
  if(world)recordFact(world,'find:'+key,'发现',c.id,m.id,{area,detail:result});
  if(i===0){
   const container=furniture||(m.objects||[]).find(o=>site(m,o)===area&&manuscriptAt(m,o,c,seed,world));
   if(container)result+=collectPage(book,manuscriptAt(m,container,c,seed,world),c);
  }
 }
 if(!push)used.attempts.push(c.id);book[key]=used;
 return c.name+' · '+m.name+' / '+area+(furniture?' · 搜查'+furniture.name:'')+' · '+skill+' '+detail+'。'+result;
}
const lockPlans=new WeakMap();
function lockPlan(m){
 if(lockPlans.has(m.doors))return lockPlans.get(m.doors);
 const rules=typeof module!=='undefined'?require('./rules-engine'):root.RulesEngine;
 let plan=null;
 for(const door of m.doors){
  if(!/珍本室|证物室|药房|封存库|隔离间|机房|办公室|储物室|书房|道具库|档案室/.test(door.to))continue;
  const map={...m,wallEdges:[...m.wallEdges,door.edge]};
  const spot=m.objects?.find(o=>!o.requires&&!o.chain&&site(m,o)!==door.to&&m.portals.every(g=>rules.route(map,g,o)));
  if(spot){plan={edge:door.edge,spot,keyId:m.id+'|'+door.to+'钥匙|search'};break;}
 }
 lockPlans.set(m.doors,plan);return plan;
}
function doorMap(m,states={},board){
 if(!m?.doors?.length)return m;
 const doors=m.doors.map((d,i)=>{
  const [axis,x,y]=d.edge.split(':'),h=axis==='h',a=+x,b=+y;
  const sides=h?[{x:b,y:a-1},{x:b,y:a}]:[{x:a-1,y:b},{x:a,y:b}];
  const record=states?.[m.id]?.[d.edge];
  const holder=record?.holder&&board?.tokens.find(t=>t.id===record.holder&&sides.some(p=>p.x===t.x&&p.y===t.y)&&t.hp!==0);
  const closed=record?.closed??(/客房|卧|盥洗|卫生|储|书房|诊室|档案|隔离|封存|牢房|道具|化妆|放映|证物|珍本|值班|库区|病房|审讯|洗手|祭司|更衣|药房|办公室|机房/.test(d.from+d.to)||i%5===1);
  const plan=lockPlan(m),keyed=plan?.edge===d.edge;
  const latch=!keyed&&/客房|卧|卫生|盥洗|诊室|浴室|休息室/.test(d.from+d.to);
  const latchSide=latch?sides.find(p=>/客房|卧|卫生|盥洗|诊室|浴室|休息室/.test(site(m,p))):null;
  const locked=record?.locked??(keyed&&!record);
  return {...d,h,sides,closed:locked||closed,locked,latch:!!latchSide,latchSide,keyId:keyed?plan.keyId:null,spot:keyed?plan.spot:null,holder:holder?.id||''};
 });
 return {...m,doors,wallEdges:[...m.wallEdges,...doors.filter(d=>d.closed).map(d=>d.edge)]};
}
function changeDoor(m,states,board,t,gm,edge,op,c,book={},roll=()=>1+Math.floor(Math.random()*100)){
 const d=m?.doors?.find(d=>d.edge===edge);
 if(!d||!['open','close','hold','release','force','lock','unlock','pick'].includes(op))throw Error('无效的门');
 const adjacent=t&&d.sides.some(p=>p.x===t.x&&p.y===t.y);
 if(!gm&&(!adjacent||board.combat?.on&&board.combat.cur!==t.id))throw Error('请在自己的行动时移动到门边');
 if(op==='force'&&!gm)throw Error('仅主持人可裁定突破');
 if(d.holder&&op!=='force'&&!(op==='release'&&d.holder===t?.id))throw Error('有人顶门，请由主持人裁定突破');
 const prev=states[m.id]?.[edge]||{};
 if(d.locked&&['open','hold'].includes(op))throw Error('门已锁住');
 if(['lock','unlock','pick'].includes(op)){
  if(!d.closed||!d.keyId&&!d.latch||d.locked===(op==='lock'))throw Error('门锁状态已改变');
  if(!gm&&(!c||c.id!==t.cid))throw Error('请确认角色');
  if(d.latch&&!gm&&(t.x!==d.latchSide.x||t.y!==d.latchSide.y))throw Error('门闩在另一侧');
  let note='';
  if(op==='pick'){
   if(!d.keyId||!c||c.system!=='coc'||!adjacent)throw Error('当前不能进行锁匠检定');
   if(prev.tried?.includes(c.id))throw Error('已尝试过，请寻找钥匙或请同伴协助');
   const skill=Number(c.skills?.find(v=>v.name==='锁匠')?.value??1),n=roll();
   note='锁匠 '+n+' / '+skill+' · ';
   if(n!==1&&(n>skill||n===100||skill<50&&n>=96)){
    (states[m.id]||={})[edge]={...prev,closed:true,locked:true,tried:[...(prev.tried||[]),c.id]};
    board.at=Date.now();return note+'失败，门仍锁着';
   }
  }else if(!gm&&d.keyId&&book[d.keyId]?.owner!==c.id)throw Error('需要对应的钥匙');
  const locked=op==='lock';
  (states[m.id]||={})[edge]={closed:locked,locked,holder:''};board.at=Date.now();
  return note+(locked?'已上锁，可以离开':'已解锁并开门');
 }
 if(op==='hold'&&(!adjacent||!d.closed||m.doors.some(v=>v.holder===t.id)))throw Error('请先关门，站在门边并松开其他门');
 if(op==='release'&&!d.holder)throw Error('无人顶门');
 if(op==='open'&&!d.closed||op==='close'&&d.closed)throw Error('门的状态已改变');
 (states[m.id]||={})[edge]={locked:false,closed:!['open','force'].includes(op),holder:op==='hold'?t.id:''};
 board.at=Date.now();
 return d.from+' ↔ '+d.to+' · '+({open:'开门',close:'关门',hold:'顶住门',release:'松开门',force:'主持人裁定突破'})[op];
}

const api={shifts,daylight,expeditions,lamps,lightRange,supply,resolveField,scriptWorld,advanceStory,briefing,storyAction,clock,profiles,skies,caseTitles:system=>system==='dnd'?Object.keys(caseRoutes).slice(4):Object.keys(caseRoutes).slice(0,4),buildEvidence,trailReport,modifier,doorMap,changeDoor,site,check,decorate,resident,packed};if(typeof module!=='undefined')module.exports=api;else root.Fieldwork=api;
})(globalThis);
