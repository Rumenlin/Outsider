/* 地形瓦片与墙体：全部程序化像素绘制，逐瓦片缓存。
   这一版的重点：
   1) 每种材质有 5 级明度、明确的受光方向（左上），不是同一张噪声换色。
   2) 地表边界用「接缝瓦片」打碎（seamTile），不再出现大块矩形分界。
   3) 墙有厚度：墙顶 + 立面 + 顶棱高光 + 踢脚线 + 转角立柱，
      木墙是横向企口板、隔墙是灰泥、外墙是风化白漆板 —— 不同材质不同笔法。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PXTiles = factory(root.PX);
})(typeof self === 'undefined' ? globalThis : self, function (PX) {
  'use strict';
  const { PAL, rng, canvas, shade, mix, noise2, fbm, rect, ellipse, speckle } = PX;
  const T = 32;

  const groundCache = new Map();
  const wallCache = new Map();
  const roofCache = new Map();
  const seamCache = new Map();

  /* ============================================================
     地表底色：低频斑驳 + 细颗粒。
     底噪按「材质」固定种子，保证同一材质的 16 个变体平均亮度一致，
     否则铺满地图就是一张 32px 方格纸。
     ============================================================ */
  function baseTex(g, pal, mat) {
    g.fillStyle = pal[1];
    g.fillRect(0, 0, T, T);
    const seed = 1337;
    // 中频斑驳（±1 级明度，均值不变）
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const n = fbm(x / 9, y / 9, seed, 3);
        if (n > 0.58) { g.fillStyle = mix(pal[1], pal[2], (n - 0.58) * 2.2); g.fillRect(x, y, 1, 1); }
        else if (n < 0.42) { g.fillStyle = mix(pal[1], pal[0], (0.42 - n) * 1.6); g.fillRect(x, y, 1, 1); }
      }
    }
    const rb = rng('base|' + mat);
    for (let i = 0; i < 120; i++) {
      g.fillStyle = rb() < 0.5 ? mix(pal[1], pal[0], 0.55) : mix(pal[1], pal[3], 0.28);
      g.fillRect((rb() * T) | 0, (rb() * T) | 0, 1, 1);
    }
  }

  /* ---------------- 草地 ---------------- */
  function drawGrass(g, pal, r, lush) {
    baseTex(g, pal, 'grass' + (lush ? 'l' : ''));
    // 深色草皮团（不规则，打断平铺感）
    for (let i = 0; i < 5; i++) {
      const cx = (r() * 30) | 0, cy = (r() * 30) | 0;
      PX.blob(g, cx, cy, 3 + ((r() * 5) | 0), 2 + ((r() * 4) | 0), mix(pal[1], pal[0], 0.35), i * 3.1, 0.5);
    }
    // 草叶：成簇生长，簇内左侧受光、根部压暗
    const clumps = 4 + ((r() * 4) | 0);
    for (let c = 0; c < clumps; c++) {
      const bx = 2 + ((r() * 26) | 0), by = 3 + ((r() * 24) | 0);
      const n = 4 + ((r() * 5) | 0);
      for (let i = 0; i < n; i++) {
        const x = bx + ((r() * 7) | 0) - 3, y = by + ((r() * 4) | 0);
        const h = 2 + ((r() * 4) | 0);
        g.fillStyle = mix(pal[0], pal[1], 0.4);
        g.fillRect(x, y, 1, h);
        g.fillStyle = r() < 0.45 ? pal[3] : pal[2];
        g.fillRect(x, y, 1, Math.max(1, h - 1));
        if (r() < 0.3) { g.fillStyle = pal[3]; g.fillRect(x + (r() < 0.5 ? 1 : -1), y, 1, h - 1); }
      }
    }
    // 零星小花 / 干叶：给"有人在附近生活"的暗示
    if (r() < 0.30) {
      const fx = 4 + ((r() * 24) | 0), fy = 6 + ((r() * 20) | 0);
      const col = r() < 0.5 ? '#b9b08a' : r() < 0.6 ? '#a08a5e' : '#8e9a72';
      g.fillStyle = col; g.fillRect(fx, fy, 1, 1);
      if (r() < 0.5) g.fillRect(fx + 1, fy + 1, 1, 1);
      g.fillStyle = pal[0]; g.fillRect(fx, fy + 1, 1, 1);
    }
    if (r() < 0.45) {
      // 落叶
      const lx = (r() * 28) | 0, ly = (r() * 28) | 0;
      g.fillStyle = '#5d4a2b'; g.fillRect(lx, ly, 2, 1); g.fillStyle = '#6d5733'; g.fillRect(lx, ly - 1, 1, 1);
    }
    speckle(g, 0, 0, T, T, pal[0], 26, r);
  }

  function drawMoss(g, pal, r) {
    baseTex(g, pal, 'moss');
    for (let i = 0; i < 7; i++) {
      const cx = (r() * 28) | 0, cy = (r() * 28) | 0;
      PX.blob(g, cx, cy, 4 + ((r() * 5) | 0), 3 + ((r() * 4) | 0), pal[2], i * 5.7, 0.55);
      PX.blob(g, cx - 1, cy - 1, 2 + ((r() * 3) | 0), 1 + ((r() * 2) | 0), pal[3], i * 2.3, 0.6);
    }
    // 苔上的细小孢子点
    speckle(g, 0, 0, T, T, mix(pal[3], '#8fa06a', 0.4), 22, r);
    speckle(g, 0, 0, T, T, pal[0], 26, r);
  }

  /* ---------------- 泥土 ---------------- */
  function drawSoil(g, pal, r, wet) {
    baseTex(g, pal, wet ? 'mud' : 'soil');
    // 土块：亮顶 + 暗底，读成"翻过的土"
    for (let i = 0; i < 7; i++) {
      const x = 2 + ((r() * 26) | 0), y = 3 + ((r() * 25) | 0);
      const w = 2 + ((r() * 4) | 0), h = 1 + ((r() * 2) | 0);
      g.fillStyle = pal[0]; g.fillRect(x, y + h, w, 1);
      g.fillStyle = pal[2]; g.fillRect(x, y, w, h);
      g.fillStyle = pal[3]; g.fillRect(x, y, Math.max(1, w - 1), 1);
    }
    // 小石子
    for (let i = 0; i < 6; i++) {
      const x = 3 + ((r() * 25) | 0), y = 3 + ((r() * 25) | 0);
      g.fillStyle = pal[4]; g.fillRect(x, y + 1, 2, 1);
      g.fillStyle = mix(pal[3], '#9a9484', 0.35); g.fillRect(x, y, 2, 1);
    }
    // 干裂纹
    if (r() < 0.45) {
      let x = (r() * 28) | 0, y = (r() * 26) | 0;
      g.fillStyle = mix(pal[0], '#000', 0.25);
      for (let k = 0; k < 6; k++) {
        g.fillRect(x, y, 2, 1);
        x += r() < 0.55 ? 2 : 1; y += r() < 0.5 ? 1 : 0;
      }
    }
    if (r() < 0.3) { // 枯枝
      const x = 4 + ((r() * 20) | 0), y = 6 + ((r() * 18) | 0);
      g.fillStyle = '#5a4a30'; g.fillRect(x, y, 4 + ((r() * 4) | 0), 1);
      g.fillStyle = '#43351f'; g.fillRect(x + 2, y - 1, 1, 1);
    }
    speckle(g, 0, 0, T, T, pal[3], 22, r);
  }

  /* ---------------- 碎石与石板 ---------------- */
  function drawCobble(g, pal, r, cell, mortar) {
    baseTex(g, pal, 'cob' + cell);
    g.fillStyle = mortar || mix(pal[0], '#000', 0.35);
    g.fillRect(0, 0, T, T);
    const rows = Math.ceil(T / cell) + 1;
    for (let row = 0; row < rows; row++) {
      const y = row * cell - 1;
      const off = row % 2 ? (cell >> 1) : 0;
      for (let col = -1; col < rows; col++) {
        const x = col * cell + off + ((r() * 2) | 0);
        const w = cell - 2 - ((r() * 2) | 0), h = cell - 2 - ((r() * 2) | 0);
        if (w < 2 || h < 2) continue;
        const c0 = r() < 0.4 ? pal[2] : r() < 0.8 ? pal[1] : pal[3];
        // 石块：主体 + 左上受光 + 右下背光
        g.fillStyle = c0; g.fillRect(x, y, w, h);
        g.fillStyle = mix(pal[3], '#b0a892', 0.35); g.fillRect(x, y, w, 1);
        g.fillStyle = mix(pal[3], '#b0a892', 0.2); g.fillRect(x, y, 1, h);
        g.fillStyle = mix(pal[0], '#000', 0.2); g.fillRect(x, y + h - 1, w, 1);
        g.fillStyle = mix(pal[0], '#000', 0.2); g.fillRect(x + w - 1, y, 1, h);
        // 石面颗粒
        for (let k = 0; k < 5; k++) {
          g.fillStyle = r() < 0.5 ? mix(c0, pal[3], 0.35) : mix(c0, pal[0], 0.4);
          g.fillRect(x + ((r() * w) | 0), y + ((r() * h) | 0), 1, 1);
        }
        // 偶尔缺一块，露出泥土
        if (r() < 0.05) { g.fillStyle = '#4a3d2a'; g.fillRect(x + 1, y + 1, w - 2, h - 2); }
      }
    }
  }

  /* ---------------- 木板 ---------------- */
  function drawPlanks(g, pal, r, wide, vertical) {
    baseTex(g, pal, 'plank' + (wide ? 'w' : ''));
    const bw = 8;   // 32/8=4：板条跨格对齐，整屋读成连续长板，不出现每格一条接缝
    // 错缝：每格随机偏移板端位置。否则相邻格板缝对齐，会在地面上拉出
    // 一条条贯穿全屋的长直线——这是"像平面图"的主要来源之一。
    const shift = 0;
    // 板色调按序号固定（不随格随机），保证跨格同一条板颜色一致
    const TONES = [pal[1], pal[2], mix(pal[1], pal[2], 0.55), mix(pal[0], pal[1], 0.4)];
    for (let x = -shift; x < T; x += bw) {
      const tone = TONES[((x / bw) % 4 + 4) % 4 | 0];
      if (vertical) {
        g.fillStyle = tone; g.fillRect(x, 0, bw - 1, T);
        g.fillStyle = mix(pal[3], '#c8a878', 0.25); g.fillRect(x, 0, 1, T);      // 板缘受光
        g.fillStyle = mix(pal[0], '#000', 0.15); g.fillRect(x + bw - 1, 0, 1, T); // 板缝
        // 木纹
        for (let k = 0; k < 4; k++) {
          const gy = (r() * T) | 0;
          g.fillStyle = mix(tone, pal[0], 0.45);
          g.fillRect(x + 1 + ((r() * (bw - 3)) | 0), gy, 1 + ((r() * 2) | 0), 3 + ((r() * 6) | 0));
        }
        // 节疤
        if (r() < 0.22) {
          const ky = (r() * 26) | 0;
          g.fillStyle = mix(pal[0], '#000', 0.2); g.fillRect(x + 3, ky, 2, 2);
          g.fillStyle = mix(pal[3], '#c8a878', 0.3); g.fillRect(x + 3, ky - 1, 2, 1);
        }
        // 钉子
        if (r() < 0.5) { g.fillStyle = '#6a6252'; g.fillRect(x + 2, (r() * 30) | 0, 1, 1); }
      } else {
        g.fillStyle = tone; g.fillRect(0, x, T, bw - 1);
        g.fillStyle = mix(pal[3], '#d8b88a', 0.16); g.fillRect(0, x, T, 1);
        g.fillStyle = mix(pal[0], '#000', 0.10); g.fillRect(0, x + bw - 1, T, 1);
        for (let k = 0; k < 4; k++) {
          const gx = (r() * T) | 0;
          g.fillStyle = mix(tone, pal[0], 0.45);
          g.fillRect(gx, x + 1 + ((r() * (bw - 3)) | 0), 4 + ((r() * 8) | 0), 1);
        }
        if (r() < 0.3) { g.fillStyle = mix(pal[0], '#000', 0.2); g.fillRect((r() * 26) | 0, x + 3, 2, 2); }
      }
    }
  }

  /* ---------------- 地毯 ---------------- */
  function drawCarpet(g, pal, r) {
    baseTex(g, pal, 'carpet');
    // 编织纹：两向短线交错
    for (let y = 0; y < T; y += 2) for (let x = 0; x < T; x += 2) {
      g.fillStyle = (x + y) % 4 === 0 ? mix(pal[2], pal[3], 0.5) : mix(pal[1], pal[0], 0.25);
      g.fillRect(x, y, 2, 1);
    }
    // 暗花
    g.fillStyle = mix(pal[0], '#2a1512', 0.6);
    for (let cy = 8; cy < T; cy += 16) for (let cx = 8; cx < T; cx += 16) {
      for (let k = 0; k < 5; k++) {
        g.fillRect(cx - k, cy - k, 1, 1); g.fillRect(cx + k, cy - k, 1, 1);
        g.fillRect(cx - k, cy + k, 1, 1); g.fillRect(cx + k, cy + k, 1, 1);
      }
      g.fillStyle = mix(pal[3], '#c08070', 0.3);
      g.fillRect(cx, cy, 1, 1);
      g.fillStyle = mix(pal[0], '#2a1512', 0.6);
    }
    speckle(g, 0, 0, T, T, pal[3], 18, r);
    speckle(g, 0, 0, T, T, pal[0], 22, r);
  }

  function drawWater(g, pal, r, deep) {
    g.fillStyle = pal[1]; g.fillRect(0, 0, T, T);
    for (let y = 0; y < T; y++) {
      const n = fbm(0, y / 5, 77, 2);
      g.fillStyle = mix(pal[1], pal[0], n * 0.5); g.fillRect(0, y, T, 1);
    }
    for (let i = 0; i < 6; i++) {
      const y = (r() * T) | 0, x = (r() * 20) | 0;
      g.fillStyle = pal[1];
      g.fillRect(x, y, 6 + ((r() * 10) | 0), 1);
      g.fillStyle = deep ? pal[2] : pal[3];
      g.fillRect(x + 1, y, 4 + ((r() * 7) | 0), 1);
      if (!deep) { g.fillStyle = pal[3]; g.fillRect(x + 3, y - 1, 3, 1); }
    }
    speckle(g, 0, 0, T, T, deep ? pal[0] : mix(pal[3], '#8fb0a8', 0.3), 16, r);
  }

  function drawIron(g, pal, r) {
    baseTex(g, pal, 'iron');
    for (let y = 0; y < T; y += 8) {
      g.fillStyle = mix(pal[3], '#a8a89a', 0.25); g.fillRect(0, y, T, 1);
      g.fillStyle = mix(pal[0], '#000', 0.3); g.fillRect(0, y + 7, T, 1);
    }
    for (let i = 0; i < 8; i++) { g.fillStyle = pal[3]; g.fillRect(3 + i * 4, 3, 1, 1); g.fillRect(3 + i * 4, 11, 1, 1); }
    speckle(g, 0, 0, T, T, '#6b5230', 10, r);   // 锈
  }

  function drawBone(g, pal, r) {
    baseTex(g, pal, 'bone');
    for (let i = 0; i < 10; i++) {
      const x = (r() * 26) | 0, y = (r() * 26) | 0, len = 3 + ((r() * 5) | 0), vert = r() < 0.4;
      g.fillStyle = pal[0]; g.fillRect(x + 1, y + 1, vert ? 1 : len, vert ? len : 1);
      g.fillStyle = pal[3]; g.fillRect(x, y, vert ? 1 : len, vert ? len : 1);
      g.fillStyle = '#8c8570'; g.fillRect(x, y, 1, 1);
    }
    speckle(g, 0, 0, T, T, pal[2], 24, r);
  }

  function drawAsh(g, pal, r) {
    baseTex(g, pal, 'ash');
    for (let i = 0; i < 4; i++) {
      const x = (r() * 24) | 0, y = (r() * 24) | 0;
      g.fillStyle = '#1b1815';
      g.fillRect(x, y, 4 + ((r() * 6) | 0), 3 + ((r() * 5) | 0));
      g.fillStyle = '#2b2721'; g.fillRect(x, y, 3, 1);
    }
    speckle(g, 0, 0, T, T, '#5a554c', 24, r);
    speckle(g, 0, 0, T, T, '#191714', 30, r);
  }

  const PAINTER = {
    soil: (g, p, r) => drawSoil(g, p, r, false),
    dirt: (g, p, r) => drawSoil(g, p, r, false),
    mud: (g, p, r) => drawSoil(g, p, r, true),
    dirtfloor: (g, p, r) => drawSoil(g, p, r, true),
    cave: (g, p, r) => drawSoil(g, p, r, true),
    grass: (g, p, r) => drawGrass(g, p, r, false),
    moss: drawMoss,
    gravel: (g, p, r) => drawCobble(g, p, r, 6, '#443f34'),
    cobble: (g, p, r) => drawCobble(g, p, r, 8, '#443f36'),
    flag: (g, p, r) => drawCobble(g, p, r, 11, '#4a4438'),
    stone: (g, p, r) => drawCobble(g, p, r, 13, '#4a4438'),
    wood: (g, p, r) => drawPlanks(g, p, r, false, false),
    woodold: (g, p, r) => drawPlanks(g, p, r, false, false),
    carpet: drawCarpet,
    water: (g, p, r) => drawWater(g, p, r, false),
    waterdeep: (g, p, r) => drawWater(g, p, r, true),
    sand: (g, p, r) => { baseTex(g, p, 'sand'); speckle(g, 0, 0, T, T, p[3], 70, r); speckle(g, 0, 0, T, T, p[0], 30, r); },
    snow: (g, p, r) => { baseTex(g, p, 'snow'); speckle(g, 0, 0, T, T, '#b9c1c4', 40, r); speckle(g, 0, 0, T, T, '#6d7679', 16, r); },
    iron: drawIron,
    bone: drawBone,
    ash: drawAsh,
  };

  function groundTile(mat, variant) {
    const key = mat + ':' + variant;
    if (groundCache.has(key)) return groundCache.get(key);
    const pal = PAL.ground[mat] || PAL.ground.stone;
    const { c, g } = canvas(T, T);
    const r = rng('g|' + mat + '|' + variant);
    (PAINTER[mat] || PAINTER.stone)(g, pal, r);
    groundCache.set(key, c);
    return c;
  }

  /* ============================================================
     接缝：把两种地表的交界打碎。
     做法是从交界线向内撒对方材质的碎点（密度随距离衰减），
     再加少量草簇/碎石横跨边缘 —— 视觉上等于自动瓦片的过渡带。
     ============================================================ */
  function seamTile(matA, matB, side, variant) {
    const key = matA + '>' + matB + '|' + side + '|' + variant;
    if (seamCache.has(key)) return seamCache.get(key);
    const pa = PAL.ground[matA] || PAL.ground.stone;
    const pb = PAL.ground[matB] || PAL.ground.stone;
    const { c, g } = canvas(T, T);
    const r = rng('seam|' + key);
    const depth = 6;
    // 沿边的采样点
    for (let k = 0; k < 150; k++) {
      const t = r();
      const d = Math.pow(r(), 1.7) * depth;
      let x, y;
      if (side === 'n') { x = t * T | 0; y = d | 0; }
      else if (side === 's') { x = t * T | 0; y = T - 1 - (d | 0); }
      else if (side === 'w') { x = d | 0; y = t * T | 0; }
      else { x = T - 1 - (d | 0); y = t * T | 0; }
      const col = r() < 0.5 ? pb[1] : r() < 0.6 ? pb[2] : pb[0];
      g.fillStyle = col; g.fillRect(x, y, 1, 1);
      if (r() < 0.22) { g.fillStyle = pb[2]; g.fillRect(x + 1, y, 1, 1); }
    }
    // 边缘碎草 / 小石，横跨交界
    for (let k = 0; k < 9; k++) {
      const t = 2 + r() * (T - 4);
      const off = (r() * 3 - 1) | 0;
      let x, y;
      if (side === 'n') { x = t | 0; y = off; }
      else if (side === 's') { x = t | 0; y = T - 1 + off; }
      else if (side === 'w') { x = off; y = t | 0; }
      else { x = T - 1 + off; y = t | 0; }
      if (x < 0 || y < 0 || x >= T || y >= T) continue;
      if (r() < 0.6) {
        g.fillStyle = mix(pa[3], '#6f7f4c', 0.4);
        g.fillRect(x, y, 1, 1 + ((r() * 2) | 0));
        if (r() < 0.4) g.fillRect(x + 1, y + 1, 1, 2);
      } else {
        g.fillStyle = mix(pa[3], '#8a8478', 0.4); g.fillRect(x, y, 1, 1);
        g.fillStyle = pa[0]; g.fillRect(x, y + 1, 1, 1);
      }
    }
    seamCache.set(key, c);
    return c;
  }

  /* ============================================================
     墙
     ============================================================ */
  const FACE = {
    /* 风化白漆企口板（外墙） */
    clapboard(g, W, fy, h, r) {
      const face = W.face;
      g.fillStyle = face[1]; g.fillRect(0, fy, T, h);
      for (let y = fy; y < T; y += 5) {
        g.fillStyle = mix(face[3], '#ffffff', 0.10); g.fillRect(0, y, T, 1);       // 板下缘受光
        g.fillStyle = mix(face[0], '#4a4a44', 0.5); g.fillRect(0, y + 4, T, 1);    // 板缝
        // 油漆剥落露木
        if (r() < 0.5) {
          const x = (r() * 26) | 0;
          g.fillStyle = '#6a5a41'; g.fillRect(x, y + 1, 2 + ((r() * 3) | 0), 2);
          g.fillStyle = '#7b6a4c'; g.fillRect(x, y + 1, 1, 1);
        }
        // 雨渍
        if (r() < 0.35) {
          g.fillStyle = 'rgba(60,62,55,0.35)';
          g.fillRect((r() * T) | 0, y + 1, 2, 3 + ((r() * 3) | 0));
        }
      }
      // 板与板之间的竖向接缝
      g.fillStyle = mix(face[0], '#3c3c36', 0.6);
      g.fillRect(((r() * 20) | 0) + 6, fy, 1, h);
    },
    /* 室内灰泥墙：暖白，麻刀纹理，靠下更脏 */
    plaster(g, W, fy, h, r) {
      const face = W.face;
      g.fillStyle = face[1]; g.fillRect(0, fy, T, h);
      for (let i = 0; i < 90; i++) {
        const x = (r() * T) | 0, y = fy + ((r() * h) | 0);
        g.fillStyle = r() < 0.5 ? mix(face[1], face[0], 0.5) : mix(face[1], face[3], 0.6);
        g.fillRect(x, y, 1, 1);
      }
      // 裂纹
      if (r() < 0.5) {
        let x = (r() * 26) | 0, y = fy + 2;
        g.fillStyle = mix(face[0], '#4a4236', 0.4);
        for (let k = 0; k < 6; k++) { g.fillRect(x, y, 1, 1); x += r() < 0.5 ? 1 : 0; y += 1; }
      }
      // 底部返潮/污渍
      g.fillStyle = 'rgba(70,62,48,0.30)';
      g.fillRect(0, T - 5, T, 3);
    },
    /* 室内木板墙 */
    wood(g, W, fy, h, r) {
      const face = W.face;
      g.fillStyle = face[1]; g.fillRect(0, fy, T, h);
      for (let x = 0; x < T; x += 7) {
        g.fillStyle = r() < 0.5 ? face[2] : face[1];
        g.fillRect(x, fy, 6, h);
        g.fillStyle = mix(face[3], '#d0a878', 0.2); g.fillRect(x, fy, 1, h);
        g.fillStyle = mix(face[0], '#000', 0.2); g.fillRect(x + 6, fy, 1, h);
        for (let k = 0; k < 2; k++) {
          g.fillStyle = mix(face[1], face[0], 0.5);
          g.fillRect(x + 1 + ((r() * 4) | 0), fy + 2 + ((r() * (h - 4)) | 0), 1, 2 + ((r() * 3) | 0));
        }
      }
    },
    /* 毛石墙：乱缝，块块有受光顶边 */
    stone(g, W, fy, h, r) {
      const face = W.face;
      g.fillStyle = mix(face[0], '#2b2822', 0.4); g.fillRect(0, fy, T, h);
      let y = fy;
      while (y < T) {
        const bh = 3 + ((r() * 4) | 0);
        let x = -((r() * 6) | 0);
        while (x < T) {
          const bw = 5 + ((r() * 7) | 0);
          const c0 = r() < 0.5 ? face[1] : r() < 0.7 ? face[2] : face[0];
          g.fillStyle = c0; g.fillRect(x + 1, y + 1, bw - 1, bh - 1);
          g.fillStyle = mix(face[3], '#b0a58c', 0.3); g.fillRect(x + 1, y + 1, bw - 2, 1);
          g.fillStyle = mix(face[0], '#000', 0.2); g.fillRect(x + 1, y + bh - 1, bw - 1, 1);
          x += bw;
        }
        y += bh;
      }
    },
    /* 砖：一顺一丁 */
    brick(g, W, fy, h, r) {
      const face = W.face;
      g.fillStyle = mix(face[0], '#2f2622', 0.5); g.fillRect(0, fy, T, h);
      const bh = 4, bw = 8;
      for (let row = 0, y = fy; y < T; row++, y += bh) {
        const off = row % 2 ? 4 : 0;
        for (let x = -bw; x < T + bw; x += bw) {
          const bx = x + off;
          const c0 = r() < 0.4 ? face[1] : r() < 0.8 ? face[2] : face[0];
          g.fillStyle = c0; g.fillRect(bx, y, bw - 1, bh - 1);
          g.fillStyle = mix(face[3], '#c08a72', 0.3); g.fillRect(bx, y, bw - 2, 1);
          g.fillStyle = mix(face[0], '#000', 0.25); g.fillRect(bx, y + bh - 2, bw - 1, 1);
        }
      }
    },
    /* 树篱：叶团堆叠 */
    hedge(g, W, fy, h, r) {
      const face = W.face;
      g.fillStyle = mix(face[0], '#1e2a18', 0.4); g.fillRect(0, fy, T, h);
      for (let i = 0; i < 26; i++) {
        const x = (r() * T) | 0, y = fy + ((r() * h) | 0), rad = 2 + ((r() * 3) | 0);
        PX.blob(g, x, y, rad, rad, r() < 0.45 ? face[2] : face[1], i * 1.7, 0.4);
        if (r() < 0.4) PX.blob(g, x - 1, y - 1, 1, 1, face[3], i * 2.1, 0.3);
      }
    },
    iron(g, W, fy, h, r) {
      const face = W.face;
      g.fillStyle = face[1]; g.fillRect(0, fy, T, h);
      g.fillStyle = mix(face[3], '#b0b0a0', 0.2); g.fillRect(0, fy, T, 1);
      for (let x = 4; x < T; x += 8) { g.fillStyle = mix(face[0], '#000', 0.2); g.fillRect(x, fy, 1, h); g.fillStyle = face[3]; g.fillRect(x + 1, fy + 2, 1, 1); g.fillRect(x + 1, fy + h - 3, 1, 1); }
      g.fillStyle = mix(face[0], '#000', 0.2); g.fillRect(0, T - 2, T, 2);
    },
    cave(g, W, fy, h, r) { FACE.stone(g, W, fy, h, r); },
  };

  function wallTile(mat, mask, variant) {
    const key = mat + ':' + (mask.n ? 1 : 0) + (mask.e ? 1 : 0) + (mask.s ? 1 : 0) + (mask.w ? 1 : 0) + ':' + variant;
    if (wallCache.has(key)) return wallCache.get(key);
    const W = PAL.wall[mat] || PAL.wall.stone;
    const { c, g } = canvas(T, T);
    const r = rng('w|' + key);

    const faceH = mask.s ? 0 : 14;
    const fy = T - faceH;

    /* 1) 墙顶：偏暗的顶面，带一圈内阴影 —— 这是"厚度"的第一层信息 */
    g.fillStyle = W.top[1]; g.fillRect(0, 0, T, T);
    for (let i = 0; i < 110; i++) {
      g.fillStyle = r() < 0.45 ? W.top[0] : mix(W.top[1], W.face[2], 0.35);
      g.fillRect((r() * T) | 0, (r() * T) | 0, 1, 1);
    }
    // 顶面材质暗示：木墙有板缝，石墙有短缝
    if (mat === 'wood' || mat === 'clapboard') {
      g.fillStyle = mix(W.top[0], '#000', 0.25);
      for (let x = 7; x < T; x += 8) g.fillRect(x, 0, 1, mask.s ? T : fy);
    } else if (mat === 'stone' || mat === 'brick' || mat === 'cave') {
      g.fillStyle = mix(W.top[0], '#000', 0.2);
      for (let y = 6; y < (mask.s ? T : fy); y += 7) g.fillRect(0, y, T, 1);
    }
    // 顶面靠北的受光棱
    if (!mask.n) {
      g.fillStyle = mix(W.top[1], W.face[3], 0.55); g.fillRect(0, 0, T, 1);
      g.fillStyle = mix(W.top[1], W.face[2], 0.3); g.fillRect(0, 1, T, 1);
    }

    /* 2) 立面 */
    if (faceH) {
      (FACE[mat] || FACE.stone)(g, W, fy, faceH, r);
      // 顶棱高光：墙顶与立面的转轴
      g.fillStyle = mix(W.face[3], '#ffffff', 0.20); g.fillRect(0, fy, T, 1);
      g.fillStyle = mix(W.face[0], '#000', 0.35); g.fillRect(0, fy + 1, T, 1);
      // 踢脚线
      g.fillStyle = mix(W.face[0], '#241d16', 0.55); g.fillRect(0, T - 3, T, 2);
      g.fillStyle = mix(W.face[2], '#a89070', 0.25); g.fillRect(0, T - 4, T, 1);
      // 落地暗线
      g.fillStyle = '#100d0a'; g.fillRect(0, T - 1, T, 1);
      // 立面横向脏污（下半更暗，模拟环境光遮蔽）
      const grd = g.createLinearGradient(0, fy, 0, T);
      grd.addColorStop(0, 'rgba(0,0,0,0)');
      grd.addColorStop(1, 'rgba(20,16,12,0.28)');
      g.fillStyle = grd; g.fillRect(0, fy, T, faceH);
    } else {
      // 全是顶面（厚墙内部）：压一道南北向的暗槽，避免大片死板
      g.fillStyle = mix(W.top[1], '#000', 0.18);
      g.fillRect(0, 0, 1, T); g.fillRect(T - 1, 0, 1, T);
      g.fillStyle = mix(W.top[1], W.face[2], 0.22);
      g.fillRect(0, (T >> 1), T, 1);
    }

    /* 3) 侧边：左受光、右背光；端头补一根立柱 */
    if (!mask.w) {
      g.fillStyle = mix(W.face[3], '#ffffff', 0.10); g.fillRect(0, 0, 1, T);
      g.fillStyle = mix(W.top[1], W.face[2], 0.35); g.fillRect(1, 0, 1, T);
    } else {
      g.fillStyle = mix(W.top[0], '#000', 0.15); g.fillRect(0, 0, 1, T);
    }
    if (!mask.e) {
      g.fillStyle = mix(W.face[0], '#000', 0.45); g.fillRect(T - 2, 0, 2, T);
      g.fillStyle = mix(W.face[0], '#000', 0.2); g.fillRect(T - 3, 0, 1, T);
    } else {
      g.fillStyle = mix(W.top[0], '#000', 0.25); g.fillRect(T - 1, 0, 1, T);
    }
    // 端头立柱（木构建筑的味道）
    if ((mat === 'wood' || mat === 'clapboard' || mat === 'plaster') && (!mask.w || !mask.e)) {
      const px = !mask.w ? 0 : T - 3;
      g.fillStyle = mix(W.face[0], '#2a1e12', 0.5); g.fillRect(px, 0, 3, T);
      g.fillStyle = mix(W.face[2], '#a88a60', 0.3); g.fillRect(px + (!mask.w ? 1 : 0), 0, 1, T);
    }

    wallCache.set(key, c);
    return c;
  }

  /* ============================================================
     屋顶
     ============================================================ */
  function roofTile(mat, variant) {
    const key = (mat || 'shingle') + ':' + variant;
    if (roofCache.has(key)) return roofCache.get(key);
    const { c, g } = canvas(T, T);
    const r = rng('roof|' + key);
    const pal = mat === 'thatch'
      ? ['#3a3122', '#443a28', '#4d4230', '#574b37']
      : mat === 'slate'
        ? ['#333940', '#3e454d', '#4a525b', '#565f69']
        : ['#3a3126', '#463a2c', '#524434', '#5f503c'];
    g.fillStyle = pal[1]; g.fillRect(0, 0, T, T);
    const bh = 7, bw = 8;
    for (let row = 0, y = -2; y < T; y += bh, row++) {
      const off = row % 2 ? 4 : 0;
      for (let x = -bw; x < T + bw; x += bw) {
        const bx = x + off;
        g.fillStyle = pal[1 + ((r() * 3) | 0)];
        g.fillRect(bx, y, bw - 1, bh - 1);
        g.fillStyle = mix(pal[3], '#c0a888', 0.25);
        g.fillRect(bx, y, bw - 1, 1);                 // 瓦上缘受光
        g.fillStyle = 'rgba(10,8,6,0.85)';
        g.fillRect(bx, y + bh - 1, bw, 1);            // 横缝
        g.fillRect(bx + bw - 1, y, 1, bh - 1);        // 竖缝
        if (r() < 0.25) { g.fillStyle = mix(pal[0], '#000', 0.3); g.fillRect(bx + 1 + ((r() * 4) | 0), y + 2, 2, 1); }
        if (r() < 0.10) { g.fillStyle = '#3f5230'; g.fillRect(bx + 1 + ((r() * 5) | 0), y + 3, 1, 1); }  // 苔
      }
    }
    for (let i = 0; i < 4; i++) {
      g.fillStyle = 'rgba(20,18,14,0.18)';
      g.fillRect((r() * T) | 0, (r() * 12) | 0, 1, 10 + ((r() * 16) | 0));
    }
    roofCache.set(key, c);
    return c;
  }

  return { T, groundTile, wallTile, roofTile, seamTile };
});
