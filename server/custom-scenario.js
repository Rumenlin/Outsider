const maps=require('../src/narrative/stage-catalog');
function sketch(plan,system,src){
 if(!plan||!['wood','stone','forest','wild'].includes(plan.theme)||typeof plan.cells!=='string'||!/^[.#~+pgr]{216}$/.test(plan.cells)||!/[.pg]/.test(plan.cells))throw Error('手绘地图无效，请重新编辑');
 const terrain=require('../src/narrative/plan-art').terrainFor(plan.cells),doors=[];
 for(let i=0;i<216;i++){
  const t=plan.cells[i],x=i%18,y=Math.floor(i/18),key=x+','+y;

  if(t==='+'){
   if(system!=='dnd'||doors.length>=80)throw Error('手绘地图门数据无效');
   const vertical=plan.cells[i-18]==='#'||plan.cells[i+18]==='#';
   doors.push({id:'sketch_'+i,x,y,material:'wood',state:'closed',orientation:vertical?'vertical':'horizontal',underlay:'wall'});
   terrain[key]='door';
  }
 }
 return {system,src,theme:plan.theme==='wild'?'forest':plan.theme,plainForest:plan.theme==='wild',feetAcross:90,feetDown:60,metersAcross:27,terrain,doors,planArt:true,elements:require('../src/narrative/plan-art').elements(plan.props,system)};
}
function field(value,max){
 if(typeof value!=='string'||!value.trim()||value.length>max)throw Error('请填写剧本标题、开场和每幕地图');
 return value.trim();
}
module.exports=function create(input,system){
 if(!input||!Array.isArray(input.maps)||!input.maps.length||input.maps.length>6)throw Error('请选择 1 至 6 幕地图');
 if(input.acts!=null&&(!Array.isArray(input.acts)||input.acts.length!==input.maps.length))throw Error('请核对每幕地图和描述');
 const scenes=input.maps.map((id,i)=>{
  const m=maps.find(v=>v.id===(id==='sketch'?'blank-workbench':id));
  if(!m)throw Error('地图不存在');
  const act=input.acts?.[i]||{};
  function optional(key,limit){
   const raw=act[key]??'';
   if(typeof raw!=='string'||raw.length>limit)throw Error('第'+(i+1)+'幕的文字格式或长度不正确');
   return raw.trim();
  }
  const name='第'+(i+1)+'幕 · '+(optional('title',40)||(id==='sketch'?'手绘地图':m.name));
  const description=optional('description',320)||name,objective=optional('objective',100);
  const native=/^(native|public)-/.test(m.id);
  if(native&&system!=='dnd')throw Error('请选择当前世界的地图');
  const stage=id==='sketch'?sketch(act.plan,system,m.src):native?structuredClone(require('../assets/adventures/'+m.id+'.scene.json').scene):(system==='dnd'&&require('./short-stages')(m))||{system,src:m.src,elements:[]};
  stage.sceneName=name;
  return {id:'act-'+i,name,src:m.src,description,objective,clue:'由主持人揭示',
   connections:input.maps.map((_,j)=>j).filter(j=>j!==i),
   stage};
 });
 return {id:'custom-'+require('crypto').randomUUID(),system,custom:true,title:field(input.title,60),
 hook:field(input.hook,500),secret:input.notes?field(input.notes,800):'',guidance:'主持人可自由切换各幕。',ending:'由主持人确认结局',scenes,clues:[],items:[],npcs:[]};
};
