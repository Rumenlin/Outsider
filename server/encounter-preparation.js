'use strict';
const ranks={normal:{name:'普通',multiplier:1,color:'#6b5a3c'},elite:{name:'精英',multiplier:2,color:'#a47732'},boss:{name:'首领',multiplier:3,color:'#9c354f'}};
function preview(room,meta,pool,custom){
 if(!meta || !meta.rooms?.length)return {available:false,prepared:false,placements:[],notice:'此地图缺少房间或区域数据，请手动布置'};
 const prepared=!!room.story?.preparedMaps?.[meta.id],occupied=new Set((room.state.map.tokens||[]).map(t=>t.x+','+t.y)),walkable=new Set(meta.walkable);
 const plot=require('./encounters').scene(room.state.system,meta.id,room.story?.caseTitle);
 if(!plot.slots.length)return {available:false,prepared,rooms:[],templates:[],defaults:[],placements:[],notice:plot.reason};
 const chosen=custom===undefined?plot.slots:custom;
 if(!Array.isArray(chosen)||chosen.some(v=>!Array.isArray(v)||!plot.names.includes(v[2])))throw Error('此怪物不属于当前案卷');
 if(!Array.isArray(chosen)||chosen.length>30)throw Error('遭遇配置格式错误');
 if(new Set(chosen.map(p=>p[0])).size!==chosen.length)throw Error('同一房间不能重复配置');
 const placements=[];
 for(const [roomName,tier,template] of chosen){const area=meta.rooms.find(r=>r.name===roomName);if(!area || !ranks[tier])throw Error('房间或敌人等级无效');const rank=ranks[tier],base=template?pool.find(p=>p.name===template):pool[tier==='boss'?2:tier==='elite'?1:0];if(!base)throw Error('怪物模板无效');const cx=Math.floor(area.x+area.w/2),cy=Math.floor(area.y+area.h/2);const tiles=[];for(let y=area.y;y<area.y+area.h;y++)for(let x=area.x;x<area.x+area.w;x++)if(walkable.has(x+','+y)&&!occupied.has(x+','+y)&&Math.abs(x-meta.entry.x)+Math.abs(y-meta.entry.y)>=3)tiles.push({x,y});tiles.sort((a,b)=>Math.abs(a.x-cx)+Math.abs(a.y-cy)-Math.abs(b.x-cx)-Math.abs(b.y-cy));if(!tiles.length)throw Error('房间没有可用位置：'+roomName);const tile=tiles[0];occupied.add(tile.x+','+tile.y);placements.push({...tile,room:roomName,tier,name:base.name+' · '+rank.name,label:tier==='boss'?'王':tier==='elite'?'精':base.label,color:rank.color,hp:base.hp,templateId:base.id});}
 return {caseTitle:plot.title,available:true,prepared,rooms:meta.rooms.map(r=>r.name),templates:plot.names,defaults:plot.slots.map(([room,tier,template])=>({room,tier,template})),placements,notice:'《'+plot.title+'》'+plot.reason+' 精英/首领是剧情定位，不改变模板生命值；官方来源与自定义模板见怪物能力库；不自动开始战斗'};
}
module.exports={preview};
