/* 原创通用场景模板；不代表任何官方模组的既定布局。20×20 网格。 */
const fs=require('fs'),path=require('path');
const R=(name,x,y,w,h,furniture='')=>({name,x,y,w,h,furniture});
const maps=[
 ['grand-theatre','星幕剧院','公共','通用',[R('化妆间',1,1,4,5,'desk'),R('镜框舞台',5,1,10,5),R('道具库',15,1,4,5,'crates'),R('西侧通道',1,6,4,7),R('观众席',5,6,10,7),R('东侧通道',15,6,4,7),R('放映室',1,13,5,5),R('门厅',6,13,8,5),R('售票间',14,13,5,5,'desk')]],
 ['cape-light','雾角灯塔','海岸','通用',[R('灯室',1,1,18,17)]],
 ['inn-upper','旅馆二层','住宅','通用',[R('201 客房',1,1,6,6,'bed'),R('202 客房',7,1,6,6,'bed'),R('203 客房',13,1,6,6,'bed'),R('二层走廊',1,7,18,3),R('204 客房',1,10,6,8,'bed'),R('205 客房',7,10,7,8,'bed'),R('楼梯厅',14,10,5,4,'stairs'),R('盥洗室',14,14,5,4,'bath')]],
 ['villa-upper','别墅二层','住宅','COC',[R('主卧',1,1,8,5,'bed'),R('衣帽间',9,1,5,5,'shelves'),R('客卧',14,1,5,5,'bed'),R('二层走廊',1,6,18,3),R('书房',1,9,8,9,'desk'),R('浴室',9,9,5,9,'bath'),R('楼梯厅',14,9,5,5,'stairs'),R('布草间',14,14,5,4,'shelves')]],
 ['family-home','家庭住宅','住宅','COC',[R('父母卧室',1,1,6,5,'bed'),R('儿童房',7,1,6,5,'bed'),R('卫生间',13,1,6,5,'bath'),R('过道',1,6,18,2),R('客厅',1,8,8,6,'sofa'),R('餐厅',9,8,5,6,'table'),R('厨房',14,8,5,6,'counter'),R('玄关',1,14,8,4),R('书房',9,14,10,4,'desk')]],
 ['riverside-villa','河畔别墅','住宅','COC',[R('书房',1,1,5,5,'desk'),R('会客厅',6,1,8,5,'sofa'),R('茶室',14,1,5,5,'table'),R('回廊',1,6,18,3),R('厨房',1,9,5,9,'counter'),R('宴会厅',6,9,8,9,'table'),R('楼梯厅',14,9,5,5,'stairs'),R('储藏室',14,14,5,4,'crates')]],
 ['town-library','小镇图书馆','调查','COC',[R('馆员室',1,1,5,5,'desk'),R('档案室',6,1,7,5,'shelves'),R('珍本室',13,1,6,5,'shelves'),R('阅览大厅',1,6,12,9,'table'),R('书库',13,6,6,9,'shelves'),R('接待',1,15,6,3,'desk'),R('检索区',7,15,6,3,'desk'),R('休息室',13,15,6,3,'sofa')]],
 ['police-station','警察分局','调查','COC',[R('档案室',1,1,6,5,'shelves'),R('办公室',7,1,6,5,'desk'),R('证物室',13,1,6,5,'crates'),R('内走廊',1,6,18,3),R('询问室',1,9,5,5,'table'),R('值班大厅',6,9,8,9,'desk'),R('拘留室',14,9,5,5,'bed'),R('休息室',1,14,5,4,'sofa'),R('更衣室',14,14,5,4,'shelves')]],
 ['rural-clinic','乡镇诊所','调查','COC',[R('诊室一',1,1,5,6,'bed'),R('诊室二',6,1,5,6,'bed'),R('处置室',11,1,8,6,'bed'),R('医疗走廊',1,7,18,3),R('候诊大厅',1,10,9,8,'sofa'),R('药房',14,10,5,4,'shelves'),R('值班室',14,14,5,4,'desk'),R('洗手间',10,10,4,4,'bath'),R('挂号接待',10,14,4,4,'desk')]],
 ['old-sanatorium','旧疗养院','调查','COC',[R('病房甲',1,1,6,6,'bed'),R('病房乙',7,1,6,6,'bed'),R('病房丙',13,1,6,6,'bed'),R('长廊',1,7,18,3),R('会客室',1,10,6,8,'sofa'),R('护士站',7,10,6,4,'desk'),R('器械室',13,10,6,8,'shelves'),R('接待门厅',7,14,6,4,'bed')]],
 ['railway-station','雾镇车站','公共','COC',[R('售票厅',1,1,6,5,'desk'),R('候车厅',1,6,6,8,'sofa'),R('值班室',1,14,6,4,'desk'),R('站厅',7,1,5,17),R('行李房',12,1,7,5,'crates'),R('站台',12,6,7,12,'platform')]],
 ['harbor-warehouse','码头仓库','公共','COC',[R('装卸区',1,1,18,4,'crates'),R('库区甲',1,5,7,8,'crates'),R('通道',8,5,3,13),R('库区乙',11,5,8,8,'crates'),R('办公室',1,13,7,5,'desk'),R('维修间',11,13,8,5,'counter')]],
 ['roadside-inn','旅馆一层','公共','通用',[R('厨房',1,1,5,6,'counter'),R('餐厅',6,1,8,6,'table'),R('储物室',14,1,5,6,'crates'),R('前厅',1,7,13,7,'sofa'),R('服务走廊',14,7,5,3),R('楼梯间',14,10,5,4,'stairs'),R('101 客房',1,14,6,4,'bed'),R('102 客房',7,14,7,4,'bed'),R('布草间',14,14,5,4,'shelves')]],
 ['old-chapel','旧礼拜堂','公共','通用',[R('圣器室',1,1,5,5,'shelves'),R('祭台',6,1,8,5,'altar'),R('祈祷室',14,1,5,5,'table'),R('西侧廊',1,6,5,8),R('礼拜大厅',6,6,8,8,'pews'),R('东侧廊',14,6,5,8),R('钟楼',1,14,5,4,'stairs'),R('门厅',6,14,8,4),R('杂物间',14,14,5,4,'crates')]],
 ['underground-lab','地下实验室','地下','COC',[R('控制室',1,1,7,5,'desk'),R('实验室',8,1,11,5,'counter'),R('气闸',1,6,7,3),R('主通道',8,6,11,3),R('冷藏室',1,9,7,5,'shelves'),R('隔离间',8,9,5,5,'bed'),R('观察室',13,9,6,5,'desk'),R('仓储区',1,14,12,4,'crates'),R('机房',13,14,6,4,'counter')]],
 ['wine-cellar','酒窖与地下储藏','地下','通用',[R('入口楼梯',14,8,5,6,'stairs'),R('老酒库',1,1,18,5,'barrels'),R('地下通道',1,6,18,2),R('储物间',1,8,6,6,'crates'),R('封存库',7,8,7,6,'shelves'),R('深层酒库',1,14,18,4,'barrels')]],
 ['castle-gatehouse','城堡门楼','冒险','DND',[R('西塔',1,1,5,5,'stairs'),R('守卫厅',6,1,8,5,'table'),R('东塔',14,1,5,5,'stairs'),R('西侧院',1,6,5,8),R('门道',6,6,8,8),R('东侧院',14,6,5,8),R('军械库',1,14,5,4,'shelves'),R('外门厅',6,14,8,4),R('值班房',14,14,5,4,'desk')]],
 ['stone-prison','石砌地牢','冒险','DND',[R('牢房甲',1,1,6,5,'bed'),R('守卫通道',7,1,5,17),R('牢房乙',12,1,7,5,'bed'),R('牢房丙',1,6,6,6,'bed'),R('牢房丁',12,6,7,6,'bed'),R('审讯室',1,12,6,6,'table'),R('物资间',12,12,7,6,'crates')]],
 ['forgotten-crypt','遗忘墓室','冒险','DND',[R('北墓室',6,1,8,5,'tombs'),R('西墓室',1,6,5,7,'tombs'),R('主墓厅',6,6,8,7,'altar'),R('东墓室',14,6,5,7,'tombs'),R('祭司墓',1,13,5,5,'tombs'),R('入口长廊',6,13,8,5),R('陪葬室',14,13,5,5,'crates')]],
 ['abandoned-mine','废弃矿井','冒险','DND',[R('入口',1,1,7,4,'stairs'),R('矿道甲',8,1,4,10),R('工具间',12,1,7,4,'crates'),R('西矿室',1,5,7,6,'crates'),R('矿道乙',8,11,11,3),R('东矿室',12,5,7,6,'crates'),R('矿工宿舍',1,11,7,7,'bed'),R('深层矿室',8,14,11,4,'crates')]]
];
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function cellEdge(x,y,d){return d==='h'?`h:${y}:${x}`:`v:${x}:${y}`;}
function furniture(r){
 if(/客房|卧室|病房|宿舍|主卧|客卧|诊室|隔离|档案|书库|书房|珍本|药房|检索|阅览|证物|库|装卸|储藏|储物|行李|矿室|物资|维修|杂物|会客|休息|大厅|候车|门厅|餐厅|前厅|宴会|茶室|办公室|控制|实验|接待|询问|值班|守卫厅|审讯/.test(r.name)&&r.h>=4&&r.w>=4&&r.name!=='道具库')return '';
 const x=r.x*50+15,y=r.y*50+15,w=r.w*50-30,h=r.h*50-95;const box=(a,b,c,d)=>`<rect x="${a}" y="${b}" width="${c}" height="${d}" rx="3" fill="#acc8c4" fill-opacity=".1" stroke="#92afae" stroke-opacity=".5" stroke-width="1"/>`;
 if(!r.furniture||h<25)return '';
 if(r.furniture==='stairs')return box(x,y,w,h)+Array.from({length:4},(_,i)=>`<path d="M${x} ${y+(i+1)*h/5}h${w}" stroke="#729493" stroke-width="1" opacity=".4"/>`).join('');
 if(r.furniture==='barrels')return Array.from({length:4},(_,i)=>`<circle cx="${x+22+(i%2)*55}" cy="${y+22+Math.floor(i/2)*55}" r="18" fill="#98b7b0" fill-opacity=".08" stroke="#92afae" stroke-width="1"/>`).join('');
 if(['shelves','pews','crates','tombs'].includes(r.furniture))return [0,1,2].map(i=>box(x+i*w/3,y,w/3-12,Math.min(h,90))).join('');
 if(r.furniture==='bed')return box(x,y,Math.min(w,92),Math.min(h,128))+box(x+6,y+6,Math.min(w,92)-12,20);
 if(r.furniture==='counter')return box(x,y,w,30)+box(x,y+32,30,Math.max(20,h-32));
 if(r.furniture==='sofa')return box(x+32,y+32,w*.32,30)+box(x+32,y+64,26,45)+box(x+76,y+85,w*.17,25)+box(x+w*.65,y+30,w*.24,34);
 if(r.furniture==='platform')return box(x,y,w,Math.min(32,h))+box(x+w-30,y+48,30,Math.max(20,h-48));
 if(r.furniture==='altar')return box(x+w*.2,y+h*.2,w*.6,40);
 return box(x+w*.15,y+h*.2,w*.7,Math.min(h*.6,64));
}
// 每对编号对应本栋房间数组下标。相邻关系只表示共墙，门另行指定。
const links={
 'grand-theatre':'01 12 03 25 34 45 36 47 58 67 78','cape-light':'',
 'inn-upper':'03 13 23 34 35 36 67',
 'villa-upper':'01 03 23 34 35 36 67',
 'family-home':'03 13 23 34 35 45 47 56 78',
 'riverside-villa':'03 13 23 34 35 36 45 57',
 'town-library':'01 03 12 34 35 36 56 67',
 'police-station':'01 13 23 34 35 36 57 58',
 'rural-clinic':'03 13 23 34 35 47 48 56 68',
 'old-sanatorium':'03 13 23 34 35 36 47 56',
 'railway-station':'03 13 23 34 35 45',
 'harbor-warehouse':'01 02 03 12 23 24 25',
 'roadside-inn':'01 13 24 34 35 45 36 37 58',
 'old-chapel':'01 03 12 14 25 34 36 45 47 58',
 'underground-lab':'01 02 13 23 24 35 36 47 68 78',
 'wine-cellar':'02 12 23 24 35 45',
 'castle-gatehouse':'01 03 12 14 25 34 36 45 47 58',
 'stone-prison':'01 12 13 14 15 16',
 'forgotten-crypt':'02 12 14 23 25 36',
 'abandoned-mine':'01 12 13 14 15 45 46 47'
};
function render(map){const [id,title,category,tag,rooms]=map;const edges=new Set(),cells=new Map(),adj=rooms.map(()=>new Set());
 rooms.forEach((r,i)=>{if(r.x<1||r.y<1||r.x+r.w>19||r.y+r.h>18)throw Error(id+' bounds');for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++){const k=x+','+y;if(cells.has(k))throw Error(id+' overlap');cells.set(k,i);}for(let x=r.x;x<r.x+r.w;x++){edges.add(cellEdge(x,r.y,'h'));edges.add(cellEdge(x,r.y+r.h,'h'));}for(let y=r.y;y<r.y+r.h;y++){edges.add(cellEdge(r.x,y,'v'));edges.add(cellEdge(r.x+r.w,y,'v'));}});
 const doors=[];map.doors=[];for(let i=0;i<rooms.length;i++)for(let j=i+1;j<rooms.length;j++){
  const a=rooms[i],b=rooms[j];let orientation,start,end,axis;
  if(a.x+a.w===b.x||b.x+b.w===a.x){orientation='v';axis=a.x+a.w===b.x?b.x:a.x;start=Math.max(a.y,b.y);end=Math.min(a.y+a.h,b.y+b.h);}
  else if(a.y+a.h===b.y||b.y+b.h===a.y){orientation='h';axis=a.y+a.h===b.y?b.y:a.y;start=Math.max(a.x,b.x);end=Math.min(a.x+a.w,b.x+b.w);}
  if(!links[id].split(' ').includes(String(i)+j))continue;
  if(!orientation||end-start<2)throw Error(id+' invalid door '+i+j);adj[i].add(j);adj[j].add(i);const p=Math.floor((start+end-1)/2);
  map.doors.push({from:a.name,to:b.name,edge:orientation+':'+axis+':'+p});
  if(orientation==='h'){edges.delete(cellEdge(p,axis,'h'));doors.push(`<path d="M${p*50} ${axis*50}v-42 M${p*50} ${axis*50-42}A42 42 0 0 1 ${p*50+42} ${axis*50}" fill="none" stroke="#e8bf7d" stroke-width="2.6" opacity=".95"/>`);}
  else{edges.delete(cellEdge(axis,p,'v'));doors.push(`<path d="M${axis*50} ${p*50}h42 M${axis*50+42} ${p*50}A42 42 0 0 1 ${axis*50} ${p*50+42}" fill="none" stroke="#e8bf7d" stroke-width="2.6" opacity=".95"/>`);}
 }
 const seen=new Set([0]),queue=[0];while(queue.length){for(const v of adj[queue.shift()])if(!seen.has(v)){seen.add(v);queue.push(v);}}if(seen.size!==rooms.length)throw Error(id+' disconnected');
 // 每图在最低房间的外墙留入口，避免完全封闭。
 const priority=['玄关','门厅','外门厅','前厅','候诊大厅','接待','值班大厅','站厅','装卸区','入口','入口长廊','入口楼梯','楼梯厅'];
 const front={'riverside-villa':'宴会厅','stone-prison':'守卫通道','old-sanatorium':'接待门厅'};
 const entrance=rooms.find(r=>r.name===front[id])||rooms.find(r=>priority.includes(r.name) && (r.x===1||r.y===1||r.x+r.w===19||r.y+r.h===18)) || rooms.reduce((a,b)=>a.y+a.h>b.y+b.h?a:b);
 let entry;
 if(id==='underground-lab'){entry={x:4,y:7};}else if(id==='wine-cellar'||map[0].endsWith('upper')){const stairs=rooms.find(r=>r.furniture==='stairs');entry={x:Math.floor(stairs.x+stairs.w/2),y:Math.floor(stairs.y+stairs.h/2)};}
 else if(entrance.y+entrance.h===18){const x=Math.floor(entrance.x+entrance.w/2);edges.delete(cellEdge(x,18,'h'));entry={x,y:17};}
 else if(entrance.x===1){const y=Math.floor(entrance.y+entrance.h/2);edges.delete(cellEdge(1,y,'v'));entry={x:1,y};}
 else if(entrance.x+entrance.w===19){const y=Math.floor(entrance.y+entrance.h/2);edges.delete(cellEdge(19,y,'v'));entry={x:18,y};}
 else{const x=Math.floor(entrance.x+entrance.w/2);edges.delete(cellEdge(x,entrance.y,'h'));entry={x,y:entrance.y};}
 map.entry=entry;map.walkable=[...cells.keys()];map.wallEdges=[...edges];

 const groups=new Map();for(const edge of edges){const [d,a,b]=edge.split(':');const key=d+':'+a;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(Number(b));}
 let walls='';for(const [key,values] of groups){const [d,a]=key.split(':'),axis=Number(a)*50;values.sort((a,b)=>a-b);let start=values[0],end=start+1;const flush=()=>{walls+=d==='h'?`<path d="M${start*50} ${axis}H${end*50}"/>`:`<path d="M${axis} ${start*50}V${end*50}"/>`;};for(const v of values.slice(1)){if(v===end)end++;else{flush();start=v;end=v+1;}}flush();}
 const windows=rooms.filter(r=>r.y===1&&/住宅|公共|调查/.test(category)&&!/证物|档案|储物|珍本|拘留/.test(r.name)).map(r=>{
  const cx=(r.x+r.w/2)*50;
  return `<path d="M${cx-33} 50h66" stroke="#172b30" stroke-width="8"/><path d="M${cx-33} 46h66v8h-66z M${cx} 46v8" fill="#345961" stroke="#8fc8d6" stroke-width="2"/>`;
 }).join('');
 function decor(r){
  const w=r.w*50,h=r.h*50;
  const domestic=/客房|卧室|主卧|书房|客卧|旅馆|前厅|会客|茶室|休息|门厅|餐厅|宴会|玄关|衣帽/.test(r.name);
  const runner=/走廊|长廊|过道|回廊/.test(r.name);
  const util=/室|走廊|厨房|大厅|病房/.test(r.name);
  const width=runner?w-38:w*.60,height=runner?h*.46:h*.48;
  let layer=`<rect width="${w}" height="${h}" fill="url(#${domestic||runner?'boards':util?'tile':'stone'})"/>`;
  if(domestic||runner)layer+=`<g transform="translate(${(w-width)/2} ${(h-height)/2})"><rect width="${width}" height="${height}" fill="#714749" fill-opacity=".55" stroke="#997554" stroke-width="2"/><rect x="7" y="7" width="${width-14}" height="${height-14}" stroke="#b2946d" stroke-width="3" stroke-dasharray="3 4" fill="none"/><path d="M${width*.28} ${height/2}L${width/2} ${height*.2}L${width*.72} ${height/2}L${width/2} ${height*.8}Z" stroke="#b68c65" fill="#573d37" opacity=".6"/></g>`;
  if(domestic&&w>220&&h>=200)layer+=`<g transform="translate(${w-28} 27)"><circle r="18" fill="#142123"/>${Array.from({length:7},(_,i)=>`<ellipse cy="-8" rx="5" ry="12" transform="rotate(${i*51})" fill="${i%2?'#416b50':'#649170'}" stroke="#233e35"/>`).join('')}</g>`;
  return `<g transform="translate(${50*r.x} ${50*r.y})">${layer}</g>`;
 }
 const floors=rooms.map(r=>`<rect x="${r.x*50}" y="${r.y*50}" width="${r.w*50}" height="${r.h*50}" fill="${/廊|过道|通道|大厅|前厅|门厅|玄关|楼梯|站厅/.test(r.name)?'#70bcb2':'#83b1ac'}" opacity="${/廊|过道|通道|大厅|前厅|门厅|玄关|楼梯|站厅/.test(r.name)?.17:.045}"/>${decor(r)}${furniture(r)}<text x="${(r.x+r.w/2)*50}" y="${(r.y+r.h)*50-(r.h<=3?r.h*25-7:r.furniture==='stairs'?r.h*50-38:55)}" text-anchor="middle" font-size="${Math.min(22,Math.floor((r.w*50-20)/r.name.length))}" paint-order="stroke" stroke="#16292d" stroke-width="5" fill="#daece6" font-family="Microsoft YaHei,sans-serif">${esc(r.name)}</text>`).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000"><defs><radialGradient id="floor"><stop stop-color="${tag==='DND'?'#263740':'#283d3e'}"/><stop offset="1" stop-color="#101f24"/></radialGradient><pattern id="boards" width="120" height="48" patternUnits="userSpaceOnUse"><rect width="120" height="48" fill="#805039" opacity=".17"/><path d="M0 0H120M0 24H120M34 0V24M94 24V48" stroke="#ba9572" stroke-opacity=".16" stroke-width="2"/></pattern><pattern id="stone" width="80" height="56" patternUnits="userSpaceOnUse"><path d="M0 0H80M0 28H80M20 0V28M60 28V56" stroke="#729099" stroke-opacity=".16" stroke-width="2"/></pattern><pattern id="tile" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M0 36V0H36" stroke="#abcac9" stroke-opacity=".16" fill="none" stroke-width="2"/><path d="M0 4L4 0" stroke="#92b5ae" opacity=".35" stroke-width="4"/></pattern></defs><rect width="1000" height="1000" fill="url(#floor)"/>${floors}<g fill="none" stroke="#c1ddde" stroke-width="4" stroke-linecap="butt">${walls}</g>${windows}<text x="500" y="955" text-anchor="middle" font-size="25" letter-spacing="3" fill="#ccdfda" font-family="Microsoft YaHei,sans-serif">${esc(title)}</text><text x="500" y="983" text-anchor="middle" font-size="12" letter-spacing="2" fill="#789c9e">门洞 · 可交互　　青色地面 · 通行区　　↑ 北</text></svg>`;
}
const dir=path.join(require('node:path').resolve(__dirname,'..','..'),'assets/maps');fs.mkdirSync(dir,{recursive:true});
for(const map of maps)fs.writeFileSync(path.join(dir,map[0]+'.svg'),render(map));
const manifest=maps.map(map=>({id:map[0],src:'assets/maps/'+map[0]+'.svg',name:map[1],category:map[2],tag:map[3],grid:20,dim:0.06,doors:map.doors,entry:map.entry,walkable:map.walkable,wallEdges:map.wallEdges,rooms:map[4].map(({name,x,y,w,h})=>({name,x,y,w,h}))}));
const original=JSON.parse(fs.readFileSync(path.join(dir,'extra-maps.json')));
manifest.unshift(original.find(m=>m.id==='town-square'));
for(const m of manifest)m.metersPerCell=original.find(v=>v.id===m.id)?.metersPerCell||1;
fs.writeFileSync(path.join(dir,'extra-maps.json'),JSON.stringify(manifest,null,2));
fs.writeFileSync(path.join(require('node:path').resolve(__dirname,'..','..'),'map-library.js'),'window.EXTRA_MAPS = '+JSON.stringify(manifest,null,2)+';\n');
console.log('Generated '+maps.length+' maps; room connectivity, overlap and bounds validated');

require('./_gen-town-map');
