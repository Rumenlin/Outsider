'use strict';
const {randomUUID}=require('crypto'),fs=require('fs'),maps=require('../assets/maps/extra-maps.json');
const endpoint='https://kedaya.ai/v1beta/models';
let busy=false;
function build(m,rows){
 if(!Array.isArray(rows)||rows.length!==4)throw Error('需要四个机关');
 const used=new Set([...(m.objects||[]),...m.portals].map(o=>o.x+','+o.y));
 const reserved=new Set(),id=randomUUID(),names=new Set((m.objects||[]).map(o=>o.name)),objects=[];
 for(const row of rows){
  const {name,verb,hint,result}=row;
  if(![name,verb,hint,result].every(v=>typeof v==='string'&&v.trim()&&v.length<=180&&!/[|<>]/.test(v))||names.has(name))throw Error('机关内容无效');
  names.add(name);
  const rooms=m.rooms.map((r,i)=>({r,i})).sort((a,b)=>Number(reserved.has(a.i))-Number(reserved.has(b.i))||Number(b.r.name===row.room)-Number(a.r.name===row.room));
  let pos;
  for(const {r,i} of rooms){
   const tiles=m.walkable.filter(k=>!used.has(k)).map(k=>k.split(',').map(Number)).filter(([x,y])=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h);
   const score=([x,y])=>Math.min(6,...[...used].map(k=>{const [a,b]=k.split(',').map(Number);return Math.abs(x-a)+Math.abs(y-b)}))+(x>r.x&&x<r.x+r.w-1&&y>r.y&&y<r.y+r.h-1?2:0);
   if(tiles.length){pos=tiles.sort((a,b)=>score(b)-score(a))[0];reserved.add(i);break;}
  }
  if(!pos)throw Error('没有可用位置');
  used.add(pos.join(','));objects.push({x:pos[0],y:pos[1],name,verb,hint,result,requires:objects.at(-1)?.name||'',chain:id,index:objects.length});
 }
 return {id,objects};
}
module.exports=async function(req,res,commit){
 const reply=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json;charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))};
 try{
  const c=JSON.parse(fs.readFileSync(__dirname+'/kedaya-config.local.json','utf8'));
  const headers={'x-goog-api-key':c.apiKey,'Content-Type':'application/json'};
  if(req.method==='GET'){
   const r=await fetch(endpoint,{headers,redirect:'error',signal:AbortSignal.timeout(12000)});
   const available=r.ok&&(await r.json()).models.some(v=>v.name==='models/'+c.model);
   return reply(200,{available,message:available?'Kedaya · '+c.model+' · 生成机关数据，保留当前建筑结构':'Gemini 模型不可用'});
  }
  let raw='';for await(const s of req){raw+=s;if(raw.length>12000)return reply(400,{error:'输入过长'})}
  const {src,prompt}=JSON.parse(raw),m=maps.find(v=>v.src===src);
  if(!m||!prompt?.trim())return reply(400,{error:'请选择暮港系列地图并输入主题'});
  if(busy)return reply(429,{error:'已有生成任务'});
  busy=true;
  try{
   const text='为桌面跑团地图「'+m.name+'」设计原创四步环境谜题，主题：'+prompt.slice(0,1200)+'。严格返回JSON数组，恰好四项，每项字段 room,name,verb,hint,result。room从 '+m.rooms.map(r=>r.name).join('、')+' 中选，尽量不同。name是不同的实体物品名，最多8字，verb为操作。hint是表面观察。result是操作后实际发现，必须指向下一物件的确切名称和房间，不得编造排数、坐标或楼层，第四步揭晓秘密并打开通往起点的暗道。每字段简体中文不超过45字。不要改变角色数值。';
   const r=await fetch(endpoint+'/'+encodeURIComponent(c.model)+':generateContent',{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(90000),body:JSON.stringify({contents:[{parts:[{text}]}],generationConfig:{responseMimeType:'application/json',maxOutputTokens:4096}})});
   if(!r.ok)return reply(502,{error:'Gemini HTTP '+r.status});
   const data=await r.json(),json=data.candidates[0].content.parts.filter(p=>!p.thought).map(p=>p.text).join('');
   const plan=build(m,JSON.parse(json.replace(/^```json\s*|\s*```$/g,'')));
   commit(m,plan);reply(200,{plan,src});
  }finally{busy=false}
 }catch(e){reply(502,{error:'生成或校验未通过，原地图保持不变。'})}
};
