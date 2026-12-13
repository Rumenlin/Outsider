const fs=require('fs');
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const label=(x,y,s,z=19)=>`<text x="${x}" y="${y}" font-family="Microsoft YaHei" font-size="${z}" text-anchor="middle" fill="#f7dfb4" stroke="#12252b" stroke-width="5" paint-order="stroke">${s}</text>`;
const symbols={
 piano:'<path fill="#34262a" d="M-21-17Q20-28 20-8V17H-21Z"/><path stroke="ivory" stroke-width="10" d="M-18 10H17"/><path stroke="#18171c" stroke-width="7" stroke-dasharray="2 2" d="M-17 8H16"/>',
 gram:'<rect x="-17" y="-14" width="34" height="31" fill="#774e35"/><circle r="12" fill="#18212a"/><path d="M8 6L-16-12Q0-32 16-14Z" fill="#cd9652"/>',
 case:'<rect x="-20" y="-13" width="40" height="29" rx="5" fill="#814a34"/><path d="M-12-13V16M12-13V16M-6-14V-18H6V-14"/>',
 book:'<path fill="#d8be86" d="M0-12Q-9-18-21-13V14Q-10 9 0 15Q10 9 21 14V-13Q10-18 0-12"/><path stroke="#765432" d="M0-12V14M-16-6H-5M-16 0H-5M5-6H16M5 0H15"/>',
 clock:'<circle r="19" fill="#725239"/><circle r="15" fill="#f0deb0"/><path stroke="#2f3536" d="M0-12V0L8 5"/>',
 bell:'<path fill="#cb9948" d="M-19 11Q-13 6-13-5A13 13 0 0 1 13-5Q13 6 19 11Z"/><circle cy="15" r="4" fill="#efca76"/>',
 reel:'<rect x="-20" width="36" height="18" fill="#596267"/><circle cx="-10" cy="-9" r="10" fill="#283032"/><circle cx="11" cy="-9" r="10" fill="#283032"/><path d="M14 8L22 2V15Z" fill="#eec37b"/>',
 wheel:'<circle r="18" fill="#765434"/><circle r="13" fill="#26444a"/><path d="M-20 0H20M0-20V20M-14-14L14 14M-14 14L14-14"/>',
 lens:'<circle r="20" fill="#377d87"/><circle r="14" fill="#69adb2"/><circle r="8" fill="#fff1ba"/>',
 flask:'<path d="M-5-19H5V-6L17 14Q17 18 13 18H-13Q-17 18-17 14L-5-6Z" fill="#396268"/><path d="M-12 13L-6 3H6L12 13Z" fill="#91caba"/>'
};
module.exports=(m,file)=>{
 let svg=fs.readFileSync(file,'utf8').replace(/<!--props-->[\s\S]*?<!--endprops-->/,'');
 svg=svg.replace(/<!--fittings-->[\s\S]*?<!--endfittings-->/,'');
 for(const r of m.fixtures||[])for(let x=r.x;x<r.x+r.w;x++)for(let y=r.y;y<r.y+r.h;y++)if(!m.walkable.includes(x+','+y))m.walkable.push(x+','+y);
 let art='';m.objects=[];
 function add(x,y,type,name,verb,hint,result,requires=''){
  m.objects.push({x,y,name,verb,hint,result,requires});
  art+=`<g transform="translate(${x*50+25} ${y*50+25})" stroke="#e6be7b" stroke-width="2"><circle r="24" fill="#101f25" stroke-dasharray="3 4"/>${symbols[type]}</g>`;
 }
 if(m.id==='cape-light'){
  m.entry={x:10,y:17};m.rooms=[{name:'环形灯室',x:1,y:1,w:18,h:17}];
  m.walkable=m.walkable.filter(k=>{const [x,y]=k.split(',').map(Number);return Math.hypot(x-9.5,y-9)<8.48});
  m.wallEdges=[];const free=new Set(m.walkable);
  for(const s of free){const [x,y]=s.split(',').map(Number);for(const [a,b] of [[0,1],[0,-1],[1,0],[-1,0]])if(!free.has((x+a)+','+(y+b))&&!(x===10&&y===17&&b===1))m.wallEdges.push(a?'v:'+Math.max(x,x+a)+':'+y:'h:'+Math.max(y,y+b)+':'+x);}
  svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000"><defs><radialGradient id="sea"><stop stop-color="#446b6c"/><stop offset="1" stop-color="#091d29"/></radialGradient></defs><rect width="1000" height="1000" fill="url(#sea)"/>${repeat(32,i=>`<path d="M0 ${i*31}q20 -12 40 0t40 0${'t40 0'.repeat(24)}" stroke="#59828a" opacity=".22" fill="none"/>`)}<circle cx="500" cy="475" r="424" fill="#23393f" stroke="#91ada8" stroke-width="12"/>${repeat(48,i=>`<path transform="rotate(${i*7.5} 500 475)" d="M500 57V${i%4?83:101}" stroke="#bba882" stroke-width="3"/>`)}<circle cx="500" cy="475" r="300" fill="#1a3239" stroke="#917d5c" stroke-dasharray="14 5" stroke-width="5"/><path d="M500 475L680 100L880 300Z" fill="#ffdf90" opacity=".14"/>${repeat(5,i=>`<circle cx="525" cy="475" r="${46+i*20}" stroke="#80c1b7" stroke-width="4" opacity=".55" fill="none"/>`)}${repeat(18,i=>`<path transform="rotate(${i*7} 500 475)" d="M500 743v101" stroke="#849a96" stroke-width="7"/>`)}<path d="M502 901h46" stroke="#172831" stroke-width="23"/>${label(500,135,'北  ·  外海')}${label(525,643,'菲涅耳透镜')}${label(237,380,'值守台')}${label(775,680,'雾钟')}${label(500,966,'雾角灯塔   /   环形灯室',26)}</svg>`;
  add(4,6,'book','航海日志','展开折页','纸页边缘有一圈铜绿。','夹页画着两道长光和一记钟声，旁注「先照北礁」。');
  add(10,9,'lens','菲涅耳透镜','转向北礁','透镜架上有一排方向刻度。','光束停在北礁。一只小艇正缓慢打转，艇上没有人。','航海日志');
  add(15,12,'bell','黄铜雾钟','敲响一次','钟舌上系着一段褪色的蓝绳。','钟声消失后，北礁传来一声回应。值班日志最后一页的船名是「星幕号」。','菲涅耳透镜');
 }else if(m.id==='grand-theatre'){
  m.defaultPlan=require('../../theatre-puzzle.json');
  art+='<path d="M253 53H747V290H253Z" fill="#6d392e" opacity=".35"/><path d="M477 310H523V562H477Z" fill="#713c40"/>';
  art+=repeat(10,i=>`<path d="M${255+i*49} 53v30q24 48 48 0V53" fill="#8c3943" stroke="#d89e68" stroke-width="3"/>`);
  art+=repeat(5,i=>repeat(8,j=>`<g transform="translate(${287+j*50+(j>3?55:0)} ${325+i*48})"><rect width="32" height="27" fill="#793d47" stroke="#c08970" rx="6"/><path d="M0 22h32" stroke="#ce8d72" stroke-width="4"/></g>`));
  add(16,15,'case','铜扣票匣','翻开票根','锁扣已松脱，里面有一卷小胶片。','取出编号「末场」的胶片，纸套背面写着「先升幕，再放映」。');
  art+=`<g stroke="#ad8966" fill="#472e31" stroke-width="3"><rect x="66" y="703" width="145" height="30" rx="6"/><rect x="349" y="680" width="36" height="107" rx="8"/><rect x="615" y="680" width="36" height="107" rx="8"/><rect x="338" y="805" width="62" height="28" rx="6"/><rect x="599" y="805" width="62" height="28" rx="6"/></g>`;
  add(6,3,'wheel','舞台绞盘','升起幕布','手柄旁钉着黄铜铭牌。','幕布卷起，露出一面缝着银线的旧银幕。');
  add(3,15,'reel','手摇放映机','放映末场胶片','片槽空着，机头朝向舞台。','银幕上出现今晚的观众席。最后一排坐着一名提着灯塔值班箱的人。','铜扣票匣|舞台绞盘');
  add(12,3,'piano','走音钢琴','掀开琴盖','琴键上有一层薄灰。','琴盖内侧贴着一张星幕号首航纪念演出的节目单。');
 }else{
  for(const r of m.rooms){
   if(r.w<4||r.h<4||/楼梯|走廊|通道|长廊|回廊/.test(r.name))continue;
   const items=[
    [/卧|客房|宿舍|儿童/,'case','皮旅行箱','翻看行李签','提手上系着磨旧的纸签。','纸签背面盖着暮港车站的行李寄存章。'],
    [/前厅|会客|客厅|休息|茶室/,'gram','黄铜留声机','转动摇柄','唱针停在最后一圈。','唱片跳了两次，传出一小段报时广播。'],
    [/医疗|诊|病|药|实验|处置|隔离/,'flask','磨砂玻璃瓶','查看瓶签','瓶塞上缠着细棉线。','瓶签背面印着本地诊所的退瓶登记号。'],
    [/祭|祈|礼拜|钟楼/,'bell','铜铃','轻晃铜铃','铃口留有蜡滴。','铃舌被一小团旧布裹住了。'],
    [/书|档案|办公|值班|检索|阅览|接待|证物|票/,'book','登记簿','翻到末页','书脊的线脚已经松脱。','末页留有一张被撕走的复写纸边角。'],
    [/库|储|酒|装卸|工具|行李/,'case','货运箱','检查箱盖','箱盖上有两层封条。','下层封条盖着港口仓储处的旧印。'],
    [/餐|门厅|站厅|候车|值守|玄关/,'clock','座钟','核对刻度','钟摆还在摆动。','分钟刻度旁用铅笔标出了末班车的时间。']
   ].find(v=>v[0].test(r.name));
   if(!items)continue;
   const x=r.x+r.w-2,y=r.y+r.h-3;
   if(!m.portals.some(p=>p.x===x&&p.y===y))add(x,y,...items.slice(1));
  }
 }
 const fittings=require('./_fixtures')(m);
 if(fittings)svg=svg.replace('<g fill="none" stroke="#c1ddde"', '<!--fittings-->'+fittings+'<!--endfittings--><g fill="none" stroke="#c1ddde"');
 fs.writeFileSync(file,svg.replace('</svg>','<!--props-->'+art+'<!--endprops--></svg>'));
};
