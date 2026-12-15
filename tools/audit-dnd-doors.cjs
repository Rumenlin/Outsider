const fs=require('node:fs'),R=require('../src/narrative/stage-routing');
const scripts=require('../server/narrative-scenarios').allCatalog().filter(p=>p.system==='dnd');
const maps=[...scripts,...require('../server/dnd-scene-pack.json')].flatMap(p=>p.scenes);
const sizes=['medium','large','huge','gargantuan'];
// Require a straight crossing of this opening, not a detour via a different room.
function probe(stage,door,n){
 const horizontal=door.edge?['north','south'].includes(door.edge):door.orientation==='horizontal';
 const edge=!!door.edge,span=door.span||1;

 const axis=(horizontal?door.y:door.x)+Number(['south','east'].includes(door.edge));
 const along=horizontal?door.x:door.y;
 const g0=R.grid(stage);
 if(edge&&Array.from({length:span},(_,i)=>along+i).every(a=>{
  const outside=b=>b<0||b>=(horizontal?g0.rows:g0.cols)||stage.terrain?.[horizontal?a+','+b:b+','+a]==='void';
  return outside(axis-1)||outside(axis);
 }))return '边界';
 if(n>span+1)return '过窄';
 const s={...stage,system:'dnd',doors:stage.doors.map(d=>d===door?{...d,state:'open'}:d)};
 for(let shift=0;shift<=Math.max(0,span-n);shift++){
  const pos=i=>horizontal?{x:along+shift,y:i}:{x:i,y:along+shift};
  const from=pos(axis-n),to=pos(axis+Number(!edge));
  const g=R.grid(s);
  if(from.x<0||from.y<0||to.x+n>g.cols||to.y+n>g.rows)continue;
  s.elements=[...(stage.elements||[]).filter(e=>e.structuralRoom),{id:'probe',kind:'monster',modelKey:'custom',size:sizes[n-1],...R.point(s,from)}];
  try{
   const r=R.route(s,'probe',R.point(s,to));
   if(r.path.every(p=>{const c=R.cell(s,p);return horizontal?c.x===from.x:c.y===from.y;}))return r.squeezeFeet?'挤身':'正常';
  }catch(e){if(!e.message.includes('阻挡'))throw e;}
 }
 return '复核';
}
function diagnose(stage,d){
 const horizontal=['north','south'].includes(d.edge);
 const axis=(horizontal?d.y:d.x)+Number(['south','east'].includes(d.edge));
 const along=horizontal?d.x:d.y;
 const pos=(i,j)=>horizontal?{x:j,y:i}:{x:i,y:j};
 const available=(side,shift,all)=>{
  const s={...stage,system:'dnd',doors:stage.doors.map(v=>all||v===d?{...v,state:'open'}:v)};
  const loc=pos(axis+(side?0:-2),along+shift);
  const g=R.grid(s);
  if(loc.x<0||loc.y<0||loc.x+2>g.cols||loc.y+2>g.rows)return false;
  const e={id:'probe',kind:'monster',modelKey:'custom',size:'large',...R.point(s,loc)};
  s.elements=[e];
  try{R.route(s,e.id,e);return true;}catch(error){if(!error.message.includes('阻挡'))throw error;return false;}
 };
 const fits=all=>[0,1].map(side=>[0,-1].some(offset=>available(side,offset,all)));
 const now=fits(false),opened=fits(true);
 if(now.every(Boolean))return '需错位或转向';
 if(opened.every(Boolean))return '受邻门限制';
 if(!opened.some(Boolean))return '两侧均无完整站位';
 return (horizontal?(opened[0]?'南':'北'):(opened[0]?'东':'西'))+'侧无完整站位';
}
const doors=[],actors=[];
for(const {id,stage,encounters=[]} of maps){
 for(const door of stage.doors||[])if(door.exists!==false){
  doors.push({id,door:door.id,x:door.x,y:door.y,...Object.fromEntries(sizes.map((size,i)=>[size,probe(stage,door,i+1)]))});
 }
 for(const row of doors.filter(r=>r.id===id&&r.large==="复核")){const door=stage.doors.find(d=>d.id===row.door);if(door?.edge)row.reason=diagnose(stage,door);}
 for(const encounter of encounters){
  const elements=encounter.actors.map(a=>({...a,...a.at,id:a.instance}));
  const s={...structuredClone(stage),system:'dnd',elements:[...(stage.elements||[]),...elements]};
  require('../server/source-geometry').apply(s,encounter.geometryChanges);
  for(const e of elements){
   let status='正常';
   try{R.route(s,e.id,e);}catch(error){status=error.message;}
   actors.push({id,instance:e.id,size:R.movementN(s,e),status});
  }
 }
}
const report={maps:maps.length,doors,actors};
fs.mkdirSync('work',{recursive:true});
fs.writeFileSync('work/dnd-door-audit.json',JSON.stringify(report,null,2));
console.log(maps.length,doors.length,actors.length,actors.filter(a=>a.status!=='正常'));
for(const size of sizes)console.log(size,doors.reduce((v,d)=>{v[d[size]]=(v[d[size]]||0)+1;return v},{}));
console.log(doors.filter(d=>d.medium==='复核').map(d=>d.door));

const lines=['# D&D 地图门洞与遭遇核查','','按 5 尺格检查 '+maps.length+' 张地图、'+doors.length+' 扇门和 '+actors.length+' 个预设出场位置。仅在副本中开门，保留原图和剧本触发条件。','','正常与挤身均要求门两侧有完整站位，逐门用正式寻路验证直穿。过窄表示门宽不足，复核表示未找到直穿路线，可能受转角、邻门或空间所限。边界表示门外没有可站立的地图格。未判断净高、飞行或破墙。','','| 地图 | 门（格坐标） | 中型 | 大型 | 巨型 | 超巨型 |','|---|---|---|---|---|---|',...doors.map(d=>'| '+[d.id,d.door+' ('+d.x+', '+d.y+')',...sizes.map(k=>d[k])].join(' | ')+' |'),'','## 预设遭遇','','先应用事件改变的地形，再验证同一遭遇中的棋子占地。未预设的怪物由主持人布置。','','| 地图 | 实例 | 占地边长（格） | 落点 |','|---|---|---|---|',...actors.map(d=>'| '+[d.id,d.instance,d.size,d.status].join(' | ')+' |')];
lines.push('','## 大型生物无法直穿的边界门','','按地图上北下南检查门槛两侧紧邻的 2×2 格。错位表示两侧有落点，但不能确定转身路线。这里只诊断，不自动开门或改动原图。','',...doors.filter(d=>d.reason).map(d=>'- '+d.door+' — '+d.reason));
fs.writeFileSync('work/dnd-door-audit.md',lines.join('\n')+'\n');
