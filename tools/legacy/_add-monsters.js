'use strict';
// 一次性写入脚本：把新增怪物并入 monster-data.js，保持同一包装格式。
// DND 条目逐条取自 SRD 5.1（CC BY 4.0）原文数值；COC 条目按 COC7 公式折算：
//   HP = (CON + SIZ) / 10 向下取整；MP = POW / 5；闪避 = DEX / 2 向下取整；
//   STR+SIZ 决定伤害加成与体格（125–164 → +1D4 / 体格 1，605–684 → +7D6 / 体格 8）。
const fs = require('fs'), path = require('path');
const file = path.join(require('node:path').resolve(__dirname,'..','..'), 'monster-data.js');
const api = require('../../monster-data.js');

// 已存在则跳过，保证脚本可重复运行
const has = id => [...api.coc, ...api.dnd].some(m => m.id === id);

const dnd = [
  {
    id: 'dnd-orc', name: '兽人', glyph: '兽', label: '兽', color: '#6b7a4a', hp: 15, ac: 13,
    official: true, source: 'DND SRD 5.1 · Orc（挑战等级 1/2）',
    traits: '侵略性：附赠动作可朝看得见的敌对生物移动，最多自身速度。',
    attacks: [{ name: '巨斧', bonus: 5, damage: '1d12+3' }, { name: '标枪（30/120 尺）', bonus: 5, damage: '1d6+3' }],
    dex: 12
  },
  {
    id: 'dnd-hobgoblin', name: '大地精', glyph: '地', label: '地', color: '#8a5a3c', hp: 11, ac: 18,
    official: true, source: 'DND SRD 5.1 · Hobgoblin（挑战等级 1/2）',
    traits: '军阵优势：目标 5 尺内有看得见的盟友时，武器攻击额外造成 2D6 伤害。穿戴链甲持盾。',
    attacks: [{ name: '长剑', bonus: 3, damage: '1d8+1' }, { name: '长弓（150/600 尺）', bonus: 3, damage: '1d8+1' }],
    dex: 12
  },
  {
    id: 'dnd-bugbear', name: '熊地精', glyph: '熊', label: '熊', color: '#7a6440', hp: 27, ac: 16,
    official: true, source: 'DND SRD 5.1 · Bugbear（挑战等级 1）',
    traits: '蛮力：近战武器命中时，武器伤害骰多掷一颗。突袭：首轮对未行动目标攻击有优势，命中额外 2D6。',
    attacks: [{ name: '钉头锤', bonus: 4, damage: '2d8+2' }, { name: '标枪（30/120 尺）', bonus: 4, damage: '2d6+2' }],
    dex: 14
  },
  {
    id: 'dnd-specter', name: '幽魂', glyph: '幽', label: '幽', color: '#7e9bbb', hp: 22, ac: 12,
    official: true, source: 'DND SRD 5.1 · Specter（挑战等级 1）',
    traits: '虚体移动：可穿过生物与物件。日光敏感：阳光下攻击与感知检定有劣势。对非魔法武器伤害有抗性，免疫黯蚀与毒素。',
    attacks: [{ name: '生命吸取', bonus: 4, damage: '3d6' }],
    dex: 14
  },
  {
    id: 'dnd-gargoyle', name: '石像鬼', glyph: '石', label: '石', color: '#8a8f8a', hp: 52, ac: 15,
    official: true, source: 'DND SRD 5.1 · Gargoyle（挑战等级 2）',
    traits: '伪装外观：静止不动时与石雕无异。对非魔法（非精金）钝击、穿刺、挥砍有抗性；免疫毒素与石化。',
    attacks: [{ name: '啮咬', bonus: 4, damage: '1d6+2' }, { name: '爪击', bonus: 4, damage: '1d6+2' }],
    dex: 11
  },
  {
    id: 'dnd-dire-wolf', name: '恐狼', glyph: '恐', label: '恐', color: '#5f5445', hp: 37, ac: 14,
    official: true, source: 'DND SRD 5.1 · Dire Wolf（挑战等级 1）',
    traits: '敏锐听觉与嗅觉；集群战术：目标 5 尺内有未失能的盟友时攻击有优势。',
    attacks: [{ name: '啮咬', bonus: 5, damage: '2d6+3' }],
    dex: 15
  },
  {
    id: 'dnd-giant-rat', name: '巨鼠', glyph: '鼠', label: '鼠', color: '#7c7466', hp: 7, ac: 12,
    official: true, source: 'DND SRD 5.1 · Giant Rat（挑战等级 1/8）',
    traits: '敏锐嗅觉；集群战术：目标 5 尺内有未失能的盟友时攻击有优势。',
    attacks: [{ name: '啮咬', bonus: 4, damage: '1d4+2' }],
    dex: 15
  },
  {
    id: 'dnd-mimic', name: '拟身怪', glyph: '拟', label: '拟', color: '#6d6b52', hp: 58, ac: 12,
    official: true, source: 'DND SRD 5.1 · Mimic（挑战等级 2）',
    traits: '变形：可变形成任意等体积物件。黏着：被伪足击中的目标被黏住（逃脱 DC 13）。伪装：静止时与物件无异。免疫强酸，免疫倒地。',
    attacks: [{ name: '伪足', bonus: 5, damage: '1d8+3' }, { name: '啮咬', bonus: 5, damage: '1d8+3+1d8' }],
    dex: 12
  },
  {
    id: 'dnd-gray-ooze', name: '灰泥怪', glyph: '泥', label: '泥', color: '#77857b', hp: 22, ac: 8,
    official: true, source: 'DND SRD 5.1 · Gray Ooze（挑战等级 1/2）',
    traits: '无定形：可挤过窄缝。腐蚀金属：接触非魔法金属使其腐蚀。伪装：静止时与湿石无异。抗强酸、寒冷、火焰，免疫目盲等多项状态。',
    attacks: [{ name: '伪足', bonus: 3, damage: '1d6+1+2d6' }],
    dex: 6
  },
  {
    id: 'dnd-wisp', name: "鬼火", glyph: '火', label: '火', color: '#7fa0a6', hp: 22, ac: 19,
    official: true, source: "DND SRD 5.1 · Will-o'-Wisp（挑战等级 2）",
    traits: '虚体移动；可变照明（可熄灭或照亮至 60 尺）；吸取生命：附近有濒死生物时令其死亡并恢复 2D8 生命。免疫多项状态，抗多种伤害。',
    attacks: [{ name: '电击', bonus: 4, damage: '2d8' }],
    dex: 28
  }
];

