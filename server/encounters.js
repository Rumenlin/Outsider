'use strict';
// 暮港原创案卷。各地点的出场名单与位置只约束自动预置与 AI，主持人可手动另编剧本。
const cases={
 coc:[
 ['退潮后的点名册','灯塔每熄灭一次，旅馆就少一位客人。混血接头人借船运名单掩护同族，仓库里的深潜者只在交接受到干扰时现身。若调查员先截获名册，可以谈判换回失踪者。',{
 'roadside-inn':[['储物室','normal','深潜者混血']],
 'harbor-warehouse':[['办公室','normal','深潜者混血'],['装卸区','elite','深潜者']],
 'cape-light':[['环形灯室','normal','深潜者混血']]}],
 ['失窃的讣告','图书馆的讣告被撕成细条。鼠怪在替一个死去的馆员打探消息，它并不听命于酒窖下的食尸鬼。找到两者争夺的旧墓图，就能绕开地下巢穴。',{
 'town-library':[['档案室','normal','鼠怪']],'wine-cellar':[['深层酒库','elite','食尸鬼']],'forgotten-crypt':[['西墓室','normal','食尸鬼']]}],
 ['无声标本','病房里有人用病人的声音背诵矿石编号。米·戈在回收散落的样本，先找回样本就有机会避免冲突。',{'old-sanatorium':[['器械室','normal','米·戈']],'underground-lab':[['实验室','elite','米·戈']]}],
 ['矿井下的黑潮','矿工封住了回水道。黑色流体沿旧轨迹退回深层，只有封条被揭开后才应让它出现。',{'abandoned-mine':[['深层矿室','boss','无形眷族']]}]
 ],
 dnd:[
 ['空王的守夜人','墓室里的旧王仍在等待换岗。骷髅守门，尸妖发号施令。归还印玺可以终止巡逻。',{'forgotten-crypt':[['西墓室','normal','骷髅'],['主墓厅','boss','尸妖']],'stone-prison':[['守卫通道','normal','骷髅']]}],
 ['钟楼密约','狂热教徒趁唱诗时调换账簿，追随者负责放风。',{'old-chapel':[['祭台','elite','狂热教徒'],['西侧廊','normal','教徒']]}],
 ['山口的路税','哥布林放哨，食人魔等到钟声才现身。他们想要食物，愿意交涉。',{'castle-gatehouse':[['西塔','normal','哥布林'],['守卫厅','elite','食人魔']]}],
 ['消失的车队','巨蜘蛛用旧巷道作巢。先见蛛丝，再决定是否深入。',{'abandoned-mine':[['西矿室','normal','巨蜘蛛']]}],
 ['空货单','强盗把走私货藏在空箱后，等潮水退去就会离开。',{'harbor-warehouse':[['办公室','normal','强盗']]}]
 ]
};
function scene(system,id,active){
 const line=cases[system==='dnd'?'dnd':'coc'].find(x=>x[2][id]);
 if(active&&line?.[0]!==active)return {title:active,reason:'本案在这里没有安排怪物。',slots:[],names:[]};
 const slots=line?.[2][id]||[];
 return {title:line?.[0]||'安全调查区',reason:line?.[1]||'没有预定的敌对遭遇，保留调查空间。',slots,names:[...new Set(slots.map(x=>x[2]))]};
}
function catalog(system){
 return cases[system==='dnd'?'dnd':'coc'].map(([title,reason,places])=>({title,reason,locations:Object.keys(places)}));
}
module.exports={scene,catalog};
