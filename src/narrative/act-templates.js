(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./plan-art'));
 else root.ActTemplates=factory(root.PlanArt);
})(typeof window==='undefined'?globalThis:window,Art=>{
'use strict';
const names={forest:'林间岔路',camp:'溪边营地',inn:'旅人酒馆',crypt:'地下墓室',study:'私人书房',store:'码头仓库'};
function options(system){
 return (system==='dnd'?['forest','camp','inn','crypt']:['inn','study','store']).map(id=>[id,names[id]]);
}
function build(id,system){
 if(!options(system).some(([key])=>key===id))throw Error('模板与世界不匹配');
 const {cols,rows}=Art,props=[],counts={};
 let cells='.'.repeat(cols*rows);
 function stroke(mark,...points){
  for(let i=1;i<points.length;i++)cells=Art.brush(cells,points[i-1],points[i],mark);
 }
 function room(x,y,right,bottom){
  stroke('#',[x,y],[right,y],[right,bottom],[x,bottom],[x,y]);
 }
 function door(x,y){
  const k=y*cols+x;
  cells=cells.slice(0,k)+(system==='dnd'?'+':'.')+cells.slice(k+1);
 }
 function put(name,...points){
  const key=name.startsWith('tower-')?name:'kit-'+name;
  const m=Art.library(system).find(v=>v.id===key);
  for(const [x,y,rotation=0] of points){
   const variant=(counts[key]||0)%3;counts[key]=(counts[key]||0)+1;
   props.push({id:key,x,y,rotation,...(m.variants?{variant}:{})});
  }
 }
 const theme=['forest','camp'].includes(id)?'wild':id==='crypt'||id==='store'?'stone':'wood';
 if(id==='forest'){
  stroke('p',[0,8],[4,8],[7,6],[10,6],[13,4],[17,4]);
  stroke('p',[8,6],[8,4],[6,1],[6,0]);
  stroke('r',[0,0],[3,0],[3,1],[4,1]);
  stroke('r',[13,11],[14,10],[17,10],[17,11]);
  put('pine-tree',[1.5,3],[3,3.5],[4.5,5],[2,6],[10,1.5],[12,2.5],[14,1.5],[16.5,2],
   [4,10],[6,10.5],[8,9],[10,10],[11,8],[15,7],[16.5,8]);
  put('boulder',[6,5],[12,7],[1,10.5],[15,9]);
  put('wood-crates',[10,4.5]);
 }else if(id==='camp'){
  stroke('~',[0,8],[4,9],[7,10],[10,10],[13,9],[17,9]);
  stroke('~',[0,9],[4,10],[7,11],[10,11],[13,10],[17,10]);
  stroke('p',[0,5],[4,5],[8,6],[11,5],[14,5],[17,4]);
  put('pine-tree',[1.5,2],[3,3],[4.5,1.5],[12,1.5],[14,2.5],[16,1.5],[15,7.5],[16.5,7]);
  put('tent',[6,3.5],[9,2.5],[11.5,3.5]);
  put('campfire',[8.5,5.5]);put('bedroll',[7,7.5],[10,7.5]);
  put('wood-crates',[4.5,4]);put('barrels',[12.5,5]);
  put('boulder',[2,8],[5.5,9],[13,9]);
 }else if(id==='inn'){
  room(0,0,17,11);stroke('#',[12,0],[12,11]);stroke('#',[12,6],[17,6]);
  door(6,11);door(12,4);door(12,8);
  put('tower-window',[2,2],[10,2],[15,2]);put('tower-banner',[6.5,2]);
  put('tower-torch',[4,2],[8.5,2],[11.4,8]);
  put('tower-carpet',[6.5,5.5]);put('round-table',[3,4.5],[10,4.5],[3,8.5],[15,4]);
  put('stairs',[10,9.5]);put('barrels',[2,2.8]);
  put('barrels',[14,7.8],[15.8,7.8],[14,9.8]);put('wood-crates',[15.8,9.8]);
 }else if(id==='crypt'){
  room(0,0,17,11);stroke('#',[6,0],[6,11]);stroke('#',[0,5],[6,5]);stroke('#',[12,0],[12,4],[17,4]);
  door(3,11);door(3,5);door(6,8);door(6,3);door(14,4);
  put('stairs',[3.5,8.5]);put('stone-pillar',[8,3],[11,3],[8,9],[11,9]);
  put('tower-carpet',[14.5,7.5,90]);put('altar',[14.5,6]);
  put('brazier',[12.5,6],[16.5,6]);put('chest',[15,2.5]);
  put('statue',[2,2.5],[4.5,2.5]);put('tower-torch',[5.5,7],[7.5,5.5],[10.5,5.5]);
 }else if(id==='study'){
  room(0,0,17,11);stroke('#',[11,0],[11,11]);door(5,11);door(11,6);
  put('bookshelf',[2,2],[4,2],[8,2],[13,2],[15,2]);put('tower-window',[6,2]);
  put('tower-carpet',[5.5,5.5]);put('writing-desk',[5.5,4.5],[14.5,5]);
  put('armchair',[5.5,6.5],[14.5,7],[2,9]);put('gaslamp',[8,5],[12.5,4],[9,9]);
 }else{
  room(0,0,17,11);stroke('#',[11,0],[11,5],[17,5]);
  door(7,11);door(8,11);door(11,3);
  put('wood-crates',[2,2],[4,2],[2,4],[9,2],[9,4],[2,8],[4,8],[12,8],[14,8]);
  put('barrels',[3,6],[15,6.5],[16,9.5]);put('writing-desk',[14,2.5]);
  put('gaslamp',[6,2],[12.5,2],[10,8]);put('armchair',[14,4]);
 }
 return {cells,theme,props};
}
return {options,build};
});
