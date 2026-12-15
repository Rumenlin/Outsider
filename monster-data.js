/* Official DND entries derive from SRD 5.1 (CC BY 4.0), Wizards of the Coast. https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf. Chinese summaries and interface by this project; not complete statblocks. */
(function(root){'use strict';const api={
  "coc": [
    {
      "id": "coc-custom-0",
      "name": "食尸鬼",
      "glyph": "尸",
      "label": "尸",
      "color": "#6b5a3c",
      "hp": 13,
      "official": true,
      "source": "Chaosium · Mythos Monsters（平均样本）",
      "traits": "咬住后改为每轮持续 1D4，不再用爪击。以力量对抗挣脱。投射伤害减半向下取整。潜行 70%，聆听 70%。",
      "attacks": [
        {
          "name": "格斗",
          "skill": 40,
          "damage": "1d6+1d4"
        },
        {
          "name": "咬住 · 战技，持续伤害",
          "skill": 40,
          "damage": "1d4"
        }
      ],
      "stats": [
        80,
        65,
        65,
        65,
        65,
        65
      ],
      "dex": 65,
      "mov": 9,
      "mp": 13,
      "build": 1,
      "dodge": 40,
      "san": "0/1D6",
      "actions": 3,
      "defense": "half"
    },
    {
      "id": "coc-custom-1",
      "name": "深潜者",
      "glyph": "潜",
      "label": "潜",
      "color": "#6b5a3c",
      "hp": 13,
      "official": true,
      "source": "Chaosium · Mythos Monsters（平均样本）",
      "traits": "鳞甲抵消 1 点常规伤害。能在陆地与水下活动。",
      "attacks": [
        {
          "name": "格斗",
          "skill": 45,
          "damage": "1d6+1d4"
        }
      ],
      "stats": [
        70,
        50,
        80,
        50,
        65,
        50
      ],
      "dex": 50,
      "mov": "8 / 游泳 10",
      "mp": 10,
      "build": 1,
      "dodge": 25,
      "san": "0/1D6",
      "actions": 1,
      "defense": "scale"
    },
    {
      "id": "coc-custom-2",
      "name": "米·戈",
      "glyph": "米",
      "label": "米",
      "color": "#6b5a3c",
      "hp": 10,
      "official": true,
      "source": "Chaosium · Mythos Monsters（平均样本）",
      "traits": "穿刺伤害取骰式最低值。可以改用擒抱战技带走体格不大于自己的目标。",
      "attacks": [
        {
          "name": "格斗",
          "skill": 45,
          "damage": "1d6"
        }
      ],
      "stats": [
        50,
        50,
        50,
        70,
        65,
        65
      ],
      "dex": 70,
      "mov": "7 / 飞行 13",
      "mp": 13,
      "build": 0,
      "dodge": 35,
      "san": "0/1D6",
      "actions": 2,
      "defense": "minimum"
    },
    {
      "id": "coc-custom-3",
      "name": "教徒",
      "glyph": "教",
      "label": "教",
      "color": "#6b5a3c",
      "hp": 9,
      "official": false,
      "source": "项目自定义棋子预设；须按所用模组核对",
      "traits": "仅提供棋子生命预设，攻击与特殊能力由守密人依据模组填写。",
      "attacks": []
    },
    {
      "id": "coc-custom-4",
      "name": "猎犬",
      "glyph": "猎",
      "label": "猎",
      "color": "#65534c",
      "hp": 8,
      "official": true,
      "source": "Chaosium · Beasts（平均样本）",
      "traits": "普通犬，聆听 75%，嗅觉 90%。与庭达罗斯的猎犬无关。",
      "attacks": [
        {
          "name": "格斗",
          "skill": 50,
          "damage": "1d6"
        }
      ],
      "stats": [
        35,
        50,
        35,
        70,
        null,
        35
      ],
      "dex": 70,
      "mov": 12,
      "mp": null,
      "build": -1,
      "dodge": 42,
      "san": null,
      "actions": 1,
      "armor": 0,
      "defense": "none"
    },
    {
      "id": "coc-custom-5",
      "name": "无形眷族",
      "glyph": "？",
      "label": "？",
      "color": "#6b5a3c",
      "hp": 17,
      "official": true,
      "source": "Chaosium · Mythos Monsters（平均样本）",
      "traits": "免疫物理武器伤害。吞咬 30%，每轮至多一次。消化时不能移动。其他效果由守密人判断。",
      "attacks": [
        {
          "name": "格斗",
          "skill": 60,
          "damage": "2d6+2d6"
        }
      ],
      "stats": [
        90,
        50,
        120,
        95,
        65,
        50
      ],
      "dex": 95,
      "mov": 12,
      "mp": 10,
      "build": 3,
      "dodge": 47,
      "san": "1/1D10",
      "actions": 2,
      "defense": "immune"
    },
    {
      "id": "coc-corbitt",
      "name": "沃尔特·科尔比特",
      "glyph": "科",
      "label": "科",
      "color": "#7a354e",
      "hp": 16,
      "official": true,
      "source": "Chaosium Quick-Start 印刷第30–31页（含模组剧透）",
      "traits": "POW90，闪避17，聆听60，潜行72。肉体防护护甲2d6需开场投掷并逐点消耗；看到其移动SAN损失1/1d8。支配术消耗1MP并与目标POW对抗，成功影响1d6+1轮。特殊效果由守密人执行。",
      "attacks": [
        {
          "name": "格斗",
          "skill": 50,
          "damage": "1d3+1d4"
        }
      ]
    },
    {
      "id": "coc-hybrid",
      "name": "深潜者混血",
      "hp": 11,
      "stats": [
        65,
        65,
        50,
        65,
        65,
        50
      ],
      "dex": 65,
      "mov": "8 / 游泳 8",
      "mp": 10,
      "build": 0,
      "dodge": 30,
      "san": "0/1D4",
      "actions": 1,
      "defense": "none",
      "traits": "外貌 35，游泳 60%，潜行 46%，聆听 50%。外观严重异化时理智损失另行裁定。",
      "official": true,
      "source": "Chaosium · Mythos Monsters（平均样本）",
      "attacks": [
        {
          "name": "格斗",
          "skill": 45,
          "damage": "1d3"
        }
      ],
      "glyph": "深",
      "label": "深",
      "color": "#376561"
    },
    {
      "id": "coc-rat",
      "name": "鼠怪",
      "hp": 4,
      "stats": [
        10,
        35,
        5,
        90,
        50,
        35
      ],
      "dex": 90,
      "mov": 9,
      "mp": 7,
      "build": -2,
      "dodge": 45,
      "san": "0/1D6",
      "actions": 1,
      "defense": "none",
      "traits": "奔跑中被攻击时，攻击者用一枚惩罚骰。潜行 75%。生前熟识它的目击者理智损失改为 1/1D8。",
      "official": true,
      "source": "Chaosium · Mythos Monsters（平均样本）",
      "attacks": [
        {
          "name": "格斗",
          "skill": 35,
          "damage": "1d4-2"
        }
      ],
      "glyph": "鼠",
      "label": "鼠",
      "color": "#376561"
    },
    {
      "id": "coc-mummy",
      "name": "木乃伊",
      "hp": 14,
      "stats": [
        105,
        80,
        65,
        35,
        55,
        75
      ],
      "dex": 35,
      "mov": 6,
      "mp": 15,
      "build": 2,
      "dodge": 17,
      "san": "1/1D8",
      "actions": 2,
      "traits": "护甲 2。贯穿伤害减半，由守密人裁定。",
      "armor": 2,
      "defense": "scale",
      "official": true,
      "source": "Chaosium · Traditional Horrors（平均样本）",
      "attacks": [
        {
          "name": "格斗",
          "skill": 70,
          "damage": "1d6+1d6"
        }
      ],
      "glyph": "木",
      "label": "木",
      "color": "#65534c"
    },
    {
      "id": "coc-vampire",
      "name": "吸血鬼",
      "hp": 11,
      "stats": [
        105,
        65,
        50,
        50,
        65,
        65
      ],
      "dex": 50,
      "mov": 10,
      "mp": 13,
      "build": 1,
      "dodge": 25,
      "san": "遭袭 0/1D4；变形 1/1D3",
      "actions": 1,
      "traits": "凝视进行意志对抗。可重塑躯体。潜行 70%。",
      "armor": 0,
      "defense": "none",
      "official": true,
      "source": "Chaosium · Traditional Horrors（平均样本）",
      "attacks": [
        {
          "name": "格斗",
          "skill": 50,
          "damage": "1d4+1d4"
        }
      ],
      "glyph": "吸",
      "label": "吸",
      "color": "#65534c"
    },
    {
      "id": "coc-werewolf",
      "name": "狼人",
      "hp": 12,
      "stats": [
        105,
        65,
        55,
        65,
        20,
        65
      ],
      "dex": 65,
      "mov": 12,
      "mp": 13,
      "build": 1,
      "dodge": 32,
      "san": "目击 0/1D8；变形 0/1D3",
      "actions": 2,
      "traits": "人狼形态护甲 1，每轮再生 1 点，由守密人结算。",
      "armor": 1,
      "defense": "scale",
      "official": true,
      "source": "Chaosium · Traditional Horrors（平均样本）",
      "attacks": [
        {
          "name": "格斗",
          "skill": 50,
          "damage": "1d8+1d4"
        }
      ],
      "glyph": "狼",
      "label": "狼",
      "color": "#65534c"
    },
    {
      "id": "coc-zombie",
      "name": "僵尸",
      "hp": 14,
      "stats": [
        80,
        80,
        65,
        35,
        null,
        5
      ],
      "dex": 35,
      "mov": "6 / 非蹒跚时 8",
      "mp": 1,
      "build": 1,
      "dodge": null,
      "san": "0/1D8",
      "actions": 1,
      "traits": "不能闪避。身体重伤可造成肢体损失，其他躯干伤害忽略。",
      "armor": 0,
      "defense": "none",
      "official": true,
      "source": "Chaosium · Traditional Horrors（平均样本）",
      "attacks": [
        {
          "name": "格斗",
          "skill": 30,
          "damage": "1d3+1d4"
        }
      ],
      "glyph": "僵",
      "label": "僵",
      "color": "#65534c"
    },
    {
      "id": "coc-bear",
      "name": "黑熊",
      "hp": 16,
      "stats": [
        100,
        65,
        100,
        50,
        null,
        50
      ],
      "dex": 50,
      "mov": 12,
      "mp": null,
      "build": 3,
      "dodge": 25,
      "san": null,
      "actions": 2,
      "traits": "护甲 3。聆听 75%，嗅探猎物 70%。",
      "armor": 3,
      "defense": "scale",
      "official": true,
      "source": "Chaosium · Beasts（平均样本）",
      "attacks": [
        {
          "name": "格斗",
          "skill": 40,
          "damage": "1d6+2d6"
        }
      ],
      "glyph": "黑",
      "label": "黑",
      "color": "#65534c"
    },
    {
      "id": "coc-wolf",
      "name": "狼",
      "hp": 9,
      "stats": [
        65,
        50,
        40,
        65,
        null,
        50
      ],
      "dex": 65,
      "mov": 12,
      "mp": null,
      "build": 0,
      "dodge": 32,
      "san": null,
      "actions": 1,
      "traits": "皮毛护甲 1。嗅觉追踪 90%，侦查 60%。",
      "armor": 1,
      "defense": "scale",
      "official": true,
      "source": "Chaosium · Beasts（平均样本）",
      "attacks": [
        {
          "name": "格斗",
          "skill": 50,
          "damage": "1d8"
        }
      ],
      "glyph": "狼",
      "label": "狼",
      "color": "#65534c"
    },
    {
      "id": "coc-croc",
      "name": "尼罗鳄",
      "hp": 22,
      "stats": [
        130,
        90,
        130,
        35,
        null,
        50
      ],
      "dex": 35,
      "mov": "6 / 游泳 8",
      "mp": null,
      "build": 3,
      "dodge": 17,
      "san": null,
      "actions": 1,
      "traits": "护甲 5。水下潜行 80%。咬住后续效果由守密人处理。",
      "armor": 5,
      "defense": "scale",
      "official": true,
      "source": "Chaosium · Beasts（平均样本）",
      "attacks": [
        {
          "name": "格斗",
          "skill": 50,
          "damage": "2d6"
        }
      ],
      "glyph": "尼",
      "label": "尼",
      "color": "#65534c"
    },
    {
      "id": "coc-thug",
      "name": "打手",
      "glyph": "手",
      "label": "手",
      "color": "#6b5a3c",
      "hp": 12,
      "official": false,
      "source": "项目 NPC（非规则书怪物条目）· 按 COC7 人类平均属性折算",
      "traits": "1920 年代私酒帮的打手。多为钱卖命，士气崩溃后交代所知道的，不主动拼命。",
      "attacks": [
        {
          "name": "殴斗",
          "skill": 55,
          "damage": "1d3+1d4"
        },
        {
          "name": ".38 左轮",
          "skill": 45,
          "damage": "1d10"
        }
      ],
      "stats": [
        65,
        60,
        60,
        55,
        45,
        50
      ],
      "dex": 55,
      "mov": 8,
      "mp": 9,
      "build": 1,
      "dodge": 27,
      "san": "0/1D4（目击同伙惨死）",
      "actions": 1,
      "defense": "none",
      "armor": 0
    },
    {
      "id": "coc-officiant",
      "name": "司仪",
      "glyph": "仪",
      "label": "仪",
      "color": "#6a5a6e",
      "hp": 11,
      "official": false,
      "source": "项目 NPC（非规则书怪物条目）· 按 COC7 人类平均属性折算",
      "traits": "结社仪式的主持者。会以 POW 对抗施放召唤与护身仪式；是否生效由守密人裁定，程序不自动结算。",
      "attacks": [
        {
          "name": "殴斗",
          "skill": 45,
          "damage": "1d3"
        },
        {
          "name": ".32 手枪",
          "skill": 40,
          "damage": "1d8"
        }
      ],
      "stats": [
        55,
        55,
        60,
        50,
        70,
        65
      ],
      "dex": 50,
      "mov": 7,
      "mp": 14,
      "build": 0,
      "dodge": 25,
      "san": "0/1D6（目击仪式）",
      "actions": 1,
      "defense": "none",
      "armor": 0
    },
    {
      "id": "coc-shoggoth",
      "name": "修格斯",
      "glyph": "修",
      "label": "修",
      "color": "#5c6a63",
      "hp": 48,
      "official": true,
      "source": "COC 7e 规则书 · 神话生物（Shoggoth）｜本库 HP 按 CON 160 / SIZ 320 折算为 48",
      "traits": "原生质团块，能临时生出眼与肢体。免疫物理武器伤害的一半，火焰与电击照常结算。首领级威胁，守密人应提前给出退路。",
      "attacks": [
        {
          "name": "碾压",
          "skill": 55,
          "damage": "2d6+7d6"
        }
      ],
      "stats": [
        320,
        160,
        320,
        35,
        100,
        10
      ],
      "dex": 35,
      "mov": 8,
      "mp": 20,
      "build": 8,
      "dodge": 17,
      "san": "1D6/1D20",
      "actions": 2,
      "defense": "half",
      "armor": 2
    }
  ],
  "dnd": [
    {
      "id": "dnd-goblin",
      "name": "哥布林",
      "glyph": "哥",
      "label": "哥",
      "color": "#6b5a3c",
      "hp": 7,
      "ac": 15,
      "official": true,
      "source": "DND SRD 5.1 PDF 第315页",
      "traits": "灵巧逃脱：每回合可用附赠动作撤离或躲藏。",
      "attacks": [
        {
          "name": "弯刀",
          "bonus": 4,
          "damage": "1d6+2"
        },
        {
          "name": "短弓",
          "bonus": 4,
          "damage": "1d6+2"
        }
      ],
      "dex": 14
    },
    {
      "id": "dnd-skeleton",
      "name": "骷髅",
      "glyph": "骷",
      "label": "骷",
      "color": "#6b5a3c",
      "hp": 13,
      "ac": 13,
      "official": true,
      "source": "DND SRD 5.1 PDF 第346页",
      "traits": "钝击易伤；毒素免疫；力竭、中毒状态免疫。",
      "attacks": [
        {
          "name": "短剑",
          "bonus": 4,
          "damage": "1d6+2"
        },
        {
          "name": "短弓",
          "bonus": 4,
          "damage": "1d6+2"
        }
      ],
      "dex": 14
    },
    {
      "id": "dnd-wolf",
      "name": "狼",
      "glyph": "狼",
      "label": "狼",
      "color": "#6b5a3c",
      "hp": 11,
      "ac": 13,
      "official": true,
      "source": "DND SRD 5.1 PDF 第393页",
      "traits": "敏锐听觉和嗅觉；集群战术；啮咬命中需 DC11 力量豁免，失败倒地。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 4,
          "damage": "2d4+2"
        }
      ],
      "dex": 15
    },
    {
      "id": "dnd-ghoul",
      "name": "食尸鬼",
      "glyph": "尸",
      "label": "尸",
      "color": "#6b5a3c",
      "hp": 22,
      "ac": 12,
      "official": true,
      "source": "DND SRD 5.1 PDF 第312页",
      "traits": "爪击非精灵、非不死生物需 DC10 体质豁免，失败麻痹1分钟；每回合结束重复豁免。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 2,
          "damage": "2d6+2"
        },
        {
          "name": "爪击",
          "bonus": 4,
          "damage": "2d4+2"
        }
      ],
      "dex": 15
    },
    {
      "id": "dnd-zombie",
      "name": "僵尸",
      "glyph": "僵",
      "label": "僵",
      "color": "#6b5a3c",
      "hp": 22,
      "ac": 8,
      "official": true,
      "source": "DND SRD 5.1 PDF 第356页",
      "traits": "亡灵坚韧：降至0HP时进行 DC(5+伤害)体质豁免；光耀或暴击除外。成功留1HP。",
      "attacks": [
        {
          "name": "猛击",
          "bonus": 3,
          "damage": "1d6+1"
        }
      ],
      "dex": 6
    },
    {
      "id": "dnd-ogre",
      "name": "食人魔",
      "glyph": "魔",
      "label": "魔",
      "color": "#6b5a3c",
      "hp": 59,
      "ac": 11,
      "official": true,
      "source": "DND SRD 5.1 PDF 第336页",
      "traits": "大型巨人；移动40尺。",
      "attacks": [
        {
          "name": "巨棒",
          "bonus": 6,
          "damage": "2d8+4"
        },
        {
          "name": "标枪",
          "bonus": 6,
          "damage": "2d6+4"
        }
      ],
      "dex": 8
    },
    {
      "id": "dnd-troll",
      "name": "巨魔",
      "glyph": "巨",
      "label": "巨",
      "color": "#6b5a3c",
      "hp": 84,
      "ac": 15,
      "official": true,
      "source": "DND SRD 5.1 PDF 第351页",
      "traits": "多重攻击：啮咬一次、爪击两次；回合开始再生10HP，受火焰或强酸伤害时下回合不再生。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 7,
          "damage": "1d6+4"
        },
        {
          "name": "爪击",
          "bonus": 7,
          "damage": "2d6+4"
        }
      ],
      "dex": 13
    },
    {
      "id": "dnd-wight",
      "name": "尸妖",
      "glyph": "妖",
      "label": "妖",
      "color": "#6b5a3c",
      "hp": 45,
      "ac": 14,
      "official": true,
      "source": "DND SRD 5.1 PDF 第354页",
      "traits": "多重攻击两次，可用生命汲取替代一次长剑；汲取需 DC13 体质豁免，失败降低最大HP；日光敏感。",
      "attacks": [
        {
          "name": "长剑",
          "bonus": 4,
          "damage": "1d8+2"
        },
        {
          "name": "长弓",
          "bonus": 4,
          "damage": "1d8+2"
        },
        {
          "name": "生命汲取",
          "bonus": 4,
          "damage": "1d6+2"
        }
      ],
      "dex": 14
    },
    {
      "id": "dnd-cult-fanatic",
      "name": "狂热教徒",
      "glyph": "狂",
      "label": "狂",
      "color": "#6b5a3c",
      "hp": 33,
      "ac": 13,
      "official": true,
      "source": "DND SRD 5.1 PDF 第398页",
      "traits": "多重攻击两次；法术DC11，法术攻击+3；1环4槽、2环3槽。",
      "attacks": [
        {
          "name": "匕首",
          "bonus": 4,
          "damage": "1d4+2"
        }
      ],
      "dex": 14
    },
    {
      "id": "dnd-cultist",
      "name": "教徒",
      "glyph": "教",
      "label": "教",
      "color": "#6b5a3c",
      "hp": 9,
      "ac": 12,
      "official": true,
      "source": "DND SRD 5.1 PDF 第398页",
      "traits": "黑暗献身：对魅惑和恐惧的豁免具有优势。",
      "attacks": [
        {
          "name": "弯刀",
          "bonus": 3,
          "damage": "1d6+1"
        }
      ],
      "dex": 12
    },
    {
      "id": "dnd-bandit",
      "name": "强盗",
      "glyph": "盗",
      "label": "盗",
      "color": "#6b5a3c",
      "hp": 11,
      "ac": 12,
      "official": true,
      "source": "DND SRD 5.1 PDF 第396页",
      "traits": "可扮演劫匪、海盗或受雇打手，敌对性由剧本决定。",
      "attacks": [
        {
          "name": "弯刀",
          "bonus": 3,
          "damage": "1d6+1"
        },
        {
          "name": "轻弩",
          "bonus": 3,
          "damage": "1d8+1"
        }
      ],
      "dex": 12
    },
    {
      "id": "dnd-giant-spider",
      "name": "巨蜘蛛",
      "glyph": "蛛",
      "label": "蛛",
      "color": "#6b5a3c",
      "hp": 26,
      "ac": 14,
      "official": true,
      "source": "DND SRD 5.1 PDF 第379页",
      "traits": "蛛爬、蛛网感知；啮咬追加 DC11 体质豁免的2d8毒素（成功减半）；蛛网攻击+5，充能5–6。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 5,
          "damage": "1d8+3"
        }
      ],
      "dex": 16
    },
    {
      "id": "dnd-orc",
      "name": "兽人",
      "glyph": "兽",
      "label": "兽",
      "color": "#6b7a4a",
      "hp": 15,
      "ac": 13,
      "official": true,
      "source": "DND SRD 5.1 · Orc（挑战等级 1/2）",
      "traits": "侵略性：附赠动作可朝看得见的敌对生物移动，最多自身速度。",
      "attacks": [
        {
          "name": "巨斧",
          "bonus": 5,
          "damage": "1d12+3"
        },
        {
          "name": "标枪（30/120 尺）",
          "bonus": 5,
          "damage": "1d6+3"
        }
      ],
      "dex": 12
    },
    {
      "id": "dnd-hobgoblin",
      "name": "大地精",
      "glyph": "地",
      "label": "地",
      "color": "#8a5a3c",
      "hp": 11,
      "ac": 18,
      "official": true,
      "source": "DND SRD 5.1 · Hobgoblin（挑战等级 1/2）",
      "traits": "军阵优势：目标 5 尺内有看得见的盟友时，武器攻击额外造成 2D6 伤害。穿戴链甲持盾。",
      "attacks": [
        {
          "name": "长剑",
          "bonus": 3,
          "damage": "1d8+1"
        },
        {
          "name": "长弓（150/600 尺）",
          "bonus": 3,
          "damage": "1d8+1"
        }
      ],
      "dex": 12
    },
    {
      "id": "dnd-bugbear",
      "name": "熊地精",
      "glyph": "熊",
      "label": "熊",
      "color": "#7a6440",
      "hp": 27,
      "ac": 16,
      "official": true,
      "source": "DND SRD 5.1 · Bugbear（挑战等级 1）",
      "traits": "蛮力：近战武器命中时，武器伤害骰多掷一颗。突袭：首轮对未行动目标攻击有优势，命中额外 2D6。",
      "attacks": [
        {
          "name": "钉头锤",
          "bonus": 4,
          "damage": "2d8+2"
        },
        {
          "name": "标枪（30/120 尺）",
          "bonus": 4,
          "damage": "2d6+2"
        }
      ],
      "dex": 14
    },
    {
      "id": "dnd-specter",
      "name": "幽魂",
      "glyph": "幽",
      "label": "幽",
      "color": "#7e9bbb",
      "hp": 22,
      "ac": 12,
      "official": true,
      "source": "DND SRD 5.1 · Specter（挑战等级 1）",
      "traits": "虚体移动：可穿过生物与物件。日光敏感：阳光下攻击与感知检定有劣势。对非魔法武器伤害有抗性，免疫黯蚀与毒素。",
      "attacks": [
        {
          "name": "生命吸取",
          "bonus": 4,
          "damage": "3d6"
        }
      ],
      "dex": 14
    },
    {
      "id": "dnd-gargoyle",
      "name": "石像鬼",
      "glyph": "石",
      "label": "石",
      "color": "#8a8f8a",
      "hp": 52,
      "ac": 15,
      "official": true,
      "source": "DND SRD 5.1 · Gargoyle（挑战等级 2）",
      "traits": "伪装外观：静止不动时与石雕无异。对非魔法（非精金）钝击、穿刺、挥砍有抗性；免疫毒素与石化。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 4,
          "damage": "1d6+2"
        },
        {
          "name": "爪击",
          "bonus": 4,
          "damage": "1d6+2"
        }
      ],
      "dex": 11
    },
    {
      "id": "dnd-dire-wolf",
      "name": "恐狼",
      "glyph": "恐",
      "label": "恐",
      "color": "#5f5445",
      "hp": 37,
      "ac": 14,
      "official": true,
      "source": "DND SRD 5.1 · Dire Wolf（挑战等级 1）",
      "traits": "敏锐听觉与嗅觉；集群战术：目标 5 尺内有未失能的盟友时攻击有优势。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 5,
          "damage": "2d6+3"
        }
      ],
      "dex": 15
    },
    {
      "id": "dnd-giant-rat",
      "name": "巨鼠",
      "glyph": "鼠",
      "label": "鼠",
      "color": "#7c7466",
      "hp": 7,
      "ac": 12,
      "official": true,
      "source": "DND SRD 5.1 · Giant Rat（挑战等级 1/8）",
      "traits": "敏锐嗅觉；集群战术：目标 5 尺内有未失能的盟友时攻击有优势。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 4,
          "damage": "1d4+2"
        }
      ],
      "dex": 15
    },
    {
      "id": "dnd-mimic",
      "name": "拟身怪",
      "glyph": "拟",
      "label": "拟",
      "color": "#6d6b52",
      "hp": 58,
      "ac": 12,
      "official": true,
      "source": "DND SRD 5.1 · Mimic（挑战等级 2）",
      "traits": "变形：可变形成任意等体积物件。黏着：被伪足击中的目标被黏住（逃脱 DC 13）。伪装：静止时与物件无异。免疫强酸，免疫倒地。",
      "attacks": [
        {
          "name": "伪足",
          "bonus": 5,
          "damage": "1d8+3"
        },
        {
          "name": "啮咬",
          "bonus": 5,
          "damage": "1d8+3+1d8"
        }
      ],
      "dex": 12
    },
    {
      "id": "dnd-gray-ooze",
      "name": "灰泥怪",
      "glyph": "泥",
      "label": "泥",
      "color": "#77857b",
      "hp": 22,
      "ac": 8,
      "official": true,
      "source": "DND SRD 5.1 · Gray Ooze（挑战等级 1/2）",
      "traits": "无定形：可挤过窄缝。腐蚀金属：接触非魔法金属使其腐蚀。伪装：静止时与湿石无异。抗强酸、寒冷、火焰，免疫目盲等多项状态。",
      "attacks": [
        {
          "name": "伪足",
          "bonus": 3,
          "damage": "1d6+1+2d6"
        }
      ],
      "dex": 6
    },
    {
      "id": "dnd-wisp",
      "name": "鬼火",
      "glyph": "火",
      "label": "火",
      "color": "#7fa0a6",
      "hp": 22,
      "ac": 19,
      "official": true,
      "source": "DND SRD 5.1 · Will-o'-Wisp（挑战等级 2）",
      "traits": "虚体移动；可变照明（可熄灭或照亮至 60 尺）；吸取生命：附近有濒死生物时令其死亡并恢复 2D8 生命。免疫多项状态，抗多种伤害。",
      "attacks": [
        {
          "name": "电击",
          "bonus": 4,
          "damage": "2d8"
        }
      ],
      "dex": 28
    },
    {
      "id": "dnd-young-red-dragon",
      "name": "青年红龙",
      "glyph": "龙",
      "label": "龙",
      "color": "#b84332",
      "hp": 178,
      "ac": 18,
      "dex": 10,
      "official": true,
      "source": "DND SRD 5.1 · Young Red Dragon（挑战等级 10）",
      "traits": "多重攻击：一次啮咬和两次爪击。免疫火焰。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 10,
          "damage": "2d10+6+1d6"
        },
        {
          "name": "爪击",
          "bonus": 10,
          "damage": "2d6+6"
        }
      ],
      "specialActions": [
        {
          "name": "火焰吐息",
          "damage": "16d6",
          "save": {
            "ability": "dex",
            "dc": 17,
            "half": true
          },
          "area": "30尺锥形",
          "recharge": "5–6",
          "note": "豁免成功伤害减半。"
        }
      ],
      "size": "large",
      "speed": {
        "walk": "40 ft.",
        "climb": "40 ft.",
        "fly": "80 ft."
      },
      "cr": 10
    },
    {
      "id": "dnd-young-blue-dragon",
      "name": "青年蓝龙",
      "glyph": "龙",
      "label": "龙",
      "color": "#4d7cac",
      "hp": 152,
      "ac": 18,
      "dex": 10,
      "official": true,
      "source": "DND SRD 5.1 · Young Blue Dragon（挑战等级 9）",
      "traits": "多重攻击：一次啮咬和两次爪击。免疫闪电。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 9,
          "damage": "2d10+5+1d10"
        },
        {
          "name": "爪击",
          "bonus": 9,
          "damage": "2d6+5"
        }
      ],
      "specialActions": [
        {
          "name": "闪电吐息",
          "damage": "10d10",
          "save": {
            "ability": "dex",
            "dc": 16,
            "half": true
          },
          "area": "60尺线形",
          "recharge": "5–6",
          "note": "豁免成功伤害减半。"
        }
      ],
      "size": "large",
      "speed": {
        "walk": "40 ft.",
        "burrow": "20 ft.",
        "fly": "80 ft."
      },
      "cr": 9
    },
    {
      "id": "dnd-young-green-dragon",
      "name": "青年绿龙",
      "glyph": "龙",
      "label": "龙",
      "color": "#508761",
      "hp": 136,
      "ac": 18,
      "dex": 12,
      "official": true,
      "source": "DND SRD 5.1 · Young Green Dragon（挑战等级 8）",
      "traits": "多重攻击：一次啮咬和两次爪击。免疫毒素伤害和中毒状态；水陆两栖。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 7,
          "damage": "2d10+4+2d6"
        },
        {
          "name": "爪击",
          "bonus": 7,
          "damage": "2d6+4"
        }
      ],
      "specialActions": [
        {
          "name": "毒气吐息",
          "damage": "12d6",
          "save": {
            "ability": "con",
            "dc": 14,
            "half": true
          },
          "area": "30尺锥形",
          "recharge": "5–6",
          "note": "豁免成功伤害减半。"
        }
      ],
      "size": "large",
      "speed": {
        "walk": "40 ft.",
        "fly": "80 ft.",
        "swim": "40 ft."
      },
      "cr": 8
    },
    {
      "id": "dnd-young-black-dragon",
      "name": "青年黑龙",
      "glyph": "龙",
      "label": "龙",
      "color": "#526263",
      "hp": 127,
      "ac": 18,
      "dex": 14,
      "official": true,
      "source": "DND SRD 5.1 · Young Black Dragon（挑战等级 7）",
      "traits": "多重攻击：一次啮咬和两次爪击。免疫强酸；水陆两栖。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 7,
          "damage": "2d10+4+1d8"
        },
        {
          "name": "爪击",
          "bonus": 7,
          "damage": "2d6+4"
        }
      ],
      "specialActions": [
        {
          "name": "强酸吐息",
          "damage": "11d8",
          "save": {
            "ability": "dex",
            "dc": 14,
            "half": true
          },
          "area": "30尺线形",
          "recharge": "5–6",
          "note": "豁免成功伤害减半。"
        }
      ],
      "size": "large",
      "speed": {
        "walk": "40 ft.",
        "fly": "80 ft.",
        "swim": "40 ft."
      },
      "cr": 7
    },
    {
      "id": "dnd-young-white-dragon",
      "name": "青年白龙",
      "glyph": "龙",
      "label": "龙",
      "color": "#b5ccd0",
      "hp": 133,
      "ac": 17,
      "dex": 10,
      "official": true,
      "source": "DND SRD 5.1 · Young White Dragon（挑战等级 6）",
      "traits": "多重攻击：一次啮咬和两次爪击。免疫寒冷；冰行可攀爬冰面且不受冰雪困难地形影响。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 7,
          "damage": "2d10+4+1d8"
        },
        {
          "name": "爪击",
          "bonus": 7,
          "damage": "2d6+4"
        }
      ],
      "specialActions": [
        {
          "name": "寒冷吐息",
          "damage": "10d8",
          "save": {
            "ability": "con",
            "dc": 15,
            "half": true
          },
          "area": "30尺锥形",
          "recharge": "5–6",
          "note": "豁免成功伤害减半。"
        }
      ],
      "size": "large",
      "speed": {
        "walk": "40 ft.",
        "burrow": "20 ft.",
        "fly": "80 ft.",
        "swim": "40 ft."
      },
      "cr": 6
    },
    {
      "id": "dnd-adult-red-dragon",
      "name": "成年红龙",
      "glyph": "龙",
      "label": "龙",
      "color": "#bd4c32",
      "hp": 256,
      "ac": 19,
      "dex": 10,
      "official": true,
      "source": "DND SRD 5.1 · Adult Red Dragon（挑战等级 17）",
      "traits": "多重攻击：可先使用恐怖威仪，再进行一次啮咬和两次爪击。免疫火焰。传奇抗性每日3次；每轮3次传奇动作，可侦测、尾击或消耗2次动作使用振翼。振翼：10尺内生物进行DC22敏捷豁免，失败受到2D6+8钝击伤害并倒地；随后可飞行至多一半飞行速度。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 14,
          "damage": "2d10+8+2d6"
        },
        {
          "name": "爪击",
          "bonus": 14,
          "damage": "2d6+8"
        },
        {
          "name": "尾击",
          "bonus": 14,
          "damage": "2d8+8"
        }
      ],
      "specialActions": [
        {
          "name": "恐怖威仪",
          "damage": "",
          "save": {
            "ability": "wis",
            "dc": 19,
            "half": false
          },
          "area": "120尺内可见且可听见它的生物",
          "recharge": "",
          "note": "失败则恐慌1分钟；每回合结束时可重复豁免。"
        },
        {
          "name": "火焰吐息",
          "damage": "18d6",
          "save": {
            "ability": "dex",
            "dc": 21,
            "half": true
          },
          "area": "60尺锥形",
          "recharge": "5–6",
          "note": "豁免成功伤害减半。"
        }
      ],
      "size": "huge",
      "speed": {
        "walk": "40 ft.",
        "climb": "40 ft.",
        "fly": "80 ft."
      },
      "cr": 17
    },
    {
      "id": "dnd-wyvern",
      "name": "双足飞龙",
      "glyph": "龙",
      "label": "龙",
      "color": "#a18b52",
      "hp": 110,
      "ac": 13,
      "dex": 10,
      "official": true,
      "source": "DND SRD 5.1 · Wyvern（挑战等级 6）",
      "traits": "多重攻击：一次啮咬和一次毒尾刺；飞行时可用爪击代替其中一次攻击。毒尾刺命中后另处理毒素豁免。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 7,
          "damage": "2d6+4"
        },
        {
          "name": "爪击",
          "bonus": 7,
          "damage": "2d8+4"
        },
        {
          "name": "毒尾刺",
          "bonus": 7,
          "damage": "2d6+4"
        }
      ],
      "specialActions": [
        {
          "name": "毒尾刺 · 命中后毒素",
          "damage": "7d6",
          "save": {
            "ability": "con",
            "dc": 15,
            "half": true
          },
          "area": "被毒尾刺命中的目标",
          "recharge": "",
          "note": "仅在毒尾刺命中后处理；豁免成功毒素伤害减半。"
        }
      ],
      "size": "large",
      "speed": {
        "walk": "20 ft.",
        "fly": "80 ft."
      },
      "cr": 6
    },
    {
      "id": "dnd-griffon",
      "name": "狮鹫",
      "glyph": "怪兽",
      "label": "怪兽",
      "color": "#c5aa71",
      "hp": 59,
      "ac": 12,
      "dex": 15,
      "official": true,
      "source": "DND SRD 5.1 · Griffon（挑战等级 2）",
      "traits": "多重攻击：一次喙击和一次爪击。敏锐视觉：依赖视觉的感知（察觉）检定具有优势。",
      "attacks": [
        {
          "name": "喙击",
          "bonus": 6,
          "damage": "1d8+4"
        },
        {
          "name": "爪击",
          "bonus": 6,
          "damage": "2d6+4"
        }
      ],
      "specialActions": [],
      "size": "large",
      "speed": {
        "walk": "30 ft.",
        "fly": "80 ft."
      },
      "cr": 2
    },
    {
      "id": "dnd-owlbear",
      "name": "枭熊",
      "glyph": "怪兽",
      "label": "怪兽",
      "color": "#9e8258",
      "hp": 59,
      "ac": 13,
      "dex": 12,
      "official": true,
      "source": "DND SRD 5.1 · Owlbear（挑战等级 3）",
      "traits": "多重攻击：一次喙击和一次爪击。敏锐视觉与嗅觉：依赖视觉或嗅觉的感知（察觉）检定具有优势。",
      "attacks": [
        {
          "name": "喙击",
          "bonus": 7,
          "damage": "1d10+5"
        },
        {
          "name": "爪击",
          "bonus": 7,
          "damage": "2d8+5"
        }
      ],
      "specialActions": [],
      "size": "large",
      "speed": {
        "walk": "40 ft."
      },
      "cr": 3
    },
    {
      "id": "dnd-minotaur",
      "name": "牛头人",
      "glyph": "怪兽",
      "label": "怪兽",
      "color": "#987051",
      "hp": 76,
      "ac": 14,
      "dex": 11,
      "official": true,
      "source": "DND SRD 5.1 · Minotaur（挑战等级 3）",
      "traits": "冲锋：同回合直线移动至少10尺后顶撞命中，额外造成2D8穿刺伤害；目标须通过DC14力量豁免，否则被推开至多10尺并倒地。完美回忆走过的路径。鲁莽：本回合近战攻击可获优势，但至下回合开始前针对它的攻击也有优势。",
      "attacks": [
        {
          "name": "巨斧",
          "bonus": 6,
          "damage": "2d12+4"
        },
        {
          "name": "顶撞",
          "bonus": 6,
          "damage": "2d8+4"
        }
      ],
      "specialActions": [],
      "size": "large",
      "speed": {
        "walk": "40 ft."
      },
      "cr": 3
    },
    {
      "id": "dnd-chimera",
      "name": "奇美拉",
      "glyph": "怪兽",
      "label": "怪兽",
      "color": "#a78458",
      "hp": 114,
      "ac": 14,
      "dex": 11,
      "official": true,
      "source": "DND SRD 5.1 · Chimera（挑战等级 6）",
      "traits": "多重攻击：一次啮咬、一次顶撞和一次爪击；火焰吐息可用时，可代替啮咬或顶撞。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 7,
          "damage": "2d6+4"
        },
        {
          "name": "顶撞",
          "bonus": 7,
          "damage": "1d12+4"
        },
        {
          "name": "爪击",
          "bonus": 7,
          "damage": "2d6+4"
        }
      ],
      "specialActions": [
        {
          "name": "火焰吐息",
          "damage": "7d8",
          "save": {
            "ability": "dex",
            "dc": 15,
            "half": true
          },
          "area": "15尺锥形",
          "recharge": "5–6",
          "note": "豁免成功伤害减半。"
        }
      ],
      "size": "large",
      "speed": {
        "walk": "30 ft.",
        "fly": "60 ft."
      },
      "cr": 6
    },
    {
      "id": "dnd-hydra",
      "name": "多头蛇",
      "glyph": "怪兽",
      "label": "怪兽",
      "color": "#668c74",
      "hp": 172,
      "ac": 15,
      "dex": 12,
      "official": true,
      "source": "DND SRD 5.1 · Hydra（挑战等级 8）",
      "traits": "起始五颗头，多重攻击次数等于头数。单回合受到至少25点伤害则失去一颗头；全部头死去则死亡。回合结束时每颗失去的头长出两颗新头，每颗新生头恢复10HP；本回合受到火焰伤害则阻止再生。每颗额外的头提供一次仅用于借机攻击的额外反应；多头状态对多项状态豁免有优势。可屏息1小时，睡眠时至少一颗头保持清醒。",
      "attacks": [
        {
          "name": "啮咬",
          "bonus": 8,
          "damage": "1d10+5"
        }
      ],
      "specialActions": [],
      "size": "huge",
      "speed": {
        "walk": "30 ft.",
        "swim": "30 ft."
      },
      "cr": 8
    },
    {
      "id": "dnd-air-elemental",
      "name": "空气元素",
      "glyph": "空",
      "label": "空",
      "color": "#748f78",
      "hp": 90,
      "hpMax": 90,
      "ac": 15,
      "dex": 20,
      "size": "large",
      "speed": {
        "fly": "90 ft.",
        "hover": true
      },
      "official": true,
      "source": "DND5e SRD5.1 · Air Elemental",
      "traits": "气流形体与旋风需按条目裁定。",
      "attacks": [
        {
          "name": "Slam",
          "bonus": 8,
          "damage": "2d8+5",
          "text": "Melee Weapon Attack: +8 to hit, reach 5 ft., one target. Hit: 14 (2d8 + 5) bludgeoning damage."
        }
      ],
      "specialActions": [
        {
          "name": "Multiattack",
          "text": "The elemental makes two slam attacks.",
          "manual": true
        },
        {
          "name": "Whirlwind",
          "text": "Each creature in the elemental's space must make a DC 13 Strength saving throw. On a failure, a target takes 15 (3d8 + 2) bludgeoning damage and is flung up 20 feet away from the elemental in a random direction and knocked prone. If a thrown target strikes an object, such as a wall or floor, the target takes 3 (1d6) bludgeoning damage for every 10 feet it was thrown. If the target is thrown at another creature, that creature must succeed on a DC 13 Dexterity saving throw or take the same damage and be knocked prone.\nIf the saving throw is successful, the target takes half the bludgeoning damage and isn't flung away or knocked prone.",
          "manual": true
        }
      ],
      "description": "elemental · neutral",
      "design": "四向像素模型；形体遵守SRD怪物描述，特殊能力未声称全部自动实现。"
    },
    {
      "id": "dnd-earth-elemental",
      "name": "土元素",
      "glyph": "土",
      "label": "土",
      "color": "#748f78",
      "hp": 126,
      "hpMax": 126,
      "ac": 17,
      "dex": 8,
      "size": "large",
      "speed": {
        "walk": "30 ft.",
        "burrow": "30 ft."
      },
      "official": true,
      "source": "DND5e SRD5.1 · Earth Elemental",
      "traits": "土行与攻城怪物特性需按条目裁定。",
      "attacks": [
        {
          "name": "Slam",
          "bonus": 8,
          "damage": "2d8+5",
          "text": "Melee Weapon Attack: +8 to hit, reach 10 ft., one target. Hit: 14 (2d8 + 5) bludgeoning damage."
        }
      ],
      "specialActions": [
        {
          "name": "Multiattack",
          "text": "The elemental makes two slam attacks.",
          "manual": true
        }
      ],
      "description": "elemental · neutral",
      "design": "四向像素模型；形体遵守SRD怪物描述，特殊能力未声称全部自动实现。"
    },
    {
      "id": "dnd-fire-elemental",
      "name": "火元素",
      "glyph": "火",
      "label": "火",
      "color": "#748f78",
      "hp": 102,
      "hpMax": 102,
      "ac": 13,
      "dex": 17,
      "size": "large",
      "speed": {
        "walk": "50 ft."
      },
      "official": true,
      "source": "DND5e SRD5.1 · Fire Elemental",
      "traits": "火焰形体、点燃与水敏弱点需按条目裁定。",
      "attacks": [
        {
          "name": "Touch",
          "bonus": 6,
          "damage": "2d6+3",
          "text": "Melee Weapon Attack: +6 to hit, reach 5 ft., one target. Hit: 10 (2d6 + 3) fire damage. If the target is a creature or a flammable object, it ignites. Until a creature takes an action to douse the fire, the target takes 5 (1d10) fire damage at the start of each of its turns."
        }
      ],
      "specialActions": [
        {
          "name": "Multiattack",
          "text": "The elemental makes two touch attacks.",
          "manual": true
        }
      ],
      "description": "elemental · neutral",
      "design": "四向像素模型；形体遵守SRD怪物描述，特殊能力未声称全部自动实现。"
    },
    {
      "id": "dnd-water-elemental",
      "name": "水元素",
      "glyph": "水",
      "label": "水",
      "color": "#748f78",
      "hp": 114,
      "hpMax": 114,
      "ac": 14,
      "dex": 14,
      "size": "large",
      "speed": {
        "walk": "30 ft.",
        "swim": "90 ft."
      },
      "official": true,
      "source": "DND5e SRD5.1 · Water Elemental",
      "traits": "水形体与席卷需按条目裁定。",
      "attacks": [
        {
          "name": "Slam",
          "bonus": 7,
          "damage": "2d8+4",
          "text": "Melee Weapon Attack: +7 to hit, reach 5 ft., one target. Hit: 13 (2d8 + 4) bludgeoning damage."
        }
      ],
      "specialActions": [
        {
          "name": "Multiattack",
          "text": "The elemental makes two slam attacks.",
          "manual": true
        },
        {
          "name": "Whelm",
          "text": "Each creature in the elemental's space must make a DC 15 Strength saving throw. On a failure, a target takes 13 (2d8 + 4) bludgeoning damage. If it is Large or smaller, it is also grappled (escape DC 14). Until this grapple ends, the target is restrained and unable to breathe unless it can breathe water. If the saving throw is successful, the target is pushed out of the elemental's space.\nThe elemental can grapple one Large creature or up to two Medium or smaller creatures at one time. At the start of each of the elemental's turns, each target grappled by it takes 13 (2d8 + 4) bludgeoning damage. A creature within 5 feet of the elemental can pull a creature or object out of it by taking an action to make a DC 14 Strength and succeeding.",
          "manual": true
        }
      ],
      "description": "elemental · neutral",
      "design": "四向像素模型；形体遵守SRD怪物描述，特殊能力未声称全部自动实现。"
    },
    {
      "id": "dnd-gelatinous-cube",
      "name": "胶质方块",
      "glyph": "胶",
      "label": "胶",
      "color": "#748f78",
      "hp": 84,
      "hpMax": 84,
      "ac": 6,
      "dex": 3,
      "size": "large",
      "speed": {
        "walk": "15 ft."
      },
      "official": true,
      "source": "DND5e SRD5.1 · Gelatinous Cube",
      "traits": "透明与吞噬需按条目裁定；棋子身体仍保持实体像素。",
      "attacks": [
        {
          "name": "Pseudopod",
          "bonus": 4,
          "damage": "3d6",
          "text": "Melee Weapon Attack: +4 to hit, reach 5 ft., one creature. Hit: 10 (3d6) acid damage."
        }
      ],
      "specialActions": [
        {
          "name": "Engulf",
          "text": "The cube moves up to its speed. While doing so, it can enter Large or smaller creatures' spaces. Whenever the cube enters a creature's space, the creature must make a DC 12 Dexterity saving throw.\nOn a successful save, the creature can choose to be pushed 5 feet back or to the side of the cube. A creature that chooses not to be pushed suffers the consequences of a failed saving throw.\nOn a failed save, the cube enters the creature's space, and the creature takes 10 (3d6) acid damage and is engulfed. The engulfed creature can't breathe, is restrained, and takes 21 (6d6) acid damage at the start of each of the cube's turns. When the cube moves, the engulfed creature moves with it.\nAn engulfed creature can try to escape by taking an action to make a DC 12 Strength check. On a success, the creature escapes and enters a space of its choice within 5 feet of the cube.",
          "manual": true
        }
      ],
      "description": "ooze · unaligned",
      "design": "四向像素模型；形体遵守SRD怪物描述，特殊能力未声称全部自动实现。"
    },
    {
      "id": "dnd-black-pudding",
      "name": "黑布丁",
      "glyph": "黑",
      "label": "黑",
      "color": "#748f78",
      "hp": 85,
      "hpMax": 85,
      "ac": 7,
      "dex": 5,
      "size": "large",
      "speed": {
        "walk": "20 ft.",
        "climb": "20 ft."
      },
      "official": true,
      "source": "DND5e SRD5.1 · Black Pudding",
      "traits": "腐蚀与分裂需按条目裁定。",
      "attacks": [
        {
          "name": "Pseudopod",
          "bonus": 5,
          "damage": "1d6+3+4d8",
          "text": "Melee Weapon Attack: +5 to hit, reach 5 ft., one target. Hit: 6 (1d6 + 3) bludgeoning damage plus 18 (4d8) acid damage. In addition, nonmagical armor worn by the target is partly dissolved and takes a permanent and cumulative -1 penalty to the AC it offers. The armor is destroyed if the penalty reduces its AC to 10."
        }
      ],
      "specialActions": [],
      "description": "ooze · unaligned",
      "design": "四向像素模型；形体遵守SRD怪物描述，特殊能力未声称全部自动实现。"
    },
    {
      "id": "dnd-giant-scorpion",
      "name": "巨蝎",
      "glyph": "巨",
      "label": "巨",
      "color": "#748f78",
      "hp": 52,
      "hpMax": 52,
      "ac": 15,
      "dex": 13,
      "size": "large",
      "speed": {
        "walk": "40 ft."
      },
      "official": true,
      "source": "DND5e SRD5.1 · Giant Scorpion",
      "traits": "两次钳击和一次尾刺；钳击擒抱须按条目处理。",
      "attacks": [
        {
          "name": "Claw",
          "bonus": 4,
          "damage": "1d8+2",
          "text": "Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 6 (1d8 + 2) bludgeoning damage, and the target is grappled (escape DC 12). The scorpion has two claws, each of which can grapple only one target."
        },
        {
          "name": "Sting",
          "bonus": 4,
          "damage": "1d10+2",
          "text": "Melee Weapon Attack: +4 to hit, reach 5 ft., one creature. Hit: 7 (1d10 + 2) piercing damage, and the target must make a DC 12 Constitution saving throw, taking 22 (4d10) poison damage on a failed save, or half as much damage on a successful one."
        }
      ],
      "specialActions": [
        {
          "name": "Multiattack",
          "text": "The scorpion makes three attacks: two with its claws and one with its sting.",
          "manual": true
        }
      ],
      "description": "beast · unaligned",
      "design": "四向像素模型；形体遵守SRD怪物描述，特殊能力未声称全部自动实现。"
    },
    {
      "id": "dnd-medusa",
      "name": "美杜莎",
      "glyph": "美",
      "label": "美",
      "color": "#748f78",
      "hp": 127,
      "hpMax": 127,
      "ac": 15,
      "dex": 15,
      "size": "medium",
      "speed": {
        "walk": "30 ft."
      },
      "official": true,
      "source": "DND5e SRD5.1 · Medusa",
      "traits": "石化凝视需核对可见性、距离、视线和豁免，暂由主持人裁定。",
      "attacks": [
        {
          "name": "Snake Hair",
          "bonus": 5,
          "damage": "1d4+2+4d6",
          "text": "Melee Weapon Attack: +5 to hit, reach 5 ft., one creature. Hit: 4 (1d4 + 2) piercing damage plus 14 (4d6) poison damage."
        },
        {
          "name": "Shortsword",
          "bonus": 5,
          "damage": "1d6+2",
          "text": "Melee Weapon Attack: +5 to hit, reach 5 ft., one target. Hit: 5 (1d6 + 2) piercing damage."
        },
        {
          "name": "Longbow",
          "bonus": 5,
          "damage": "1d8+2+2d6",
          "text": "Ranged Weapon Attack: +5 to hit, range 150/600 ft., one target. Hit: 6 (1d8 + 2) piercing damage plus 7 (2d6) poison damage."
        }
      ],
      "specialActions": [
        {
          "name": "Multiattack",
          "text": "The medusa makes either three melee attacks--one with its snake hair and two with its shortsword--or two ranged attacks with its longbow.",
          "manual": true
        }
      ],
      "description": "monstrosity · lawful evil",
      "design": "四向像素模型；形体遵守SRD怪物描述，特殊能力未声称全部自动实现。"
    }
  ]
};if(typeof module==='object'&&module.exports)module.exports=api;else root.MonsterLibrary=api;})(typeof window==='undefined'?globalThis:window);
