/* 角色与怪物像素棋子。
   调查员 32×48，怪物按体型分 48×64 / 96×96。
   四方向（down/up/left/right）× 4 帧行走；帧 0/2 为站立，1/3 为迈步。
   一律「左上受光」，与地形一致；脚下有椭圆接地影，不画底座。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root.PX);
  else root.PXSprites = factory(root.PX);
})(typeof self === 'undefined' ? globalThis : self, function (PX) {
  'use strict';
  const { PAL, rng, canvas, shade, mix } = PX;
  function ellipse(g, cx, cy, rx, ry, col) {
    g.fillStyle = col;
    for (let y = -ry; y <= ry; y++) {
      const t = 1 - (y * y) / (ry * ry);
      if (t <= 0) continue;
      const w = Math.floor(rx * Math.sqrt(t));
      g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
    }
  }
  function disc(g, cx, cy, rad, col) {
    g.fillStyle = col;
    for (let y = -rad; y <= rad; y++) {
      const w = Math.floor(Math.sqrt(Math.max(0, rad * rad - y * y)));
      g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
    }
  }
  const M = PAL.mat;
  const cache = new Map();

  // 接地影
  function ground(g, cx, y, rx) {
    g.save(); g.globalAlpha = 0.5; g.fillStyle = '#000';
    ellipse(g, cx, y, rx, Math.max(2, rx * 0.32), '#000');
    g.restore();
  }

  /* ---------------- 调查员 ----------------
     16 套 1920 年代造型，男女各八。
     区分靠四件事：帽子形制、衣长、剪影（男宽肩 / 女收腰+裙摆）、随身物件。
     g:'m'|'f'，lower:'pants'|'skirt'|'robe'，hat:'fedora'|'police'|'cloche'|'nurse'|'veil'|'bowler'|'cap'|'none' */
  /* 职业外观：主色必须能在地图上一眼分开。
     暗黑写实不等于全灰——靠低饱和 + 明确的色相差异（褐/蓝/白/橄榄/酒红）区分，
     靠 1px 深色描边从地表里"跳"出来。 */
  const OUTFITS = {
    /* --- 男 --- */
    detective_m: {   // 浅褐风衣 + 软呢帽
      g: 'm', label: '私家侦探', lower: 'pants', hat: 'fedora',
      coat: '#8a6a3e', coatLit: '#a5824c', coatDark: '#563f22', lowerCol: '#4a3a28',
      hatCol: '#6a5230', hatLit: '#8a6c40', shirt: '#b8ac90', skin: '#c49a76', hair: '#3a2a1a',
      acc: ['tie'], longCoat: true,
    },
    police_m: {      // 深蓝制服 + 警帽 + 铜徽
      g: 'm', label: '警探', lower: 'pants', hat: 'police',
      coat: '#2e4460', coatLit: '#3d5a7c', coatDark: '#162335', lowerCol: '#22303f',
      hatCol: '#243549', hatLit: '#33495f', shirt: '#8a929c', skin: '#c49a76', hair: '#241d16',
      acc: ['badge', 'tie'],
    },
    doctor_m: {      // 白外套
      g: 'm', label: '医生', lower: 'pants', hat: 'none',
      coat: '#b8b4a4', coatLit: '#d6d2c2', coatDark: '#7a7668', lowerCol: '#4a4a46',
      hatCol: null, hatLit: null, shirt: '#cac6b6', skin: '#c49a76', hair: '#2e2620',
      acc: ['stethoscope', 'tie'], longCoat: true,
    },
    professor_m: {   // 旧橄榄西装 + 灰发 + 眼镜
      g: 'm', label: '教授', lower: 'pants', hat: 'none',
      coat: '#5e5442', coatLit: '#756a52', coatDark: '#332c1d', lowerCol: '#463e30',
      hatCol: null, hatLit: null, shirt: '#a8a08a', skin: '#c49a76', hair: '#8a8276',
      acc: ['glasses', 'tie', 'beard'], bald: true,
    },
    reporter_m: {    // 土黄夹克 + 相机
      g: 'm', label: '记者', lower: 'pants', hat: 'fedora',
      coat: '#7a6a48', coatLit: '#94815a', dark: '#4a3f28', coatDark: '#4a3f28', lowerCol: '#4a4234',
      hatCol: '#4e4230', hatLit: '#6a5a40', shirt: '#b0a890', skin: '#c49a76', hair: '#3a2c1c',
      acc: ['camera', 'tie'], coatShort: true,
    },
    priest_m: {      // 黑袍 + 白领（对比靠领口，不靠整身高亮）
      g: 'm', label: '神父', lower: 'robe', hat: 'none',
      coat: '#232128', coatLit: '#38343e', coatDark: '#100f13', lowerCol: '#1a191c',
      hatCol: null, hatLit: null, shirt: '#e8e2d0', skin: '#c49a76', hair: '#2a241e',
      acc: ['cross', 'collar'],
    },
    worker_m: {      // 工装 + 黄色硬帽
      g: 'm', label: '工人', lower: 'pants', hat: 'cap',
      coat: '#4a5a60', coatLit: '#5e7078', coatDark: '#28343a', lowerCol: '#3e4a50',
      hatCol: '#a8823a', hatLit: '#c49a4c', shirt: '#8a8470', skin: '#c49a76', hair: '#241d16',
      acc: ['none'], coatShort: true,
    },
    miner_m: {       // 矿工：深灰工装 + 头灯
      g: 'm', label: '矿工', lower: 'pants', hat: 'cap',
      coat: '#55504a', coatLit: '#6a645c', coatDark: '#2e2b27', lowerCol: '#3a3830',
      hatCol: '#8a6a2a', hatLit: '#b08a3c', shirt: '#7a7468', skin: '#c49a76', hair: '#241d16',
      acc: ['badge'], coatShort: true, lampHat: true,
    },
    gentleman_m: {   // 圆顶礼帽 + 手杖
      g: 'm', label: '老绅士', lower: 'pants', hat: 'bowler',
      coat: '#3a3630', coatLit: '#4e483e', coatDark: '#1d1a16', lowerCol: '#2c2823',
      hatCol: '#2f2a24', hatLit: '#423b32', shirt: '#b0a890', skin: '#c49a76', hair: '#a09888',
      acc: ['cane', 'tie', 'mustache'], longCoat: true,
    },

    /* --- 女 --- */
    reporter_f: {    // 酒红套装 + 钟形帽
      g: 'f', label: '女记者', lower: 'skirt', hat: 'cloche',
      coat: '#7a5a48', coatLit: '#956e56', coatDark: '#4a3528', lowerCol: '#4e3a30',
      hatCol: '#4a3a2c', hatLit: '#64503e', shirt: '#b8a894', skin: '#c8a07c', hair: '#3a2618',
      acc: ['camera'], coatShort: true,
    },
    doctor_f: {
      g: 'f', label: '女医生', lower: 'skirt', hat: 'none',
      coat: '#bcb8a8', coatLit: '#dad6c6', coatDark: '#7e7a6c', lowerCol: '#4e4a46',
      hatCol: null, hatLit: null, shirt: '#cac6b6', skin: '#c8a07c', hair: '#2e2620',
      acc: ['stethoscope'], longCoat: true,
    },
    nurse_f: {
      g: 'f', label: '护士', lower: 'skirt', hat: 'nurse',
      coat: '#c4c0b0', coatLit: '#e0dccc', coatDark: '#8a8678', lowerCol: '#5a564e',
      hatCol: '#d8d4c6', hatLit: '#f0ecde', shirt: '#dcd8c8', skin: '#c8a07c', hair: '#3a2a1c',
      acc: ['none'], apron: '#e8e4d4',
    },
    nun_f: {
      g: 'f', label: '修女', lower: 'robe', hat: 'veil',
      coat: '#1c1a20', coatLit: '#2e2b34', coatDark: '#0d0c0f', lowerCol: '#1a181c',
      hatCol: '#e0dccc', hatLit: '#f4f0e2', shirt: '#d8d2c0', skin: '#c8a07c', hair: '#2a201a',
      acc: ['cross'],
    },
    socialite_f: {   // 酒红长裙
      g: 'f', label: '贵妇', lower: 'skirt', hat: 'cloche',
      coat: '#6b3a4a', coatLit: '#84485c', coatDark: '#3e1e2a', lowerCol: '#5e3242',
      hatCol: '#3e2a32', hatLit: '#54384a', shirt: '#8a6a72', skin: '#cba480', hair: '#2a1e1a',
      acc: ['purse', 'necklace'],
    },
    librarian_f: {   // 图书馆员：暗绿
      g: 'f', label: '图书管理员', lower: 'skirt', hat: 'none',
      coat: '#4e5a4a', coatLit: '#61705c', coatDark: '#2a3228', lowerCol: '#3a4236',
      hatCol: null, hatLit: null, shirt: '#a8a890', skin: '#c8a07c', hair: '#3a2a1c',
      acc: ['glasses', 'book'], bun: true,
    },
    student_f: {
      g: 'f', label: '女学生', lower: 'skirt', hat: 'none',
      coat: '#3e4a5e', coatLit: '#4f5f76', coatDark: '#222a38', lowerCol: '#33405a',
      hatCol: null, hatLit: null, shirt: '#a8b0c0', skin: '#c8a07c', hair: '#33261a',
      acc: ['book'], bun: false,
    },
    farmer_f: {
      g: 'f', label: '农妇', lower: 'skirt', hat: 'cap',
      coat: '#6b5a3e', coatLit: '#82704e', coatDark: '#3e3324', lowerCol: '#4e4030',
      hatCol: '#7a6438', hatLit: '#94804c', shirt: '#9a8a68', skin: '#cba480', hair: '#3a2a1c',
      acc: ['none'], apron: '#8a7a58',
    },
    shopkeeper_f: {  // 店主：围裙 + 束发
      g: 'f', label: '店主', lower: 'skirt', hat: 'none',
      coat: '#5a4a3a', coatLit: '#6e5c48', coatDark: '#332a20', lowerCol: '#4a3c2e',
      hatCol: null, hatLit: null, shirt: '#b0a894', skin: '#c8a07c', hair: '#3a2a1c',
      acc: ['purse'], apron: '#b8b0a0', bun: true,
    },
  };

  /* 统一提亮一级：棋子要在暗色地表上"跳"出来。
     只动衣服与肤色，不动阴影色，保证明暗关系不被破坏。 */
  Object.keys(OUTFITS).forEach(k => {
    const o = OUTFITS[k];
    o.coat = mix(o.coat, '#ffffff', 0.05);
    o.coatLit = mix(o.coatLit, '#ffffff', 0.12);
    o.coatDark = mix(o.coatDark, '#ffffff', 0.02);
    o.lowerCol = mix(o.lowerCol, '#ffffff', 0.05);
    o.skin = mix(o.skin, '#ffd9b0', 0.10);
    o.shirt = mix(o.shirt, '#ffffff', 0.08);
    if (o.hatCol) o.hatCol = mix(o.hatCol, '#ffffff', 0.10);
    if (o.apron) o.apron = mix(o.apron, '#ffffff', 0.12);
  });

  // 逐行变宽/变窄的块：袍、裙、躯干都靠它做出真实轮廓
  function taper(g, cx, y0, y1, w0, w1, col, litCol, darkCol) {
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / Math.max(1, y1 - y0);
      const w = Math.round(w0 + (w1 - w0) * t);
      g.fillStyle = col;
      g.fillRect(cx - w, y, w * 2, 1);
      if (litCol) { g.fillStyle = litCol; g.fillRect(cx - w, y, 1, 1); }
      if (darkCol) { g.fillStyle = darkCol; g.fillRect(cx + w - 1, y, 1, 1); }
    }
  }

  /* ------------------------------------------------------------
     调查员：32×48 画布，脚在 y=45，身高约 40px。
     比例基准（这是"不虚幻"的关键）：
       头 7px 高 / 上身 13px / 腿 14px，肩宽 12，腰 10 —— 约 5.7 头身。
     脸只画「眼 2px + 鼻 1px + 颧影」，不做嘴和腮红；
     五官越小越耐看，1px 的错误在这种尺寸下会被放大成"丑"。
     ------------------------------------------------------------ */
  function drawInvestigator(g, W, H, dir, frame, outfit, opts) {
    const o = OUTFITS[outfit] || OUTFITS.detective_m;
    const fem = o.g === 'f';
    const cx = 16;
    const footY = 45;
    const walk = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    const bob = walk ? 0 : 1;

    const headTop = 8 + bob;
    const headBot = headTop + 7;
    const neckY = headBot;
    const shoulderY = 17 + bob;
    const waistY = 27 + bob;
    const hipY = 31 + bob;
    const legY = hipY;
    const skin = o.skin, skinDark = shade(o.skin, -0.28), skinLit = mix(o.skin, '#f0d8bc', 0.35);

    const sh = fem ? 5 : 6;      // 肩半宽
    const wa = fem ? 4 : 5;      // 腰半宽
    const hi = fem ? 5 : 5;      // 髋半宽

    /* ---- 接地影：紧贴脚下，不做大黑饼 ---- */
    g.save(); g.globalAlpha = 0.22; g.fillStyle = '#000';
    ellipse(g, cx, footY - 1, 7, 2, '#000');
    g.globalAlpha = 0.10; ellipse(g, cx + 1, footY + 1, 9, 1.6, '#000');
    g.restore();

    /* ---- 腿 / 鞋 ---- */
    if (o.lower !== 'robe') {
      const lw = fem ? 3 : 4;
      const swing = walk;
      const lx = cx - 4 + (swing > 0 ? 1 : 0);
      const rx2 = cx + 1 + (swing < 0 ? -1 : 0);
      // 两条独立裤腿，中间留 1px 暗缝：否则两腿连成一块，看起来像百褶裙
      g.fillStyle = shade(o.lowerCol, -0.5);
      g.fillRect(lx, legY, lw, 14);
      g.fillRect(rx2, legY, lw, 14);
      g.fillStyle = o.lowerCol;
      g.fillRect(lx, legY, lw - 1, 14);
      g.fillRect(rx2 + 1, legY, lw - 1, 14);
      // 膝盖受光（一小段，不要贯穿成条纹）
      g.fillStyle = mix(o.lowerCol, '#ffffff', 0.14);
      g.fillRect(lx, legY + 5, lw - 2, 2);
      g.fillRect(rx2 + 1, legY + 6, lw - 2, 2);
      // 鞋
      g.fillStyle = '#141110';
      g.fillRect(lx - 1 + (swing < 0 ? 1 : 0), footY - 2, lw + 2, 2);
      g.fillRect(rx2 - 1 + (swing > 0 ? -1 : 0), footY - 2, lw + 2, 2);
      g.fillStyle = '#39322a';
      g.fillRect(lx - 1 + (swing < 0 ? 1 : 0), footY - 2, lw + 2, 1);
      g.fillRect(rx2 - 1 + (swing > 0 ? -1 : 0), footY - 2, lw + 2, 1);
    }

    /* ---- 下装：裙 / 长袍 ---- */
    if (o.lower === 'skirt') {
      for (let y = waistY; y < footY - 2; y++) {
        const t = (y - waistY) / (footY - 2 - waistY);
        const w = Math.round(hi - 1 + t * 3);
        g.fillStyle = o.lowerCol; g.fillRect(cx - w, y, w * 2, 1);
      }
      // 侧缝与裙摆：只有「轮廓」有明暗，内部保持干净的整片布
      for (let y = waistY; y < footY - 2; y++) {
        const t = (y - waistY) / (footY - 2 - waistY);
        const w = Math.round(hi - 1 + t * 3);
        g.fillStyle = mix(o.lowerCol, '#ffffff', 0.10); g.fillRect(cx - w, y, 1, 1);
        g.fillStyle = shade(o.lowerCol, -0.38); g.fillRect(cx + w - 1, y, 1, 1);
      }
      // 裙褶：两条宽褶，靠色接近本色，避免"条纹布"
      for (const k of [-2, 2]) {
        for (let y = waistY + 4; y < footY - 3; y++) {
          g.fillStyle = k < 0 ? shade(o.lowerCol, -0.16) : mix(o.lowerCol, '#ffffff', 0.07);
          g.fillRect(cx + k, y, 1, 1);
        }
      }
      // 裙摆阴影
      g.fillStyle = shade(o.lowerCol, -0.42);
      g.fillRect(cx - hi - 2, footY - 3, hi * 2 + 4, 1);
      if (walk) { g.fillStyle = o.lowerCol; g.fillRect(cx + (walk > 0 ? hi + 2 : -hi - 3), footY - 8, 1, 5); }
    } else if (o.lower === 'robe') {
      for (let y = shoulderY; y < footY - 1; y++) {
        const t = (y - shoulderY) / (footY - 1 - shoulderY);
        const w = Math.round(sh + t * 2);
        g.fillStyle = o.coat; g.fillRect(cx - w, y, w * 2, 1);
        g.fillStyle = o.coatLit; g.fillRect(cx - w, y, 1, 1);
        g.fillStyle = o.coatDark; g.fillRect(cx + w - 1, y, 1, 1);
      }
      g.fillStyle = '#4a3a28'; g.fillRect(cx - wa, waistY, wa * 2, 2);
      g.fillStyle = '#6a5436'; g.fillRect(cx - wa, waistY, wa * 2, 1);
      g.fillStyle = o.coatDark;
      g.fillRect(cx - 2, waistY + 4, 1, 12); g.fillRect(cx + 2, waistY + 3, 1, 12);
      g.fillStyle = '#171310'; g.fillRect(cx - 4, footY - 2, 3, 2); g.fillRect(cx + 1, footY - 2, 3, 2);
    }

    /* ---- 上身 ---- */
    if (o.lower !== 'robe') {
      for (let y = shoulderY; y < (o.longCoat ? legY + 2 : hipY + 2); y++) {
        const t = (y - shoulderY) / Math.max(1, (waistY - shoulderY));
        const w = y < waistY ? Math.round(sh - t * (sh - wa)) : (o.longCoat ? wa + 1 : Math.round(wa + (hi - wa) * 0.7));
        g.fillStyle = o.coat; g.fillRect(cx - w, y, w * 2, 1);
        g.fillStyle = o.coatLit; g.fillRect(cx - w, y, 1, 1);
        g.fillStyle = o.coatDark; g.fillRect(cx + w - 1, y, 1, 1);
      }
      // 敞开的外套：中间露出衬衫
      if (!o.longCoat) {
        // 合襟外套：一条 1px 门襟 + 领口，比露一大片衬衫干净
        g.fillStyle = shade(o.coat, -0.42);
        g.fillRect(cx, shoulderY + 3, 1, waistY - shoulderY - 3);
        // 领口：两片翻领向下收成 V
        g.fillStyle = o.coatLit;
        g.fillRect(cx - 3, shoulderY + 1, 2, 1);
        g.fillRect(cx + 2, shoulderY + 1, 2, 1);
        g.fillStyle = mix(o.coatLit, '#ffffff', 0.18);
        g.fillRect(cx - 3, shoulderY + 1, 1, 1);
        g.fillRect(cx + 3, shoulderY + 1, 1, 1);
        g.fillStyle = shade(o.coat, -0.5);
        g.fillRect(cx - 2, shoulderY + 2, 1, 2);
        g.fillRect(cx + 2, shoulderY + 2, 1, 2);
      }
      // 翻领
      g.fillStyle = o.coatLit;
      g.fillRect(cx - 3, shoulderY, 2, 4); g.fillRect(cx + 2, shoulderY, 2, 4);
      g.fillStyle = shade(o.coat, -0.2);
      g.fillRect(cx - 2, shoulderY + 3, 1, 2); g.fillRect(cx + 2, shoulderY + 3, 1, 2);
      // 腰带 / 外套下摆
      if (o.longCoat) {
        g.fillStyle = shade(o.coat, -0.4); g.fillRect(cx - wa, waistY, wa * 2, 1);
      }
    }

    /* ---- 手臂 ---- */
    const armCol = shade(o.coat, -0.08), armLit = mix(o.coat, '#ffffff', 0.16), armDark = shade(o.coat, -0.42);
    if (dir === 'down' || dir === 'up') {
      const sw = walk;
      [cx - sh - 2, cx + sh - 1].forEach((ax, i) => {
        const off = i === 0 ? (sw < 0 ? -1 : 0) : (sw > 0 ? 1 : 0);
        g.fillStyle = armCol; g.fillRect(ax + off, shoulderY + 2, 3, 13);
        g.fillStyle = armLit; g.fillRect(ax + off, shoulderY + 2, 1, 13);
        g.fillStyle = armDark; g.fillRect(ax + 2 + off, shoulderY + 2, 1, 13);
        // 手
        g.fillStyle = skin; g.fillRect(ax + off, shoulderY + 14, 3, 3);
        g.fillStyle = skinDark; g.fillRect(ax + 2 + off, shoulderY + 14, 1, 3);
      });
    } else {
      const s = dir === 'left' ? -1 : 1;
      const ax = cx - 2 + s * (sh - 1) + (walk * s);
      g.fillStyle = armCol; g.fillRect(ax - 1, shoulderY + 2, 3, 13);
      g.fillStyle = armLit; g.fillRect(ax - 1, shoulderY + 2, 1, 13);
      g.fillStyle = skin; g.fillRect(ax - 1, shoulderY + 14, 3, 3);
      g.fillStyle = skinDark; g.fillRect(ax + 1, shoulderY + 14, 1, 3);
    }

    /* ---- 脖子 ---- */
    g.fillStyle = skinDark; g.fillRect(cx - 2, headBot - 1, 4, 3);
    g.fillStyle = shade(o.shirt, -0.1); g.fillRect(cx - 2, shoulderY, 4, 1);

    /* ---- 头 ---- */
    const hw = 4;                    // 半宽 → 9px（含 1px 左右轮廓）
    const faceY = headTop + 1;
    if (dir === 'up') {
      // 后脑：头发 + 帽子
      g.fillStyle = o.hair; g.fillRect(cx - hw, headTop, hw * 2, 8);
      g.fillStyle = mix(o.hair, '#ffffff', 0.12); g.fillRect(cx - hw, headTop, 2, 8);
      g.fillStyle = shade(o.hair, -0.4); g.fillRect(cx + hw - 1, headTop, 1, 8);
      g.fillStyle = skinDark; g.fillRect(cx - hw, headBot - 1, hw * 2, 2);
      if (o.bun) { g.fillStyle = o.hair; g.fillRect(cx - 1, headBot - 2, 3, 3); }
    } else if (dir === 'left' || dir === 'right') {
      const s = dir === 'left' ? -1 : 1;
      // 侧脸：额头 + 鼻 + 下颌
      g.fillStyle = skin; g.fillRect(cx - 3, faceY, 6, 7);
      g.fillStyle = skinLit; g.fillRect(cx - 3 + (s > 0 ? 5 : 0), faceY + 1, 1, 5);
      g.fillStyle = skinDark; g.fillRect(cx - 3 + (s > 0 ? 0 : 5), faceY + 2, 1, 5);
      // 鼻子
      g.fillStyle = skin; g.fillRect(cx + s * 3, faceY + 3, 1, 2);
      g.fillStyle = skinDark; g.fillRect(cx + s * 3, faceY + 5, 1, 1);
      // 眼
      g.fillStyle = '#1a1512'; g.fillRect(cx + s * 2, faceY + 3, 1, 1);
      // 鬓发
      g.fillStyle = o.hair; g.fillRect(cx - s * 4, faceY, 2, 3);
      g.fillStyle = mix(o.hair, skin, 0.4); g.fillRect(cx - s * 4, faceY + 3, 2, 3);
      g.fillStyle = mix(o.hair, '#ffffff', 0.12); g.fillRect(cx - s * 4, faceY, 1, 3);
      // 下颌阴影
      g.fillStyle = skinDark; g.fillRect(cx - 2, faceY + 6, 5, 1);
      if (o.acc.includes('mustache')) { g.fillStyle = shade(o.hair, -0.2); g.fillRect(cx + s * 1, faceY + 5, 3, 1); }
      if (o.acc.includes('glasses')) { g.fillStyle = '#2a2722'; g.fillRect(cx + s * 1, faceY + 3, 2, 1); }
    } else {
      // 正脸
      g.fillStyle = skin; g.fillRect(cx - hw, faceY, hw * 2, 7);
      g.fillStyle = skinLit; g.fillRect(cx - hw, faceY, 1, 6);
      g.fillStyle = skinDark; g.fillRect(cx + hw - 1, faceY + 1, 1, 6);
      // 发际 + 鬓角（鬓角用发色与肤色的中间调，不要压成黑边）
      g.fillStyle = o.hair;
      g.fillRect(cx - hw, faceY, hw * 2, 1);
      g.fillStyle = mix(o.hair, skin, 0.45);
      g.fillRect(cx - hw, faceY + 1, 1, 2); g.fillRect(cx + hw - 1, faceY + 1, 1, 2);
      g.fillStyle = mix(o.hair, '#ffffff', 0.14); g.fillRect(cx - hw + 1, faceY, 3, 1);
      // 眼（1px，间距 2px）—— 这是全脸唯一的高对比细节
      g.fillStyle = '#1b1612';
      g.fillRect(cx - 2, faceY + 3, 1, 1);
      g.fillRect(cx + 1, faceY + 3, 1, 1);
      // 人中/鼻翼：只用一个像素的浅影，避免"戴面罩"的横带
      g.fillStyle = mix(skin, skinDark, 0.5);
      g.fillRect(cx, faceY + 4, 1, 1);
      if (o.acc.includes('mustache')) { g.fillStyle = shade(o.hair, -0.15); g.fillRect(cx - 2, faceY + 4, 5, 1); }
      if (o.acc.includes('glasses')) {
        g.fillStyle = '#2a2722';
        g.fillRect(cx - 3, faceY + 3, 2, 1); g.fillRect(cx + 1, faceY + 3, 2, 1);
        g.fillRect(cx - 1, faceY + 3, 1, 1);
      }
      if (o.acc.includes('necklace')) { g.fillStyle = '#8f8468'; g.fillRect(cx - 2, shoulderY + 1, 4, 1); }
    }

    /* ---- 帽子 ---- */
    const hat = o.hat;
    if (hat && hat !== 'none') {
      const hc = o.hatCol || '#2e2825', hl = o.hatLit || mix(hc, '#ffffff', 0.18), hd = shade(hc, -0.35);
      const by = headTop - 1;          // 帽檐压在发际线上，脸完整露出
      if (hat === 'fedora' || hat === 'bowler') {
        g.fillStyle = hd; g.fillRect(cx - 5, by, 11, 2);          // 檐底
        g.fillStyle = hc; g.fillRect(cx - 5, by, 11, 1);          // 檐面
        g.fillStyle = hc; g.fillRect(cx - 3, by - 4, 7, 4);       // 冠
        g.fillStyle = hl; g.fillRect(cx - 3, by - 4, 1, 4);
        g.fillStyle = hd; g.fillRect(cx + 3, by - 4, 1, 4);
        g.fillStyle = mix(hc, '#000', 0.4); g.fillRect(cx - 3, by - 2, 7, 1);
        if (hat === 'fedora') { g.fillStyle = hd; g.fillRect(cx - 1, by - 4, 2, 1); }
      } else if (hat === 'police') {
        g.fillStyle = hd; g.fillRect(cx - 5, by, 11, 2);
        g.fillStyle = hc; g.fillRect(cx - 4, by - 4, 9, 4);
        g.fillStyle = hl; g.fillRect(cx - 4, by - 4, 1, 4);
        g.fillStyle = hd; g.fillRect(cx - 4, by - 1, 9, 1);
        g.fillStyle = '#c8a45c'; g.fillRect(cx - 1, by - 3, 2, 1);
      } else if (hat === 'cap') {
        g.fillStyle = hc; g.fillRect(cx - 4, by - 3, 9, 3);
        g.fillStyle = hl; g.fillRect(cx - 4, by - 3, 1, 3);
        g.fillStyle = hd; g.fillRect(cx - 5, by, 11, 2);
      } else if (hat === 'cloche') {
        g.fillStyle = hc; g.fillRect(cx - 4, by - 4, 9, 6);
        g.fillStyle = hl; g.fillRect(cx - 4, by - 4, 1, 6);
        g.fillStyle = hd; g.fillRect(cx - 5, by + 1, 11, 1);
        g.fillStyle = mix(hc, '#ffffff', 0.28); g.fillRect(cx - 3, by - 2, 5, 1);
      } else if (hat === 'nurse') {
        g.fillStyle = '#e6e2d4'; g.fillRect(cx - 3, by - 3, 7, 2);
        g.fillStyle = '#bdb9ab'; g.fillRect(cx - 3, by - 2, 7, 1);
        g.fillStyle = '#8f3a32'; g.fillRect(cx, by - 3, 1, 1);
      } else if (hat === 'veil') {
        g.fillStyle = '#141216'; g.fillRect(cx - 5, by - 4, 11, 9);
        g.fillStyle = '#d8d4c6'; g.fillRect(cx - 5, by - 4, 11, 2);
        g.fillStyle = '#2a282c'; g.fillRect(cx - 5, by + 2, 2, 5); g.fillRect(cx + 3, by + 2, 2, 5);
      }
    } else {
      g.fillStyle = o.hair; g.fillRect(cx - hw, headTop, hw * 2, 2);
      g.fillStyle = mix(o.hair, '#ffffff', 0.16); g.fillRect(cx - hw, headTop, 2, 1);
      g.fillStyle = shade(o.hair, -0.3); g.fillRect(cx + hw - 1, headTop + 1, 1, 2);
      if (o.bun) { g.fillStyle = o.hair; g.fillRect(cx - 1, headTop - 2, 3, 2); }
    }

    /* ---- 随身物件 ---- */
    const acc = o.acc || [];
    if (acc.includes('tie')) {
      g.fillStyle = '#3c2a2a'; g.fillRect(cx, shoulderY + 2, 1, 4);
      g.fillStyle = '#4e3838'; g.fillRect(cx, shoulderY + 2, 1, 1);
    }
    if (acc.includes('badge')) {
      g.fillStyle = '#c8a45c'; g.fillRect(cx - 3, shoulderY + 3, 1, 1);
    }
    if (acc.includes('stethoscope')) {
      g.fillStyle = '#3a3a40';
      g.fillRect(cx - 3, shoulderY + 1, 1, 4); g.fillRect(cx + 2, shoulderY + 1, 1, 4);
      g.fillRect(cx - 3, shoulderY + 5, 6, 1);
      g.fillStyle = '#6a6a72'; g.fillRect(cx, shoulderY + 6, 1, 2);
    }
    if (acc.includes('cross')) {
      g.fillStyle = '#cfc6ac'; g.fillRect(cx, shoulderY + 2, 1, 4); g.fillRect(cx - 1, shoulderY + 3, 3, 1);
    }
    if (acc.includes('book')) {
      g.fillStyle = '#5a3f30'; g.fillRect(cx + sh + 1, shoulderY + 10, 4, 5);
      g.fillStyle = '#8a7a58'; g.fillRect(cx + sh + 2, shoulderY + 11, 2, 3);
    }
    if (acc.includes('purse')) {
      g.fillStyle = '#4a3a28'; g.fillRect(cx + sh + 1, shoulderY + 9, 3, 4);
      g.fillStyle = '#8a7040'; g.fillRect(cx + sh + 2, shoulderY + 9, 1, 1);
    }
    if (o.apron) {
      g.fillStyle = o.apron;
      g.fillRect(cx - 4, shoulderY + 5, 9, (footY - 4) - (shoulderY + 5));
      g.fillStyle = mix(o.apron, '#ffffff', 0.14); g.fillRect(cx - 4, shoulderY + 5, 1, footY - 9 - shoulderY);
      g.fillStyle = shade(o.apron, -0.28); g.fillRect(cx + 4, shoulderY + 5, 1, footY - 9 - shoulderY);
      g.fillStyle = shade(o.apron, -0.4); g.fillRect(cx - 4, shoulderY + 5, 9, 1);
    }
    if (opts && opts.lantern) {
      g.fillStyle = PAL.light.warm; g.fillRect(cx + 7, waistY + 4, 4, 5);
      g.fillStyle = PAL.light.flame; g.fillRect(cx + 8, waistY + 5, 2, 3);
      g.fillStyle = '#4a3a28'; g.fillRect(cx + 7, waistY + 3, 4, 1);
      g.fillStyle = '#8a7040'; g.fillRect(cx + 8, waistY + 2, 2, 1);
    }
  }

  function listOutfits() {
    return Object.keys(OUTFITS).map(k => ({ key: k, label: OUTFITS[k].label, gender: OUTFITS[k].g }));
  }

  /* ---------------- 怪物 ---------------- */
  // 深潜者：高瘦鱼人，鳍冠，蹼手
  function deepOne(g, W, H, dir, frame) {
    const cx = W / 2, gy = H - 4, s = W / 48;
    const walk = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    ground(g, cx, gy + 1, 13 * s);
    // 腿
    g.fillStyle = '#2a3a34';
    g.fillRect(cx - 7 * s + walk * s, gy - 16 * s, 5 * s, 16 * s);
    g.fillRect(cx + 2 * s - walk * s, gy - 16 * s, 5 * s, 16 * s);
    g.fillStyle = '#35473f';
    g.fillRect(cx - 7 * s + walk * s, gy - 16 * s, 2 * s, 15 * s);
    // 蹼足
    g.fillStyle = '#22302b';
    g.fillRect(cx - 9 * s, gy - 3 * s, 8 * s, 3 * s);
    g.fillRect(cx + 1 * s, gy - 3 * s, 8 * s, 3 * s);
    // 躯干
    for (let y = 0; y < 26 * s; y++) {
      const t = y / (26 * s);
      const w = Math.round((7 + Math.sin(t * 2.4) * 2.4) * s);
      g.fillStyle = t < 0.5 ? '#33463d' : '#2b3b34';
      g.fillRect(cx - w, gy - 16 * s - 26 * s + y, w * 2, 1);
    }
    // 腹部鳞片亮部
    g.fillStyle = '#3e5449';
    g.fillRect(cx - 4 * s, gy - 30 * s, 2 * s, 14 * s);
    // 手臂
    g.fillStyle = '#2b3b34';
    g.fillRect(cx - 12 * s, gy - 36 * s, 4 * s, 18 * s);
    g.fillRect(cx + 8 * s, gy - 36 * s, 4 * s, 18 * s);
    // 蹼手（爪）
    g.fillStyle = '#22302b';
    for (let i = 0; i < 3; i++) {
      g.fillRect(cx - 14 * s + i * 2 * s, gy - 19 * s, 1 * s, 3 * s);
      g.fillRect(cx + 8 * s + i * 2 * s, gy - 19 * s, 1 * s, 3 * s);
    }
    // 头：无颈，鱼头前倾
    const hy = gy - 44 * s;
    ellipse(g, cx, hy, 7 * s, 6 * s, '#35473f');
    ellipse(g, cx - 1 * s, hy - 1 * s, 5 * s, 4 * s, '#3e5449');
    // 凸眼
    g.fillStyle = '#8a9070';
    disc(g, cx - 4 * s, hy - 1 * s, 2 * s, '#8a9070');
    disc(g, cx + 4 * s, hy - 1 * s, 2 * s, '#8a9070');
    g.fillStyle = '#12100d';
    g.fillRect(cx - 4 * s, hy - 1 * s, 1 * s, 1 * s);
    g.fillRect(cx + 4 * s, hy - 1 * s, 1 * s, 1 * s);
    // 鳃裂
    g.fillStyle = '#22302b';
    for (let i = 0; i < 3; i++) g.fillRect(cx - 7 * s, hy + (1 + i) * 2 * s, 3 * s, 1);
    // 背鳍冠
    g.fillStyle = '#2a3a34';
    for (let i = 0; i < 5; i++) {
      g.fillRect(cx - 4 * s + i * 2 * s, hy - 8 * s + Math.abs(i - 2) * s, 1 * s, 4 * s);
    }
    // 嘴
    g.fillStyle = '#1a1410';
    g.fillRect(cx - 4 * s, hy + 3 * s, 8 * s, 1 * s);
  }

  // 食尸鬼：佝偻四足，长爪，犬吻
  function ghoul(g, W, H, dir, frame) {
    const cx = W / 2, gy = H - 4, s = W / 48;
    const walk = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    ground(g, cx, gy + 1, 15 * s);
    // 后腿（蜷曲）
    g.fillStyle = '#3a3430';
    g.fillRect(cx - 10 * s, gy - 14 * s, 5 * s, 14 * s);
    g.fillStyle = '#443d37';
    g.fillRect(cx - 10 * s, gy - 14 * s, 2 * s, 13 * s);
    // 前肢（长，撑地）
    g.fillStyle = '#3a3430';
    g.fillRect(cx + 6 * s + walk * s, gy - 20 * s, 4 * s, 20 * s);
    g.fillStyle = '#443d37';
    g.fillRect(cx + 6 * s + walk * s, gy - 20 * s, 1 * s, 19 * s);
    // 爪
    g.fillStyle = '#5e5546';
    for (let i = 0; i < 3; i++) g.fillRect(cx + 5 * s + i * 2 * s + walk * s, gy - 3 * s, 1 * s, 3 * s);
    // 躯干（前倾，背脊拱起）
    for (let y = 0; y < 20 * s; y++) {
      const t = y / (20 * s);
      const w = Math.round((8 - t * 2) * s);
      const off = Math.round(t * 4 * s);
      g.fillStyle = t < 0.45 ? '#413a34' : '#38312c';
      g.fillRect(cx - w + off, gy - 16 * s - 20 * s + y, w * 2, 1);
    }
    // 背脊高光与疣
    g.fillStyle = '#4e463e';
    for (let i = 0; i < 6; i++) g.fillRect(cx - 4 * s + i * 2 * s, gy - 34 * s + (i % 2), 1 * s, 2 * s);
    // 头：犬吻，前伸
    const hx = cx + 8 * s, hy = gy - 34 * s;
    ellipse(g, hx, hy, 6 * s, 5 * s, '#413a34');
    g.fillStyle = '#2e2823';
    g.fillRect(hx + 3 * s, hy + 1 * s, 5 * s, 3 * s);   // 吻部
    g.fillStyle = '#1a1512';
    g.fillRect(hx + 7 * s, hy + 2 * s, 1 * s, 1 * s);   // 鼻
    // 牙
    g.fillStyle = '#6e6450';
    for (let i = 0; i < 4; i++) g.fillRect(hx + 4 * s + i * s, hy + 3 * s, 1, 1 * s);
    // 眼（无光，深陷）
    g.fillStyle = '#0e0b09';
    g.fillRect(hx + 1 * s, hy - 1 * s, 2 * s, 2 * s);
    g.fillStyle = '#7a2820';
    g.fillRect(hx + 1 * s, hy - 1 * s, 1, 1);
    // 耳
    g.fillStyle = '#332d28';
    g.fillRect(hx - 3 * s, hy - 4 * s, 2 * s, 3 * s);
    // 皮肤斑驳、褶皱
    for (let i = 0; i < 20; i++) {
      g.fillStyle = i % 2 ? '#4a423a' : '#2c2621';
      g.fillRect(cx - 8 * s + ((i * 7) % (16 * s)), gy - 30 * s + ((i * 5) % (14 * s)), 1, 1);
    }
  }

  // 米·戈：粉色蟹状真菌，膜翼，金字塔头
  function miGo(g, W, H, dir, frame) {
    const cx = W / 2, gy = H - 4, s = W / 48;
    const flap = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    ground(g, cx, gy + 1, 12 * s);
    // 膜翼（左右展开）
    g.save();
    g.globalAlpha = 0.85;
    for (const dirn of [-1, 1]) {
      g.fillStyle = '#5a4a52';
      for (let i = 0; i < 4; i++) {
        const ex = cx + dirn * (8 + i * 4) * s;
        const ey = gy - (28 + flap * 2 - i * 3) * s;
        g.fillRect(ex, ey, 4 * s, 2 * s);
        g.fillStyle = '#4a3c44';
      }
      // 翼膜
      g.fillStyle = '#463842';
      for (let k = 0; k < 14; k++) {
        const t = k / 14;
        g.fillRect(cx + dirn * (6 + t * 20) * s, gy - (30 - t * 8 + flap * 2) * s, 1 * s, Math.round(6 * s * (1 - t * 0.5)));
      }
    }
    g.restore();
    // 多足（关节）
    g.fillStyle = '#4a3c3c';
    for (let i = 0; i < 4; i++) {
      const y0 = gy - (6 + i * 3) * s;
      g.fillRect(cx - 12 * s, y0, 4 * s, 1 * s);
      g.fillRect(cx - 14 * s, y0, 1 * s, 3 * s);
      g.fillRect(cx + 8 * s, y0, 4 * s, 1 * s);
      g.fillRect(cx + 13 * s, y0, 1 * s, 3 * s);
    }
    // 躯干（蟹壳）
    ellipse(g, cx, gy - 14 * s, 9 * s, 10 * s, '#5a4048');
    ellipse(g, cx - 1 * s, gy - 15 * s, 7 * s, 8 * s, '#6a4a54');
    // 壳面纹理
    g.fillStyle = '#7a5862';
    for (let i = 0; i < 10; i++) g.fillRect(cx - 6 * s + ((i * 5) % (12 * s)), gy - 20 * s + ((i * 7) % (12 * s)), 1 * s, 1 * s);
    // 头：金字塔 + 触角簇
    const hy = gy - 28 * s;
    for (let y = 0; y < 8 * s; y++) {
      const w = Math.round((5 - y / (2 * s)) * s);
      g.fillStyle = y < 3 * s ? '#6a4a54' : '#5a4048';
      g.fillRect(cx - w, hy - 8 * s + y, w * 2, 1);
    }
    // 触角
    g.fillStyle = '#7a5862';
    for (let i = 0; i < 7; i++) {
      const ax = cx - 4 * s + i * 1.4 * s;
      for (let k = 0; k < 4; k++) g.fillRect(ax + Math.sin(k) * s, hy - 9 * s - k * s, 1, 1);
    }
    // 眼（复眼点阵）
    g.fillStyle = '#2a1a1e';
    g.fillRect(cx - 3 * s, hy - 3 * s, 6 * s, 2 * s);
    g.fillStyle = '#8a7060';
    for (let i = 0; i < 5; i++) g.fillRect(cx - 3 * s + i * 1.4 * s, hy - 3 * s + (i % 2), 1, 1);
  }

  // 修格斯：原生质团，多眼多肢
  function shoggoth(g, W, H, dir, frame) {
    const cx = W / 2, gy = H - 5, s = W / 48;
    const puls = frame === 1 ? 2 : frame === 3 ? -1 : 0;
    ground(g, cx, gy + 2, 20 * s);
    // 主团块
    for (let i = 0; i < 5; i++) {
      const bx = cx + (i - 2) * 5 * s, by = gy - (10 + Math.abs(i - 2) * -2) * s + (i % 2 ? puls : 0);
      disc(g, bx, by, (11 - Math.abs(i - 2) * 2) * s, '#141212');
      disc(g, bx, by - 1, (9 - Math.abs(i - 2) * 2) * s, '#1c1a19');
    }
    // 高光（湿滑）
    g.fillStyle = '#3a3836';
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * 6.28;
      const r = 8 * s + (i % 3) * 3 * s;
      g.fillRect((cx + Math.cos(a) * r) | 0, (gy - 14 * s + Math.sin(a) * r * 0.7) | 0, 1, 1);
    }
    // 伪足
    g.fillStyle = '#1c1a19';
    for (let i = 0; i < 6; i++) {
      const a = -2.6 + i * 0.42;
      let x = cx, y = gy - 16 * s;
      for (let k = 0; k < 10; k++) {
        g.fillRect(x | 0, y | 0, 2, 2);
        x += Math.cos(a) * 2.2 * s; y += Math.sin(a) * 1.8 * s;
      }
    }
    // 眼
    for (let i = 0; i < 7; i++) {
      const ex = cx - 8 * s + (i * 5.6) % (18 * s) * 1, ey = gy - 14 * s + Math.sin(i) * 5 * s;
      disc(g, ex | 0, ey | 0, 1.6 * s, '#6a6458');
      disc(g, ex | 0, ey | 0, 1 * s, '#0e0c0a');
      g.fillStyle = '#8a8470'; g.fillRect((ex | 0) - 1, (ey | 0) - 1, 1, 1);
    }
  }

  // 教徒：兜帽长袍，提灯
  function cultist(g, W, H, dir, frame) {
    const cx = 16, gy = H - 3;
    const walk = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    ground(g, cx, gy + 1, 9);
    // 袍身（下摆宽）
    for (let y = 0; y < 30; y++) {
      const t = y / 30;
      const w = Math.round(7 + t * 5);
      g.fillStyle = t < 0.5 ? '#2a2228' : '#221c22';
      g.fillRect(cx - w, gy - 30 + y, w * 2, 1);
    }
    // 袍缘受光
    g.fillStyle = '#3a2f38';
    g.fillRect(cx - 7, gy - 30, 1, 28);
    // 开衩（走路时摆动）
    g.fillStyle = '#150f14';
    g.fillRect(cx - 1 + walk, gy - 9, 2, 9);
    // 兜帽
    g.fillStyle = '#2e252c';
    g.fillRect(cx - 5, gy - 42, 10, 12);
    g.fillStyle = '#3a2f38';
    g.fillRect(cx - 5, gy - 42, 1, 12);
    // 帽尖
    g.fillStyle = '#2a2228';
    g.fillRect(cx - 4, gy - 44, 8, 2);
    // 帽内阴影 + 眼
    g.fillStyle = '#0c090b';
    g.fillRect(cx - 4, gy - 39, 8, 8);
    g.fillStyle = '#8a7038';
    g.fillRect(cx - 3, gy - 36, 1, 1);
    g.fillRect(cx + 2, gy - 36, 1, 1);
    // 腰带绳
    g.fillStyle = '#4a3a28';
    g.fillRect(cx - 6, gy - 20, 12, 2);
    g.fillStyle = '#5e4a32';
    g.fillRect(cx - 6, gy - 20, 12, 1);
    // 手 + 提灯
    g.fillStyle = '#4a3a30'; g.fillRect(cx + 7, gy - 22, 3, 3);
    g.fillStyle = '#3a3a40'; g.fillRect(cx + 8, gy - 19, 1, 3);
    g.fillStyle = '#2a2a2d'; g.fillRect(cx + 6, gy - 16, 5, 5);
    g.fillStyle = PAL.light.flame; g.fillRect(cx + 7, gy - 15, 3, 3);
    g.fillStyle = PAL.light.wick; g.fillRect(cx + 8, gy - 15, 1, 2);
    // 另一只手：仪刀
    g.fillStyle = '#4a3a30'; g.fillRect(cx - 9, gy - 22, 3, 3);
    g.fillStyle = '#5a5a62'; g.fillRect(cx - 10, gy - 30, 1, 8);
  }

  /* ---------------- 组装与缓存 ---------------- */
  const SPEC = {
    investigator: { w: 32, h: 48, fn: (g, W, H, d, f, o) => drawInvestigator(g, W, H, d, f, o.outfit, o) },
    cultist:      { w: 32, h: 48, fn: (g, W, H, d, f) => cultist(g, W, H, d, f) },
    deepOne:      { w: 48, h: 64, fn: deepOne },
    ghoul:        { w: 48, h: 64, fn: ghoul },
    miGo:         { w: 48, h: 64, fn: miGo },
    shoggoth:     { w: 96, h: 96, fn: shoggoth },
  };

  /* 轮廓 + 微提亮：棋子要能从深色地表里"跳"出来。
     做法：把原图复制成纯色剪影，向四邻各偏移 1px 压在下面做描边，
     左上再压一层暖色薄边（受光），最后整体提亮一点点。 */
  function outline(c, w, h) {
    const sil = canvas(w, h);
    sil.g.drawImage(c, 0, 0);
    sil.g.globalCompositeOperation = 'source-in';
    sil.g.fillStyle = '#0a0806';
    sil.g.fillRect(0, 0, w, h);
    const rim = canvas(w, h);
    rim.g.drawImage(c, 0, 0);
    rim.g.globalCompositeOperation = 'source-in';
    rim.g.fillStyle = '#ffdfae';
    rim.g.fillRect(0, 0, w, h);

    const out = canvas(w, h);
    const g = out.g;
    g.drawImage(sil.c, -1, 0); g.drawImage(sil.c, 1, 0);
    g.drawImage(sil.c, 0, -1); g.drawImage(sil.c, 0, 1);
    g.globalAlpha = 0.35;
    g.drawImage(rim.c, -1, -1);
    g.globalAlpha = 1;
    g.drawImage(c, 0, 0);
    // 整体提亮：只作用于不透明像素，保留原色相
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255,232,196,0.10)';
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    return out.c;
  }

  function get(kind, dir, frame, opt) {
    const sp = SPEC[kind] || SPEC.investigator;
    const outfit = (opt && opt.outfit) || 'detective_m';
    const lantern = !!(opt && opt.lantern);
    const key = [kind, dir || 'down', frame | 0, outfit, lantern ? 1 : 0].join('|');
    if (cache.has(key)) return cache.get(key);
    const { c, g } = canvas(sp.w, sp.h);
    sp.fn(g, sp.w, sp.h, dir || 'down', frame | 0, { outfit, lantern });
    const out = outline(c, sp.w, sp.h);
    cache.set(key, out);
    return out;
  }

  function meta(kind) {
    const sp = SPEC[kind] || SPEC.investigator;
    return { w: sp.w, h: sp.h, tiles: sp.w / 32 };
  }

  return { get, meta, SPEC, OUTFITS, listOutfits };
});
