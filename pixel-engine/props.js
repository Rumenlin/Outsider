/* 家具 / 自然物 / 特殊设施：程序化像素精灵。
   统一约定：
   - 占地 w×h 格（每格 32px），画布 = w*32 × h*32，另可向上溢出 oy 像素（树冠、雕像）
   - 一律「左上受光、右下背光、接地投影」，与世界光源方向一致
   - 每件东西至少 3 级明度（暗面 / 中间调 / 受光面）+ 1px 轮廓，才读得出体积
   - 每件东西都带一点生活痕迹（缺口、灰、苔、旧漆、用过的状态） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PXProps = factory(root.PX);
})(typeof self === 'undefined' ? globalThis : self, function (PX) {
  'use strict';
  const { PAL, rng, canvas, shade, mix, rect, speckle, ellipse, disc, blob, contact } = PX;
  const M = PAL.mat;
  const U = 32;
  const DEFS = {};

  /* ---------- 通用绘制件 ---------- */
  function slab(g, x, y, w, h, c, lit, dark) {
    rect(g, x, y, w, h, c);
    g.fillStyle = lit || mix(c, '#ffffff', 0.18);
    g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, h);
    g.fillStyle = dark || mix(c, '#000000', 0.45);
    g.fillRect(x, y + h - 1, w, 1); g.fillRect(x + w - 1, y, 1, h);
  }
  // 物件投在地面上的影子（偏右下）
  function shadow(g, x, y, w, h, a) {
    g.save(); g.globalAlpha = a == null ? 0.5 : a; g.fillStyle = '#000000';
    g.fillRect(x + 1, y + h, w - 1, 1); g.fillRect(x + w, y + 1, 1, h - 1);
    g.restore();
  }
  function grainH(g, x, y, w, r, c, n) {
    g.fillStyle = c || mix(M.wood, '#000', 0.3);
    for (let k = 0; k < (n || 4); k++) {
      g.fillRect(x + ((r() * Math.max(1, w - 6)) | 0), y + ((r() * 6) | 0), 3 + ((r() * 7) | 0), 1);
    }
  }
  function grainV(g, x, y, h, r, c, n) {
    g.fillStyle = c || mix(M.wood, '#000', 0.3);
    for (let k = 0; k < (n || 4); k++) {
      g.fillRect(x + ((r() * 6) | 0), y + ((r() * Math.max(1, h - 6)) | 0), 1, 3 + ((r() * 6) | 0));
    }
  }
  function knobs(g, x, y, w) {
    g.fillStyle = M.brass; g.fillRect(x, y, w, 1);
    g.fillStyle = M.brassHi; g.fillRect(x, y, 1, 1);
  }
  function reg(id, def) { def.id = id; DEFS[id] = def; }

  /* ============================================================
     卧房
     ============================================================ */
  function drawBed(g, W, H, r, dbl) {
    const x0 = 3, y0 = 4, w = W - 6, h = H - 8;
    contact(g, W / 2, H - 4, W * 0.42, 5, 0.34);
    // 床架
    slab(g, x0, y0, w, h, M.wood, M.woodLit, '#241a10');
    // 床头板（更高一截）
    g.fillStyle = M.woodDark; g.fillRect(x0, y0 - 3, w, 6);
    g.fillStyle = M.woodLit; g.fillRect(x0, y0 - 3, w, 1);
    g.fillStyle = '#241a10'; g.fillRect(x0, y0 + 2, w, 1);
    g.fillStyle = M.wood; g.fillRect(x0 + 2, y0 - 2, w - 4, 3);
    // 床垫
    const mx = x0 + 2, my = y0 + 3, mw = w - 4, mh = h - 6;
    rect(g, mx, my, mw, mh, '#8a7f66');
    g.fillStyle = '#9c9177'; g.fillRect(mx, my, mw, 2);        // 受光的上缘
    g.fillStyle = '#6d6450'; g.fillRect(mx, my + mh - 2, mw, 2);
    // 被褥（下半 3/5，颜色随房间气氛）
    const bc = r() < 0.5 ? '#5b3f38' : r() < 0.6 ? '#3f4a42' : '#57483a';
    const by = my + Math.round(mh * 0.4);
    rect(g, mx, by, mw, my + mh - by, bc);
    g.fillStyle = mix(bc, '#ffffff', 0.16); g.fillRect(mx, by, mw, 1);   // 被口翻边
    g.fillStyle = mix(bc, '#000000', 0.32);
    g.fillRect(mx, by + 1, mw, 1);
    // 褶皱
    for (let i = 0; i < 4; i++) {
      const fx = mx + 3 + ((r() * (mw - 6)) | 0);
      g.fillStyle = mix(bc, '#000000', 0.28);
      g.fillRect(fx, by + 3, 1, my + mh - by - 4);
      g.fillStyle = mix(bc, '#ffffff', 0.12);
      g.fillRect(fx + 1, by + 3, 1, my + mh - by - 5);
    }
    // 枕头
    const pw = dbl ? Math.round(mw * 0.42) : Math.round(mw * 0.62);
    const py = my + 2, ph = Math.max(5, Math.round(mh * 0.18));
    for (let i = 0; i < (dbl ? 2 : 1); i++) {
      const px = mx + 3 + i * (pw + 4);
      PX.blob(g, px + pw / 2, py + ph / 2, pw / 2, ph / 2, '#a89d82', i * 3.3, 0.16);
      g.fillStyle = '#bcb197'; g.fillRect(px + 2, py + 1, pw - 4, 1);
      g.fillStyle = '#877c63'; g.fillRect(px + 2, py + ph - 2, pw - 4, 1);
    }
    // 床脚
    g.fillStyle = '#241a10';
    g.fillRect(x0 + 1, y0 + h, 3, 2); g.fillRect(x0 + w - 4, y0 + h, 3, 2);
  }
  reg('bedS', { w: 1, h: 2, block: true, name: '单人床', draw: (g, W, H, r) => drawBed(g, W, H, r, false) });
  reg('bedD', { w: 2, h: 2, block: true, name: '双人床', draw: (g, W, H, r) => drawBed(g, W, H, r, true) });

  reg('wardrobe', {
    w: 2, h: 1, oy: 14, block: true, vision: true, name: '衣柜',
    draw(g, W, H, r) {
      const top = 14;
      contact(g, W / 2, H - 3, W * 0.44, 4, 0.36);
      // 柜体
      slab(g, 4, top + 4, W - 8, H - top - 8, M.wood, M.woodLit, '#221809');
      // 顶冠
      g.fillStyle = M.woodDark; g.fillRect(3, top, W - 6, 6);
      g.fillStyle = mix(M.woodLit, '#d0a878', 0.3); g.fillRect(3, top, W - 6, 1);
      g.fillStyle = M.wood; g.fillRect(5, top + 2, W - 10, 4);
      // 双门
      const dw = (W - 14) / 2;
      for (let i = 0; i < 2; i++) {
        const dx = 7 + i * (dw + 2);
        rect(g, dx, top + 12, dw, H - top - 22, mix(M.wood, '#000', 0.12));
        // 门板凹槽
        g.fillStyle = mix(M.wood, '#000', 0.42); g.fillRect(dx + 2, top + 14, dw - 4, H - top - 26);
        g.fillStyle = mix(M.woodLit, '#c8a070', 0.25); g.fillRect(dx + 2, top + 14, 1, H - top - 26);
        g.fillStyle = mix(M.woodLit, '#c8a070', 0.18); g.fillRect(dx + 2, top + 14, dw - 4, 1);
        // 门把手
        g.fillStyle = M.brass; g.fillRect(i ? dx + 2 : dx + dw - 4, top + 22, 2, 2);
        g.fillStyle = M.brassHi; g.fillRect(i ? dx + 2 : dx + dw - 4, top + 22, 1, 1);
      }
      // 柜脚
      g.fillStyle = '#221809';
      g.fillRect(5, H - 4, 4, 3); g.fillRect(W - 9, H - 4, 4, 3);
    }
  });

  reg('dresser', {
    w: 2, h: 1, oy: 10, block: true, name: '梳妆台',
    draw(g, W, H, r) {
      const top = 10;
      contact(g, W / 2, H - 3, W * 0.42, 4, 0.34);
      slab(g, 5, top + 2, W - 10, H - top - 6, M.wood, M.woodLit, '#241a10');
      g.fillStyle = mix(M.woodLit, '#d0a878', 0.28); g.fillRect(5, top + 2, W - 10, 2);
      // 三层抽屉
      for (let i = 0; i < 3; i++) {
        const dy = top + 6 + i * 7;
        const dw = W - 16;
        g.fillStyle = mix(M.wood, '#000', 0.22); g.fillRect(8, dy, dw, 6);
        g.fillStyle = mix(M.wood, '#000', 0.45); g.fillRect(8, dy + 5, dw, 1);
        g.fillStyle = mix(M.woodLit, '#c8a070', 0.2); g.fillRect(8, dy, dw, 1);
        knobs(g, 8 + (dw >> 1) - 2, dy + 2, 4);
      }
      // 台面小物：梳子 + 小瓶 + 相框
      g.fillStyle = '#5c5344'; g.fillRect(12, top + 1, 7, 2);
      g.fillStyle = '#787060'; g.fillRect(12, top + 1, 7, 1);
      g.fillStyle = '#3f5a58'; g.fillRect(23, top - 1, 3, 4);
      g.fillStyle = '#5b7a76'; g.fillRect(23, top - 1, 1, 4);
      g.fillStyle = '#7a6a4a'; g.fillRect(30, top - 2, 6, 5);
      g.fillStyle = '#5d5140'; g.fillRect(31, top - 1, 4, 3);
      g.fillStyle = '#8f8468'; g.fillRect(31, top - 1, 4, 1);
      g.fillStyle = '#241a10'; g.fillRect(7, H - 4, 3, 2); g.fillRect(W - 10, H - 4, 3, 2);
    }
  });

  reg('table', {
    w: 1, h: 1, oy: 4, block: true, name: '木桌',
    draw(g, W, H, r) {
      const top = 4;
      contact(g, 16, H - 3, 13, 4, 0.36);
      // 桌腿（先画，桌子会盖住上半）
      g.fillStyle = '#2b1e11';
      g.fillRect(5, H - 10, 3, 8); g.fillRect(W - 8, H - 10, 3, 8);
      // 桌面
      slab(g, 3, top + 3, W - 6, 19, M.wood, M.woodLit, '#241a10');
      g.fillStyle = mix(M.woodLit, '#d8b080', 0.30); g.fillRect(3, top + 3, W - 6, 2);
      // 木纹
      for (let i = 0; i < 3; i++) {
        g.fillStyle = mix(M.wood, '#000', 0.28);
        g.fillRect(6, top + 7 + i * 4, W - 13, 1);
      }
      // 桌面受光斑
      g.fillStyle = 'rgba(255,225,170,0.07)'; g.fillRect(6, top + 5, W - 16, 6);
      g.fillStyle = '#241a10'; g.fillRect(3, top + 21, W - 6, 2);
    }
  });

  reg('desk', {
    w: 1, h: 1, oy: 4, block: true, name: '书桌',
    draw(g, W, H, r) {
      const top = 4;
      contact(g, 16, H - 3, 13, 4, 0.4);
      g.fillStyle = '#2b1e11'; g.fillRect(4, H - 9, 3, 7); g.fillRect(W - 7, H - 9, 3, 7);
      slab(g, 2, top + 3, W - 4, 18, M.wood, M.woodLit, '#241a10');
      g.fillStyle = mix(M.woodLit, '#d8b080', 0.3); g.fillRect(2, top + 3, W - 4, 2);
      // 抽屉
      g.fillStyle = mix(M.wood, '#000', 0.35); g.fillRect(6, top + 15, W - 12, 4);
      knobs(g, 14, top + 16, 4);
      // 纸张（散落、微角度）
      g.fillStyle = '#a29a7e'; g.fillRect(5, top + 6, 9, 7);
      g.fillStyle = '#b5ad90'; g.fillRect(5, top + 6, 9, 1);
      g.fillStyle = '#8b8368'; g.fillRect(7, top + 9, 5, 1); g.fillRect(7, top + 11, 4, 1);
      g.fillStyle = '#9c947a'; g.fillRect(9, top + 4, 8, 6);
      // 墨水瓶
      g.fillStyle = '#2c2a33'; g.fillRect(20, top + 5, 3, 4);
      g.fillStyle = '#4a4757'; g.fillRect(20, top + 5, 1, 4);
      g.fillStyle = '#16151a'; g.fillRect(21, top + 4, 1, 1);
      // 羽毛笔
      g.fillStyle = '#b9ac8c'; g.fillRect(23, top + 3, 1, 4); g.fillRect(24, top + 2, 1, 3);
      // 摊开的书 + 台灯
      g.fillStyle = '#6d3f33'; g.fillRect(13, top + 1, 8, 5);
      g.fillStyle = '#a89e82'; g.fillRect(14, top + 2, 6, 4);
      g.fillStyle = '#6d3f33'; g.fillRect(16, top + 2, 1, 4);
      g.fillStyle = '#6e5a32'; g.fillRect(2, top - 1, 5, 2);
      g.fillStyle = '#8a7040'; g.fillRect(3, top - 3, 3, 3);
      g.fillStyle = PAL.light.flame; g.fillRect(3, top - 3, 3, 1);
    }
  });

  reg('chair', {
    w: 1, h: 1, oy: 4, block: false, name: '木椅',
    draw(g, W, H, r) {
      contact(g, 16, H - 4, 9, 3, 0.34);
      // 靠背
      g.fillStyle = '#2a1d10'; g.fillRect(9, 4, 14, 4);
      g.fillStyle = M.wood; g.fillRect(10, 4, 12, 4);
      g.fillStyle = M.woodLit; g.fillRect(10, 4, 12, 1);
      g.fillStyle = '#2a1d10'; g.fillRect(11, 8, 2, 8); g.fillRect(19, 8, 2, 8);
      // 座面
      slab(g, 8, 14, 16, 9, mix(M.wood, '#000', 0.1), M.woodLit, '#241a10');
      g.fillStyle = mix(M.woodLit, '#d8b080', 0.25); g.fillRect(8, 14, 16, 1);
      // 椅腿
      g.fillStyle = '#2a1d10';
      g.fillRect(9, 23, 2, 5); g.fillRect(21, 23, 2, 5);
      g.fillStyle = M.wood; g.fillRect(9, 23, 1, 5); g.fillRect(21, 23, 1, 5);
    }
  });

  reg('bookshelf', {
    w: 1, h: 1, oy: 14, block: true, vision: true, name: '书架',
    draw(g, W, H, r) {
      const top = 14;
      contact(g, 16, H - 3, 12, 3, 0.36);
      // 柜体
      slab(g, 3, top + 2, W - 6, H - top - 5, mix(M.wood, '#000', 0.15), M.woodLit, '#1d1409');
      // 顶板
      g.fillStyle = mix(M.woodLit, '#d8b080', 0.22); g.fillRect(3, top + 2, W - 6, 2);
      // 三层书
      const spineCols = ['#6b3a32', '#3f5a52', '#7a6236', '#8c8570', '#4a3f5a', '#5f6b42', '#8a5a3a', '#3d4a5a'];
      for (let s = 0; s < 3; s++) {
        const sy = top + 8 + s * 9;
        // 隔板
        g.fillStyle = '#2a1e12'; g.fillRect(4, sy + 7, W - 8, 2);
        g.fillStyle = M.woodLit; g.fillRect(4, sy + 7, W - 8, 1);
        let x = 5;
        while (x < W - 6) {
          const bw = 1 + ((r() * 2) | 0), bh = 6 - ((r() * 2) | 0);
          if (r() < 0.14) { x += 2 + ((r() * 2) | 0); continue; }   // 空位
          const lean = r() < 0.12;
          g.fillStyle = spineCols[(r() * spineCols.length) | 0];
          if (lean) {
            for (let k = 0; k < bh; k++) g.fillRect(x + (k > 2 ? 1 : 0), sy + 6 - k, bw, 1);
          } else {
            g.fillRect(x, sy + 6 - bh, bw, bh);
            g.fillStyle = 'rgba(255,240,200,0.18)'; g.fillRect(x, sy + 6 - bh, 1, bh);
            g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x + bw - 1, sy + 6 - bh, 1, bh);
          }
          x += bw + (r() < 0.2 ? 1 : 0);
        }
      }
      // 侧板
      g.fillStyle = mix(M.wood, '#000', 0.3); g.fillRect(3, top + 4, 2, H - top - 8);
      g.fillRect(W - 5, top + 4, 2, H - top - 8);
    }
  });

  reg('fireplace', {
    w: 1, h: 1, oy: 16, block: true, vision: true, name: '壁炉',
    draw(g, W, H, r) {
      const top = 16;
      contact(g, 16, H - 3, 13, 3, 0.4);
      // 石砌外框
      g.fillStyle = '#4a453a'; g.fillRect(1, top + 2, W - 2, H - top - 5);
      for (let y = top + 2; y < H - 3; y += 4) {
        for (let x = 1 + ((y % 8) ? 0 : 3); x < W - 2; x += 7) {
          const c0 = r() < 0.5 ? '#5b564a' : r() < 0.5 ? '#66604f' : '#4f4a3d';
          g.fillStyle = c0; g.fillRect(x, y, 6, 3);
          g.fillStyle = 'rgba(255,240,210,0.10)'; g.fillRect(x, y, 6, 1);
          g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(x, y + 2, 6, 1);
        }
      }
      // 炉膛
      g.fillStyle = '#131010'; g.fillRect(6, top + 10, W - 12, H - top - 15);
      g.fillStyle = '#1e1917'; g.fillRect(6, top + 10, W - 12, 2);
      // 柴 + 火
      g.fillStyle = '#3a2a1a'; g.fillRect(9, H - 9, 6, 2); g.fillRect(16, H - 8, 7, 2);
      g.fillStyle = '#6a4a22'; g.fillRect(10, H - 9, 4, 1);
      g.fillStyle = '#a8561e'; g.fillRect(12, H - 12, 7, 4);
      g.fillStyle = '#d08030'; g.fillRect(13, H - 13, 5, 3);
      g.fillStyle = PAL.light.flame; g.fillRect(14, H - 14, 3, 3);
      g.fillStyle = '#ffe0a0'; g.fillRect(15, H - 14, 1, 2);
      // 炉前石台
      g.fillStyle = '#5a5446'; g.fillRect(2, H - 4, W - 4, 2);
      // 壁炉台
      g.fillStyle = mix(M.wood, '#000', 0.2); g.fillRect(0, top + 2, W, 5);
      g.fillStyle = mix(M.woodLit, '#d8b080', 0.2); g.fillRect(0, top + 2, W, 1);
      // 台上：烛台 + 小钟
      g.fillStyle = '#7a6a44'; g.fillRect(6, top - 1, 2, 4);
      g.fillStyle = PAL.light.flame; g.fillRect(6, top - 2, 1, 2);
      g.fillStyle = '#4a3a22'; g.fillRect(21, top - 2, 7, 5);
      g.fillStyle = '#8f8468'; g.fillRect(22, top - 1, 5, 3);
      g.fillStyle = '#2b2620'; g.fillRect(24, top, 1, 2);
    }
  });

  reg('rug', {
    w: 1, h: 1, flat: true, name: '地毯',
    draw(g, W, H, r) {
      const a = r() < 0.5 ? '#5f3730' : r() < 0.5 ? '#3e4a42' : '#5a4a34';
      const b = mix(a, '#000', 0.3), c = mix(a, '#ffffff', 0.18);
      rect(g, 1, 1, W - 2, H - 2, a);
      // 边饰
      g.fillStyle = c; g.fillRect(2, 2, W - 4, 1); g.fillRect(2, H - 3, W - 4, 1);
      g.fillRect(2, 2, 1, H - 4); g.fillRect(W - 3, 2, 1, H - 4);
      g.fillStyle = b; g.fillRect(4, 4, W - 8, 1); g.fillRect(4, H - 5, W - 8, 1);
      g.fillRect(4, 4, 1, H - 8); g.fillRect(W - 5, 4, 1, H - 8);
      // 织纹
      // 织纹：间隔 3px，缩小后不会糊成噪点
      for (let y = 5; y < H - 5; y += 3) for (let x = 5; x < W - 5; x += 3) {
        g.fillStyle = (x + y) % 5 ? b : mix(a, '#ffffff', 0.10);
        g.fillRect(x, y, 2, 1);
      }
      // 中央纹样：一块稍亮的菱形，让大地毯有"图案"而不是一片色块
      if (W > 40 && H > 40) {
        const mx = W / 2, my = H / 2, rw = Math.min(W, H) * 0.26;
        for (let dy = -rw; dy <= rw; dy++) {
          const ww = Math.round(rw - Math.abs(dy));
          g.fillStyle = mix(a, '#ffffff', 0.14);
          g.fillRect(Math.round(mx - ww), Math.round(my + dy), ww * 2, 1);
        }
      }
      // 四角流苏
      g.fillStyle = mix(a, '#ffffff', 0.3);
      for (let i = 0; i < 4; i++) { g.fillRect(1 + i * 2, H - 1, 1, 1); g.fillRect(W - 2 - i * 2, H - 1, 1, 1); }
      // 磨损
      speckle(g, 3, 3, W - 6, H - 6, mix(a, '#000', 0.35), 26, r);
    }
  });

  reg('piano', {
    w: 1, h: 1, oy: 12, block: true, vision: true, name: '立式钢琴',
    draw(g, W, H, r) {
      const top = 12;
      contact(g, 16, H - 3, 13, 4, 0.4);
      // 琴身
      slab(g, 3, top + 2, W - 6, H - top - 5, '#2e2118', '#4a3527', '#150f0a');
      g.fillStyle = 'rgba(255,240,210,0.10)'; g.fillRect(3, top + 2, W - 6, 1);
      // 顶盖
      g.fillStyle = '#241a13'; g.fillRect(4, top + 3, W - 8, 5);
      g.fillStyle = '#3d2c1f'; g.fillRect(5, top + 4, W - 10, 1);
      // 谱架
      g.fillStyle = '#c9c0a4'; g.fillRect(9, top + 8, 14, 6);
      g.fillStyle = '#e0d8bc'; g.fillRect(10, top + 9, 12, 1);
      g.fillStyle = '#6b6252'; g.fillRect(11, top + 11, 4, 1); g.fillRect(16, top + 13, 4, 1);
      // 键盘
      g.fillStyle = '#1b1511'; g.fillRect(4, top + 15, W - 8, 2);
      g.fillStyle = '#cfc7ad'; g.fillRect(5, top + 17, W - 10, 4);
      for (let x = 6; x < W - 6; x += 3) { g.fillStyle = '#2a231c'; g.fillRect(x, top + 17, 1, 2); }
      g.fillStyle = '#1b1511'; g.fillRect(4, top + 21, W - 8, 1);
      // 踏板
      g.fillStyle = M.brass; g.fillRect(13, H - 4, 3, 2); g.fillRect(17, H - 4, 3, 2);
    }
  });

  reg('clock', {
    w: 1, h: 1, oy: 18, block: true, name: '座钟',
    draw(g, W, H, r) {
      const top = 18;
      contact(g, 16, H - 3, 9, 3, 0.36);
      slab(g, 9, top + 2, 14, H - top - 4, M.wood, M.woodLit, '#1d140a');
      // 钟头
      g.fillStyle = mix(M.woodLit, '#d8b080', 0.2); g.fillRect(8, top, 16, 2);
      g.fillStyle = '#8f8468'; disc(g, 16, top + 9, 6, '#a39a7c');
      g.fillStyle = '#c3ba9a'; disc(g, 16, top + 9, 5, '#c3ba9a');
      g.fillStyle = '#3a332a'; g.fillRect(16, top + 5, 1, 4); g.fillRect(16, top + 9, 3, 1);
      g.fillStyle = '#6b6047'; g.fillRect(15, top + 4, 3, 1);
      // 摆锤窗
      g.fillStyle = '#241a10'; g.fillRect(12, top + 18, 8, 10);
      g.fillStyle = '#3f3527'; g.fillRect(13, top + 19, 6, 8);
      g.fillStyle = M.brass; g.fillRect(15, top + 21, 2, 5);
      g.fillStyle = M.brassHi; disc(g, 16, top + 26, 2, M.brassHi);
    }
  });

  reg('sofa', {
    w: 1, h: 1, oy: 6, block: true, name: '沙发',
    draw(g, W, H, r) {
      const top = 6;
      contact(g, 16, H - 3, 13, 4, 0.36);
      const c = r() < 0.5 ? '#4a3a34' : '#3f453a';
      // 靠背
      slab(g, 3, top + 2, W - 6, 9, c, mix(c, '#fff', 0.16), mix(c, '#000', 0.4));
      // 扶手
      slab(g, 2, top + 8, 5, 12, mix(c, '#000', 0.12), mix(c, '#fff', 0.18), mix(c, '#000', 0.45));
      slab(g, W - 7, top + 8, 5, 12, mix(c, '#000', 0.12), mix(c, '#fff', 0.18), mix(c, '#000', 0.45));
      // 坐垫
      slab(g, 7, top + 12, W - 14, 10, mix(c, '#fff', 0.10), mix(c, '#fff', 0.22), mix(c, '#000', 0.4));
      g.fillStyle = mix(c, '#000', 0.3); g.fillRect(15, top + 13, 1, 8);
      // 铆钉
      for (let x = 5; x < W - 4; x += 4) { g.fillStyle = M.brassHi; g.fillRect(x, top + 10, 1, 1); }
      g.fillStyle = '#241a10'; g.fillRect(4, H - 4, 3, 2); g.fillRect(W - 7, H - 4, 3, 2);
    }
  });

  reg('stove', {
    w: 1, h: 1, oy: 8, block: true, name: '铸铁炉灶',
    draw(g, W, H, r) {
      const top = 8;
      contact(g, 16, H - 3, 12, 3, 0.4);
      slab(g, 4, top + 2, W - 8, H - top - 5, '#3a3a3f', '#5a5a60', '#161618');
      // 灶面
      g.fillStyle = '#4a4a50'; g.fillRect(5, top + 3, W - 10, 7);
      for (const cx of [11, 20]) {
        disc(g, cx, top + 6, 3, '#2a2a2e');
        disc(g, cx, top + 6, 2, '#1c1c20');
        g.fillStyle = '#6a6a70'; g.fillRect(cx - 3, top + 3, 6, 1);
      }
      // 烤箱门
      g.fillStyle = '#2a2a2e'; g.fillRect(8, top + 12, W - 16, 8);
      g.fillStyle = '#57575d'; g.fillRect(9, top + 13, W - 18, 1);
      g.fillStyle = M.brass; g.fillRect(13, top + 16, 6, 1);
      // 烟囱
      g.fillStyle = '#33333a'; g.fillRect(22, top - 4, 5, 8);
      g.fillStyle = '#4d4d55'; g.fillRect(22, top - 4, 1, 8);
      g.fillStyle = '#222226'; g.fillRect(21, top - 5, 7, 2);
    }
  });

  reg('cabinet', {
    w: 1, h: 1, oy: 6, block: true, name: '橱柜',
    draw(g, W, H, r) {
      const top = 6;
      contact(g, 16, H - 3, 12, 3, 0.34);
      slab(g, 4, top + 2, W - 8, H - top - 4, M.wood, M.woodLit, '#221809');
      g.fillStyle = mix(M.woodLit, '#d8b080', 0.25); g.fillRect(4, top + 2, W - 8, 2);
      // 双开门
      for (let i = 0; i < 2; i++) {
        const dx = 6 + i * 11;
        g.fillStyle = mix(M.wood, '#000', 0.28); g.fillRect(dx, top + 7, 9, H - top - 12);
        g.fillStyle = mix(M.woodLit, '#c8a070', 0.18); g.fillRect(dx, top + 7, 9, 1);
        g.fillStyle = M.brass; g.fillRect(i ? dx + 1 : dx + 6, top + 13, 2, 2);
      }
      g.fillStyle = '#221809'; g.fillRect(6, H - 4, 3, 2); g.fillRect(W - 9, H - 4, 3, 2);
    }
  });

  reg('shelf', {
    w: 1, h: 1, oy: 12, block: true, vision: true, name: '储物架',
    draw(g, W, H, r) {
      const top = 12;
      contact(g, 16, H - 3, 11, 3, 0.34);
      // 侧柱
      g.fillStyle = mix(M.wood, '#000', 0.25);
      g.fillRect(3, top + 2, 3, H - top - 4); g.fillRect(W - 6, top + 2, 3, H - top - 4);
      g.fillStyle = M.woodLit; g.fillRect(3, top + 2, 1, H - top - 4);
      // 三层隔板 + 杂物
      for (let s = 0; s < 3; s++) {
        const sy = top + 5 + s * 10;
        g.fillStyle = M.wood; g.fillRect(3, sy + 6, W - 6, 2);
        g.fillStyle = mix(M.woodLit, '#d8b080', 0.2); g.fillRect(3, sy + 6, W - 6, 1);
        let x = 6;
        while (x < W - 8) {
          const kind = r();
          if (kind < 0.34) {           // 罐子
            const hh = 4 + ((r() * 3) | 0);
            g.fillStyle = r() < 0.5 ? '#4a5a52' : '#5a4a3a'; g.fillRect(x, sy + 6 - hh, 3, hh);
            g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, sy + 6 - hh, 1, hh);
            g.fillStyle = '#8a8068'; g.fillRect(x, sy + 5 - hh, 3, 1);
            x += 4;
          } else if (kind < 0.62) {    // 木箱
            g.fillStyle = '#5a4429'; g.fillRect(x, sy + 2, 5, 4);
            g.fillStyle = '#6d5436'; g.fillRect(x, sy + 2, 5, 1);
            x += 6;
          } else if (kind < 0.80) {    // 布包
            blob(g, x + 2, sy + 4, 2.5, 2, '#6a5a42', x, 0.3);
            g.fillStyle = '#7d6b4e'; g.fillRect(x + 1, sy + 2, 2, 1);
            x += 6;
          } else { x += 3; }
        }
      }
    }
  });

  reg('barrel', {
    w: 1, h: 1, block: true, name: '木桶',
    draw(g, W, H, r) {
      contact(g, 16, H - 4, 10, 3, 0.36);
      // 桶身
      for (let y = 9; y < H - 5; y++) {
        const t = (y - 9) / (H - 14);
        const w = 9 + Math.round(Math.sin(t * 3.1416) * 3);
        g.fillStyle = '#3f3020'; g.fillRect(16 - w, y, w * 2, 1);
        g.fillStyle = '#57422a'; g.fillRect(16 - w + 1, y, w * 2 - 3, 1);
        g.fillStyle = '#6d5436'; g.fillRect(16 - w + 1, y, 1, 1);
        g.fillStyle = '#2a2015'; g.fillRect(16 + w - 1, y, 1, 1);
      }
      // 桶箍
      for (const hy of [13, 21]) {
        g.fillStyle = '#2f2f34'; g.fillRect(5, hy, W - 10, 2);
        g.fillStyle = '#4e4e56'; g.fillRect(5, hy, W - 10, 1);
      }
      // 桶口
      ellipse(g, 16, 9, 10, 4, '#3a2b1c');
      ellipse(g, 16, 9, 8, 3, '#241a10');
      g.fillStyle = '#57422a'; g.fillRect(7, 8, 18, 1);
      g.fillStyle = '#1a120a'; ellipse(g, 16, 9, 7, 2, '#1a120a');
    }
  });

  reg('crate', {
    w: 1, h: 1, block: true, name: '木箱',
    draw(g, W, H, r) {
      contact(g, 16, H - 4, 11, 3, 0.36);
      slab(g, 5, 8, W - 10, H - 13, '#5a4529', '#7b6039', '#2a1e11');
      // 板条
      for (let y = 10; y < H - 7; y += 5) {
        g.fillStyle = '#6b5232'; g.fillRect(6, y, W - 12, 4);
        g.fillStyle = '#7d613c'; g.fillRect(6, y, W - 12, 1);
        g.fillStyle = '#33240f'; g.fillRect(6, y + 4, W - 12, 1);
      }
      // 对角撑
      g.fillStyle = '#4a3720';
      for (let k = 0; k < 18; k++) g.fillRect(6 + k, H - 8 - k, 2, 2);
      // 钉子
      g.fillStyle = '#8a8375';
      g.fillRect(7, 9, 1, 1); g.fillRect(W - 8, 9, 1, 1);
      g.fillRect(7, H - 7, 1, 1); g.fillRect(W - 8, H - 7, 1, 1);
      // 顶面
      g.fillStyle = '#7b6039'; g.fillRect(5, 7, W - 10, 3);
      g.fillStyle = '#8f7247'; g.fillRect(5, 7, W - 10, 1);
    }
  });

  reg('workbench', {
    w: 1, h: 1, oy: 4, block: true, name: '工作台',
    draw(g, W, H, r) {
      const top = 4;
      contact(g, 16, H - 3, 14, 4, 0.4);
      g.fillStyle = '#2b1e11'; g.fillRect(3, H - 10, 3, 7); g.fillRect(W - 6, H - 10, 3, 7);
      slab(g, 1, top + 2, W - 2, 16, '#6a5236', '#8a6e48', '#33240f');
      // 厚板 + 木纹
      g.fillStyle = '#8a6e48'; g.fillRect(1, top + 2, W - 2, 2);
      for (let i = 0; i < 4; i++) { g.fillStyle = '#5b462c'; g.fillRect(3, top + 7 + i * 3, W - 8, 1); }
      // 台钳
      g.fillStyle = '#3f3f46'; g.fillRect(24, top + 3, 5, 5);
      g.fillStyle = '#5c5c64'; g.fillRect(24, top + 3, 5, 1);
      g.fillStyle = '#7a7a82'; g.fillRect(27, top + 5, 3, 1);
      // 锯末、凿子、钉子
      speckle(g, 3, top + 6, 18, 10, '#a08a63', 18, r);
      g.fillStyle = '#8a8a90'; g.fillRect(6, top + 6, 8, 1);
      g.fillStyle = '#4a3520'; g.fillRect(13, top + 6, 3, 1);
      g.fillStyle = '#3a3a40'; g.fillRect(9, top + 13, 5, 1);
    }
  });

  reg('toolrack', {
    w: 1, h: 1, oy: 14, block: true, vision: true, name: '工具架',
    draw(g, W, H, r) {
      const top = 14;
      contact(g, 16, H - 3, 11, 3, 0.3);
      slab(g, 3, top + 2, W - 6, H - top - 4, '#4a3a28', '#66513a', '#1e150c');
      // 挂板
      g.fillStyle = '#3a2c1c'; g.fillRect(5, top + 5, W - 10, 14);
      // 锤子
      g.fillStyle = '#5a4526'; g.fillRect(8, top + 6, 1, 11);
      g.fillStyle = '#4a4a52'; g.fillRect(6, top + 5, 5, 2);
      // 锯
      g.fillStyle = '#7a7a80'; g.fillRect(14, top + 6, 1, 10);
      for (let k = 0; k < 6; k++) g.fillRect(15, top + 7 + k * 1.6, 2, 1);
      // 扳手
      g.fillStyle = '#5e5e66'; g.fillRect(22, top + 6, 1, 9); g.fillRect(21, top + 5, 3, 2);
      // 绳圈
      ellipse(g, 16, top + 24, 5, 3, '#7a6a4a');
      ellipse(g, 16, top + 24, 3, 2, '#5a4c34');
    }
  });

  reg('safe', {
    w: 1, h: 1, block: true, name: '保险柜',
    draw(g, W, H, r) {
      contact(g, 16, H - 3, 11, 3, 0.42);
      slab(g, 5, 6, W - 10, H - 9, '#3c3c42', '#5a5a62', '#161618');
      g.fillStyle = '#4c4c54'; g.fillRect(6, 7, W - 12, H - 11);
      g.fillStyle = '#33333a'; g.fillRect(8, 9, W - 16, H - 15);
      // 门缝 + 把手 + 转盘
      g.fillStyle = '#1b1b1f'; g.fillRect(6, 7, 1, H - 11);
      g.fillStyle = '#6a6a72'; g.fillRect(W - 12, 14, 2, 6);
      disc(g, 16, 15, 4, '#606068');
      disc(g, 16, 15, 3, '#3c3c44');
      g.fillStyle = '#9a9aa2'; g.fillRect(16, 12, 1, 3);
      // 铰链
      g.fillStyle = '#6a6a72'; g.fillRect(6, 10, 2, 2); g.fillRect(6, H - 12, 2, 2);
    }
  });

  reg('trunk', {
    w: 1, h: 1, oy: 4, block: true, name: '旅行箱',
    draw(g, W, H, r) {
      contact(g, 16, H - 3, 12, 3, 0.36);
      slab(g, 4, 8, W - 8, H - 12, '#4a3626', '#6a4f36', '#1e150c');
      // 拱起的箱盖
      g.fillStyle = '#5a4030'; g.fillRect(5, 7, W - 10, 8);
      g.fillStyle = '#73553c'; g.fillRect(6, 8, W - 12, 2);
      g.fillStyle = '#3a2a1c'; g.fillRect(5, 14, W - 10, 1);
      // 皮带 + 锁
      g.fillStyle = '#2e2419'; g.fillRect(10, 7, 3, H - 11); g.fillRect(20, 7, 3, H - 11);
      g.fillStyle = '#8a7040'; g.fillRect(11, 15, 1, 3);
      g.fillStyle = M.brass; g.fillRect(14, 14, 5, 4);
      g.fillStyle = '#1a1512'; g.fillRect(16, 16, 1, 1);
      // 角包铁
      g.fillStyle = '#6a6252'; g.fillRect(4, 8, 2, 2); g.fillRect(W - 6, 8, 2, 2);
      g.fillRect(4, H - 6, 2, 2); g.fillRect(W - 6, H - 6, 2, 2);
    }
  });

  reg('candle', {
    w: 1, h: 1, oy: 10, block: false, name: '蜡烛',
    draw(g, W, H, r) {
      const top = 10;
      // 光晕（很淡，真正的光照在 lights 里）
      const grd = g.createRadialGradient(16, top + 12, 0, 16, top + 12, 13);
      grd.addColorStop(0, 'rgba(255,206,128,0.20)');
      grd.addColorStop(1, 'rgba(255,206,128,0)');
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      // 烛台
      g.fillStyle = M.brass; g.fillRect(13, top + 16, 6, 2);
      g.fillStyle = M.brassHi; g.fillRect(13, top + 16, 6, 1);
      g.fillStyle = M.brass; g.fillRect(15, top + 12, 2, 4);
      // 蜡烛
      g.fillStyle = '#b9ae8e'; g.fillRect(14, top + 8, 4, 5);
      g.fillStyle = '#d3c8a6'; g.fillRect(14, top + 8, 1, 5);
      g.fillStyle = '#9a9074'; g.fillRect(17, top + 8, 1, 5);
      // 焰
      g.fillStyle = '#e8a33c'; g.fillRect(15, top + 5, 2, 3);
      g.fillStyle = PAL.light.flame; g.fillRect(15, top + 6, 2, 2);
      g.fillStyle = '#fff0c0'; g.fillRect(16, top + 6, 1, 1);
    }
  });

  reg('oilLamp', {
    w: 1, h: 1, oy: 12, block: false, name: '油灯',
    draw(g, W, H, r) {
      const top = 12;
      const grd = g.createRadialGradient(16, top + 14, 0, 16, top + 14, 15);
      grd.addColorStop(0, 'rgba(255,196,110,0.26)');
      grd.addColorStop(1, 'rgba(255,196,110,0)');
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      // 灯座
      g.fillStyle = M.brass; ellipse(g, 16, top + 18, 5, 2, M.brass);
      g.fillStyle = M.brassHi; g.fillRect(14, top + 16, 3, 1);
      // 玻璃罩
      g.fillStyle = 'rgba(120,150,150,0.45)'; g.fillRect(13, top + 8, 6, 9);
      g.fillStyle = 'rgba(160,190,190,0.35)'; g.fillRect(13, top + 8, 1, 9);
      // 焰
      g.fillStyle = '#e0a040'; g.fillRect(15, top + 11, 2, 4);
      g.fillStyle = PAL.light.flame; g.fillRect(15, top + 12, 1, 2);
    }
  });

  reg('wallLamp', {
    w: 1, h: 1, oy: 6, block: false, name: '壁灯',
    draw(g, W, H, r) {
      const grd = g.createRadialGradient(16, 14, 0, 16, 14, 12);
      grd.addColorStop(0, 'rgba(255,200,120,0.26)');
      grd.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      g.fillStyle = '#2e2e33'; g.fillRect(14, 6, 4, 3);
      g.fillStyle = '#4a4a52'; g.fillRect(13, 9, 6, 5);
      g.fillStyle = '#c88a3a'; g.fillRect(14, 10, 4, 3);
      g.fillStyle = PAL.light.flame; g.fillRect(15, 11, 2, 2);
      g.fillStyle = '#6a6a72'; g.fillRect(16, 14, 1, 2);
    }
  });

  reg('phone', {
    w: 1, h: 1, block: false, name: '有线电话',
    draw(g, W, H, r) {
      contact(g, 16, H - 8, 6, 2, 0.3);
      g.fillStyle = '#2a2622'; g.fillRect(14, H - 14, 4, 6);
      g.fillStyle = '#3c3730'; g.fillRect(13, H - 16, 6, 3);
      // 话筒
      g.fillStyle = '#1e1b18'; g.fillRect(10, H - 22, 12, 3);
      g.fillStyle = '#3a3530'; g.fillRect(10, H - 22, 12, 1);
      g.fillStyle = '#1e1b18'; g.fillRect(9, H - 24, 3, 4); g.fillRect(20, H - 24, 3, 4);
      // 摇柄
      g.fillStyle = M.brass; g.fillRect(21, H - 13, 2, 1);
    }
  });

  reg('typewriter', {
    w: 1, h: 1, oy: 4, block: false, name: '打字机',
    draw(g, W, H, r) {
      const top = 4;
      contact(g, 16, H - 6, 10, 2, 0.3);
      slab(g, 6, top + 10, 20, 12, '#2c2a30', '#4a4750', '#141317');
      // 纸张
      g.fillStyle = '#b9b096'; g.fillRect(9, top + 2, 14, 9);
      g.fillStyle = '#cdc4a8'; g.fillRect(9, top + 2, 14, 1);
      g.fillStyle = '#6a6352'; for (let i = 0; i < 4; i++) g.fillRect(10, top + 4 + i * 2, 11 - i, 1);
      // 滚筒
      g.fillStyle = '#1e1c22'; g.fillRect(7, top + 9, 18, 2);
      // 键盘
      for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) {
        g.fillStyle = '#c9c2ac'; g.fillRect(8 + i * 2 + row, top + 14 + row * 2, 1, 1);
      }
      // 字锤
      for (let i = 0; i < 7; i++) { g.fillStyle = '#6a6458'; g.fillRect(10 + i, top + 12, 1, 1); }
    }
  });

  reg('nightstand', {
    w: 1, h: 1, oy: 6, block: true, name: '床头柜',
    draw(g, W, H, r) {
      const top = 6;
      contact(g, 16, H - 4, 9, 3, 0.32);
      slab(g, 7, top + 4, 18, H - top - 8, M.wood, M.woodLit, '#221809');
      g.fillStyle = mix(M.woodLit, '#d8b080', 0.25); g.fillRect(7, top + 4, 18, 2);
      g.fillStyle = mix(M.wood, '#000', 0.3); g.fillRect(9, top + 9, 14, 6);
      g.fillStyle = mix(M.wood, '#000', 0.5); g.fillRect(9, top + 14, 14, 1);
      knobs(g, 14, top + 11, 4);
      // 台面：水杯 + 书
      g.fillStyle = '#8f8468'; g.fillRect(10, top + 2, 4, 3);
      g.fillStyle = '#a89d80'; g.fillRect(10, top + 2, 4, 1);
      g.fillStyle = '#5d3a34'; g.fillRect(18, top + 1, 5, 3);
      g.fillStyle = '#7a4a42'; g.fillRect(18, top + 1, 5, 1);
    }
  });

  reg('washstand', {
    w: 1, h: 1, block: true, name: '洗漱台',
    draw(g, W, H, r) {
      contact(g, 16, H - 4, 10, 3, 0.32);
      slab(g, 5, 12, 22, 12, M.wood, M.woodLit, '#221809');
      g.fillStyle = mix(M.woodLit, '#d8b080', 0.22); g.fillRect(5, 12, 22, 1);
      // 搪瓷盆
      ellipse(g, 15, 15, 8, 4, '#6a6a70');
      ellipse(g, 15, 15, 7, 3, '#8a8a90');
      ellipse(g, 15, 15, 6, 2.5, '#5a6a70');
      g.fillStyle = '#b8bcc0'; ellipse(g, 15, 14, 3, 1, '#8a949a');
      // 水壶
      g.fillStyle = '#5e5e66'; g.fillRect(23, 8, 5, 6);
      g.fillStyle = '#7e7e88'; g.fillRect(23, 8, 1, 6);
      g.fillStyle = '#4a4a52'; g.fillRect(27, 9, 2, 2);
      // 毛巾
      g.fillStyle = '#8a8272'; g.fillRect(7, 20, 8, 3);
      g.fillStyle = '#9a9282'; g.fillRect(7, 20, 8, 1);
    }
  });

  /* ============================================================
     室外 / 庭院
     ============================================================ */
  reg('bench', {
    w: 1, h: 1, oy: 8, block: true, name: '木长椅',
    draw(g, W, H, r) {
      const top = 8;
      contact(g, 16, H - 3, 13, 3, 0.34);
      // 椅背板条
      for (let i = 0; i < 2; i++) {
        g.fillStyle = '#5a4529'; g.fillRect(4, top + 2 + i * 4, 24, 3);
        g.fillStyle = '#7a6039'; g.fillRect(4, top + 2 + i * 4, 24, 1);
      }
      // 座板
      g.fillStyle = '#6a5232'; g.fillRect(3, top + 11, 26, 7);
      g.fillStyle = '#8a6e44'; g.fillRect(3, top + 11, 26, 1);
      for (let i = 1; i < 3; i++) { g.fillStyle = '#3e2f1b'; g.fillRect(3, top + 11 + i * 2, 26, 1); }
      // 铁脚
      g.fillStyle = '#2e2e33';
      g.fillRect(5, top + 18, 2, 6); g.fillRect(25, top + 18, 2, 6);
      g.fillStyle = '#4a4a52'; g.fillRect(5, top + 18, 1, 6); g.fillRect(25, top + 18, 1, 6);
    }
  });

  reg('well', {
    w: 1, h: 1, oy: 14, block: true, name: '水井',
    draw(g, W, H, r) {
      const top = 14;
      contact(g, 16, H - 3, 13, 4, 0.4);
      // 石圈
      ellipse(g, 16, top + 14, 13, 9, '#3f3b32');
      ellipse(g, 16, top + 13, 12, 8, '#575246');
      // 石块
      for (let a = 0; a < 6.28; a += 0.42) {
        const x = 16 + Math.cos(a) * 9.5, y = top + 13 + Math.sin(a) * 6.5;
        const c0 = r() < 0.5 ? '#6b6455' : '#7a7263';
        g.fillStyle = c0; g.fillRect(x - 2, y - 1, 4, 3);
        g.fillStyle = 'rgba(255,240,210,0.16)'; g.fillRect(x - 2, y - 1, 4, 1);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x - 2, y + 1, 4, 1);
      }
      // 井口
      ellipse(g, 16, top + 13, 8, 5, '#2a2822');
      ellipse(g, 16, top + 14, 7, 4, '#14181a');
      g.fillStyle = '#20303a'; ellipse(g, 16, top + 15, 5, 2.5, '#20303a');
      g.fillStyle = 'rgba(140,190,200,0.16)'; g.fillRect(13, top + 14, 3, 1);
      // 木架 + 辘轳
      g.fillStyle = '#4a3820'; g.fillRect(3, top, 3, 14); g.fillRect(26, top, 3, 14);
      g.fillStyle = '#6a5232'; g.fillRect(3, top, 1, 14); g.fillRect(26, top, 1, 14);
      g.fillStyle = '#5a4529'; g.fillRect(3, top, 26, 3);
      g.fillStyle = '#7a6039'; g.fillRect(3, top, 26, 1);
      g.fillStyle = '#3a2c1a'; g.fillRect(6, top + 4, 20, 2);
      // 绳与桶
      g.fillStyle = '#7a6a4a'; g.fillRect(15, top + 6, 1, 6);
      g.fillStyle = '#4a3a24'; g.fillRect(13, top + 12, 6, 4);
      g.fillStyle = '#6a5232'; g.fillRect(13, top + 12, 6, 1);
    }
  });

  reg('fence', {
    w: 1, h: 1, oy: 8, block: true, name: '木篱笆',
    draw(g, W, H, r) {
      const top = 8;
      g.save(); g.globalAlpha = 0.28; g.fillStyle = '#000';
      g.fillRect(2, H - 5, W - 2, 2); g.restore();
      // 立柱
      const px = r() < 0.5 ? 4 : 3;
      g.fillStyle = '#3e2f1b'; g.fillRect(px, top, 4, H - top - 4);
      g.fillStyle = '#6a5232'; g.fillRect(px + 1, top, 2, H - top - 4);
      g.fillStyle = '#8a6e44'; g.fillRect(px + 1, top, 1, H - top - 4);
      g.fillStyle = '#2a1e11'; g.fillRect(px, top, 4, 2);
      // 横杆（左右各伸出一半，铺起来就连续）
      g.fillStyle = '#4a3820'; g.fillRect(0, top + 4, W, 3);
      g.fillStyle = '#6a5232'; g.fillRect(0, top + 4, W, 1);
      g.fillStyle = '#4a3820'; g.fillRect(0, top + 14, W - 4, 3);
      g.fillStyle = '#6a5232'; g.fillRect(0, top + 14, W - 4, 1);
      // 风化
      speckle(g, 0, top, W, H - top, '#2a2115', 16, r);
    }
  });

  reg('fenceGate', {
    w: 1, h: 1, oy: 8, block: true, name: '栅门',
    draw(g, W, H, r) {
      const top = 8;
      g.save(); g.globalAlpha = 0.26; g.fillStyle = '#000';
      g.fillRect(3, H - 5, W - 6, 2); g.restore();
      // 门框
      g.fillStyle = '#4a3820'; g.fillRect(2, top, 3, H - top - 4);
      g.fillStyle = '#6a5232'; g.fillRect(2, top, 1, H - top - 4);
      g.fillStyle = '#4a3820'; g.fillRect(W - 5, top, 3, H - top - 4);
      g.fillStyle = '#6a5232'; g.fillRect(W - 5, top, 1, H - top - 4);
      // 门扇
      for (let i = 0; i < 3; i++) {
        g.fillStyle = '#5a4529'; g.fillRect(5, top + 3 + i * 6, W - 10, 3);
        g.fillStyle = '#7a6039'; g.fillRect(5, top + 3 + i * 6, W - 10, 1);
      }
      g.fillStyle = '#4a3820';
      for (let k = 0; k < 14; k++) g.fillRect(5 + k, top + 3 + k * 0.9, 2, 2);
      // 铰链与门闩
      g.fillStyle = '#3a3a40'; g.fillRect(4, top + 5, 3, 2); g.fillRect(4, top + 15, 3, 2);
      g.fillStyle = '#8a8375'; g.fillRect(W - 9, top + 10, 4, 1);
    }
  });

  reg('lampPost', {
    w: 1, h: 1, oy: 26, block: true, name: '路灯',
    draw(g, W, H, r) {
      const top = 26;
      // 光晕
      const grd = g.createRadialGradient(16, top + 8, 0, 16, top + 8, 20);
      grd.addColorStop(0, 'rgba(255,198,120,0.20)');
      grd.addColorStop(1, 'rgba(255,198,120,0)');
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      contact(g, 16, H - 4, 7, 2, 0.36);
      // 基座
      g.fillStyle = '#2e2e33'; g.fillRect(12, H - 10, 8, 6);
      g.fillStyle = '#4a4a52'; g.fillRect(12, H - 10, 8, 1);
      // 灯柱
      g.fillStyle = '#2a2a30'; g.fillRect(15, top + 12, 2, H - top - 20);
      g.fillStyle = '#4e4e56'; g.fillRect(15, top + 12, 1, H - top - 20);
      // 灯头
      g.fillStyle = '#33333a'; g.fillRect(11, top + 4, 10, 9);
      g.fillStyle = '#5a5a62'; g.fillRect(11, top + 4, 10, 1);
      g.fillStyle = '#c88a3a'; g.fillRect(13, top + 5, 6, 7);
      g.fillStyle = PAL.light.flame; g.fillRect(14, top + 6, 4, 5);
      g.fillStyle = '#fff0c8'; g.fillRect(15, top + 7, 2, 3);
      // 顶帽
      g.fillStyle = '#2a2a30'; g.fillRect(10, top + 2, 12, 2);
      g.fillStyle = '#4a4a52'; g.fillRect(11, top + 1, 10, 1);
    }
  });

  reg('signPost', {
    w: 1, h: 1, oy: 10, block: true, name: '木牌',
    draw(g, W, H, r) {
      const top = 10;
      contact(g, 16, H - 4, 6, 2, 0.3);
      g.fillStyle = '#3e2f1b'; g.fillRect(14, top + 10, 4, H - top - 12);
      g.fillStyle = '#6a5232'; g.fillRect(14, top + 10, 1, H - top - 12);
      // 牌面
      g.fillStyle = '#5a4529'; g.fillRect(4, top + 2, 24, 12);
      g.fillStyle = '#7a6039'; g.fillRect(4, top + 2, 24, 1);
      g.fillStyle = '#3e2f1b'; g.fillRect(4, top + 13, 24, 1);
      // 刻字（示意）
      g.fillStyle = '#2e2416';
      g.fillRect(7, top + 5, 12, 1); g.fillRect(7, top + 8, 16, 1); g.fillRect(7, top + 11, 9, 1);
      // 钉子
      g.fillStyle = '#8a8375'; g.fillRect(6, top + 4, 1, 1); g.fillRect(25, top + 4, 1, 1);
    }
  });

  reg('woodpile', {
    w: 1, h: 1, oy: 8, block: true, name: '柴堆',
    draw(g, W, H, r) {
      const top = 8;
      contact(g, 16, H - 4, 13, 3, 0.38);
      // 一排排原木端面
      for (let row = 0; row < 3; row++) {
        const ry = top + 8 + row * 6;
        for (let i = 0; i < 4 - (row > 1 ? 1 : 0); i++) {
          const rx = 5 + i * 7 + (row % 2 ? 3 : 0);
          disc(g, rx + 2, ry, 3, '#3a2b1a');
          disc(g, rx + 2, ry, 2, '#6a5232');
          g.fillStyle = '#8a6e44'; g.fillRect(rx + 1, ry - 1, 2, 1);
          g.fillStyle = '#4a3820'; g.fillRect(rx + 2, ry, 1, 1);  // 年轮
        }
      }
      // 上面的劈柴
      g.fillStyle = '#5a4529'; g.fillRect(4, top + 2, 24, 5);
      g.fillStyle = '#7a6039'; g.fillRect(4, top + 2, 24, 1);
      g.fillStyle = '#3e2f1b'; g.fillRect(4, top + 6, 24, 1);
      // 木屑
      speckle(g, 4, H - 6, 24, 4, '#8a7248', 12, r);
    }
  });

  reg('choppingStump', {
    w: 1, h: 1, oy: 4, block: true, name: '劈柴墩',
    draw(g, W, H, r) {
      contact(g, 16, H - 4, 10, 3, 0.38);
      // 墩身
      g.fillStyle = '#3a2b1a'; g.fillRect(7, 14, 18, 12);
      g.fillStyle = '#5a4529'; g.fillRect(8, 14, 16, 12);
      g.fillStyle = '#7a6039'; g.fillRect(8, 14, 1, 12);
      g.fillStyle = '#2a1e11'; g.fillRect(23, 14, 2, 12);
      // 顶面年轮
      ellipse(g, 16, 13, 9, 4, '#6a5232');
      ellipse(g, 16, 13, 8, 3, '#8a6e44');
      g.fillStyle = '#5a4529';
      for (let k = 1; k < 4; k++) {
        for (let a = 0; a < 6.28; a += 0.2) {
          const x = 16 + Math.cos(a) * (8 - k * 2), y = 13 + Math.sin(a) * (3 - k * 0.7);
          g.fillRect(x | 0, y | 0, 1, 1);
        }
      }
      // 斧头
      g.fillStyle = '#5a4526'; g.fillRect(18, 2, 2, 10);
      g.fillStyle = '#4a4a52'; g.fillRect(15, 0, 6, 4);
      g.fillStyle = '#7a7a84'; g.fillRect(15, 0, 6, 1);
      g.fillStyle = '#2e2e33'; g.fillRect(21, 1, 1, 3);
    }
  });

  reg('clothesline', {
    w: 2, h: 1, oy: 26, block: false, name: '晾衣绳',
    draw(g, W, H, r) {
      const top = 26;
      // 两根立柱
      g.fillStyle = '#3e2f1b'; g.fillRect(3, top + 4, 3, H - top - 6);
      g.fillStyle = '#6a5232'; g.fillRect(3, top + 4, 1, H - top - 6);
      g.fillStyle = '#3e2f1b'; g.fillRect(W - 6, top + 4, 3, H - top - 6);
      g.fillStyle = '#6a5232'; g.fillRect(W - 6, top + 4, 1, H - top - 6);
      // 绳子（略下垂）
      g.fillStyle = '#8a8272';
      for (let x = 4; x < W - 4; x++) {
        const t = (x - 4) / (W - 8);
        const y = top + 5 + Math.sin(t * Math.PI) * 3;
        g.fillRect(x, y, 1, 1);
      }
      // 挂着的衣物
      const cols = ['#8a8272', '#6a7262', '#9a8a74'];
      for (let i = 0; i < 3; i++) {
        const cx = 14 + i * 16 + ((r() * 4) | 0);
        const hh = 12 + ((r() * 6) | 0);
        g.fillStyle = cols[i % 3]; g.fillRect(cx, top + 8, 10, hh);
        g.fillStyle = 'rgba(255,250,235,0.18)'; g.fillRect(cx, top + 8, 10, 1);
        g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(cx + 9, top + 8, 1, hh);
        g.fillStyle = '#4a4438'; g.fillRect(cx + 3, top + 7, 1, 2); g.fillRect(cx + 7, top + 7, 1, 2);
        // 褶皱
        g.fillStyle = 'rgba(0,0,0,0.12)';
        g.fillRect(cx + 4, top + 10, 1, hh - 4);
      }
    }
  });

  reg('rainBarrel', {
    w: 1, h: 1, oy: 4, block: true, name: '雨水桶',
    draw(g, W, H, r) {
      const top = 4;
      contact(g, 16, H - 4, 10, 3, 0.36);
      for (let y = top + 6; y < H - 5; y++) {
        const t = (y - top - 6) / (H - 11);
        const w = 8 + Math.round(Math.sin(t * 3.1416) * 2);
        g.fillStyle = '#3f3020'; g.fillRect(16 - w, y, w * 2, 1);
        g.fillStyle = '#57422a'; g.fillRect(16 - w + 1, y, w * 2 - 2, 1);
        g.fillStyle = '#6d5436'; g.fillRect(16 - w + 1, y, 1, 1);
      }
      g.fillStyle = '#2f2f34'; g.fillRect(6, top + 10, 20, 2); g.fillRect(6, top + 20, 20, 2);
      g.fillStyle = '#4e4e56'; g.fillRect(6, top + 10, 20, 1);
      // 桶口 + 水面
      ellipse(g, 16, top + 6, 9, 4, '#3a2b1c');
      ellipse(g, 16, top + 6, 8, 3, '#25343c');
      g.fillStyle = 'rgba(150,190,200,0.28)'; g.fillRect(11, top + 5, 5, 1);
      // 落水管
      g.fillStyle = '#55555c'; g.fillRect(11, 0, 4, top + 6);
      g.fillStyle = '#6e6e76'; g.fillRect(11, 0, 1, top + 6);
      g.fillStyle = '#3a3a40'; g.fillRect(10, top + 4, 6, 2);
    }
  });

  reg('bucket', {
    w: 1, h: 1, block: false, name: '水桶',
    draw(g, W, H, r) {
      contact(g, 16, H - 8, 6, 2, 0.3);
      // 桶身
      g.fillStyle = '#3f3f46'; g.fillRect(10, H - 20, 12, 12);
      g.fillStyle = '#5a5a64'; g.fillRect(11, H - 20, 10, 11);
      g.fillStyle = '#70707a'; g.fillRect(11, H - 20, 1, 11);
      g.fillStyle = '#2c2c32'; g.fillRect(10, H - 18, 12, 1); g.fillRect(10, H - 11, 12, 1);
      // 桶口
      ellipse(g, 16, H - 20, 6, 2, '#4a4a52');
      ellipse(g, 16, H - 20, 5, 1.5, '#233038');
      // 提手
      g.fillStyle = '#6a6a72';
      for (let x = 10; x <= 22; x++) {
        const y = H - 24 + Math.round(Math.sin((x - 10) / 12 * Math.PI) * 2);
        g.fillRect(x, y, 1, 1);
      }
    }
  });

  reg('flowerBed', {
    w: 1, h: 1, block: false, name: '花坛',
    draw(g, W, H, r) {
      // 土床
      rect(g, 2, 8, W - 4, H - 12, '#463827');
      g.fillStyle = '#54432f'; g.fillRect(3, 9, W - 6, 2);
      g.fillStyle = '#372c1e'; g.fillRect(2, H - 5, W - 4, 1);
      // 砖边
      for (let x = 2; x < W - 3; x += 5) {
        g.fillStyle = '#6a5a48'; g.fillRect(x, 6, 4, 3);
        g.fillStyle = '#7d6d58'; g.fillRect(x, 6, 4, 1);
      }
      // 花
      const cols = ['#a86a6a', '#b8a86a', '#8a7aa8', '#c0b8a0', '#a0846a'];
      for (let i = 0; i < 12; i++) {
        const x = 4 + ((r() * (W - 8)) | 0), y = 10 + ((r() * (H - 18)) | 0);
        g.fillStyle = '#3f5228'; g.fillRect(x, y + 1, 1, 3);
        g.fillStyle = cols[(r() * cols.length) | 0]; g.fillRect(x, y, 2, 2);
        g.fillStyle = 'rgba(255,245,220,0.4)'; g.fillRect(x, y, 1, 1);
      }
    }
  });

  reg('gardenPlot', {
    w: 1, h: 1, block: false, name: '菜地',
    draw(g, W, H, r) {
      rect(g, 1, 4, W - 2, H - 7, '#4a3a28');
      g.fillStyle = '#564430'; g.fillRect(2, 5, W - 4, 2);
      // 垄
      for (let y = 8; y < H - 6; y += 6) {
        g.fillStyle = '#3a2d1f'; g.fillRect(2, y + 3, W - 4, 2);
        g.fillStyle = '#5e4b34'; g.fillRect(2, y, W - 4, 3);
        g.fillStyle = '#6d5840'; g.fillRect(2, y, W - 4, 1);
      }
      // 菜苗
      for (let y = 9; y < H - 6; y += 6) {
        for (let x = 5; x < W - 4; x += 6) {
          const px = x + ((r() * 2) | 0);
          blob(g, px, y, 3, 2, '#3f5a2e', x + y, 0.4);
          g.fillStyle = '#546f3a'; g.fillRect(px - 1, y - 1, 2, 1);
        }
      }
      // 边木
      g.fillStyle = '#4a3820'; g.fillRect(1, 4, W - 2, 1); g.fillRect(1, H - 4, W - 2, 1);
    }
  });

  reg('plankPile', {
    w: 1, h: 1, block: true, name: '废木板',
    draw(g, W, H, r) {
      contact(g, 16, H - 4, 12, 3, 0.32);
      for (let i = 0; i < 4; i++) {
        const y = H - 10 - i * 3, x = 2 + ((r() * 3) | 0);
        g.fillStyle = '#4a3820'; g.fillRect(x, y, W - 6 - ((r() * 4) | 0), 3);
        g.fillStyle = '#6a5232'; g.fillRect(x, y, W - 6, 1);
        g.fillStyle = '#2e2416'; g.fillRect(x, y + 2, W - 6, 1);
      }
      // 一根斜靠的板
      g.fillStyle = '#5a4529';
      for (let k = 0; k < 16; k++) g.fillRect(18 + k * 0.5, H - 12 - k, 3, 2);
      g.fillStyle = '#7a6039'; g.fillRect(18, H - 12, 3, 1);
      speckle(g, 3, H - 12, W - 6, 8, '#8a7248', 10, r);
    }
  });

  reg('wheelbarrow', {
    w: 1, h: 1, oy: 6, block: true, name: '手推车',
    draw(g, W, H, r) {
      const top = 6;
      contact(g, 16, H - 4, 11, 3, 0.34);
      // 车斗
      g.fillStyle = '#4a4a52'; g.fillRect(6, top + 6, 18, 10);
      g.fillStyle = '#5e5e68'; g.fillRect(7, top + 6, 16, 9);
      g.fillStyle = '#72727c'; g.fillRect(7, top + 6, 16, 1);
      g.fillStyle = '#3a3a42'; g.fillRect(6, top + 15, 18, 1);
      // 土
      g.fillStyle = '#4a3a28'; ellipse(g, 15, top + 8, 7, 3, '#4a3a28');
      g.fillStyle = '#5a4632'; g.fillRect(10, top + 6, 8, 1);
      // 轮
      disc(g, 23, H - 8, 5, '#2a2a30');
      disc(g, 23, H - 8, 4, '#4a4a52');
      g.fillStyle = '#6a6a72'; g.fillRect(23, H - 12, 1, 8); g.fillRect(19, H - 8, 8, 1);
      // 把手
      g.fillStyle = '#5a4529'; g.fillRect(2, top + 9, 6, 2); g.fillRect(2, top + 12, 4, 2);
    }
  });

  reg('porch', {
    w: 3, h: 1, flat: true, name: '门廊',
    draw(g, W, H, r) {
      // 木板铺面
      for (let y = 2; y < H - 3; y += 5) {
        g.fillStyle = r() < 0.5 ? '#5a462d' : '#634d32'; g.fillRect(1, y, W - 2, 4);
        g.fillStyle = '#7a6039'; g.fillRect(1, y, W - 2, 1);
        g.fillStyle = '#33240f'; g.fillRect(1, y + 4, W - 2, 1);
        for (let x = 4; x < W - 4; x += 11) { g.fillStyle = '#3e2f1b'; g.fillRect(x, y, 1, 4); }
        grainH(g, 2, y, W - 4, r, '#4a3820', 3);
      }
      // 边梁
      g.fillStyle = '#3e2f1b'; g.fillRect(0, 0, W, 2); g.fillRect(0, H - 3, W, 3);
      g.fillStyle = '#6a5232'; g.fillRect(0, H - 3, W, 1);
      // 檐下阴影
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, 0, W, 5);
    }
  });

  reg('porchStep', {
    w: 1, h: 1, flat: true, name: '门前石阶',
    draw(g, W, H, r) {
      g.fillStyle = '#4e4a40'; g.fillRect(2, 6, W - 4, H - 9);
      g.fillStyle = '#6a6456'; g.fillRect(3, 6, W - 6, 3);
      g.fillStyle = '#7d7666'; g.fillRect(3, 6, W - 6, 1);
      g.fillStyle = '#3a3630'; g.fillRect(2, H - 4, W - 4, 2);
      g.fillStyle = '#3a3630'; g.fillRect(9, 9, 1, H - 14); g.fillRect(21, 9, 1, H - 14);
      speckle(g, 3, 8, W - 6, H - 12, '#585242', 14, r);
    }
  });

  reg('hatch', {
    w: 1, h: 1, oy: 4, block: false, name: '地窖门',
    draw(g, W, H, r) {
      const top = 4;
      contact(g, 16, H - 3, 12, 3, 0.3);
      // 石框
      g.fillStyle = '#4e4a40'; g.fillRect(2, top + 2, W - 4, H - top - 5);
      g.fillStyle = '#6a6456'; g.fillRect(3, top + 3, W - 6, 2);
      // 斜门板
      g.fillStyle = '#4a3820'; g.fillRect(4, top + 5, W - 8, H - top - 9);
      for (let y = top + 6; y < H - 5; y += 4) {
        g.fillStyle = '#5a4529'; g.fillRect(5, y, W - 10, 3);
        g.fillStyle = '#7a6039'; g.fillRect(5, y, W - 10, 1);
        g.fillStyle = '#2e2416'; g.fillRect(5, y + 3, W - 10, 1);
      }
      g.fillStyle = '#3e2f1b'; g.fillRect(15, top + 5, 2, H - top - 9);
      // 铁扣
      g.fillStyle = '#3a3a40'; g.fillRect(12, H - 12, 8, 3);
      g.fillStyle = '#8a8375'; g.fillRect(15, H - 11, 2, 2);
      g.fillStyle = '#2a2a30'; g.fillRect(17, H - 8, 1, 2);
    }
  });

  /* ---------- 楼梯 ---------- */
  reg('stairsUp', {
    w: 1, h: 1, oy: 10, block: false, name: '上行的楼梯',
    draw(g, W, H, r) {
      const top = 10;
      g.fillStyle = '#3a2b1a'; g.fillRect(2, top + 2, W - 4, H - top - 4);
      for (let i = 0; i < 6; i++) {
        const y = top + 2 + i * 4;
        g.fillStyle = i % 2 ? '#6a5232' : '#5a4529'; g.fillRect(3, y, W - 6, 3);
        g.fillStyle = '#8a6e44'; g.fillRect(3, y, W - 6, 1);
        g.fillStyle = '#2e2416'; g.fillRect(3, y + 3, W - 6, 1);
      }
      // 侧板
      g.fillStyle = '#3e2f1b'; g.fillRect(1, top + 2, 3, H - top - 4); g.fillRect(W - 4, top + 2, 3, H - top - 4);
      // 向上箭头（暗刻）
      g.fillStyle = 'rgba(255,240,200,0.25)';
      g.fillRect(15, top + 6, 2, 10);
      g.fillRect(12, top + 6, 8, 2);
    }
  });

  reg('stairsDown', {
    w: 1, h: 1, block: false, name: '下行的楼梯',
    draw(g, W, H, r) {
      g.fillStyle = '#221a12'; g.fillRect(2, 2, W - 4, H - 4);
      for (let i = 0; i < 6; i++) {
        const y = 3 + i * 4;
        g.fillStyle = i < 3 ? '#4a3a28' : '#2e2416'; g.fillRect(3, y, W - 6, 3);
        g.fillStyle = i < 3 ? '#6a5232' : '#3e2f1b'; g.fillRect(3, y, W - 6, 1);
      }
      // 越深越黑
      const grd = g.createLinearGradient(0, 2, 0, H - 2);
      grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,0.75)');
      g.fillStyle = grd; g.fillRect(2, 2, W - 4, H - 4);
      g.fillStyle = '#3e2f1b'; g.fillRect(1, 2, 2, H - 4); g.fillRect(W - 3, 2, 2, H - 4);
    }
  });

  reg('ladder', {
    w: 1, h: 1, oy: 8, block: false, name: '木梯',
    draw(g, W, H, r) {
      const top = 8;
      g.fillStyle = '#3e2f1b'; g.fillRect(9, top, 4, H - top - 2); g.fillRect(19, top, 4, H - top - 2);
      g.fillStyle = '#6a5232'; g.fillRect(9, top, 2, H - top - 2); g.fillRect(19, top, 2, H - top - 2);
      for (let y = top + 3; y < H - 3; y += 5) {
        g.fillStyle = '#5a4529'; g.fillRect(9, y, 14, 2);
        g.fillStyle = '#7a6039'; g.fillRect(9, y, 14, 1);
      }
    }
  });

  reg('rubble', {
    w: 1, h: 1, block: true, name: '碎石堆',
    draw(g, W, H, r) {
      contact(g, 16, H - 4, 12, 3, 0.3);
      for (let i = 0; i < 9; i++) {
        const x = 4 + ((r() * 22) | 0), y = 12 + ((r() * 14) | 0);
        const rad = 2 + ((r() * 3) | 0);
        blob(g, x, y, rad + 1, rad, '#3a3630', i * 3.7, 0.4);
        blob(g, x, y - 1, rad, rad - 1, r() < 0.5 ? '#5e594c' : '#6b6557', i * 2.1, 0.35);
        g.fillStyle = '#7d7666'; g.fillRect(x - 1, y - 2, 2, 1);
      }
      speckle(g, 4, 12, 24, 14, '#33302a', 20, r);
    }
  });

  /* ============================================================
     墓园 / 地下
     ============================================================ */
  function gravestone(g, W, H, r, style) {
    contact(g, 16, H - 5, 10, 3, 0.34);
    const c = '#6b6556', lit = '#8b8471', dark = '#33302a', mid = '#7a7263';
    // 坟土隆起
    ellipse(g, 16, H - 6, 11, 4, '#3c3122');
    g.fillStyle = '#4a3d2a'; g.fillRect(6, H - 7, 20, 2);
    speckle(g, 6, H - 8, 20, 5, '#2e2618', 12, r);
    if (style === 'round') {
      g.fillStyle = c; g.fillRect(10, 10, 12, H - 16);
      disc(g, 16, 10, 6, c);
      g.fillStyle = lit; g.fillRect(10, 10, 12, 1); g.fillRect(10, 4, 1, 6);
      g.fillStyle = dark; g.fillRect(21, 6, 1, H - 12); g.fillRect(10, H - 7, 12, 1);
      g.fillStyle = mid; g.fillRect(11, 12, 10, 1);
      g.fillStyle = '#3b372e';
      g.fillRect(13, 15, 6, 1); g.fillRect(13, 18, 5, 1); g.fillRect(13, 21, 6, 1);
    } else if (style === 'cross') {
      g.fillStyle = c; g.fillRect(14, 4, 4, H - 10);
      g.fillRect(9, 10, 14, 4);
      g.fillStyle = lit; g.fillRect(14, 4, 1, H - 10); g.fillRect(9, 10, 14, 1);
      g.fillStyle = dark; g.fillRect(17, 5, 1, H - 11); g.fillRect(9, 13, 14, 1);
      g.fillStyle = mid; g.fillRect(10, 11, 12, 1);
    } else if (style === 'obelisk') {
      g.fillStyle = c; g.fillRect(11, 6, 10, H - 12);
      g.fillStyle = lit; for (let y = 6; y < H - 6; y++) g.fillRect(11 + ((y - 6) * 0.12 | 0), y, 1, 1);
      g.fillStyle = dark; g.fillRect(20, 7, 1, H - 13);
      g.fillStyle = mid; g.fillRect(12, 3, 8, 4); g.fillRect(12, 3, 8, 1);
      g.fillStyle = '#3b372e'; g.fillRect(13, 12, 6, 1); g.fillRect(13, 15, 5, 1);
      // 基座
      g.fillStyle = dark; g.fillRect(9, H - 8, 14, 3);
      g.fillStyle = mid; g.fillRect(9, H - 8, 14, 1);
    } else {
      g.fillStyle = c; g.fillRect(8, 9, 16, H - 15);
      g.fillStyle = lit; g.fillRect(8, 9, 16, 1); g.fillRect(8, 9, 1, H - 15);
      g.fillStyle = dark; g.fillRect(23, 10, 1, H - 16); g.fillRect(8, H - 7, 16, 1);
      g.fillStyle = mid; g.fillRect(10, 11, 12, 1);
      g.fillStyle = '#3b372e';
      g.fillRect(11, 14, 10, 1); g.fillRect(11, 17, 8, 1); g.fillRect(11, 20, 9, 1);
    }
    // 风化与苔
    speckle(g, 8, 6, 17, H - 12, '#4f4a3f', 26, r);
    speckle(g, 8, 6, 17, H - 12, '#8b8471', 14, r);
    if (r() < 0.65) {
      g.fillStyle = '#42552f';
      for (let k = 0; k < 9; k++) g.fillRect(9 + ((r() * 14) | 0), H - 12 + ((r() * 6) | 0), 1, 1);
    }
  }
  ['round', 'cross', 'obelisk', 'flat'].forEach((st, i) => {
    reg('grave' + i, { w: 1, h: 1, block: true, vision: false, name: ['圆顶墓碑', '十字墓碑', '方尖碑', '旧式墓碑'][i], draw: (g, W, H, r) => gravestone(g, W, H, r, st) });
  });

  reg('statue', {
    w: 1, h: 2, oy: 22, block: true, vision: true, name: '纪念雕像',
    draw(g, W, H, r) {
      const top = 22;
      contact(g, 16, H - 4, 13, 4, 0.4);
      // 基座
      g.fillStyle = '#4a463c'; g.fillRect(4, H - 22, W - 8, 18);
      g.fillStyle = '#5e594c'; g.fillRect(4, H - 22, W - 8, 2);
      g.fillStyle = '#38342c'; g.fillRect(4, H - 6, W - 8, 2);
      g.fillStyle = '#6b6556'; g.fillRect(7, H - 16, 18, 1);
      // 像身（披袍人形）
      g.fillStyle = '#7a7263'; g.fillRect(12, top + 6, 8, 20);
      g.fillStyle = '#8b8471'; g.fillRect(12, top + 6, 2, 20);
      g.fillStyle = '#5a5448'; g.fillRect(19, top + 6, 1, 20);
      disc(g, 16, top + 4, 3, '#8b8471');
      g.fillStyle = '#6b6556'; g.fillRect(15, top + 3, 2, 1);
      // 长袍褶
      g.fillStyle = '#5a5448'; g.fillRect(14, top + 12, 1, 14); g.fillRect(17, top + 14, 1, 12);
      // 苔
      speckle(g, 5, H - 20, 22, 18, '#42552f', 18, r);
    }
  });

  reg('sarcophagus', {
    w: 2, h: 1, oy: 6, block: true, name: '石棺',
    draw(g, W, H, r) {
      const top = 6;
      contact(g, W / 2, H - 3, W * 0.44, 4, 0.38);
      // 棺体
      g.fillStyle = '#46423a'; g.fillRect(6, top + 6, W - 12, H - top - 8);
      g.fillStyle = '#5e594c'; g.fillRect(7, top + 7, W - 14, H - top - 10);
      g.fillStyle = '#6e6858'; g.fillRect(8, top + 8, W - 16, 2);
      // 棺盖
      g.fillStyle = '#6b6556'; g.fillRect(4, top + 2, W - 8, 8);
      g.fillStyle = '#847c69'; g.fillRect(4, top + 2, W - 8, 1);
      g.fillStyle = '#4c473c'; g.fillRect(4, top + 9, W - 8, 1);
      // 盖上的浮雕人形
      g.fillStyle = '#5a5448';
      disc(g, W / 2, top + 5, 2, '#5a5448');
      g.fillRect(W / 2 - 3, top + 7, 7, 3);
      // 铭文
      g.fillStyle = '#3b372e';
      for (let i = 0; i < 4; i++) g.fillRect(14 + i * 6, top + 12, 3, 1);
      // 苔与裂
      speckle(g, 6, top + 4, W - 12, H - top - 8, '#42552f', 20, r);
    }
  });

  reg('coffin', {
    w: 1, h: 2, block: true, name: '棺木',
    draw(g, W, H, r) {
      contact(g, 16, H - 4, 11, 4, 0.4);
      // 六边形棺（上宽下窄）
      const pts = [[6, 6], [26, 6], [28, 24], [20, H - 6], [12, H - 6], [4, 24]];
      g.fillStyle = '#3f2c1c';
      for (let y = 6; y < H - 6; y++) {
        const t = (y - 6) / (H - 12);
        const hw = t < 0.55 ? 10 + t * 2 : 11 - (t - 0.55) * 6;
        g.fillRect(16 - hw, y, hw * 2, 1);
      }
      g.fillStyle = '#5a4028';
      for (let y = 7; y < H - 7; y++) {
        const t = (y - 6) / (H - 12);
        const hw = (t < 0.55 ? 10 + t * 2 : 11 - (t - 0.55) * 6) - 1;
        g.fillRect(16 - hw, y, hw * 2 - 1, 1);
      }
      g.fillStyle = '#6d5033'; g.fillRect(8, 8, 16, 1);
      // 盖板缝
      g.fillStyle = '#2a1c10'; g.fillRect(6, 17, 20, 1);
      // 铁件
      g.fillStyle = '#3a3a40'; g.fillRect(12, 20, 8, 2); g.fillRect(14, 25, 5, 2);
      g.fillStyle = '#6a6252'; g.fillRect(15, 21, 2, 1);
    }
  });

  reg('altar', {
    w: 1, h: 1, oy: 8, block: true, name: '石台',
    draw(g, W, H, r) {
      const top = 8;
      contact(g, 16, H - 3, 13, 3, 0.38);
      g.fillStyle = '#46423a'; g.fillRect(3, top + 8, W - 6, H - top - 10);
      g.fillStyle = '#5e594c'; g.fillRect(4, top + 8, W - 8, H - top - 12);
      g.fillStyle = '#6b6556'; g.fillRect(2, top + 4, W - 4, 6);
      g.fillStyle = '#847c69'; g.fillRect(2, top + 4, W - 4, 1);
      g.fillStyle = '#4c473c'; g.fillRect(2, top + 9, W - 4, 1);
      // 台面：蜡烛 + 暗色污渍
      g.fillStyle = '#b9ae8e'; g.fillRect(8, top + 1, 2, 4); g.fillRect(21, top + 1, 2, 4);
      g.fillStyle = PAL.light.flame; g.fillRect(8, top - 1, 2, 2); g.fillRect(21, top - 1, 2, 2);
      g.fillStyle = 'rgba(90,30,26,0.5)'; g.fillRect(14, top + 5, 6, 3);
    }
  });

  reg('pew', {
    w: 2, h: 1, oy: 6, block: true, name: '长椅',
    draw(g, W, H, r) {
      const top = 6;
      contact(g, W / 2, H - 3, W * 0.42, 3, 0.32);
      g.fillStyle = '#4a3820'; g.fillRect(4, top + 2, W - 8, 4);
      g.fillStyle = '#6a5232'; g.fillRect(4, top + 2, W - 8, 1);
      g.fillStyle = '#5a4529'; g.fillRect(3, top + 9, W - 6, 6);
      g.fillStyle = '#7a6039'; g.fillRect(3, top + 9, W - 6, 1);
      g.fillStyle = '#2e2416'; g.fillRect(3, top + 14, W - 6, 1);
      // 侧板
      g.fillStyle = '#3e2f1b'; g.fillRect(3, top + 6, 2, 10); g.fillRect(W - 5, top + 6, 2, 10);
    }
  });

  reg('organ', {
    w: 2, h: 1, oy: 26, block: true, vision: true, name: '管风琴',
    draw(g, W, H, r) {
      const top = 26;
      contact(g, W / 2, H - 3, W * 0.42, 4, 0.4);
      // 琴体
      slab(g, 6, top + 10, W - 12, H - top - 12, '#3a2a1a', '#57402a', '#1a120a');
      // 音管
      for (let i = 0; i < 12; i++) {
        const hh = 10 + Math.round(Math.sin(i / 11 * Math.PI) * 14);
        const x = 8 + i * 4;
        g.fillStyle = '#7a7466'; g.fillRect(x, top + 10 - hh, 3, hh);
        g.fillStyle = '#9a9382'; g.fillRect(x, top + 10 - hh, 1, hh);
        g.fillStyle = '#57524a'; g.fillRect(x + 2, top + 10 - hh, 1, hh);
      }
      // 键盘
      g.fillStyle = '#c9c0a4'; g.fillRect(10, H - 14, W - 20, 3);
      for (let x = 12; x < W - 12; x += 3) { g.fillStyle = '#241c14'; g.fillRect(x, H - 14, 1, 2); }
      g.fillStyle = '#2a1c10'; g.fillRect(8, H - 10, W - 16, 2);
    }
  });

  reg('font', {
    w: 1, h: 1, block: true, name: '圣水盆',
    draw(g, W, H, r) {
      contact(g, 16, H - 4, 8, 3, 0.34);
      g.fillStyle = '#4c473c'; g.fillRect(12, 16, 8, 12);
      g.fillStyle = '#6b6556'; g.fillRect(12, 16, 2, 12);
      ellipse(g, 16, 14, 10, 5, '#46423a');
      ellipse(g, 16, 13, 9, 4, '#6b6556');
      ellipse(g, 16, 13, 7, 3, '#2a3a42');
      g.fillStyle = 'rgba(150,200,210,0.25)'; g.fillRect(12, 12, 5, 1);
      g.fillStyle = '#847c69'; g.fillRect(7, 12, 18, 1);
    }
  });

  reg('niche', {
    w: 1, h: 1, block: false, name: '墙龛',
    draw(g, W, H, r) {
      g.fillStyle = '#332f28'; g.fillRect(6, 6, 20, 22);
      g.fillStyle = '#0e0c0a'; g.fillRect(8, 8, 16, 20);
      g.fillStyle = '#4c473c'; g.fillRect(6, 6, 20, 2);
      // 龛内的骨灰罐
      g.fillStyle = '#6b6556'; g.fillRect(12, 18, 8, 9);
      g.fillStyle = '#847c69'; g.fillRect(12, 18, 2, 9);
      g.fillStyle = '#4c473c'; g.fillRect(13, 15, 6, 3);
      // 蜡烛
      g.fillStyle = '#b9ae8e'; g.fillRect(20, 20, 2, 4);
      g.fillStyle = PAL.light.flame; g.fillRect(20, 18, 2, 2);
    }
  });

  reg('bonePile', {
    w: 1, h: 1, block: false, name: '骨堆',
    draw(g, W, H, r) {
      contact(g, 16, H - 5, 11, 3, 0.3);
      for (let i = 0; i < 12; i++) {
        const x = 5 + ((r() * 22) | 0), y = H - 12 + ((r() * 8) | 0);
        const len = 4 + ((r() * 6) | 0), vert = r() < 0.4;
        g.fillStyle = '#4e4838'; g.fillRect(x + 1, y + 1, vert ? 2 : len, vert ? len : 2);
        g.fillStyle = '#8c8470'; g.fillRect(x, y, vert ? 2 : len, vert ? len : 2);
        g.fillStyle = '#a8a08a'; g.fillRect(x, y, vert ? 1 : len - 1, 1);
      }
      // 头骨
      disc(g, 20, H - 14, 4, '#9a917b');
      disc(g, 20, H - 14, 3, '#b3aa92');
      g.fillStyle = '#26221a'; g.fillRect(18, H - 15, 2, 2); g.fillRect(21, H - 15, 1, 2);
      g.fillStyle = '#6b6452'; g.fillRect(19, H - 11, 3, 1);
    }
  });

  reg('plaque', {
    w: 1, h: 1, block: false, name: '铭牌',
    draw(g, W, H, r) {
      g.fillStyle = '#3a3630'; g.fillRect(5, 10, 22, 12);
      g.fillStyle = '#6b6556'; g.fillRect(5, 10, 22, 2);
      g.fillStyle = '#8b8471'; g.fillRect(5, 10, 22, 1);
      g.fillStyle = '#2b2822';
      g.fillRect(8, 14, 16, 1); g.fillRect(8, 17, 12, 1); g.fillRect(8, 20, 14, 1);
      g.fillStyle = '#4c473c'; g.fillRect(5, 22, 22, 1);
    }
  });

  /* ============================================================
     矿洞
     ============================================================ */
  reg('mineCart', {
    w: 1, h: 1, oy: 4, block: true, name: '矿车',
    draw(g, W, H, r) {
      const top = 4;
      contact(g, 16, H - 4, 11, 3, 0.34);
      g.fillStyle = '#3a3a40'; g.fillRect(5, top + 6, 22, 12);
      g.fillStyle = '#54545c'; g.fillRect(6, top + 6, 20, 11);
      g.fillStyle = '#6a6a74'; g.fillRect(6, top + 6, 20, 1);
      g.fillStyle = '#2a2a30'; g.fillRect(5, top + 16, 22, 2);
      // 矿石
      for (let i = 0; i < 5; i++) {
        const x = 8 + ((r() * 16) | 0), y = top + 4 + ((r() * 4) | 0);
        blob(g, x, y, 3, 2, '#4a453c', i * 2.3, 0.5);
        g.fillStyle = '#6a6456'; g.fillRect(x - 1, y - 1, 2, 1);
      }
      // 轮
      disc(g, 10, H - 6, 4, '#2a2a30'); disc(g, 10, H - 6, 3, '#4a4a52');
      disc(g, 22, H - 6, 4, '#2a2a30'); disc(g, 22, H - 6, 3, '#4a4a52');
    }
  });

  reg('timber', {
    w: 1, h: 1, oy: 8, block: true, name: '支撑木',
    draw(g, W, H, r) {
      const top = 8;
      g.fillStyle = '#3e2f1b'; g.fillRect(13, top, 6, H - top - 2);
      g.fillStyle = '#6a5232'; g.fillRect(14, top, 4, H - top - 2);
      g.fillStyle = '#8a6e44'; g.fillRect(14, top, 1, H - top - 2);
      g.fillStyle = '#2a1e11'; g.fillRect(19, top, 1, H - top - 2);
      // 横梁
      g.fillStyle = '#4a3820'; g.fillRect(2, top + 2, 28, 4);
      g.fillStyle = '#6a5232'; g.fillRect(2, top + 2, 28, 1);
      speckle(g, 13, top + 2, 7, H - top - 4, '#2a2115', 20, r);
    }
  });

  reg('rail', {
    w: 1, h: 1, flat: true, name: '矿轨',
    draw(g, W, H, r) {
      g.fillStyle = '#3a2b1a'; g.fillRect(0, 2, W, H - 4);
      for (let y = 5; y < H - 4; y += 9) {
        g.fillStyle = '#4a3820'; g.fillRect(0, y, W, 4);
        g.fillStyle = '#5e4828'; g.fillRect(0, y, W, 1);
      }
      // 铁轨
      for (const x of [8, 22]) {
        g.fillStyle = '#2a2a30'; g.fillRect(x, 0, 3, H);
        g.fillStyle = '#5c5c64'; g.fillRect(x, 0, 1, H);
      }
    }
  });

  reg('pipe', {
    w: 1, h: 1, flat: true, name: '铁管',
    draw(g, W, H, r) {
      g.fillStyle = '#2a2a30'; g.fillRect(11, 0, 10, H);
      g.fillStyle = '#4a4a52'; g.fillRect(12, 0, 8, H);
      g.fillStyle = '#66666e'; g.fillRect(12, 0, 2, H);
      g.fillStyle = '#3a3a40'; g.fillRect(20, 0, 1, H);
      for (let y = 4; y < H; y += 10) { g.fillStyle = '#2a2a30'; g.fillRect(10, y, 12, 2); g.fillStyle = '#5a5a62'; g.fillRect(10, y, 12, 1); }
    }
  });

  reg('valve', {
    w: 1, h: 1, block: false, name: '阀门',
    draw(g, W, H, r) {
      g.fillStyle = '#2a2a30'; g.fillRect(12, 12, 8, 8);
      g.fillStyle = '#4a4a52'; g.fillRect(13, 13, 6, 6);
      disc(g, 16, 16, 6, '#3a3a42');
      disc(g, 16, 16, 5, '#5a5a64');
      g.fillStyle = '#2a2a30'; for (let a = 0; a < 6.28; a += 0.5) g.fillRect(16 + Math.cos(a) * 5, 16 + Math.sin(a) * 5, 2, 1);
      g.fillStyle = '#8a8375'; g.fillRect(15, 15, 2, 2);
    }
  });

  /* ============================================================
     自然物
     ============================================================ */
  function canopyTree(g, W, H, r, sp, k) {
    const pal = PAL.leaf[sp] || PAL.leaf.oak;
    const cx = W >> 1, baseY = H - 5;
    const trunkH = Math.round(30 * k);
    const rx = Math.round(Math.min(34, (W / 2) - 6) * 0.92 * k);
    const ry = Math.round(rx * 0.78);
    const ccy = baseY - trunkH - ry * 0.42;
    const seed = (r() * 99999) | 0;

    // 接地影（偏右下，双层）
    contact(g, cx + 5, baseY + 1, rx * 0.5, 5, 0.42);

    // 树干
    const tw = Math.max(4, Math.round(6.5 * k));
    for (let y = baseY - trunkH; y <= baseY; y++) {
      const t = (y - (baseY - trunkH)) / trunkH;
      const w = tw + Math.round(t * 3);
      const x = cx - (w >> 1);
      g.fillStyle = M.barkDark; g.fillRect(x, y, w, 1);
      g.fillStyle = M.bark; g.fillRect(x + 1, y, w - 2, 1);
      g.fillStyle = M.barkLit; g.fillRect(x + 1, y, 1, 1);
      if ((y + seed) % 5 === 0) { g.fillStyle = '#1d150d'; g.fillRect(x + 2 + ((r() * 2) | 0), y, 1, 2); }
    }
    // 根部张开
    g.fillStyle = M.barkDark;
    g.fillRect(cx - tw - 2, baseY - 2, tw + 1, 2);
    g.fillRect(cx + 1, baseY - 2, tw + 2, 2);
    g.fillStyle = M.bark; g.fillRect(cx - tw - 1, baseY - 2, 2, 1);

    // 主枝
    const nb = 3 + ((r() * 3) | 0);
    for (let i = 0; i < nb; i++) {
      const dir = i % 2 ? 1 : -1;
      let x = cx, y = baseY - trunkH + 3 + i * 2;
      const len = 9 + r() * 12;
      for (let s = 0; s < len; s++) {
        g.fillStyle = M.barkDark; g.fillRect(Math.round(x), Math.round(y), 2, 2);
        g.fillStyle = M.bark; g.fillRect(Math.round(x), Math.round(y), 2, 1);
        x += dir * (0.85 + r() * 0.5); y -= 1.15;
      }
    }

    // 树冠团块
    const clumps = [];
    const n = 9 + ((r() * 5) | 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + r() * 0.7;
      const rr = 0.30 + r() * 0.66;
      clumps.push({
        x: cx + Math.cos(a) * rx * rr,
        y: ccy + Math.sin(a) * ry * rr * 0.9,
        rx: rx * (0.30 + r() * 0.22),
        ry: ry * (0.30 + r() * 0.22),
      });
    }
    clumps.sort((p, q) => p.y - q.y);

    // 轮廓（最暗，外扩 2px）→ 体积 → 受光 → 高光
    for (const c of clumps) blob(g, Math.round(c.x), Math.round(c.y), Math.round(c.rx) + 2, Math.round(c.ry) + 2, pal[0], seed + c.x * 0.7, 0.30);
    for (const c of clumps) blob(g, Math.round(c.x), Math.round(c.y), Math.round(c.rx), Math.round(c.ry), pal[1], seed + c.y * 0.7, 0.28);
    for (const c of clumps) blob(g, Math.round(c.x - c.rx * 0.14), Math.round(c.y - c.ry * 0.22), Math.round(c.rx * 0.74), Math.round(c.ry * 0.68), pal[2], seed + c.x + 3, 0.26);
    for (const c of clumps) {
      if (r() < 0.8) blob(g, Math.round(c.x - c.rx * 0.26), Math.round(c.y - c.ry * 0.36), Math.round(c.rx * 0.44), Math.round(c.ry * 0.38), pal[3], seed + 11, 0.28);
    }
    // 顶部高光叶
    for (let i = 0; i < 34; i++) {
      const c = clumps[(r() * clumps.length) | 0];
      const ang = -2.6 + r() * 1.7, rr2 = 0.2 + r() * 0.6;
      const x = Math.round(c.x + Math.cos(ang) * c.rx * rr2);
      const y = Math.round(c.y + Math.sin(ang) * c.ry * rr2);
      g.fillStyle = r() < 0.5 ? pal[3] : pal[4];
      g.fillRect(x, y, 1, 1);
      if (r() < 0.3) g.fillRect(x + 1, y, 1, 1);
    }
    // 边缘碎叶：打破椭圆轮廓
    for (let i = 0; i < 110; i++) {
      const a = r() * 6.283;
      const rr2 = 0.78 + r() * 0.34;
      const x = Math.round(cx + Math.cos(a) * rx * rr2);
      const y = Math.round(ccy + Math.sin(a) * ry * rr2 * 0.95);
      const up = Math.sin(a) < 0;
      g.fillStyle = up ? (r() < 0.45 ? pal[2] : pal[1]) : pal[0];
      g.fillRect(x, y, 1 + ((r() * 2) | 0), 1);
    }
    // 冠内暗窝（读成有厚度的叶层）
    for (let i = 0; i < 12; i++) {
      const c = clumps[(r() * clumps.length) | 0];
      blob(g, Math.round(c.x + (r() - 0.5) * c.rx), Math.round(c.y + (r() - 0.3) * c.ry),
        Math.round(c.rx * 0.28), Math.round(c.ry * 0.26), pal[0], seed + i * 5, 0.3);
    }
    // 冠底压暗
    g.fillStyle = pal[0];
    for (let i = 0; i < 30; i++) {
      const x = Math.round(cx + (r() - 0.5) * rx * 1.7);
      const y = Math.round(ccy + ry * (0.55 + r() * 0.35));
      g.fillRect(x, y, 1 + ((r() * 3) | 0), 1);
    }
  }

  function conifer(g, W, H, r, sp, k) {
    const pal = PAL.leaf[sp] || PAL.leaf.pine;
    const cx = W >> 1, baseY = H - 5;
    const seed = (r() * 9999) | 0;
    const maxW = Math.min(W / 2 - 5, 26 * k);
    contact(g, cx + 4, baseY + 1, maxW * 0.55, 4, 0.44);
    // 树干
    const tw = Math.max(3, Math.round(4.5 * k));
    g.fillStyle = M.barkDark; g.fillRect(cx - (tw >> 1), baseY - 26, tw, 26);
    g.fillStyle = M.bark; g.fillRect(cx - (tw >> 1) + 1, baseY - 26, Math.max(1, tw - 2), 26);
    // 层
    const tiers = 5 + ((r() * 3) | 0);
    const topY = 6 + ((r() * 4) | 0);
    const bodyH = baseY - topY - 8;
    for (let i = 0; i < tiers; i++) {
      const t0 = i / tiers;
      const ty = topY + bodyH * t0;
      const step = bodyH / tiers;
      const half = maxW * (0.22 + 0.78 * Math.pow(t0, 0.85));
      const th = step + 5;
      for (let dy = 0; dy < th; dy++) {
        const y = Math.round(ty + dy);
        if (y < 0 || y >= H) continue;
        let w = Math.round(half * Math.pow(dy / th, 1.25));
        // 边缘锯齿
        w += ((hashInt(y, seed) % 3) - 1);
        if (w < 1) w = 1;
        // 底缘的针叶尖
        const fringe = dy > th - 3;
        const l = cx - w, rr = cx + w;
        g.fillStyle = pal[0]; g.fillRect(l - 1, y, w * 2 + 2, 1);
        g.fillStyle = pal[1]; g.fillRect(l, y, w * 2, 1);
        g.fillStyle = pal[2]; g.fillRect(l, y, Math.max(1, Math.round(w * 0.75)), 1);
        g.fillStyle = pal[3]; g.fillRect(l, y, Math.max(1, Math.round(w * 0.35)), 1);
        g.fillStyle = pal[0]; g.fillRect(rr - Math.max(1, Math.round(w * 0.3)), y, Math.max(1, Math.round(w * 0.3)), 1);
        if (fringe && (y % 2 === 0)) {
          g.fillStyle = pal[0];
          g.fillRect(l + ((r() * 3) | 0), y + 1, 1, 1 + ((r() * 2) | 0));
          g.fillRect(rr - ((r() * 3) | 0), y + 1, 1, 1 + ((r() * 2) | 0));
        }
      }
      // 层间阴影
      g.fillStyle = pal[0];
      g.fillRect(cx - Math.round(half * 0.9), Math.round(ty + th - 1), Math.round(half * 1.8), 1);
    }
    // 顶尖
    g.fillStyle = pal[1]; g.fillRect(cx - 1, topY - 4, 2, 6);
    g.fillStyle = pal[2]; g.fillRect(cx - 1, topY - 4, 1, 5);
    // 顶端受光
    for (let i = 0; i < 16; i++) {
      const x = cx - ((r() * 14) | 0), y = 12 + ((r() * 24) | 0);
      g.fillStyle = r() < 0.5 ? pal[3] : pal[4]; g.fillRect(x, y, 1, 1);
    }
  }
  function hashInt(a, b) { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0); }

  function deadTree(g, W, H, r, sp) {
    const pal = PAL.leaf.dead;
    const cx = W >> 1, baseY = H - 5;
    const seed = (r() * 999) | 0;
    contact(g, cx + 3, baseY + 1, 9, 3, 0.34);
    // 主干（弯曲）
    let x = cx, lean = (r() - 0.5) * 0.5;
    for (let y = baseY; y > baseY - 40; y--) {
      const w = 3 + Math.round((baseY - y) * 0.055);
      g.fillStyle = '#2a2116'; g.fillRect(Math.round(x) - (w >> 1), y, w, 1);
      g.fillStyle = M.bark; g.fillRect(Math.round(x) - (w >> 1) + 1, y, Math.max(1, w - 2), 1);
      g.fillStyle = '#4c3a22'; g.fillRect(Math.round(x) - (w >> 1) + 1, y, 1, 1);
      x += lean * 0.35 + (r() - 0.5) * 0.4;
    }
    // 枯枝
    const nb = 5 + ((r() * 4) | 0);
    for (let i = 0; i < nb; i++) {
      const dir = i % 2 ? 1 : -1;
      let bx = cx + (r() - 0.5) * 3, by = baseY - 10 - r() * 26;
      let ang = dir * (0.5 + r() * 0.7);
      const len = 8 + r() * 14;
      for (let s = 0; s < len; s++) {
        g.fillStyle = s < 2 ? M.bark : pal[1];
        g.fillRect(Math.round(bx), Math.round(by), 1, 1);
        bx += Math.cos(ang) * dir; by -= Math.sin(Math.abs(ang)) * 0.8 + 0.35;
        ang += (r() - 0.5) * 0.35;
      }
      // 细枝
      if (r() < 0.7) {
        let sx = bx, sy = by;
        for (let s = 0; s < 5; s++) { g.fillStyle = pal[2]; g.fillRect(Math.round(sx), Math.round(sy), 1, 1); sx += dir * 0.7; sy -= 0.8; }
      }
    }
    // 苔与裂
    speckle(g, cx - 8, baseY - 30, 16, 30, '#3f5230', 16, r);
    g.fillStyle = '#1a140d';
    for (let k = 0; k < 4; k++) g.fillRect(cx - 4 + ((r() * 8) | 0), baseY - 26 + ((r() * 20) | 0), 1, 3);
  }

  reg('tree', { w: 1, h: 1, artW: 3, oy: 74, block: true, vision: true, name: '橡树', draw: (g, W, H, r) => canopyTree(g, W, H, r, 'oak', 1) });
  reg('treeS', { w: 1, h: 1, artW: 3, oy: 58, block: true, vision: true, name: '幼橡树', draw: (g, W, H, r) => canopyTree(g, W, H, r, 'oak', 0.74) });
  reg('treeL', { w: 1, h: 1, artW: 3, oy: 92, block: true, vision: true, name: '老橡树', draw: (g, W, H, r) => canopyTree(g, W, H, r, 'oak', 1.24) });
  reg('beech', { w: 1, h: 1, artW: 3, oy: 80, block: true, vision: true, name: '山毛榉', draw: (g, W, H, r) => canopyTree(g, W, H, r, 'beech', 1.06) });
  reg('birch', { w: 1, h: 1, artW: 3, oy: 82, block: true, vision: true, name: '白桦', draw(g, W, H, r) { canopyTree(g, W, H, r, 'birch', 0.92); } });
  reg('maple', { w: 1, h: 1, artW: 3, oy: 78, block: true, vision: true, name: '枫树', draw: (g, W, H, r) => canopyTree(g, W, H, r, 'maple', 0.98) });
  reg('elm', { w: 1, h: 1, artW: 3, oy: 86, block: true, vision: true, name: '榆树', draw: (g, W, H, r) => canopyTree(g, W, H, r, 'elm', 1.1) });
  reg('pine', { w: 1, h: 1, artW: 3, oy: 86, block: true, vision: true, name: '松树', draw: (g, W, H, r) => conifer(g, W, H, r, 'pine', 1.06) });
  reg('pineS', { w: 1, h: 1, artW: 3, oy: 68, block: true, vision: true, name: '小松树', draw: (g, W, H, r) => conifer(g, W, H, r, 'pine', 0.76) });
  reg('spruce', { w: 1, h: 1, artW: 3, oy: 96, block: true, vision: true, name: '云杉', draw: (g, W, H, r) => conifer(g, W, H, r, 'spruce', 1.22) });
  reg('spruceS', { w: 1, h: 1, artW: 3, oy: 72, block: true, vision: true, name: '小云杉', draw: (g, W, H, r) => conifer(g, W, H, r, 'spruce', 0.82) });
  reg('deadTree', { w: 1, h: 1, artW: 2, oy: 46, block: true, vision: false, name: '枯树', draw: (g, W, H, r) => deadTree(g, W, H, r) });
  reg('deadTreeS', { w: 1, h: 1, artW: 2, oy: 30, block: true, vision: false, name: '枯树桩', draw(g, W, H, r) { g.save(); g.translate(0, 8); g.scale(0.72, 0.72); g.translate(W * 0.19, 6); deadTree(g, W, H, r); g.restore(); } });

  function bushArt(g, W, H, r, pal, v) {
    contact(g, 16, H - 5, 11, 3, 0.32);
    const n = 3 + (v % 3);
    const clumps = [];
    for (let i = 0; i < n; i++) {
      clumps.push({
        x: 16 + (r() - 0.5) * 16,
        y: H - 9 + (r() - 0.5) * 8,
        rx: 5 + r() * 4, ry: 4 + r() * 3,
      });
    }
    clumps.sort((a, b) => a.y - b.y);
    for (const c of clumps) blob(g, Math.round(c.x), Math.round(c.y), Math.round(c.rx) + 1, Math.round(c.ry) + 1, pal[0], c.x, 0.4);
    for (const c of clumps) blob(g, Math.round(c.x), Math.round(c.y), Math.round(c.rx), Math.round(c.ry), pal[1], c.y, 0.38);
    for (const c of clumps) blob(g, Math.round(c.x - 1), Math.round(c.y - 1), Math.round(c.rx * 0.7), Math.round(c.ry * 0.68), pal[2], c.x + 7, 0.36);
    for (const c of clumps) if (r() < 0.7) blob(g, Math.round(c.x - 2), Math.round(c.y - 2), Math.round(c.rx * 0.35), Math.round(c.ry * 0.32), pal[3], c.y + 3, 0.3);
    // 碎叶
    for (let i = 0; i < 30; i++) {
      const a = r() * 6.283, rr = 0.8 + r() * 0.4;
      g.fillStyle = r() < 0.5 ? pal[2] : pal[1];
      g.fillRect(Math.round(16 + Math.cos(a) * 11 * rr), Math.round(H - 9 + Math.sin(a) * 7 * rr), 1, 1);
    }
    // 浆果 / 小花
    if (v % 2 === 0) {
      for (let i = 0; i < 4; i++) {
        g.fillStyle = r() < 0.5 ? '#8a3a32' : '#a04a3a';
        g.fillRect(10 + ((r() * 12) | 0), H - 13 + ((r() * 6) | 0), 1, 1);
      }
    }
  }
  reg('bush', { w: 1, h: 1, oy: 8, block: true, vision: false, name: '灌木', draw: (g, W, H, r) => bushArt(g, W, H, r, PAL.leaf.oak, 1) });
  reg('bush2', { w: 1, h: 1, oy: 6, block: false, name: '矮灌木', draw: (g, W, H, r) => bushArt(g, W, H, r, PAL.leaf.beech, 2) });

  reg('fern', {
    w: 1, h: 1, oy: 6, block: false, name: '蕨类',
    draw(g, W, H, r) {
      const baseY = H - 6, cx = 16;
      const pal = PAL.leaf.elm;
      for (let f = 0; f < 6; f++) {
        const ang = -2.6 + f * 0.42 + r() * 0.15;
        const len = 7 + r() * 6;
        let x = cx, y = baseY;
        for (let s = 0; s < len; s++) {
          x += Math.cos(ang) * 1.15; y += Math.sin(ang) * 1.0;
          g.fillStyle = pal[s < 2 ? 1 : 2]; g.fillRect(Math.round(x), Math.round(y), 1, 1);
          if (s % 2 === 0) { g.fillStyle = pal[2]; g.fillRect(Math.round(x) - 1, Math.round(y), 1, 1); g.fillRect(Math.round(x) + 1, Math.round(y), 1, 1); }
        }
      }
      g.fillStyle = pal[2];
      for (let i = 0; i < 6; i++) g.fillRect(cx - 1 + ((r() * 3) | 0), baseY - 3, 1, 2);
    }
  });

  reg('rock', {
    w: 1, h: 1, block: true, vision: false, name: '岩石',
    draw(g, W, H, r) {
      const cx = 16, cy = H - 12;
      const rx = 8 + r() * 5, ry = 6 + r() * 3;
      contact(g, cx + 2, H - 5, rx, 3, 0.36);
      blob(g, cx, cy, rx + 1, ry + 1, '#34302a', r() * 99, 0.3);
      blob(g, cx, cy, rx, ry, '#5e594c', r() * 77, 0.28);
      blob(g, cx - rx * 0.2, cy - ry * 0.28, rx * 0.66, ry * 0.6, '#736c5b', r() * 55, 0.26);
      blob(g, cx - rx * 0.32, cy - ry * 0.44, rx * 0.34, ry * 0.3, '#8b8471', r() * 33, 0.24);
      // 裂纹
      g.fillStyle = '#3a3630';
      let x = cx - 2, y = cy - 2;
      for (let k = 0; k < 5; k++) { g.fillRect(x, y, 1, 2); x += r() < 0.5 ? 1 : 0; y += 1; }
      // 苔
      speckle(g, cx - 7, cy, 14, 7, '#42552f', 10, r);
    }
  });

  reg('log', {
    w: 1, h: 1, block: true, name: '倒木',
    draw(g, W, H, r) {
      contact(g, 16, H - 6, 14, 3, 0.34);
      // 横卧树干
      g.fillStyle = '#241a0f'; g.fillRect(2, 14, W - 4, 13);
      g.fillStyle = '#46321e'; g.fillRect(2, 15, W - 4, 11);
      g.fillStyle = '#5a4127'; g.fillRect(2, 15, W - 4, 5);
      g.fillStyle = '#6b5030'; g.fillRect(2, 15, W - 4, 2);
      // 树皮纵纹
      for (let x = 4; x < W - 4; x += 3) {
        g.fillStyle = r() < 0.5 ? '#3a2a18' : '#513a22';
        g.fillRect(x, 16 + ((r() * 2) | 0), 1, 7 + ((r() * 3) | 0));
      }
      // 端面年轮
      ellipse(g, 5, 20, 3, 5, '#5a4127');
      ellipse(g, 5, 20, 2, 4, '#7a5c38');
      g.fillStyle = '#4a341f'; g.fillRect(5, 17, 1, 6);
      // 苔与蕨
      speckle(g, 4, 14, W - 8, 4, '#4a6331', 18, r);
      // 断枝
      g.fillStyle = '#3a2a18'; g.fillRect(20, 10, 2, 5); g.fillRect(22, 9, 2, 2);
    }
  });

  reg('logMoss', {
    w: 1, h: 1, block: true, name: '生苔倒木',
    draw(g, W, H, r) {
      contact(g, 16, H - 6, 14, 3, 0.34);
      g.fillStyle = '#241a0f'; g.fillRect(3, 15, W - 6, 12);
      g.fillStyle = '#4d3a22'; g.fillRect(3, 16, W - 6, 10);
      g.fillStyle = '#5d4626'; g.fillRect(3, 16, W - 6, 3);
      for (let x = 5; x < W - 5; x += 3) { g.fillStyle = '#3a2a18'; g.fillRect(x, 17, 1, 8); }
      // 苔藓覆盖上半
      for (let i = 0; i < 26; i++) {
        const x = 4 + ((r() * (W - 8)) | 0), y = 14 + ((r() * 5) | 0);
        blob(g, x, y, 2 + r() * 2, 1 + r() * 2, r() < 0.5 ? '#4a6331' : '#3c5328', i, 0.4);
      }
      ellipse(g, 5, 21, 3, 5, '#4d3a22');
      ellipse(g, 5, 21, 2, 3, '#6d5232');
    }
  });

  reg('stump', {
    w: 1, h: 1, block: true, name: '树桩',
    draw(g, W, H, r) {
      contact(g, 16, H - 6, 11, 3, 0.34);
      g.fillStyle = '#2a1f14'; g.fillRect(7, 14, 18, 11);
      g.fillStyle = '#4a3820'; g.fillRect(8, 14, 16, 10);
      g.fillStyle = '#5e4728'; g.fillRect(8, 14, 1, 10);
      g.fillStyle = '#241a0f'; g.fillRect(23, 14, 1, 10);
      // 顶面
      ellipse(g, 16, 13, 9, 4, '#3a2b1a');
      ellipse(g, 16, 13, 8, 3.4, '#6b5132');
      ellipse(g, 16, 13, 7, 2.8, '#7d6039');
      // 年轮
      for (let k = 1; k <= 3; k++) {
        g.fillStyle = '#5a4227';
        for (let a = 0; a < 6.28; a += 0.18) {
          const x = 16 + Math.cos(a) * (7 - k * 1.8), y = 13 + Math.sin(a) * (2.8 - k * 0.7);
          g.fillRect(x | 0, y | 0, 1, 1);
        }
      }
      // 裂口与苔
      g.fillStyle = '#3a2b1a'; g.fillRect(16, 10, 1, 6);
      speckle(g, 8, 14, 16, 5, '#42552f', 10, r);
    }
  });

  reg('mushroom', {
    w: 1, h: 1, block: false, name: '蘑菇',
    draw(g, W, H, r) {
      for (let i = 0; i < 3; i++) {
        const x = 10 + ((r() * 12) | 0), y = H - 10 - ((r() * 4) | 0);
        const rr = 2 + ((r() * 2) | 0);
        g.fillStyle = '#7a7260'; g.fillRect(x, y, 1, 3);
        ellipse(g, x, y, rr, rr - 1, '#8b3f32');
        g.fillStyle = '#a85a44'; g.fillRect(x - 1, y - 2, 2, 1);
        g.fillStyle = '#d8c8a8'; g.fillRect(x - 1, y - 1, 1, 1);
      }
      speckle(g, 8, H - 8, 16, 4, '#3f5230', 8, r);
    }
  });

  reg('reed', {
    w: 1, h: 1, oy: 8, block: false, name: '芦苇',
    draw(g, W, H, r) {
      const top = 8;
      for (let i = 0; i < 9; i++) {
        const x = 8 + ((r() * 16) | 0), hh = 10 + ((r() * 12) | 0);
        g.fillStyle = '#5a6a34'; g.fillRect(x, H - hh, 1, hh);
        g.fillStyle = '#7a8a44'; g.fillRect(x, H - hh, 1, 3);
        if (r() < 0.5) { g.fillStyle = '#6a5a32'; g.fillRect(x, H - hh, 2, 2); }
      }
    }
  });

  reg('flowers', {
    w: 1, h: 1, block: false, name: '野花',
    draw(g, W, H, r) {
      const cols = ['#a8868a', '#b8a86a', '#9a94b8', '#c0b8a0'];
      for (let i = 0; i < 7; i++) {
        const x = 6 + ((r() * 20) | 0), y = H - 8 - ((r() * 8) | 0);
        g.fillStyle = '#4a5e30'; g.fillRect(x, y, 1, 4);
        g.fillStyle = cols[(r() * cols.length) | 0]; g.fillRect(x - 1, y - 2, 2, 2);
        g.fillStyle = '#e0d8b8'; g.fillRect(x - 1, y - 2, 1, 1);
      }
    }
  });

  /* ============================================================
     门
     ============================================================ */
  function drawDoor(g, W, H, r, st) {
    const open = st === 'open';
    if (open) {
      // 开着的门：门扇靠在左边墙上（薄板 + 门框）
      g.fillStyle = '#2a1e12'; g.fillRect(0, 0, 4, H);
      g.fillStyle = '#5a4529'; g.fillRect(1, 2, 2, H - 6);
      g.fillStyle = '#7a6039'; g.fillRect(1, 2, 1, H - 6);
      g.fillStyle = M.brass; g.fillRect(2, H - 12, 1, 2);
      // 门框
      g.fillStyle = '#4a3820'; g.fillRect(0, 0, W, 3); g.fillRect(0, 0, 3, H);
      g.fillStyle = '#6a5232'; g.fillRect(0, 0, W, 1);
      // 门洞内的暗
      const grd = g.createLinearGradient(0, 0, W, 0);
      grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(0.5, 'rgba(0,0,0,0.15)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(3, 3, W - 3, H - 3);
    } else {
      // 关着的门：整体门扇，带门板与把手
      g.fillStyle = '#2a1e12'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#5a4529'; g.fillRect(1, 1, W - 2, H - 2);
      g.fillStyle = '#6b5233'; g.fillRect(2, 2, W - 4, H - 4);
      // 门板
      for (let i = 0; i < 2; i++) {
        const dy = 4 + i * 12;
        g.fillStyle = '#4a3820'; g.fillRect(5, dy, W - 10, 9);
        g.fillStyle = '#7a6039'; g.fillRect(5, dy, W - 10, 1);
        g.fillStyle = '#3a2b1a'; g.fillRect(5, dy + 8, W - 10, 1);
      }
      // 竖向木纹
      for (let x = 3; x < W - 3; x += 4) { g.fillStyle = 'rgba(40,28,14,0.5)'; g.fillRect(x, 2, 1, H - 4); }
      // 门框
      g.fillStyle = '#3a2b1a'; g.fillRect(0, 0, W, 2); g.fillRect(0, 0, 2, H); g.fillRect(W - 2, 0, 2, H);
      g.fillStyle = '#806540'; g.fillRect(0, 0, W, 1);
      // 把手 / 锁
      g.fillStyle = M.brass; g.fillRect(W - 8, H / 2 - 1, 2, 3);
      g.fillStyle = M.brassHi; g.fillRect(W - 8, H / 2 - 1, 1, 1);
      if (st === 'locked') {
        g.fillStyle = '#3a3a40'; g.fillRect(W - 10, H / 2 + 4, 5, 3);
        g.fillStyle = '#7a7a82'; g.fillRect(W - 8, H / 2 + 5, 1, 1);
      }
    }
  }
  /* ---------- 生活小件：让房间像有人住，而不是样板间 ---------- */
  reg('fileCabinet', {
    w: 1, h: 1, oy: 4, block: true, name: '文件柜',
    draw(g, W, H, r) {
      contact(g, 16, H - 3, 12, 4, 0.4);
      g.fillStyle = '#2a2a2e'; g.fillRect(4, 5, W - 8, H - 9);
      g.fillStyle = '#3e3e44'; g.fillRect(5, 6, W - 10, H - 11);
      for (let i = 0; i < 4; i++) {
        const y = 7 + i * 6;
        g.fillStyle = '#33333a'; g.fillRect(6, y, W - 12, 5);
        g.fillStyle = '#4c4c54'; g.fillRect(6, y, W - 12, 1);
        g.fillStyle = '#22222a'; g.fillRect(6, y + 4, W - 12, 1);
        g.fillStyle = M.brass; g.fillRect(13, y + 2, 6, 1);
        g.fillStyle = '#a89f84'; g.fillRect(7, y + 1, 4, 2);
      }
      g.fillStyle = '#4e4e56'; g.fillRect(4, 5, 1, H - 9);
    }
  });

  reg('coatRack', {
    w: 1, h: 1, oy: 12, block: true, name: '衣帽架',
    draw(g, W, H, r) {
      contact(g, 16, H - 2, 9, 3, 0.36);
      // 底座 + 立杆
      g.fillStyle = '#241a10'; g.fillRect(10, H - 5, 12, 3);
      g.fillStyle = M.wood; g.fillRect(15, 14, 2, H - 18);
      g.fillStyle = M.woodLit; g.fillRect(15, 14, 1, H - 18);
      // 挂钩
      g.fillStyle = M.brass; g.fillRect(9, 16, 6, 1); g.fillRect(17, 16, 6, 1);
      g.fillRect(9, 15, 1, 2); g.fillRect(22, 15, 1, 2);
      g.fillStyle = M.brassHi; g.fillRect(11, 16, 2, 1); g.fillRect(19, 16, 2, 1);
      // 挂着的大衣与帽子
      g.fillStyle = '#3c3630'; g.fillRect(10, 17, 7, 15);
      g.fillStyle = '#4a433b'; g.fillRect(10, 17, 7, 2); g.fillRect(10, 17, 2, 12);
      g.fillStyle = '#2a2520'; g.fillRect(12, 21, 3, 9);
      g.fillStyle = '#332b22'; g.fillRect(18, 17, 6, 4);
      g.fillStyle = '#4a3f31'; g.fillRect(18, 17, 6, 1);
      g.fillStyle = '#241d16'; g.fillRect(19, 16, 4, 1);
    }
  });

  reg('wastebin', {
    w: 1, h: 1, oy: 0, block: false, name: '废纸篓',
    draw(g, W, H, r) {
      contact(g, 16, H - 4, 7, 3, 0.3);
      // 铁篓（上宽下窄）
      g.fillStyle = '#26262b'; g.fillRect(10, 18, 12, 3);
      g.fillStyle = '#393940'; g.fillRect(11, 21, 10, 7);
      g.fillStyle = '#2a2a30'; g.fillRect(13, 28, 6, 1);
      g.fillStyle = '#4a4a52'; g.fillRect(10, 18, 12, 1);
      for (let x = 12; x < 21; x += 3) { g.fillStyle = '#22222a'; g.fillRect(x, 21, 1, 7); }
      // 揉皱的纸团
      g.fillStyle = '#b0a88c'; g.fillRect(12, 16, 4, 3); g.fillRect(18, 17, 3, 2);
      g.fillStyle = '#8f8770'; g.fillRect(12, 18, 3, 1); g.fillRect(19, 18, 2, 1);
      g.fillStyle = '#c4bca0'; g.fillRect(13, 16, 2, 1);
    }
  });

  reg('curtain', {
    w: 1, h: 1, oy: 6, block: false, flat: true, name: '窗帘',
    draw(g, W, H, r) {
      // 窗框（墙面上的窗）
      g.fillStyle = '#241a10'; g.fillRect(4, 8, W - 8, 18);
      g.fillStyle = '#5e5040'; g.fillRect(5, 9, W - 10, 16);
      g.fillStyle = PAL.mat.glass; g.fillRect(6, 10, W - 12, 14);
      g.fillStyle = PAL.mat.glassHi; g.fillRect(7, 11, 6, 5);
      g.fillStyle = '#3a2c1b'; g.fillRect(15, 10, 1, 14);
      g.fillStyle = '#6b5a44'; g.fillRect(4, 8, W - 8, 1);
      // 两侧布帘（褶皱）
      for (const x0 of [5, 20]) {
        for (let i = 0; i < 7; i++) {
          const x = x0 + i;
          g.fillStyle = i % 2 ? '#5a3a36' : '#4a2f2c';
          g.fillRect(x, 8, 1, 19);
        }
        g.fillStyle = '#6b4741'; g.fillRect(x0, 8, 7, 2);
      }
      // 帘杆
      g.fillStyle = '#3a2c1b'; g.fillRect(3, 7, W - 6, 2);
      g.fillStyle = '#8a7040'; g.fillRect(3, 7, 1, 2); g.fillRect(W - 4, 7, 1, 2);
    }
  });

  reg('wallMap', {
    w: 1, h: 1, oy: 6, block: false, flat: true, name: '墙面地图',
    draw(g, W, H, r) {
      g.fillStyle = '#2a2118'; g.fillRect(5, 8, W - 10, 17);
      g.fillStyle = '#9c9272'; g.fillRect(6, 9, W - 12, 15);
      g.fillStyle = '#a9a081'; g.fillRect(6, 9, W - 12, 1);
      // 海岸线 / 等高线
      g.fillStyle = '#6d7f74';
      for (let y = 12; y < 22; y++) g.fillRect(8 + ((y * 3) % 7), y, 2, 1);
      g.fillStyle = '#5a6b60'; g.fillRect(9, 11, 12, 1); g.fillRect(9, 12, 5, 1);
      g.fillStyle = '#8a7a58'; g.fillRect(14, 15, 8, 6);
      g.fillStyle = '#7a6a48'; g.fillRect(15, 16, 6, 4);
      // 红叉标记
      g.fillStyle = '#8f322c'; g.fillRect(20, 19, 2, 1); g.fillRect(21, 18, 1, 3);
    }
  });

  reg('kettle', {
    w: 1, h: 1, oy: 0, block: false, name: '水壶',
    draw(g, W, H, r) {
      contact(g, 16, H - 5, 5, 2, 0.3);
      g.fillStyle = '#3a3a40'; g.fillRect(13, 23, 7, 5);
      g.fillStyle = '#4e4e56'; g.fillRect(13, 23, 7, 1);
      g.fillStyle = '#2a2a30'; g.fillRect(20, 24, 3, 1); g.fillRect(18, 21, 1, 2);
      g.fillStyle = '#5a5a62'; g.fillRect(15, 22, 2, 1);
    }
  });

  reg('door', {
    w: 1, h: 1, block: false, door: true, name: '门',
    draw: (g, W, H, r, st) => drawDoor(g, W, H, r, st && st.open ? 'open' : st && st.locked ? 'locked' : 'closed')
  });
  reg('cabinDoor', {
    w: 1, h: 1, block: false, door: true, name: '木门',
    draw: (g, W, H, r, st) => drawDoor(g, W, H, r, st && st.open ? 'open' : 'closed')
  });
  reg('shedDoor', {
    w: 1, h: 1, block: false, door: true, name: '棚门',
    draw: (g, W, H, r, st) => drawDoor(g, W, H, r, st && st.open ? 'open' : 'closed')
  });
  reg('caretakerDoor', {
    w: 1, h: 1, block: false, door: true, name: '屋门',
    draw: (g, W, H, r, st) => drawDoor(g, W, H, r, st && st.open ? 'open' : 'closed')
  });
  reg('tombDoor', {
    w: 1, h: 1, block: false, door: true, name: '陵墓铁门',
    draw(g, W, H, r, st) {
      if (st && st.open) {
        g.fillStyle = '#22222a'; g.fillRect(0, 0, 4, H);
        g.fillStyle = '#4a4a54'; g.fillRect(1, 2, 2, H - 6);
        g.fillStyle = '#3a3a42'; g.fillRect(0, 0, W, 2);
        return;
      }
      g.fillStyle = '#1b1b20'; g.fillRect(1, 0, W - 2, H);
      // 铁栅
      g.fillStyle = '#3e3e48'; g.fillRect(2, 2, W - 4, H - 4);
      for (let x = 5; x < W - 4; x += 5) { g.fillStyle = '#5c5c66'; g.fillRect(x, 3, 2, H - 6); }
      g.fillStyle = '#5c5c66'; g.fillRect(2, 6, W - 4, 2); g.fillRect(2, H - 9, W - 4, 2);
      g.fillStyle = '#6a6a74'; g.fillRect(2, 6, W - 4, 1);
      // 锁
      g.fillStyle = '#8a7040'; g.fillRect(14, H / 2 - 1, 4, 4);
      g.fillStyle = '#b38f4c'; g.fillRect(14, H / 2 - 1, 4, 1);
    }
  });
  reg('secretDoor', {
    w: 1, h: 1, block: false, door: true, name: '石板密门',
    draw(g, W, H, r, st) {
      // 与墙同色，只留一道细缝与推痕
      g.fillStyle = '#4a463c'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#5e594c'; g.fillRect(1, 1, W - 2, H - 2);
      g.fillStyle = '#3a3630'; g.fillRect(1, H - 4, W - 2, 3);
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, 0, 1, H); g.fillRect(W - 1, 0, 1, H);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(1, 1, W - 2, 1);
      speckle(g, 2, 2, W - 4, H - 5, '#42552f', 8, r);
    }
  });
  reg('sealedDoor', {
    w: 2, h: 1, block: true, name: '封闭的石门',
    draw(g, W, H, r) {
      g.fillStyle = '#3a3630'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#5a554a'; g.fillRect(2, 2, W - 4, H - 4);
      // 大石块拼缝
      for (let x = 2; x < W - 2; x += 16) {
        g.fillStyle = '#46423a'; g.fillRect(x, 2, 1, H - 4);
        g.fillStyle = '#6b6556'; g.fillRect(x + 1, 3, 14, 1);
      }
      g.fillStyle = '#46423a'; g.fillRect(2, 14, W - 4, 1);
      // 封印（蜡与铁）
      g.fillStyle = '#7d2a26'; g.fillRect(W / 2 - 5, 12, 10, 8);
      g.fillStyle = '#9c3730'; g.fillRect(W / 2 - 5, 12, 10, 2);
      g.fillStyle = '#2a2a30'; g.fillRect(W / 2 - 7, 10, 2, 12); g.fillRect(W / 2 + 5, 10, 2, 12);
      // 苔
      speckle(g, 2, 2, W - 4, H - 4, '#42552f', 18, r);
    }
  });

  /* ============================================================
     桥
     ============================================================ */
  reg('bridge', {
    w: 3, h: 3, flat: true, name: '木桥',
    draw(g, W, H, r) {
      // 桥面木板（横向）
      for (let y = 2; y < H - 2; y += 6) {
        g.fillStyle = r() < 0.5 ? '#5a462d' : '#634d32'; g.fillRect(2, y, W - 4, 5);
        g.fillStyle = '#7a6039'; g.fillRect(2, y, W - 4, 1);
        g.fillStyle = '#33240f'; g.fillRect(2, y + 5, W - 4, 1);
        grainH(g, 4, y, W - 8, r, '#4a3820', 3);
      }
      // 两侧栏杆
      for (const x of [0, W - 5]) {
        g.fillStyle = '#3e2f1b'; g.fillRect(x, 0, 5, H);
        g.fillStyle = '#6a5232'; g.fillRect(x, 0, 2, H);
        for (let y = 4; y < H; y += 12) { g.fillStyle = '#2e2416'; g.fillRect(x, y, 5, 3); }
      }
      // 桥墩
      g.fillStyle = '#241a10'; g.fillRect(2, H - 3, 6, 3); g.fillRect(W - 8, H - 3, 6, 3);
    }
  });

  /* ============================================================
     小物：麻袋 / 奶罐 / 洗衣盆 / 鸟屋
     ============================================================ */
  reg('sack', {
    w: 1, h: 1, block: false, name: '麻袋',
    draw(g, W, H, r) {
      contact(g, 16, H - 6, 9, 3, 0.3);
      blob(g, 16, H - 12, 9, 7, '#6a5c42', 3, 0.25);
      blob(g, 16, H - 13, 8, 6, '#82714f', 5, 0.22);
      g.fillStyle = '#94815a'; g.fillRect(11, H - 18, 8, 1);
      // 袋口的绳
      g.fillStyle = '#4a3d28'; g.fillRect(11, H - 19, 10, 2);
      g.fillStyle = '#5e4d32'; g.fillRect(18, H - 18, 4, 1);
      // 布纹
      speckle(g, 9, H - 18, 14, 10, '#5a4c36', 14, r);
    }
  });
  reg('limeSack', {
    w: 1, h: 1, block: false, name: '石灰袋',
    draw(g, W, H, r) {
      contact(g, 16, H - 6, 10, 3, 0.3);
      blob(g, 16, H - 12, 10, 7, '#6f6a5c', 3, 0.25);
      blob(g, 16, H - 13, 9, 6, '#8b8676', 5, 0.22);
      g.fillStyle = '#a8a396'; g.fillRect(10, H - 19, 10, 1);
      g.fillStyle = '#4a3d28'; g.fillRect(10, H - 20, 12, 2);
      // 漏出的白粉
      speckle(g, 7, H - 8, 18, 6, '#c3bfae', 22, r);
      g.fillStyle = '#2e2b24'; g.fillRect(13, H - 14, 6, 2);
    }
  });
  reg('milkCan', {
    w: 1, h: 1, block: false, name: '奶罐',
    draw(g, W, H, r) {
      contact(g, 16, H - 6, 6, 2, 0.3);
      g.fillStyle = '#4a4a52'; g.fillRect(12, H - 20, 9, 14);
      g.fillStyle = '#6a6a74'; g.fillRect(13, H - 20, 7, 13);
      g.fillStyle = '#8a8a94'; g.fillRect(13, H - 20, 2, 13);
      g.fillStyle = '#33333a'; g.fillRect(12, H - 16, 9, 1);
      g.fillStyle = '#4a4a52'; g.fillRect(13, H - 23, 7, 4);
      g.fillStyle = '#6a6a74'; g.fillRect(13, H - 23, 7, 1);
      g.fillStyle = '#2e2e34'; g.fillRect(19, H - 22, 2, 2);
    }
  });
  reg('washTub', {
    w: 1, h: 1, block: true, name: '洗衣盆',
    draw(g, W, H, r) {
      contact(g, 16, H - 5, 11, 3, 0.32);
      for (let y = 12; y < H - 6; y++) {
        const t = (y - 12) / (H - 18);
        const w = 9 + Math.round(Math.sin(t * 3.14) * 2);
        g.fillStyle = '#3f3020'; g.fillRect(16 - w, y, w * 2, 1);
        g.fillStyle = '#57422a'; g.fillRect(16 - w + 1, y, w * 2 - 2, 1);
      }
      g.fillStyle = '#2f2f34'; g.fillRect(7, 14, 18, 1); g.fillRect(7, H - 9, 18, 1);
      ellipse(g, 16, 12, 9, 4, '#3a2b1c');
      ellipse(g, 16, 12, 8, 3, '#5a6a70');
      g.fillStyle = 'rgba(190,215,220,0.25)'; g.fillRect(11, 11, 6, 1);
      // 搓板
      g.fillStyle = '#6a5232'; g.fillRect(20, 4, 6, 10);
      g.fillStyle = '#3e2f1b'; for (let i = 0; i < 4; i++) g.fillRect(21, 5 + i * 2, 4, 1);
    }
  });
  reg('cart', {
    w: 1, h: 1, oy: 4, block: true, name: '板车',
    draw(g, W, H, r) {
      const top = 4;
      contact(g, 16, H - 4, 12, 3, 0.34);
      g.fillStyle = '#3e2f1b'; g.fillRect(4, top + 8, 24, 10);
      g.fillStyle = '#5a4529'; g.fillRect(5, top + 8, 22, 9);
      g.fillStyle = '#7a6039'; g.fillRect(5, top + 8, 22, 1);
      for (let x = 8; x < 26; x += 5) { g.fillStyle = '#3e2f1b'; g.fillRect(x, top + 9, 1, 8); }
      // 车轮
      disc(g, 11, H - 8, 5, '#2a2a30'); disc(g, 11, H - 8, 4, '#4a4a52');
      g.fillStyle = '#6a6a72'; g.fillRect(11, H - 12, 1, 8); g.fillRect(7, H - 8, 8, 1);
      disc(g, 22, H - 8, 5, '#2a2a30'); disc(g, 22, H - 8, 4, '#4a4a52');
      // 车把
      g.fillStyle = '#5a4529'; g.fillRect(1, top + 10, 4, 2); g.fillRect(1, top + 13, 4, 2);
    }
  });

  return { DEFS, reg, get: id => DEFS[id], has: id => !!DEFS[id] };
});
