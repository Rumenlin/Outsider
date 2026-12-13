/* 自然语言检定意图：纯函数，不投骰、不修改角色。 */
(function(root){
  'use strict';
  const passive = new Set(['拔枪','足迹','脚印','图书馆','说谎','电路','电闸','账本','账目','遗迹','文物','民俗','史料','典故','魔法','符文','奥术','神秘符号','法阵','历史','古籍','野外','植物','动物','天气','地形','宗教','神祇','仪式','圣徽','拳头','编个','信口','搜','嗅','骗']);
  function recognize(text,system,hints){
    const raw=String(text || '').trim();
    if(!raw || raw.length>180 || raw.startsWith('/') || /[?？]|怎么|为什么|能不能|是否|可不可以|要不要|是不是|吗[。！!]?$/u.test(raw))return null;
    // 引用、条件、计划、过去的行动与否定不代表现在要执行。
    if(/请你|让他|让她|你来|我没|我并未|是否|能否|可不可以|可否|要不要|怎么|为什么|建议|等到|明天|不再|不(?:侦查|观察|检查|查看|聆听|倾听|侧耳|辨认|寻找|调查|搜|翻|潜行)|[“”「」『』"]|如果|假如|要是|等会|稍后|待会|下次|打算|计划|想要|我想|我觉得|我认为|我记得|我知道|我说|我问|我有|准备|曾经|刚才|已经|之前|昨天|刚刚|不想|不要|不用|不再|不去|不打算|没有(?:去|要|想)?(?:搜|查|看|听|爬|跳|开枪|射击|潜行|追踪)|没打算|停止|取消|放弃|别再|别去|无法|不能|失败了|成功了/.test(raw))return null;
    const explicit=[];
    for(const h of hints){if(raw.includes(h.skill+'检定') || raw.includes(h.skill+'判定'))explicit.push({skill:h.skill,word:h.skill});}
    if(explicit.length===1)return explicit[0];
    if(explicit.length>1)return {ambiguous:true};
    if(/查看(?:地图|背包|时间|角色卡|技能|日志)|检查(?:背包|装备)|(?:我的|我有).*\d+/.test(raw))return null;
    if(/开门|推开门|打开门/.test(raw) && !/强行|撞开|锁住|卡住|危险|躲避/.test(raw))return null;
    // 普通门、日常移动与装备整理不需要掷骰。
    if(/^(?:我|我的角色|调查员)?(?:现在|立刻|马上)?(?:打开门|开门|推开门|关门|走进|走到|走向|走过去|拿起|收起|拔出|拔枪|装填|换弹|点亮|坐下|喝水)/.test(raw) && !/强行|撞开|锁住|卡住|危险|躲避/.test(raw))return null;
    // 只分析本人当下的行动，忽略前面的场景描述和其他人的动作。
    const clauses=raw.split(/[，,。；;！!]/).map(v=>v.trim()).filter(Boolean);
    const own=clauses.filter(v=>/^(?:我(?:的角色)?|本人)(?!们|觉得|认为|记得|知道|说|问|有|的技能|的侦查|的潜行)/.test(v));
    const action=own.length?own.join('，'):raw;
    if(/然后|接着|之后|再(?:去|搜|查|看|听|爬|跳|开|修|追|潜)/.test(action))return {ambiguous:true};
    if(!own.length && /^(?:他|她|他们|她们|你|你们|大家|守密人|主持人|GM|据说|听说|这里|这个|这间|房间|门后|地上|脚印|足迹|账本)/i.test(raw))return null;
    if(/(?:不|没|别)(?:会|能|要|想|去|再)?(?:搜|查|看|听|爬|跳|游|开枪|射击|潜行|追踪|威胁|说服|翻|修|包扎)/.test(action))return null;
    if(/^(?:我|本人)?(?:的)?(?:侦查|聆听|听觉|潜行|追踪|调查|察觉)(?:技能|值|只有|是|有|太|很|\d)/.test(action))return null;
    if(/(?:并且|同时|并|然后|接着|再|，|,)(?:我)?(?:仔细|尝试|偷偷)?(?:搜索|搜查|观察|检查|查看|追踪|倾听|聆听|潜行|翻找)/.test(action))return {ambiguous:true};
    const focused=action.replace(/(?:检查|查看|观察|辨认|寻找|追踪)(?:地上|地面上|泥地里)?的?(?:足迹|脚印|踪迹|痕迹)/g,'追踪');
    const hits=[];
    for(const h of hints){
      const word=h.words.filter(w=>!passive.has(w)).find(w=>focused.includes(w) && !(w==='查书' && /搜查书|检查书|翻查书/.test(action)) && !(w==='开锁' && /开锁住/.test(action)));
      if(!word)continue;
      // 名词/知识词必须伴随主动查询或辨识，不能仅因被提及就检定。
      if(['历史','自然','宗教','奥秘','考古学','人类学','会计','克苏鲁神话'].includes(h.skill) && !/辨认|辨识|回忆|查阅|研究|分析|检查|鉴定|查账|检定|判定/.test(action))continue;
      hits.push({skill:h.skill,word});
    }
    if(system!=='dnd' && /步枪|猎枪|霰弹枪/.test(action) && /射击|开枪|开火|扣扳机/.test(action))return {skill:'步枪',word:'步枪射击'};
    const skills=[...new Set(hits.map(h=>h.skill))];
    if(skills.length>1)return {ambiguous:true,skills};
    return hits[0] || null;
  }
  function diceExpression(text,extract){
    const raw=String(text || '').trim();
    if(/^(?:\d{0,3}[dD]\d{1,5})(?:\s*[+-]\s*\d+)?$/.test(raw))return extract(raw);
    if(/^(?:投|掷|投掷|掷骰|投骰)(?:一下|出)?\s*\d{0,3}[dD]\d/i.test(raw))return extract(raw);
    return null;
  }
  const api={recognize,diceExpression};
  if(typeof module==='object' && module.exports)module.exports=api;
  else root.DiceIntent=api;
})(typeof window==='undefined'?globalThis:window);


