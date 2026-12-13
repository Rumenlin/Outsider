/* 虚构的新英格兰海港小镇；参考西方街区形态，不是现实城市测绘。 */
(function(root){
const links=[
 ['town-square','grand-theatre',6,'西街 · 星幕剧院'],['town-square','cape-light',12,'海堤 · 雾角灯塔'],
 ['town-square','harbor-warehouse',8,'滨水路 · 仓库正门'],
 ['town-square','town-library',4,'主街 · 公共阅览入口'],['town-square','police-station',3,'主街 · 警局接待门'],['town-square','old-chapel',5,'教堂街 · 门厅'],['town-square','family-home',8,'住宅街 · 玄关'],['town-square','riverside-villa',15,'河岸路 · 别墅大门'],['town-square','rural-clinic',6,'诊所街 · 候诊大厅'],['town-square','railway-station',7,'车站路 · 售票厅'],['town-square','roadside-inn',5,'商业街 · 旅馆前厅'],['railway-station','harbor-warehouse',8,'滨水路 · 装卸区'],['harbor-warehouse','underground-lab',2,'仓库服务楼梯 · 地下实验室'],['rural-clinic','old-sanatorium',18,'北郊路 · 疗养院入口'],['family-home','wine-cellar',1,'室内楼梯 · 地下储藏'],['roadside-inn','inn-upper',1,'旅馆内部楼梯 · 二层'],['riverside-villa','villa-upper',1,'别墅内部楼梯 · 二层'],['old-sanatorium','abandoned-mine',20,'林地旧路 · 矿井入口'],['town-square','castle-gatehouse',25,'古堡路 · 门楼'],['castle-gatehouse','stone-prison',2,'守卫厅 · 地牢楼梯'],['stone-prison','forgotten-crypt',3,'地牢内通道 · 墓室'],
 ["abandoned-mine","mine-hoist",3,"深层矿室 · 运矿线"],
 ["mine-hoist","mine-drift",2,"二层升降梯"],
 ["mine-drift","fault-vault",4,"东巷断层裂隙"],
 ["harbor-warehouse","sewer-pump",2,"维修间 · 泵站楼梯"],
 ["sewer-pump","sewer-main",2,"截流井检修梯"],
 ["wine-cellar","sewer-main",2,"深层酒库 · 支渠检修口"],
 ["sewer-main","tide-gate",4,"东岸海堤甬道"],
 ["tide-gate","cape-light",2,"灯塔旋梯"],
 ['town-square','harbor-gazette',4,'主街 · 报馆侧门'],
 ['town-square','town-hall',3,'镇政厅 · 办事窗口'],
 ['town-square','fish-pier',9,'码头路 · 鱼行正门'],
 ['harbor-warehouse','fish-pier',3,'滨水路 · 鱼行后门'],
 ['town-square','essex-burying',12,'教堂街 · 墓园门'],
 ['old-chapel','essex-burying',2,'教堂后门 · 墓园小径'],
 ['essex-burying','family-mausoleum',1,'家族陵墓 · 石门'],
 ['essex-burying','gravekeeper-cottage',1,'守墓人小屋 · 正门'],
 ['essex-burying','grave-toolshed',1,'墓园工具棚 · 门'],
 ['town-square','salt-marsh',15,'南沼道 · 木栈道'],
 ['fish-pier','salt-marsh',6,'鱼行后门 · 沼边栈道']
];
function neighbors(id){return links.filter(e=>e[0]===id||e[1]===id).map(e=>({id:e[0]===id?e[1]:e[0],minutes:e[2],route:e[3]}));}
const api={links,neighbors,inspiration:'https://www.openstreetmap.org/#map=16/42.5194/-70.8967'};
if(typeof module==='object'&&module.exports)module.exports=api;else root.TownAtlas=api;
})(typeof window==='undefined'?globalThis:window);
