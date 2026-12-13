'use strict';
// 在网格内布置可见实体，给每个门洞和物件预留通路。
module.exports=function dress(m){
 if(['grand-theatre','cape-light'].includes(m.id))return '';
 const reserve=new Set([...m.portals,...m.objects,m.entry].map(t=>t.x+','+t.y));
 for(const door of m.doors){
  const [d,i,j]=door.edge.split(':'),x=+(d==='h'?j:i),y=+(d==='h'?i:j);
  reserve.add(x+','+y);reserve.add((x-(d==='v'))+','+(y-(d==='h')));
 }
 const tiles=new Set(m.walkable);m.fixtures=[];
 let art='';
 for(const r of m.rooms){
  const kind=/客房|卧室|病房|宿舍|主卧|客卧|诊室|隔离/.test(r.name)?'床铺':/档案|书库|书房|珍本|药房|检索|阅览|证物/.test(r.name)?'陈列架':/库|装卸|储藏|储物|行李|矿室|物资|维修|杂物/.test(r.name)?'货箱':/会客|休息|大厅|候车|门厅|餐厅|前厅|宴会|茶室|办公室|控制|实验|接待|询问|值班|守卫厅|审讯/.test(r.name)?'桌案':null;
  if(!kind||r.h<4||r.w<4)continue;
  const horizontal=kind==='桌案'||kind==='陈列架';
  const w=horizontal?2:1,h=horizontal?1:2;
  const spots=[[r.x,r.y],[r.x+r.w-w,r.y],[r.x,r.y+r.h-h],[r.x+r.w-w,r.y+r.h-h]];
  if(r.w>=7&&r.h>=6)spots.push([r.x+2,r.y+2],[r.x+r.w-3,r.y+2]);
  let placed=0;
  for(const [x,y] of spots){
   if(placed>=Math.min(5,Math.ceil(r.w*r.h/16)))break;
   const pair=[x+','+y,(x+w-1)+','+(y+h-1)];
   if(pair.some(k=>reserve.has(k)||!tiles.has(k)))continue;
   const next=new Set(tiles);pair.forEach(k=>next.delete(k));
   const inside=(a,b)=>a>=r.x&&b>=r.y&&a<r.x+r.w&&b<r.y+r.h&&next.has(a+','+b);
   const list=[];for(let a=r.x;a<r.x+r.w;a++)for(let b=r.y;b<r.y+r.h;b++)if(inside(a,b))list.push([a,b]);
   const queue=[list[0]],seen=new Set([list[0].join(',')]);
   for(const [a,b] of queue)for(const [u,v] of [[a-1,b],[a+1,b],[a,b-1],[a,b+1]])if(inside(u,v)&&!seen.has(u+','+v)){seen.add(u+','+v);queue.push([u,v])}
   if(seen.size!==list.length)continue;
   pair.forEach(k=>tiles.delete(k));placed++;m.fixtures.push({x,y,w,h,kind});
   const detail=kind==='床铺'?'<rect x="8" y="7" width="34" height="86" rx="5" fill="#728d8f"/><rect x="10" y="10" width="30" height="19" rx="5" fill="#c4c4a6"/><path d="M8 36h34v52H8Z" fill="#435d67"/><path d="M8 41H42M8 80H42" stroke="#99b3af"/>':kind==='陈列架'?Array.from({length:11},(_,i)=>`<rect x="${8+8*i}" y="${9+i%3}" width="6" height="28" fill="${['#7d5941','#738784','#aa904f','#87574d'][i%4]}"/>`).join(''):kind==='桌案'?'<path d="M9 10H91V40H9Z" fill="#745443"/><path d="M18 15l22 3-2 16-21-3Z" fill="#c5b38f"/><circle cx="75" cy="22" r="8" fill="#213c3e" stroke="#cda96d"/>':'<path d="M7 8H43V45H7ZM7 53H43V92H7Z" fill="#775437" stroke="#b58a5e"/><path d="M7 8L43 45M7 53L43 92M43 8L7 45M43 53L7 92" stroke="#b68c61" stroke-width="4"/>';
   art+=`<g transform="translate(${x*50} ${y*50})"><rect x="4" y="5" rx="4" width="${50*w-8}" height="${50*h-9}" fill="#1a2526" stroke="#927755" stroke-width="2"/>${detail}</g>`;
  }
 }
 m.walkable=[...tiles];return art;
};
