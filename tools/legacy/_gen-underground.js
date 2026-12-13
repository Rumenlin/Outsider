// Run after _gen-scene-portals.js. Coordinates are zero-based metres.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const file=path.join(require('node:path').resolve(__dirname,'..','..'),'assets/maps/extra-maps.json'),rules=require('../../rules-engine');
const layouts=[
['mine-hoist','北井 · 卷扬站',[
 ['交班室',1,1,6,6],['卷扬机房',7,1,12,6],['运矿轨道',1,7,18,4],['维修间',1,11,7,7],['井口平台',8,11,7,7],['信号间',15,11,4,7]],
 [[3,7,'h'],[7,4,'v'],[10,7,'h',3],[4,11,'h'],[9,11,'h',3],[15,14,'v']],
 [[2,2,'desk','交班夹板','末班签退栏空着，领灯数比归还数多一。'],[12,3,'wheel','卷扬滚筒','缆绳上标记的深度与井下二层相符。'],[4,14,'box','检修箱','箱底压着轨道检修图，东岔道通向断层。'],[17,12,'desk','信号铃表','二短一长是下行信号。表角标着二层停靠点。'],[12,14,'shaft','升降井栅','栏杆内侧刻着通往井底的梯道编号。']],[1,8,18,1,'rail']],
['mine-drift','二层 · 矿车巷道',[
 ['井底车场',1,1,7,6],['北支巷',8,3,5,3],['风井',13,1,6,6],['斜井下段',3,7,3,6],['岔道',1,13,8,5],['东巷',9,14,4,3],['采掘面',13,9,6,9]],
 [[8,4,'v',2],[13,4,'v',2],[4,7,'h',2],[4,13,'h',2],[9,15,'v',2],[13,15,'v',2]],
 [[2,2,'box','矿车铭牌','车号十七，去向一栏用冲子打着东巷的代号。'],[16,3,'wheel','通风叶轮','风井里垂下一条测风带，末端凝着水珠。'],[2,15,'desk','扳道记录','北支巷只通风井，载矿车一律走东巷。'],[16,11,'ore','裸露矿脉','浅色石英带向下穿过断层，旁边留有测线钉。']],[3,15,14,1,'rail']],
['fault-vault','断层 · 回声洞窟',[
 ['测绘营地',1,11,6,7],['狭缝',7,13,4,3],['石笋厅',11,9,8,9],['落水口',1,2,5,6],['岩桥',6,4,5,3],['回声室',11,1,7,8]],
 [[7,14,'v',2],[11,14,'v',2],[6,5,'v',2],[11,5,'v',2],[14,9,'h',2]],
 [[2,12,'desk','测量三脚架','脚架朝着石笋间的一线缺口，刻度停在十五度。'],[16,14,'ore','方解石柱','几道旧刻度记录了历年最高水位。'],[3,4,'pool','石灰岩水穴','白色沉积物在水线附近形成一圈薄壳。'],[14,3,'ore','同心石台','石台中央有一对相互咬合的凹槽。']]], 
['sewer-pump','滨水路 · 排水泵站',[
 ['巡检室',1,1,6,6],['泵房',7,1,12,9],['楼梯间',1,7,6,6],['检修平台',7,10,12,3],['工具间',1,13,6,5],['截流井',7,13,12,5]],
 [[4,7,'h'],[7,4,'v'],[7,11,'v',2],[9,10,'h',2],[4,13,'h'],[15,13,'h',2]],
 [[2,2,'desk','值夜簿','检修员把东侧截流井圈了两遍。'],[10,4,'wheel','一号离心泵','铸铁泵壳标有额定扬程，底座一侧积着锈水。'],[15,4,'wheel','二号离心泵','泵座旁有一块通往合流渠的铜牌。'],[2,15,'box','油布工具箱','箱内盖贴着检修梯的编号对照表。'],[10,15,'shaft','截流格栅','栅条间缠着随涨潮倒灌的海草。']],[8,7,10,1,'pipe']],
['sewer-main','旧城 · 合流下水道',[
 ['西岸检修道',2,1,4,17],['北拱桥',6,2,8,3],['东岸检修道',14,1,4,17],['南拱桥',6,13,8,3],['沉砂台',6,7,3,4],['支渠口',11,7,3,4]],
 [[6,3,'v',2],[14,3,'v',2],[6,14,'v',2],[14,14,'v',2],[6,8,'v',2],[14,8,'v',2]],
 [[3,6,'desk','搪瓷管线牌','西岸接泵站，东岸通向海堤。南北各有一座检修桥。'],[7,9,'box','沉砂筛','细砂下压着碎贝壳，退潮时才会露出来。'],[12,8,'wheel','支渠闸轮','轮轴上铸着旧城酒窖所在街区的编号。'],[16,12,'desk','水位标尺','最高水痕比桥面低两个指节。']],[6,0,8,19,'canal']],
['tide-gate','雾角 · 海堤潮闸',[
 ['内闸廊',1,10,5,8],['闸桥',6,12,8,3],['外闸廊',14,8,5,10],['潮汐观测室',1,2,5,8],['绞盘台',6,4,8,4],['灯塔梯井',14,1,5,7]],
 [[4,10,'h'],[6,13,'v',2],[14,13,'v',2],[6,5,'v',2],[14,5,'v'],[16,8,'h']],
 [[2,4,'desk','潮汐自记仪','纸卷上的涨落线同守灯人的报时刻度对齐。'],[9,5,'wheel','铸铁绞盘','链条向下没入外闸，两侧棘爪各有一枚编号。'],[16,15,'ore','潮蚀石座','石座朝向海面，盐壳下露出打磨过的凹面。'],[16,3,'shaft','灯塔旋梯','铜扶手一直延伸到守灯人值班的平台。']],[6,0,8,19,'canal']]
];