const coc = [
  {
    id: 'coc-thug', name: '打手', glyph: '手', label: '手', color: '#6b5a3c', hp: 12,
    official: false, source: '项目预设 · 按 COC7 规则折算（人类平均属性）',
    traits: '1920 年代私酒帮的打手。多为钱卖命，士气崩溃后交代所知道的，不主动拼命。',
    attacks: [{ name: '殴斗', skill: 55, damage: '1d3+1d4' }, { name: '.38 左轮', skill: 45, damage: '1d10' }],
    stats: [65, 60, 60, 55, 45, 50], dex: 55, mov: 8, mp: 9, build: 1, dodge: 27,
    san: '0/1D4（目击同伙惨死）', actions: 1, defense: 'none', armor: 0
  },
  {
    id: 'coc-officiant', name: '司仪', glyph: '仪', label: '仪', color: '#6a5a6e', hp: 11,
    official: false, source: '项目预设 · 按 COC7 规则折算（人类平均属性）',
    traits: '结社仪式的主持者。会以 POW 对抗施放召唤与护身仪式；是否生效由守密人裁定，程序不自动结算。',
    attacks: [{ name: '殴斗', skill: 45, damage: '1d3' }, { name: '.32 手枪', skill: 40, damage: '1d8' }],
    stats: [55, 55, 60, 50, 70, 65], dex: 50, mov: 7, mp: 14, build: 0, dodge: 25,
    san: '0/1D6（目击仪式）', actions: 1, defense: 'none', armor: 0
  },
  {
    id: 'coc-shoggoth', name: '修格斯', glyph: '修', label: '修', color: '#5c6a63', hp: 48,
    official: false, source: '项目预设 · 按 COC7 规则折算（CON 160 / SIZ 320 → HP 48）',
    traits: '原生质团块，能临时生出眼与肢体。免疫物理武器伤害的一半，火焰与电击照常结算。首领级威胁，守密人应提前给出退路。',
    attacks: [{ name: '碾压', skill: 55, damage: '2d6+7d6' }],
    stats: [320, 160, 320, 35, 100, 10], dex: 35, mov: 8, mp: 20, build: 8, dodge: 17,
    san: '1D6/1D20', actions: 2, defense: 'half', armor: 2
  }
];

for (const m of coc) if (!has(m.id)) api.coc.push(m);
for (const m of dnd) if (!has(m.id)) api.dnd.push(m);

const head = fs.readFileSync(file, 'utf8').split('\n')[0];
fs.writeFileSync(file,
  head + '\n(function(root){\'use strict\';const api=' + JSON.stringify(api, null, 2) +
  ';if(typeof module===\'object\'&&module.exports)module.exports=api;else root.MonsterLibrary=api;})(typeof window===\'undefined\'?globalThis:window);\n');
console.log('coc', api.coc.length, 'dnd', api.dnd.length);
