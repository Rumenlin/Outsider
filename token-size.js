/* 棋子体型档 —— 只影响画面尺寸，不改变占格与碰撞判定。
   依据：
   · D&D 5e SRD 的 Size 字段（Tiny / Small / Medium / Large）
   · COC 7e 的 SIZ 属性（人类 40–90 为中型；SIZ 320 的修格斯为巨型）
   未列出的条目一律按 medium 处理。 */
window.TOKEN_SIZE = {
  'dnd-young-red-dragon': 'large',
  'dnd-young-blue-dragon': 'large',
  'dnd-young-green-dragon': 'large',
  'dnd-young-black-dragon': 'large',
  'dnd-young-white-dragon': 'large',
  'dnd-adult-red-dragon': 'huge',
  'dnd-wyvern': 'large',
  'dnd-griffon': 'large',
  'dnd-owlbear': 'large',
  'dnd-minotaur': 'large',
  'dnd-chimera': 'large',
  'dnd-hydra': 'huge',



  /* —— D&D 5e SRD —— */
  'dnd-wisp': 'tiny',          // Will-o'-Wisp: Tiny
  'dnd-giant-rat': 'small',    // Giant Rat: Small
  'dnd-goblin': 'small',       // Goblin: Small
  'dnd-dire-wolf': 'large',    // Dire Wolf: Large
  'dnd-ogre': 'large',         // Ogre: Large
  'dnd-troll': 'large',        // Troll: Large
  'dnd-giant-spider': 'large', // Giant Spider: Large
  'dnd-skeleton': 'medium',
  'dnd-wolf': 'medium',
  'dnd-ghoul': 'medium',
  'dnd-zombie': 'medium',
  'dnd-wight': 'medium',
  'dnd-bandit': 'medium',
  'dnd-cultist': 'medium',
  'dnd-cult-fanatic': 'medium',
  'dnd-orc': 'medium',
  'dnd-hobgoblin': 'medium',
  'dnd-bugbear': 'medium',
  'dnd-specter': 'medium',
  'dnd-gargoyle': 'medium',
  'dnd-mimic': 'medium',
  'dnd-gray-ooze': 'medium',

  /* —— COC 7e（按 SIZ 折算）—— */
  'coc-shoggoth': 'huge',      // SIZ 320
  'coc-croc': 'large',         // SIZ 250 上下
  'coc-bear': 'large',         // SIZ 165
  'coc-rat': 'small',          // SIZ 20 上下
  'coc-custom-4': 'small',     // 猎犬：SIZ 25–35
  'coc-custom-0': 'medium',    // 食尸鬼：SIZ 65
  'coc-custom-1': 'medium',    // 深潜者：SIZ 80，站立仍占一格
  'coc-custom-2': 'medium',    // 米·戈：SIZ 65
  'coc-custom-3': 'medium',    // 教徒：人类体型
  'coc-custom-5': 'large',     // 无形眷族：SIZ 200 上下，摊开比人宽
  'coc-thug': 'medium',        // SIZ 60
  'coc-officiant': 'medium',   // SIZ 55
  'coc-wolf': 'medium',
  'coc-mummy': 'medium',
  'coc-vampire': 'medium',
  'coc-werewolf': 'medium',
  'coc-zombie': 'medium',
  'coc-hybrid': 'medium',
  'coc-corbitt': 'medium',
};

window.tokenSize = function (id) {
  return (window.TOKEN_SIZE && window.TOKEN_SIZE[id]) || 'medium';
};
