const a=require('node:assert/strict'),Depth=require('../src/narrative/stage-depth'),S=require('../server/narrative-scenarios');
a(Depth.order(80)>Depth.order(20));const stage={feetAcross:160,terrain:{'1,1':'wall','1,2':'wall','2,2':'door'}};const before=JSON.stringify(stage),walls=Depth.walls(stage);a.equal(walls.length,1);a.equal(walls[0].y,3*4.6875);a.equal(JSON.stringify(stage),before);
const scenario=require('./fixtures/legacy.cjs').select('public-hour-death','dnd');scenario.current=0;scenario.journal={clues:[],items:[],events:[],minutes:0,status:'open'};const room={narrative:scenario,state:{chars:[],messages:[],map:{combat:{on:false}}},rev:0};a.deepEqual(S.publicView(scenario).mapPins,[]);
function act(b,role='gm'){const out=S.transact(room,{operationId:'map_record_'+Math.random().toString(36).slice(2),revision:room.rev,...b},{uid:'gm',role});room.narrative=out.scenario;room.state=out.state;room.rev++;return out;}
a.throws(()=>act({action:'record',note:'secret',visibility:'gm'},'player'));act({action:'record',note:'棋盘向南移动一格',visibility:'gm'});a(!JSON.stringify(S.publicView(room.narrative)).includes('棋盘向南'));a.equal(room.state.messages.at(-1).secret,true);act({action:'record',note:'巨人同意交换食物',visibility:'public'});a(JSON.stringify(S.publicView(room.narrative)).includes('交换食物'));act({action:'reveal',target:'hour-board'});a.equal(S.publicView(room.narrative).mapPins.length,1);console.log('Depth ordering leaves movement geometry unchanged; GM records and unrevealed pins remain private.');



const fs=require('fs');const source=fs.readFileSync('src/narrative/narrative-stage.js','utf8');a(!source.includes('perspective='));a(!source.includes('mini-base'));console.log('One tactical plane and no miniature pedestal passed.');
