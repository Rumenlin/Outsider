// Static terrain only. The desktop owns doors, actors, fog and hit testing.
window.DesktopPixels = (() => {
  const cache = new Map();
  const graves = [[5,4,"grave0"],[9,4,"grave0"],[11,4,"grave0"],[13,4,"grave0"],[15,4,"grave0"],[5,6,"grave0"],[7,6,"grave0"],[11,6,"grave0"],[13,6,"grave1"],[15,6,"grave0"],[5,8,"grave1"],[7,8,"grave0"],[11,8,"grave0"],[13,8,"grave0"],[15,8,"grave0"],[20,4,"grave0"],[22,4,"grave0"],[24,4,"grave0"],[26,4,"grave1"],[28,4,"grave0"],[30,4,"grave0"],[22,6,"grave0"],[24,6,"grave0"],[26,6,"grave0"],[28,6,"grave1"],[30,6,"grave0"],[22,8,"grave1"],[24,8,"grave0"],[28,8,"grave0"],[30,8,"grave0"],[5,11,"grave0"],[7,11,"grave0"],[11,11,"grave0"],[13,11,"grave0"],[15,11,"grave0"],[5,13,"grave0"],[9,13,"grave0"],[13,13,"grave0"],[15,13,"grave0"],[5,15,"grave1"],[7,15,"grave0"],[9,15,"grave0"],[13,15,"grave0"],[15,15,"grave0"],[5,17,"grave0"],[7,17,"grave0"],[13,17,"grave1"],[15,17,"grave0"],[5,19,"grave0"],[7,19,"grave0"],[9,19,"grave1"],[13,19,"grave1"],[15,19,"grave0"],[20,11,"grave2"],[22,11,"grave2"],[26,11,"grave1"],[28,11,"grave0"],[20,13,"grave1"],[24,13,"grave1"],[20,15,"grave0"],[26,17,"grave2"],[28,17,"grave2"],[30,17,"grave2"],[26,19,"grave2"],[28,19,"grave2"],[30,19,"grave1"],[5,22,"grave0"],[7,22,"grave0"],[9,22,"grave0"],[11,22,"grave0"],[13,22,"grave0"],[15,22,"grave0"],[5,24,"grave0"],[9,24,"grave1"],[11,24,"grave0"],[13,24,"grave1"],[15,24,"grave0"],[9,26,"grave0"],[11,26,"grave0"],[9,28,"grave0"],[11,28,"grave1"],[20,22,"grave0"],[24,22,"grave0"],[20,24,"grave0"],[24,24,"grave0"],[20,26,"grave0"],[22,26,"grave0"],[24,26,"grave0"],[20,28,"grave0"],[22,28,"grave0"]];
  function draw(m) {
    if(cache.has(m)) return cache.get(m);
    const c=document.createElement('canvas'), T=32;
    c.width=c.height=m.grid*T;
    const g=c.getContext('2d');
    g.imageSmoothingEnabled=false;
    const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
    function label(name,x,y,width){
      g.font='bold 12px Microsoft YaHei, sans-serif';
      g.textAlign='center';
      const w=Math.min(width,g.measureText(name).width);
      rect(x-w/2-4,y-12,w+8,17,'#160f0bd9');
      g.fillStyle='#ffe4ac';
      g.fillText(name,x,y+1,width);
    }
    function prop(type,x,y,w=1,h=1){
      const s=PXRender.propSprite({type,x,y,w,h,state:{}});
      if(s)g.drawImage(s.canvas,x*T,y*T,w*T,h*T);
    }
    const town=m.id==='town-square', cemetery=m.id==='essex-burying', marsh=m.id==='salt-marsh';
    const cells=new Set(m.walkable), rooms=m.rooms||[], fixtures=m.fixtures||[];
    const inside=(r,x,y)=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h;
    const rock=/mine|fault|crypt/.test(m.id), sewer=/sewer|tide/.test(m.id);
    const base=rock?'cave':sewer?'flag':/lab|clinic|prison|mausoleum|sanatorium|castle|station|chapel/.test(m.id)?'stone':'wood';
    for(let y=0;y<m.grid;y++)for(let x=0;x<m.grid;x++){
      const open=cells.has(x+','+y), v=(x*37+y*61+x*y*3)&15;
      const room=rooms.find(r=>inside(r,x,y));
      let mat=room||open?base:'ash', dark=false;
      if(town){
        const street=[6,12,18].includes(x)||[8,14].includes(y)||(x===7&&y<9);
        const path=m.buildings.some(b=>b.gate.x===x && y>=Math.min(b.gate.y, b.gate.y<10?8:14)&&y<=Math.max(b.gate.y,b.gate.y<10?8:14));
        mat=x===19?'water':street?'cobble':path||!open?'gravel':v<3?'moss':'grass';
      }else if(cemetery||marsh){
        mat=!open?(marsh?'water':'moss'):room?(marsh?'mud':'grass'):'gravel';
      }else if(!open&&!room&&!fixtures.some(f=>inside(f,x,y))){
        mat=sewer?'waterdeep':rock?'stone':'ash';dark=!sewer;
      }else if(room&&/浴|卫生|厨房|盥洗/.test(room.name)) mat='flag';
      g.drawImage(PXTiles.groundTile(mat,v),x*T,y*T,T,T);
      if(dark)rect(x*T,y*T,T,T,'#0c0b10ae');
      if(town&&mat==='grass'&&(v===6||v===10)&&!m.portals.some(a=>a.x===x&&a.y===y))prop('treeS',x,y);
    }
    for(const b of m.buildings||[]){
      const x=Math.round(b.x*T),y=Math.round(b.y*T),w=Math.round(b.w*T),h=Math.round(b.h*T),rh=Math.round(h*.62);
      rect(x+2,y+3,w,h,'#100c0990');
      rect(x,y,w,h,'#714731');
      for(let j=rh;j<h;j+=4)rect(x,y+j,w,1,'#513421');
      for(let i=5;i<w-7;i+=14){
        rect(x+i,y+rh+2,8,10,'#251f1b');
        rect(x+i+1,y+rh+3,6,7,'#d6b071');
        rect(x+i+4,y+rh+3,1,7,'#4c3727');
      }
      rect(x+w/2-5,y+rh,10,h-rh,'#241b15');
      g.fillStyle=g.createPattern(PXTiles.roofTile(x%2?'slate':'shingle',x%8),'repeat');
      g.fillRect(x-2,y,w+4,rh);
      rect(x-2,y,w+4,2,'#9e8060');
      rect(x-2,y+rh,w+4,3,'#1b1410');
      label(b.name,x+w/2,y+rh/2+4,Math.max(50,w));
    }
    if(cemetery)for(const [x,y,t] of graves)prop(t,x,y);
    for(const f of fixtures)prop(/床/.test(f.kind)?(f.w>1?'bedD':'bedS'):PXMapAdapter.propType(f.kind),f.x,f.y,f.w,f.h);
    for(const edge of m.wallEdges||[]){
      const [dir,a,b]=edge.split(':'), h=dir==='h', x=(h?b:a)*T,y=(h?a:b)*T;
      rect(x-4,y-4,h?T+8:8,h?10:T+8,'#1a1411');
      rect(x-3,y-3,h?T+5:6,h?6:T+5,'#705542');
      rect(x-3,y-3,h?T+5:1,h?1:T+5,'#ba9670');
    }
    if(!town)for(const r of rooms){
      if(r.w>=3&&r.h>=2)label(r.name,(r.x+r.w/2)*T,r.y*T+20,r.w*T-16);
    }
    if(cache.size>=4)cache.delete(cache.keys().next().value);
    cache.set(m,c);
    return c;
  }
  return {draw};
})();
