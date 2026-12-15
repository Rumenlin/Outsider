const test=require('node:test'),assert=require('node:assert/strict'),camera=require('../src/narrative/stage-camera'),depth=require('../src/narrative/stage-depth');
test('棋盘镜头缩放、平移后，指针仍落在原格',()=>{
 const rect={left:189,top:356,width:533,height:355};
 for(const z of [1,1.25,2,3]){
  const offset=camera.zoomAt({x:0,y:0},1,z,30,65);
  const board={dataset:{cameraZoom:z,cameraX:offset.x,cameraY:offset.y},getBoundingClientRect:()=>rect};
  for(const [x,y] of [[30,65],[42,55],[35,60]]){
   const px=50+(x-50)*z+offset.x,py=50+(y-50)*z+offset.y;
   const p=depth.point(board,{clientX:rect.left+px*rect.width/100,clientY:rect.top+py*rect.height/100});
   assert(Math.abs(p.x-x)<1e-8&&Math.abs(p.y-y)<1e-8);
  }
 }
 assert.deepEqual(camera.clamp({x:500,y:-500},3),{x:100,y:-100});
});
