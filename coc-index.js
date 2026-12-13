(function(){
const titles=['神话生物','神话神灵','经典怪物','野兽','模组与人物'];
const groups=[
`拜亚基|Byakhee
钻地魔虫|Chthonians
星之彩|Colours Out of Space
蠕行者|Crawling One
达贡与海德拉|Dagon & Hydra|达贡 & 海德拉
黑山羊幼崽|Dark Young
深潜者|Deep One|下级仆从种族
深潜者混血|Deep One Hybrid|混种深潜者
巨噬蠕虫|Dhole
空鬼|Dimensional Shambler
古老者|Elder Thing
炎之精|Fire Vampire
飞水螅|Flying Polyp
无形眷族|Formless Spawn
食尸鬼|Ghoul|下级独立种族
格拉基之仆|Servant of Gla'aki
诺弗刻|Gnoph-Keh
伊斯之伟大种族|Great Race of Yith
庭达罗斯的猎犬|Hounds of Tindalos|上级独立种族
恐怖猎手|Hunting Horror
罗伊格尔|Lloigor
米·戈|Mi-Go|米-戈 来自犹格斯的真菌 下级独立种族
夜魔|Nightgaunt|下级仆从种族
鼠怪|Rat-Thing|人面鼠
潜沙怪|Sand-Dweller
蛇人|Serpent People
外神仆役|Servitor of the Outer Gods
夏盖妖虫|Insects from Shaggai|Shagqai
夏塔克鸟|Shantak
修格斯|Shoggoth
修格斯主宰|Shoggoth Lord
克苏鲁的星之眷族|Star-Spawn of Cthulhu
星之精|Star Vampire
乔乔人|Tcho-Tcho`,
`阿布霍斯|Abhoth
阿特拉克-纳克亚|Atlach-Nacha|Attach-Nacha
阿萨托斯|Azathoth
芭丝特|Bast
昌格纳·方庚|Chaugnar Faugn
克图格亚|Cthugha
伟大的克苏鲁|Great Cthulhu
赛伊格亚|Cyaegha
道罗斯|Daoloth
埃霍尔特|Eihort
加塔诺托亚|Ghatanothoa
格拉基|Gla'aki|Glajaki
哈斯塔|Hastur the Unspeakable
伊塔库亚|Ithaqua
黄衣之王|King in Yellow|哈斯塔的化身 Avatar of Hastur
诺登斯|Nodens
奈亚拉托提普|Nyarlathotep
尼约格萨|Nyogtha
兰-提格斯|Rhan-Tegoth
莎布-尼古拉斯|Shub-Niggurath
修德梅尔|Shudde M'ell
撒托古亚|Tsathoggua
图尔兹查|Tulzscha|Tuizscha
乌波-萨斯拉|Ubbo-Sathla
伊戈罗纳克|Y'golonac|Ygolonac
伊波-兹特尔|Yibb-Tstll|Yibb-Tsill
伊格|Yig
犹格-索托斯|Yog-Sothoth
佐斯-奥摩格|Zoth-Ommog`,
`幽灵|Ghost|由守密人设定执念及安息条件，不套用统一生命值。
木乃伊|Mummy
骷髅|Skeleton|不使用普通 HP。单次命中按伤害 × 5 的百分比判定是否散架。
吸血鬼|Vampire
狼人|Werewolf
僵尸|Zombie`,
`黑熊|Black Bear|Bear, Black
棕熊|Brown Bear|单独列名，未套用黑熊属性。
狼|Wolf
尼罗鳄|Nile Crocodile|鳄鱼
猎犬|Dog|普通犬`,
`教徒|Cultist
沃尔特·科尔比特|Walter Corbitt`
];
const entries=groups.flatMap((s,group)=>s.split('\n').map(row=>{const [name,en,alias='']=row.split('|');return {group,name,en,alias}}));
const norm=s=>s.toLowerCase().replace(/[\s·’'\-]/g,'');
window.setupCodex=function(list){
 const rows=document.querySelector('#monsterBookRows'),search=document.querySelector('#monsterSearch');
 const nav=document.createElement('div');nav.className='codex-nav';
 nav.innerHTML='<button class="btn" data-type="-1">全部</button>'+titles.map((s,i)=>'<button class="btn" data-type="'+i+'">'+s+' '+entries.filter(e=>e.group===i).length+'</button>').join('')+'<p id="catalogInfo"></p>';
 rows.before(nav);let category=-1;
 for(const e of entries){
  let row=rows.querySelectorAll('section[data-monster-entry]')[list.findIndex(m=>m.name===e.name)];
  if(row)row.insertAdjacentHTML('afterbegin','<small>'+titles[e.group]+'　'+e.en+'　'+e.alias+'</small>');
  else{
   row=document.createElement('article');row.className='reference-card';
   row.innerHTML='<b>'+e.name+'</b>　'+e.en+'<small>　索引</small>'+(e.alias?'<p>'+e.alias+'</p>':'');
   if(e.name==='骷髅'){
    row.insertAdjacentHTML('beforeend','<label>单次伤害 <input id="boneDamage" type="number" min="0" step="1" value="5"></label><button class="btn" id="boneRoll">检定散架</button> <output></output>');
    row.querySelector('button').onclick=()=>{const d=row.querySelector('input').valueAsNumber,v=1+Math.floor(Math.random()*100);row.querySelector('output').textContent=Number.isInteger(d)&&d>=0?'D100 '+v+' / '+Math.min(100,d*5)+' · '+(v<=d*5?'散架':'仍在活动'):'请输入非负整数'};
   }
   rows.append(row);
  }
  row.dataset.group=e.group;row.dataset.search=norm([e.name,e.en,e.alias,titles[e.group],row.dataset.monsterEntry||''].join(' '));
 }
 function filter(){
  let n=0;for(const el of rows.children){el.hidden=!(category===-1||+el.dataset.group===category)||!el.dataset.search.includes(norm(search.value));if(!el.hidden)n++}
  nav.querySelectorAll('button').forEach(b=>b.classList.toggle('btn-primary',+b.dataset.type===category));
  nav.querySelector('p').textContent=n+' 条 · '+(category===1?'按本团设定，零生命代表驱散或放逐。神灵仅供剧情参考，不加入随机遭遇。':'目录依照提供的设定整理。仅索引条目没有普通战斗卡，不能直接投放。');
 }
 nav.onclick=e=>{if(e.target.dataset.type!=null){category=+e.target.dataset.type;filter()}};
 search.placeholder='中文、英文、别名、能力或地点';search.oninput=filter;filter();
};
})();