const links=[["abandoned-mine","mine-hoist",3,"深层矿室 · 运矿线",15,16,1,8],["mine-hoist","mine-drift",2,"二层升降梯",10,16,5,2],["mine-drift","fault-vault",4,"东巷断层裂隙",17,15,3,16],["harbor-warehouse","sewer-pump",2,"维修间 · 泵站楼梯",12,16,2,10],["sewer-pump","sewer-main",2,"截流井检修梯",16,16,3,2],["wine-cellar","sewer-main",2,"深层酒库 · 支渠检修口",14,16,11,10],["sewer-main","tide-gate",4,"东岸海堤甬道",16,16,3,16],["tide-gate","cape-light",2,"灯塔旋梯",17,5,8,15]];
const maps=JSON.parse(fs.readFileSync(file)).filter(m=>!layouts.some(([id])=>id===m.id));
for(const m of maps)m.portals=m.portals.filter(p=>!layouts.some(([id])=>id===p.target));
const svgById={};
for(const [id,name,plan,openings,props,band] of layouts){
 const rooms=plan.map(([name,x,y,w,h])=>({name,x,y,w,h})),cells=new Map(),walls=new Set(),doors=[],fixtures=[],objects=[];
 const mine=!/sewer|tide/.test(id),natural=/fault|drift/.test(id);
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000"><defs><pattern id="floor" width="60" height="32" patternUnits="userSpaceOnUse"><path d="M0 0H60M0 16H60M30 0V16M0 16V32" stroke="#adcfbf" opacity=".09" fill="none"/></pattern><pattern id="water" width="90" height="50" patternUnits="userSpaceOnUse"><path d="M4 9q16-6 30 0t30 0M32 33q16-5 32 0" fill="none" stroke="#5c9c99" opacity=".42"/></pattern></defs><rect width="1000" height="1000" fill="#101e21"/>';
 const rect=(x,y,w,h,c)=>svg+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
 const line=(d,c,w)=>svg+='<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>';
 const label=(x,y,text,size)=>svg+='<text x="'+x+'" y="'+y+'" font-family="Microsoft YaHei,sans-serif" font-size="'+size+'" text-anchor="middle" fill="#cfdbd5" stroke="#122023" stroke-width="4" paint-order="stroke">'+text+'</text>';
 if(band?.[4]==='canal')for(const c of ['#13363e','url(#water)'])rect(300,0,400,950,c);
 for(let i=0;i<rooms.length;i++){
  const r=rooms[i],{x,y,w,h}=r;
  rect(x*50,y*50,w*50,h*50,(mine?['#283536','#303c3a','#233334']:['#203739','#273e3f','#1c3134'])[i%3]);
  if(!natural)rect(x*50,y*50,w*50,h*50,'url(#floor)');
  for(let a=x;a<x+w;a++)for(let b=y;b<y+h;b++){
   const k=a+','+b;assert(!cells.has(k));cells.set(k,r);
   if(natural&&(a*5+b*13)%7<3){
    const u=a*50+(a*71+b*53)%39,v=b*50+(a*31+b*67)%38;
    line('M'+u+' '+v+((a+b)%2?'l6 -3 7 4 -5 5 -8 -1Z':'l5 2 4 -6 6 2'),'#485450',1.6);
   }
  }
  for(let a=x;a<x+w;a++)for(const b of [y,y+h])walls.add('h:'+b+':'+a);
  for(let b=y;b<y+h;b++)for(const a of [x,x+w])walls.add('v:'+a+':'+b);
 }
 for(const [x,y,axis,n] of openings){
  const hor=axis==='h',from=cells.get((hor?x:x-1)+','+(hor?y-1:y)).name,to=cells.get(x+','+y).name;
  for(let i=0;i<(n||1);i++){
   const edge=axis+':'+(hor?y:x)+':'+((hor?x:y)+i);
   assert(walls.delete(edge),edge);
   if(!n)doors.push({edge,from,to});
  }
 }
 if(band&&band[4]!=='canal'){
  const [x,y,w]=band,a=x*50,b=y*50,rail=band[4]==='rail';
  for(let j=0;j<w*50;j+=rail?25:75)rect(a+j,b+4,rail?6:12,42,rail?'#624e3b':'#8c755b');
  for(const offset of [12,36]){
   rect(a,b+offset,w*50,rail?5:10,'#111d1e');rect(a,b+offset,w*50,rail?3:7,rail?'#89918b':'#936c4c');
  }
 }
 for(const e of walls){
  const [ax,b,a]=e.split(':'),h=ax==='h',d='M'+(h?a:b)*50+' '+(h?b:a)*50+(h?'h50':'v50');
  line(d,'#10191c',9);line(d,natural?'#929e94':'#a6bdbb',3);
 }
 if(id==='mine-drift'){
  for(let y=235;y<740;y+=26)rect(202,y,46,6,'#624e3b');
  for(const x of [210,240])line('M'+x+' 230V720q0 55 55 55','#9c9987',4);
 }
 if(id==='fault-vault'){
  for(const [x,y] of [[565,79],[257,119],[867,777],[596,811],[98,825],[846,382],[641,485]]){
   for(let n=0;n<4;n++)line('M'+(x+n*10)+' '+(y+n%2*17)+'l-8 12 9 7 12 -4 1 -10Z','#65736a',3);
  }
 }
 const offsets={'风井':66,'落水口':-62,'回声室':60,'支渠口':-63,'沉砂台':-58,'岔道':-49,'运矿轨道':53,'东巷':-46,'潮汐观测室':65,'绞盘台':-49,'灯塔梯井':-104,'巡检室':42,'工具间':34,'泵房':60,'卷扬机房':-68,'信号间':43,'维修间':-69,'井口平台':-55,'交班室':45,'外闸廊':-42,'截流井':-42};
 for(const r of rooms)label((r.x+r.w/2)*50,(r.y+r.h/2)*50+7+(offsets[r.name]||0),r.name,Math.min(24,Math.floor((r.w*50-12)/r.name.length)));
 const art={
 wheel:'<circle r="22" fill="#3b4b48" stroke="#bd9561" stroke-width="5"/><path d="M-19 0H19M0 -19V19M-14 -14L14 14M14 -14L-14 14" stroke="#b38c60" stroke-width="4"/><circle r="6" fill="#d0ac77"/>',
 desk:'<rect x="-24" y="-16" width="48" height="32" fill="#815c42" stroke="#bc966c"/><path d="M-16 -10l20 2 -2 18 -20 -2Z" fill="#d3c4a0"/><circle cx="14" r="6" fill="#202e2c"/>',
 box:'<path d="M-20 -18H20V18H-20Z" fill="#694c35" stroke="#c3976a"/><path d="M-19 -17L19 17M19 -17L-19 17" stroke="#bd976c" stroke-width="4"/>',
 shaft:'<circle r="23" fill="#10191b" stroke="#997953" stroke-width="3"/><path d="M-14 -15V15M-7 -20V20M0 -21V21M7 -20V20M14 -15V15" stroke="#85948e" stroke-width="3"/>',
 pool:'<ellipse rx="23" ry="19" fill="#163439" stroke="#638280" stroke-width="4"/>',
 ore:'<path d="M-22 12L-18 -14L-2 -22L21 -8L18 10L5 21Z" fill="#51605c" stroke="#a5afa2"/><path d="M-18 -14L-4 6L21 -8M-4 6L5 21" stroke="#97a399" fill="none"/>'
 };
 for(const [x,y,kind,title,result] of props){
  assert(cells.has(x+','+y));fixtures.push({x,y,w:1,h:1,kind:title});
  svg+='<g transform="translate('+(x*50+25)+' '+(y*50+25)+')">'+art[kind]+'</g>';
  const [dx,dy]=[[0,1],[1,0],[0,-1],[-1,0]].find(([a,b])=>cells.get((x+a)+','+(y+b))===cells.get(x+','+y)&&!props.some(([u,v])=>u===x+a&&v===y+b));
  objects.push({x:x+dx,y:y+dy,name:title,verb:'查看'+title,hint:'靠近后查看'+title+'。',result,requires:''});
 }
 for(const p of fixtures)cells.delete(p.x+','+p.y);
 label(500,976,name+'  ·  1 米 / 格',22);
 svgById[id]=svg+'</svg>';
 maps.push({id,name,src:'assets/maps/'+id+'.svg',category:'地下',tag:'COC',grid:20,dim:.06,metersPerCell:1,rooms,walkable:[...cells.keys()],wallEdges:[...walls],doors,fixtures,objects,portals:[]});
}
for(const [a,b,t,label,x,y,u,v] of links){
 for(const [src,target,i,j] of [[a,b,x,y],[b,a,u,v]]){
  const m=maps.find(p=>p.id===src);
  assert(m.walkable.includes(i+','+j)&&![...m.objects,...m.portals].some(p=>p.x===i&&p.y===j),src+' '+i+','+j);
  m.portals.push({target,x:i,y:j,label:maps.find(p=>p.id===target).name+' · '+label,kind:/梯/.test(label)?'stairs':'door'});
  m.entry||={x:i,y:j};
 }
}
for(const m of maps.filter(m=>svgById[m.id])){
 for(const p of [...m.objects,...m.portals])for(const q of m.portals)
  assert(rules.route(m,p,q,m.portals.filter(v=>v!==p&&v!==q)),m.id+' '+p.name);
 fs.writeFileSync(path.join(require('node:path').resolve(__dirname,'..','..'),m.src),svgById[m.id]);
}
fs.writeFileSync(file,JSON.stringify(maps,null,2));
fs.writeFileSync(path.join(require('node:path').resolve(__dirname,'..','..'),'map-library.js'),'window.EXTRA_MAPS = '+JSON.stringify(maps,null,2)+';\n');


