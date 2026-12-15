const a=require('node:assert/strict'),M=require('../src/narrative/stage-model');
const src='assets/maps/stage/blank.svg',base={src,system:'dnd',feetAcross:40,feetDown:65,bakedFloor:true,elements:[]};
const prop={module:'table',label:'source chair',x:50,y:50,width:5,height:2,sourceArt:'assets/style/fantasy/source-private/chair.local.png',visible:true};
const scene=M.importScene({...base,elements:[prop]},[{src}],'dnd');a.equal(scene.elements[0].sourceArt,prop.sourceArt);a.equal(scene.elements[0].height,2);a.equal(scene.bakedFloor,true);
for(const art of ['https://example.com/track.png','assets/style/fantasy/source-private/../secret.local.png','data:image/svg+xml;base64,AAA','javascript:alert(1)'])a.throws(()=>M.importScene({...base,elements:[{...prop,sourceArt:art}]},[{src}],'dnd'));
const legacy=M.act(scene,{action:'map',target:'legacy',operationId:'source_legacy_map',revision:0},[{id:'legacy',src}],'gm').stage;a.equal(legacy.feetDown,undefined);a.equal(legacy.bakedFloor,false);
const restored=M.act(scene,{action:'sceneImport',scene:{src,system:'dnd',elements:[]},operationId:'source_legacy_import',revision:0},[{src}],'gm').stage;a.equal(restored.feetDown,undefined);
const hidden=M.importScene({...base,elements:[{...prop,visible:false}]},[{src}],'dnd');a.equal(M.view(hidden,false).elements.length,0);
console.log('Native source props preserve thin dimensions and approved local art; invalid URLs and hidden props are rejected or concealed; legacy imports reset source aspect.');

const standing=M.importScene({...base,elements:[{...prop,artWidth:10,artHeight:12}]},[{src}],'dnd');a.equal(standing.elements[0].width,5);a.equal(standing.elements[0].height,2);a.equal(standing.elements[0].artHeight,12);a.throws(()=>M.importScene({...base,elements:[{...prop,artWidth:1000}]},[{src}],'dnd'));
