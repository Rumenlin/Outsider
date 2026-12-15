const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const S=require('../server/narrative-scenarios'),R=require('../src/narrative/stage-routing'),T=require('../src/narrative/stage-transfer'),Sight=require('../src/narrative/table-sight');
const file=__dirname+'/../server/source-adventures.local.json';
const options={skip:!fs.existsSync(file)};
function fixture(){
 const n=JSON.parse(fs.readFileSync(file,'utf8')).find(s=>s.id==='local-source-map-draft');
 n.current=4;n.journal={status:'open',clues:[],items:[],events:[],minutes:0};
 const chars=Array.from({length:4},(_,i)=>({id:'c'+i,system:'dnd'}));
 const party=chars.map((c,i)=>({id:'pc'+i,kind:'investigator',cid:c.id,modelKey:'hero-fighter-male',visible:true,x:50,y:50}));
 return {n,party,state:{chars,system:'dnd',messages:[],map:{combat:{on:false}}}};
}
test('阁楼暗门与两端楼梯按任一已确认线索出现，旧快照同样生效',options,()=>{
 const {n}=fixture(),before=S.stageFor(n,3);
 const door=s=>s.doors.find(d=>d.sourceId==='death-house-attic_secret-dungeon');
 a.equal(door(before).exists,false);
 a.equal(before.terrain['1,4'],'void');
 a.equal(S.stageFor(n,4).terrain['11,4'],'void');
 n.stageSnapshots={[S.sceneKey(n,3)]:before};
 for(const id of ['source-letter-found','source-dollhouse-door-found']){
  n.journal.clues=[{id}];
  const s=S.stageFor(n,3);
  a.ok(door(s).revealed&&door(s).exists);a.equal(door(s).state,'closed');
  a.ok(R.geometry(s).walkable.includes('1,4'));
  a.ok(R.geometry(S.stageFor(n,4)).walkable.includes('11,4'));
  a.ok(s.elements.some(e=>e.sourceId==='death-house-attic_spiral-stair'&&e.visible));
 }
});
test('六层十二个方向四人落地不重叠，六扇暗门关闭时挡视线',options,()=>{
 const {n,party,state}=fixture();n.journal.clues=[{id:'source-letter-found'}];
 let count=0,secrets=0;
 for(const [i,c] of n.scenes.entries()){
  const current=S.stageFor(n,i);
  for(const d of current.doors.filter(d=>d.secret)){
   const p={x:d.x,y:d.y},q={x:d.x+Number(d.edge==='east')-Number(d.edge==='west'),y:d.y+Number(d.edge==='south')-Number(d.edge==='north')};
   const s={...current,elements:[{...party[0],...R.point(current,p)}]};
   a.equal(Sight.compute(s,'sight').sees(R.point(s,q)),false,d.sourceId);secrets++;
  }
  for(const t of c.transitions){
   const target=S.stageFor(n,t.to);
   if(t.kind==='trapdoor'&&t.to===4)target.doors.find(d=>d.sourceId==='death-house-dungeon_secret-den').state='open';
   const landed=T.land(target,party,state,t.arrival);
   const pcs=landed.elements.filter(e=>e.cid);
   a.equal(new Set(pcs.map(e=>JSON.stringify(R.cell(landed,e)))).size,4);
   for(const pc of pcs)R.route({...landed,elements:[pcs[0]]},pcs[0].id,pc,state);
   count++;
  }
 }
 a.equal(count,12);a.equal(secrets,6);
});
test('活板门在下层确认后四人往返，暗门关闭时不把第四人放到墙外',options,()=>{
 const {n,party,state}=fixture(),room={narrative:n,state,rev:0,stage:S.stageFor(n,4)};
 const gm={role:'gm',uid:'gm'},t=n.scenes[4].transitions.find(t=>t.to===0);
 const door=room.stage.doors.find(d=>d.sourceId==='death-house-dungeon_secret-den');
 door.revealed=true;door.state='open';
 room.stage=T.land(room.stage,party,state,t.origin);
 const req=(id)=>({expectedScene:room.narrative.current,revision:room.rev,sceneEpoch:room.stage.epoch,operationId:'den_hatch_'+id});
 const out=S.transact(room,{...req('reveal'),action:'transitionReveal',target:t.id,confirmed:true},gm);
 room.narrative=out.scenario;room.stage=out.stage||room.stage;room.state=out.state;room.rev++;
 S.changeScene(room,{...req('up'),index:0},gm);
 const saved=room.narrative.stageSnapshots[S.sceneKey(room.narrative,4)];
 const gate=saved.doors.find(d=>d.sourceId===door.sourceId);
 gate.state='closed';
 const rev=room.rev;
 a.throws(()=>S.changeScene(room,{...req('blocked'),index:4},gm),/3 \/ 4 人/);
 a.equal(room.rev,rev);a.equal(room.narrative.current,0);
 gate.state='open';S.changeScene(room,{...req('down'),index:4},gm);
 a.equal(room.stage.elements.filter(e=>e.cid).length,4);
});

