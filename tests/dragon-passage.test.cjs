const test=require('node:test'),assert=require('node:assert/strict'),R=require('../src/narrative/stage-routing');
function scene(age,width,edge=false){
 const s={system:'dnd',feetAcross:75,feetDown:50,terrain:{},doors:[],elements:[],drawings:[]};
 s.elements.push({id:'d',kind:'monster',modelKey:'dnd-'+age+'-red-dragon',...R.point(s,{x:2,y:3})});
 if(edge){
  s.drawings.push({kind:'wall',points:[{x:100*7/15,y:0},{x:100*7/15,y:100}]});
  s.doors.push({x:7,y:3,edge:'west',span:width,state:'open'});
 }else{
  for(let i=0;i<10;i++)s.terrain['7,'+i]='wall';
  for(let i=0;i<width;i++)s.doors.push({x:7,y:3+i,state:'open'});
 }
 return s;
}
const travel=(s,x=10)=>R.route(s,'d',R.point(s,{x,y:3}));
for(const edge of [false,true])test('SRD 5.1 龙穿过'+(edge?'边界门':'墙格门')+'只允许缩小一级并计费',()=>{
 for(const [age,n] of [['young',2],['adult',3]]){
  const normal=travel(scene(age,n,edge));assert.equal(normal.cost,40);
  const s=scene(age,n-1,edge),route=travel(s);
  assert.ok(route.squeezeFeet>0);assert.equal(route.cost,40+route.squeezeFeet);
  assert.throws(()=>travel(s,6),/阻挡/);
  s.doors.forEach(d=>d.state='closed');assert.throws(()=>travel(s),/阻挡/);
 }
 assert.throws(()=>travel(scene('adult',1,edge)),/阻挡/);
});
