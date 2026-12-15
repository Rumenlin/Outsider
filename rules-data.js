/* ============ 结构化规则数据：COC 7th + DND 5e ============
 * 单一数据源：浏览器 <script> 加载挂到 window.COC_RULES / window.DND_RULES / window.RPG_RULES；
 * Node 端 require() 返回 { COC_RULES, DND_RULES }，便于将来 LLM 工具调用 / RAG 复用。
 * 规则来源：
 *   COC - Chaosium《Call of Cthulhu 7th Edition》Quick-Start / Keeper Rulebook
 *   DND - Wizards of the Coast《D&D 5th Edition SRD》(系统参考文档，开放授权)
 * 仅供学习交流，使用请支持正版。
 */
(function (root, factory) {
  'use strict';
  var rules = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = rules;
    module.exports.COC_RULES = rules.COC_RULES;
    module.exports.DND_RULES = rules.DND_RULES;
  } else {
    root.COC_RULES = rules.COC_RULES;
    root.DND_RULES = rules.DND_RULES;
    root.RPG_RULES = rules;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ============================================================
   * 一、COC 7th
   * ============================================================ */
  var COC_RULES = {
    meta: {
      system: 'Call of Cthulhu',
      edition: 7,
      rulebook: 'Chaosium Quick-Start Rules / Keeper Rulebook',
      dataVersion: '1.2.0',
      license: '学习交流用途，版权归 Chaosium 所有',
        theme: 'coc', themeName: '克苏鲁的呼唤'
    },

    attributes: [
      { key: 'str', abbr: 'STR', name: '力量' },
      { key: 'dex', abbr: 'DEX', name: '敏捷' },
      { key: 'siz', abbr: 'SIZ', name: '体型' },
      { key: 'con', abbr: 'CON', name: '体质' },
      { key: 'app', abbr: 'APP', name: '外貌' },
      { key: 'int', abbr: 'INT', name: '智力' },
      { key: 'pow', abbr: 'POW', name: '意志' },
      { key: 'edu', abbr: 'EDU', name: '教育' }
    ],

    derived: {
      hp: { name: '生命值', formula: 'floor((SIZ + CON) / 10)', baseSan: null },
      san: { name: '理智值', start: 'POW', max: '99 - 克苏鲁神话' },
      mp: { name: '魔法值', formula: 'floor(POW / 5)', recover: '1 点 / 小时' },
      mov: { name: '移动力', formula: '依 SIZ 与 DEX 查表' },
      build: { name: '体格', formula: '依 SIZ + STR 查表' },
      db: { name: '伤害加成', formula: '依 STR + SIZ 查表' },
      luck: { name: '幸运', formula: '3D6 × 5' }
    },

    /* ===== 建卡（车卡）规则：属性掷法 / 年龄调整 / 体格与伤害加成长表 ===== */
    charCreation: {
      /* COC 7th：STR/CON/DEX/APP/POW 各 3D6×5；SIZ/INT/EDU 各 (2D6+6)×5 */
      attributeRolls: [
        { key: 'str', dice: '3d6', mult: 5 },
        { key: 'con', dice: '3d6', mult: 5 },
        { key: 'siz', dice: '2d6', plus: 6, mult: 5 },
        { key: 'dex', dice: '3d6', mult: 5 },
        { key: 'app', dice: '3d6', mult: 5 },
        { key: 'pow', dice: '3d6', mult: 5 },
        { key: 'int', dice: '2d6', plus: 6, mult: 5 },
        { key: 'edu', dice: '2d6', plus: 6, mult: 5 }
      ],
      luck: { dice: '3d6', mult: 5 },
      /* 技能点：职业 = EDU×4，兴趣 = INT×2 */
      skillPoints: {
        occupation: { base: 'edu', mult: 4, name: '职业技能点' },
        interest: { base: 'int', mult: 2, name: '兴趣技能点' }
      },
      /* 年龄调整：属性修正 / 移动力 / 教育增强次数（掷 d100 > EDU 则 +1D10） */
      ageAdjust: [
        { min: 15, max: 19, mods: { edu: -5 }, physicalLoss:5, physicalKeys:['str','siz'], luckRolls: 2, eduChecks: 0,
          note: '少年：STR/SIZ 合计 −5，EDU −5，幸运掷两次取高；体能扣点默认分配，可手调' },
        { min: 20, max: 39, mods: {}, eduChecks: 1, note: '壮年：教育增强 1 次' },
        { min: 40, max: 49, mods: { app: -5 }, physicalLoss:5, mov: 1, eduChecks: 2,
          note: '中年：STR/CON/DEX 合计 −5，APP −5，MOV −1；扣点可手调' },
        { min: 50, max: 59, mods: { app: -10 }, physicalLoss:10, mov: 2, eduChecks: 3,
          note: 'STR/CON/DEX 合计 −10，APP −10，MOV −2' },
        { min: 60, max: 69, mods: { app: -15 }, physicalLoss:20, mov: 3, eduChecks: 4,
          note: 'STR/CON/DEX 合计 −20，APP −15，MOV −3' },
        { min: 70, max: 79, mods: { app: -20 }, physicalLoss:40, mov: 4, eduChecks: 4,
          note: 'STR/CON/DEX 合计 −40，APP −20，MOV −4' },
        { min: 80, max: 99, mods: { app: -25 }, physicalLoss:80, mov: 5, eduChecks: 4,
          note: '高龄：STR/CON/DEX 合计 −80，APP −25，MOV −5' }
      ],
      /* 体格 / 伤害加成长表（STR + SIZ） */
      buildTable: [
        { max: 64,  build: -2, db: '-2' },
        { max: 84,  build: -1, db: '-1' },
        { max: 124, build: 0,  db: '0' },
        { max: 164, build: 1,  db: '+1D4' },
        { max: 204, build: 2,  db: '+1D6' },
        { max: 284, build: 3,  db: '+2D6' },
        { max: 364, build: 4,  db: '+3D6' },
        { max: 444, build: 5,  db: '+4D6' }
      ],
      /* 移动力：DEX 与 STR 都低于 SIZ → 7；都高于 SIZ → 9；其余 8 */
      movRule: 'DEX<SIZ 且 STR<SIZ → 7；STR>SIZ 且 DEX>SIZ → 9；其余 8'
    },

    /* 理智检定常用损失组合（成功损失 / 失败损失） */
    sanityCheck: {
      presets: ['0/1D6', '1/1D6', '1D3/1D10', '1D6/1D10', '1D10/1D100'],
      temporaryMadness: { threshold: 5, check: 'INT', note: '单次损失 ≥5 需做 INT 检定，判断是否陷入临时疯狂' },
      indefinite: { note: '单日累计损失 ≥ 当前理智 1/5 时，可能转为不定期疯狂' }
    },

    /* rule.type: exact / ratio / lteSkill / fumble / else，顺序即判定优先级 */
    skillCheck: {
      die: { count: 1, faces: 100 },
      levels: [
        { id: 'critical', name: '大成功', label: '大成功！', cls: 'v-crit-success',
          rule: { type: 'exact', value: 1 }, note: '掷出 01，无论技能值高低' },
        { id: 'fumble', name: '大失败', label: '大失败！', cls: 'v-crit-fail',
          rule: { type: 'fumble', always: 100, lowSkillThreshold: 96, skillBelow: 50 },
          note: '100 必定大失败；技能值低于 50 时 96–100 也算' },
        { id: 'extreme', name: '极限成功', label: '极限成功！', cls: 'v-crit-success',
          rule: { type: 'ratio', divisor: 5, min: 1 }, note: '≤ 技能值 / 5' },
        { id: 'hard', name: '困难成功', label: '困难成功', cls: 'v-success',
          rule: { type: 'ratio', divisor: 2, min: 1 }, note: '≤ 技能值 / 2' },
        { id: 'normal', name: '普通成功', label: '普通成功', cls: 'v-normal',
          rule: { type: 'lteSkill' }, note: '≤ 技能值' },
        { id: 'failure', name: '失败', label: '失败', cls: 'v-fail',
          rule: { type: 'else' }, note: '> 技能值' }
      ],
      bonusPenalty: {
        bonus: { name: '奖励骰', extraTens: 1, keep: 'low', notation: '2D100L1' },
        penalty: { name: '惩罚骰', extraTens: 1, keep: 'high', notation: '2D100H1' },
        cap: '最多两个惩罚骰，超出则提高难度等级'
      },
      contestOrder: ['critical', 'extreme', 'hard', 'normal', 'failure', 'fumble'],
      pushing: { allowedBeforeRoll: false, allowedAfterRoll: true, requiresJustification: true, afterFailureOnly:true, maxPushes:1, exclude:['combat','sanity','luck','opposed'] }
    },

    sanity: {
      temporaryMadness: { singleLossAtLeast: 5, check: 'INT' },
      indefiniteMadness: { dailyLossRatio: 0.2 },
      mythosFirstFright: { skillGain: 5 },
      mythosLaterFright: { skillGain: 1 },
      recovery: { temporary: '1D10 小时或休息', indefinite: '每月治疗掷骰' },
      phases: [
        { name: '暂时性疯狂', duration: '1D10 小时' },
        { name: '不定期疯狂', duration: '更长，需治疗' }
      ]
    },

    /* ===== 车卡用：职业模板（本职技能 + 信用评级区间） ===== */
    occupations: [
      { name: '私人侦探', credit: '9–30',
        skills: ['侦查', '图书馆使用', '心理学', '话术', '潜行', '手枪'],
        desc: '跟踪、翻查档案、在雨夜里蹲守。擅长发现别人不想让你看见的东西。' },
      { name: '记者', credit: '9–30',
        skills: ['侦查', '图书馆使用', '心理学', '话术', '历史', '母语'],
        desc: '靠一张嘴和一双腿跑新闻。知道城里每一扇门后面住着谁。' },
      { name: '医生', credit: '9–40',
        skills: ['急救', '医学', '心理学', '心理分析', '科学', '博物学'],
        desc: '缝合伤口，也缝合谎言。对尸体的耐受度比常人高得多。' },
      { name: '大学教授', credit: '20–40',
        skills: ['图书馆使用', '历史', '心理学', '科学', '母语', '考古学'],
        desc: '在讲台上谈论古代文明，私下里却在比对几份互相矛盾的拓片。' },
      { name: '警探', credit: '20–40',
        skills: ['侦查', '心理学', '话术', '恐吓', '闪避', '手枪'],
        desc: '见过太多解释不通的卷宗，已经学会在报告里略去某些细节。' },
      { name: '古董商', credit: '20–50',
        skills: ['估价', '历史', '图书馆使用', '话术', '侦查', '秘史'],
        desc: '能一眼看出年代与真伪，也因此知道有些东西不该被卖出去。' },
      { name: '作家', credit: '9–30',
        skills: ['图书馆使用', '历史', '心理学', '母语', '说服', '博物学'],
        desc: '写别人不敢写的故事。最近几页的字迹，连自己都不认得。' },
      { name: '神父', credit: '9–30',
        skills: ['心理学', '说服', '历史', '图书馆使用', '秘史', '急救'],
        desc: '听过太多忏悔。有些忏悔的内容，教会档案里从未记载。' },
      { name: '工程师', credit: '20–50',
        skills: ['电气维修', '机械维修', '操作重型机械', '科学', '侦查', '导航'],
        desc: '相信一切都有结构。直到遇见一堵没有接缝的墙。' },
      { name: '退伍军人', credit: '9–30',
        skills: ['手枪', '步枪', '斗殴', '闪避', '生存', '急救'],
        desc: '枪法还在，睡眠不在了。对爆炸声的反应比谁都快。' },
      { name: '图书管理员', credit: '9–30',
        skills: ['图书馆使用', '历史', '母语', '估价', '心理学', '秘史'],
        desc: '知道哪一排书架最久没人碰过，也知道那排书在夜里会挪位置。' },
      { name: '神秘学家', credit: '9–40',
        skills: ['克苏鲁神话', '图书馆使用', '秘史', '心理学', '历史', '话术'],
        desc: '收藏符号、咒文与不该翻译的抄本。理智是他最贵的开销。' },
      { name: '罪犯', credit: '5–25',
        skills: ['潜行', '妙手', '斗殴', '恐吓', '侦查', '驾驶'],
        desc: '在城市的缝隙里讨生活。对锁、对警笛、对人的弱点都很熟。' },
      { name: '流浪汉', credit: '0–5',
        skills: ['生存', '潜行', '侦查', '聆听', '闪避', '博物学'],
        desc: '没有地址，也就没有可以被查到的过去。城市对他视而不见。' }
    ],

    /* 车卡随机姓名素材 */
    names: {
      surname: ['林', '陈', '周', '沈', '顾', '苏', '许', '陆', '程', '叶', '宋', '韩', '姜', '闻', '裴'],
      given: ['默', '砚', '秋', '澜', '川', '野', '知白', '予', '清和', '尘', '南', '聿', '霜', '照', '拾']
    },

    defaultSkills: [
      { name: '会计', value: 5 }, { name: '人类学', value: 1 },
      { name: '考古学', value: 1 }, { name: '估价', value: 5 },
      { name: '魅惑', value: 15 }, { name: '说服', value: 10 }, { name: '话术', value: 5 }, { name: '攀爬', value: 20 },
      { name: '信用评级', value: 0 }, { name: '易容', value: 5 },
      { name: '闪避', value: 25 }, { name: '驾驶', value: 20 },
      { name: '电气维修', value: 10 }, { name: '急救', value: 30 },
      { name: '历史', value: 5 }, { name: '恐吓', value: 15 },
      { name: '跳跃', value: 20 }, { name: '母语', value: 60 },
      { name: '图书馆使用', value: 20 }, { name: '听觉', value: 20 },
      { name: '机械维修', value: 10 }, { name: '医学', value: 1 },
      { name: '博物学', value: 10 }, { name: '导航', value: 10 },
      { name: '秘史', value: 5 }, { name: '操作重型机械', value: 1 },
      { name: '心理学', value: 10 }, { name: '心理分析', value: 1 },
      { name: '骑术', value: 5 }, { name: '科学', value: 1 },
      { name: '锁匠', value: 1 }, { name: '妙手', value: 10 }, { name: '侦查', value: 25 },
      { name: '潜行', value: 20 }, { name: '生存', value: 10 },
      { name: '游泳', value: 20 }, { name: '投掷', value: 20 },
      { name: '追踪', value: 10 }, { name: '斗殴', value: 25 },
      { name: '手枪', value: 20 }, { name: '步枪', value: 25 },
      { name: '克苏鲁神话', value: 0 }
    ],

    scenes: {
      eerie: [
        '浓雾从街角缓慢涌来，湿冷的空气里混杂着某种腐朽的甜腥味。你的手电光照出的光柱里，尘埃如同凝固的碎片般悬浮。',
        '远处的钟楼敲响了十三下——而这座镇的钟，据说早在二十年前就已经停摆。',
        '墙上的影子比灯光晃动得更慢了半拍。你不确定那是错觉，还是有什么东西正学着你的动作。'
      ],
      horror: [
        '门在你身后自行合拢，锁舌咬合的声音清晰得过分。空气骤然变冷，呼出的白雾里，似乎混着别人的呼吸。',
        '镜子里的你缓缓转过头，而现实中的你并没有动。',
        '地板下方传来湿润的拖拽声，一下，又一下，紧贴着你的脚步节奏。'
      ],
      mystery: [
        '地板缝里卡着半张烧焦的照片，隐约能辨出一个日期——正是三天后。',
        '书店老板说这本日记从没人借走过，但扉页上却有你昨天才想到的那句话。',
        '所有时钟都指向同一个时刻，唯独那台老式收音机，还在播放明早的新闻。'
      ],
      action: [
        '门被猛地撞开，一个浑身湿透的身影踉跄着冲进来，手里死死攥着某样东西。',
        '警报声撕裂夜色，整条街的灯一盏接一盏地熄灭。',
        '你脚下的地板突然倾斜，抓住栏杆的瞬间，下方张开了一片伸手不见五指的黑暗。'
      ]
    },
    events: [
      '一位陌生的访客登门，带着与案件有关的线索。',
      '某件本不该存在的物品出现在你的背包里。',
      '你发现镇上所有人都记得一个你从未经历过的昨天。',
      '通讯突然中断，你与外界彻底失联。',
      '一个熟人的举止开始变得陌生而危险。',
      '你在梦中看到的地方，第二天真实出现在眼前。',
      '某个承诺被违背，一个隐藏的敌人现出端倪。'
    ],
    clues: [
      '一张写满同一串数字的便条。',
      '沾着暗红污渍的旧钥匙。',
      '被撕去一页的日记残本。',
      '刻着陌生符号的护身符。',
      '录有不明低频噪音的磁带。',
      '一张三十年前的合影，其中一人竟与你容貌相仿。'
    ]
  };

  /* ============================================================
   * 二、D&D 5e（基于 SRD 开放内容）
   * ============================================================ */
  var DND_RULES = {
    meta: {
      system: 'Dungeons & Dragons',
      edition: 5,
      rulebook: 'D&D 5th Edition System Reference Document (SRD)',
      dataVersion: '1.0.0',
      license: 'SRD 开放内容，版权归 Wizards of the Coast；仅供学习交流',
      theme: 'dnd', themeName: '龙与地下城'
    },

    /* 六大属性：修正值 = floor((属性 - 10) / 2) */
    attributes: [
      { key: 'str', abbr: 'STR', name: '力量' },
      { key: 'dex', abbr: 'DEX', name: '敏捷' },
      { key: 'con', abbr: 'CON', name: '体质' },
      { key: 'int', abbr: 'INT', name: '智力' },
      { key: 'wis', abbr: 'WIS', name: '感知' },
      { key: 'cha', abbr: 'CHA', name: '魅力' }
    ],
    abilityModifier: {
      formula: 'floor((score - 10) / 2)',
      note: '10–11 为 +0，每 2 点 +1；例：14 → +2，8 → −1'
    },

    derived: {
      hp: { name: '生命值', formula: '首级 = HD 最大值 + CON 修正；之后每级 =(HD 均值 + CON 修正)' },
      ac: { name: '护甲等级', formula: '无甲 10 + DEX 修正；依护甲类型计算', base: 10 },
      initiative: { name: '先攻', formula: 'DEX 修正' },
      speed: { name: '速度', base: 30, unit: '英尺' },
      profBonusByLevel: { name: '熟练加值', table: { '1-4': 2, '5-8': 3, '9-12': 4, '13-16': 5, '17-20': 6 } },
      hitDice: ['d6', 'd8', 'd10', 'd12']
    },

    /* 18 项标准技能及其关联属性 */
    skills: [
      { name: '运动', ability: 'str' }, { name: '体操', ability: 'dex' },
      { name: '巧手', ability: 'dex' }, { name: '隐匿', ability: 'dex' },
      { name: '奥秘', ability: 'int' }, { name: '历史', ability: 'int' },
      { name: '调查', ability: 'int' }, { name: '自然', ability: 'int' },
      { name: '宗教', ability: 'int' }, { name: '驯兽', ability: 'wis' },
      { name: '洞悉', ability: 'wis' }, { name: '医药', ability: 'wis' },
      { name: '察觉', ability: 'wis' },
      { name: '生存', ability: 'wis' }, { name: '欺瞒', ability: 'cha' },
      { name: '威吓', ability: 'cha' }, { name: '表演', ability: 'cha' },
      { name: '说服', ability: 'cha' }
    ],

    /* d20 检定：d20 + 属性修正 [+ 熟练加值] 对比 DC */
    skillCheck: {
      die: { count: 1, faces: 20 },
      formula: 'd20 + 属性修正 + (熟练时加熟练加值)',
      dc: {
        '非常容易': 5, '容易': 10, '中等': 15, '困难': 20, '非常困难': 25, '近乎不可能': 30
      },
      levels: [
        { id: 'critical', name: '大成功', label: '大成功！', cls: 'v-crit-success',
          rule: { type: 'nat', value: 20 }, note: '仅攻击检定：自然 20 自动命中且暴击' },
        { id: 'fumble', name: '大失败', label: '大失败！', cls: 'v-crit-fail',
          rule: { type: 'nat', value: 1 }, note: '仅攻击检定：自然 1 自动失手' },
        { id: 'success', name: '成功', label: '成功', cls: 'v-success',
          rule: { type: 'gteDC' }, note: '总结果 ≥ 难度等级 DC' },
        { id: 'failure', name: '失败', label: '失败', cls: 'v-fail',
          rule: { type: 'else' }, note: '总结果 < 难度等级 DC' }
      ],
      advantage: { dice: 2, keep: 'high', name: '优势', note: '掷两个 d20 取较高值' },
      disadvantage: { dice: 2, keep: 'low', name: '劣势', note: '掷两个 d20 取较低值' },
      contest: '双方各掷 d20+修正，高者胜；平局则由 GM 裁定',
      passivity: { note: '被动检定 = 10 + 属性修正 (+ 熟练加值，若适用)' }
    },

    /* 战斗 */
    combat: {
      attackRoll: { formula: 'd20 + 属性修正 + 熟练加值 对比 目标 AC', nat20: '必定命中且暴击', nat1: '必定失手' },
      damage: { formula: '武器/法术骰 + 属性修正', critical: '暴击时骰数翻倍' },
      actionEconomy: ['动作', '附赠动作', '反应', '移动'],
      conditions: ['目盲', '魅惑', '耳聋', '倒地', '恐慌', '束缚', '中毒', '昏迷', '震慑', '无力']
    },

    deathSave: {
      successThreshold: 3, failureThreshold: 3,
      rule: 'HP 为 0 且未稳定时在回合开始掷 d20：≥10 成功，≤9 失败；掷 20 恢复 1 HP，掷 1 计两次失败'
    },

    /* 常用标准数组（点值，非修正） */
    standardScores: [15, 14, 13, 12, 10, 8],

    /* 车卡：职业生命骰（首级取最大值） */
    hitDice: {
      '野蛮人': 12, '战士': 10, '圣武士': 10, '游侠': 10,
      '吟游诗人': 8, '牧师': 8, '德鲁伊': 8, '武僧': 8,
      '盗贼': 8, '邪术师': 8, '术士': 6, '法师': 6
    },

    /* 护甲表：dex 为 'full' 表示敏捷修正全加，数字表示上限；shield 额外 +2 */
    armor: [
      { name: '无甲', ac: 10, dex: 'full', note: '10 + DEX' },
      { name: '皮甲', ac: 11, dex: 'full' },
      { name: '镶钉皮甲', ac: 12, dex: 'full' },
      { name: '链甲衫', ac: 13, dex: 2 },
      { name: '胸甲', ac: 14, dex: 2 },
      { name: '半身板甲', ac: 15, dex: 2 },
      { name: '链甲', ac: 16, dex: 0 },
      { name: '板条甲', ac: 17, dex: 0 },
      { name: '板甲', ac: 18, dex: 0 }
    ],
    shieldBonus: 2,

    /* 车卡随机姓名素材 */
    names: {
      given: ['凯尔', '蕾娜', '索林', '艾拉', '加雷斯', '薇拉', '罗兰', '米拉',
              '奥德里克', '塞拉菲娜', '布兰', '伊芙', '德里克', '莉安'],
      title: ['·石盾', '·夜歌', '·灰烬', '·铁誓', '·晨星', '·影语']
    },

    classSkills: {
      "野蛮人": [
            "驯兽",
            "运动",
            "威吓",
            "自然",
            "察觉",
            "生存"
      ],
      "吟游诗人": [
            "体操",
            "驯兽",
            "奥秘",
            "运动",
            "欺瞒",
            "历史",
            "洞悉",
            "威吓",
            "调查",
            "医药",
            "自然",
            "察觉",
            "表演",
            "说服",
            "宗教",
            "巧手",
            "隐匿",
            "生存"
      ],
      "牧师": [
            "历史",
            "洞悉",
            "医药",
            "说服",
            "宗教"
      ],
      "德鲁伊": [
            "驯兽",
            "奥秘",
            "洞悉",
            "医药",
            "自然",
            "察觉",
            "宗教",
            "生存"
      ],
      "战士": [
            "体操",
            "驯兽",
            "运动",
            "历史",
            "洞悉",
            "威吓",
            "察觉",
            "生存"
      ],
      "武僧": [
            "体操",
            "运动",
            "历史",
            "洞悉",
            "宗教",
            "隐匿"
      ],
      "圣武士": [
            "运动",
            "洞悉",
            "威吓",
            "医药",
            "说服",
            "宗教"
      ],
      "游侠": [
            "驯兽",
            "运动",
            "洞悉",
            "调查",
            "自然",
            "察觉",
            "隐匿",
            "生存"
      ],
      "盗贼": [
            "体操",
            "运动",
            "欺瞒",
            "洞悉",
            "威吓",
            "调查",
            "察觉",
            "表演",
            "说服",
            "巧手",
            "隐匿"
      ],
      "术士": [
            "奥秘",
            "欺瞒",
            "洞悉",
            "威吓",
            "说服",
            "宗教"
      ],
      "邪术师": [
            "奥秘",
            "欺瞒",
            "历史",
            "威吓",
            "调查",
            "自然",
            "宗教"
      ],
      "法师": [
            "奥秘",
            "历史",
            "洞悉",
            "调查",
            "医药",
            "宗教"
      ]
},

    /* 主持助手：西幻史诗风内容 */
    scenes: {
      eerie: [
        '古道的雾气裹着松脂与铁锈的味道。远处残破的箭塔上，一盏灯孤独地亮着——按理说那座塔已经荒废了百年。',
        '吟游诗人的歌谣在这里戛然而止。风穿过石拱门，传来低语，像是有人正用一种古老的语言念诵你的名字。',
        '月光下，废弃祭坛的裂纹里渗出淡蓝色的微光。你脚边的符文石，正一点点变得温热。'
      ],
      horror: [
        '沉重的 oak 门在身后轰然合拢。火把的影子在石墙上抽搐，你听见铠甲拖过地面的声音——从甬道的另一端，缓缓逼近。',
        '王座上的骸骨戴着王冠，当你靠近时，它的下颌轻轻开合：「你终于来了。」',
        '地牢深处传来锁链挣断的脆响。湿冷的石壁上，不知何时多出了一道新鲜的抓痕，位置正好与你的肩膀齐平。'
      ],
      mystery: [
        '酒馆老板递来一封没有署名的信，火漆上印着一枚你从未见过的纹章——而信里写着的，是你今晨才做出的决定。',
        '古老卷轴上记载着一段预言，字迹在你注视时缓缓浮现：「当星辰错位，持剑者将背叛王座。」',
        '镇上所有人都说那座森林里没有路，可你手中的地图，分明标注着一条通往城堡地窖的小径。'
      ],
      action: [
        '号角声撕裂晨雾，城墙上箭雨齐发。身侧的盾牌猛地一沉——一支羽箭钉入木背，离你的咽喉只差三寸。',
        '巨龙从云层中俯冲而下，热浪扑面。地面在爪击下龟裂，火光映红了整座山谷。',
        '吊桥的绞盘发出不堪重负的呻吟。你必须在一分钟内冲过去，否则它将彻底断裂。'
      ]
    },
    events: [
      '一队巡逻的卫兵拦住去路，要求查验通行文书。',
      '旅途中遇到一位受伤的旅人，他声称知道一条捷径。',
      '深夜，营地外的篝火旁多了一双不属于任何人的脚印。',
      '当地领主召集冒险者，悬赏讨伐肆虐的怪物。',
      '一件传说中的魔法物品出现在拍卖会上，引来各路势力争夺。',
      '古老的封印出现裂痕，被囚禁的邪恶力量开始苏醒。',
      '你在酒馆里听到一首歌谣，歌词暗示着失落宝藏的线索。'
    ],
    clues: [
      '一枚刻有王朝徽记的古旧金币。',
      '沾着血迹的半张地图，标注着一处隐秘入口。',
      '刻满符文的石板，边缘已被岁月磨平。',
      '一支断折的羽箭，箭羽的颜色十分罕见。',
      '记录在羊皮卷上的一段残缺预言。',
      '一枚温热的龙鳞，散发着微弱的魔力波动。'
    ]
  };

  return {
    COC_RULES: COC_RULES,
    DND_RULES: DND_RULES
  };
});
