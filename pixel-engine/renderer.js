/* 渲染器：静态层一次性烘焙 + 每帧动态层（角色 / 树冠淡出 / 光照 / 色调）
   静态层顺序：地表 → 接缝过渡 → 地被装饰 → 贴地物 → 墙投影 → 墙 → 墙脚环境光遮蔽
              → 家具 → 屋顶 → 门洞 → 大尺度明暗 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root.PX, root.PXTiles, root.PXProps, root.PXSprites, root.PXLight);
  else root.PXRender = factory(root.PX, root.PXTiles, root.PXProps, root.PXSprites, root.PXLight);
})(typeof self === 'undefined' ? globalThis : self, function (PX, Tiles, Props, Sprites, Light) {
  'use strict';
  const T = 32;
  const spriteCache = new Map();
  let TOD = 'day';

  function propSprite(p) {
    const key = p.type + '|' + (p.w || 1) + 'x' + (p.h || 1) + '|' + (p.artW || 0) + '|' +
      (p.state ? [p.state.open ? 'o' : '', p.state.locked ? 'l' : '', p.state.tilt ? 't' : '', p.state.soil || ''].join('') : '');
    if (spriteCache.has(key)) return spriteCache.get(key);
    const def = Props.get(p.type);
    if (!def) return null;
    const w = (p.artW || def.artW || p.w || def.w || 1) * T;
    const h = (p.h || def.h || 1) * T;
    const oy = def.oy || 0;
    const { c, g } = PX.canvas(w, h + oy);
    const r = PX.rng('p|' + key + '|' + (p.x || 0) + ',' + (p.y || 0));
    def.draw(g, w, h + oy, r, p.state || {});
    const out = { canvas: c, w, h: h + oy, oy, def };
    spriteCache.set(key, out);
    return out;
  }

  /* ---------------- 地被装饰：打碎大片空地 ---------------- */
  function grassTuft(g, x, y, r) {
    const n = 3 + ((r() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const bx = x + ((r() * 5) | 0) - 2, hh = 2 + ((r() * 3) | 0);
      g.fillStyle = '#3a4a28'; g.fillRect(bx, y - hh, 1, hh);
      g.fillStyle = r() < 0.5 ? '#5e7442' : '#6d834c'; g.fillRect(bx, y - hh, 1, Math.max(1, hh - 1));
      if (r() < 0.3) { g.fillStyle = '#5a7040'; g.fillRect(bx + 1, y - hh + 1, 1, hh - 1); }
    }
  }
  function pebbles(g, x, y, r) {
    const n = 2 + ((r() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const px = x + ((r() * 7) | 0), py = y + ((r() * 4) | 0), w = 1 + ((r() * 2) | 0);
      g.fillStyle = '#2e2b24'; g.fillRect(px, py + 1, w + 1, 1);
      g.fillStyle = r() < 0.5 ? '#6e6858' : '#7c7565'; g.fillRect(px, py, w, 1);
      g.fillStyle = '#8f8877'; g.fillRect(px, py, 1, 1);
    }
  }
  function twig(g, x, y, r) {
    const len = 4 + ((r() * 5) | 0), vert = r() < 0.4;
    g.fillStyle = '#4a3a24';
    for (let i = 0; i < len; i++) g.fillRect(x + (vert ? ((i / 3) | 0) : i), y + (vert ? i : ((i / 4) | 0)), 1, 1);
    g.fillStyle = '#5e4a2e'; g.fillRect(x, y, 1, 1);
  }
  function leaves(g, x, y, r) {
    for (let i = 0; i < 3; i++) {
      const px = x + ((r() * 6) | 0), py = y + ((r() * 4) | 0);
      g.fillStyle = r() < 0.5 ? '#5d4a2b' : '#6d5733'; g.fillRect(px, py, 2, 1);
    }
  }
  function puddle(g, x, y, r) {
    const rx = 4 + ((r() * 4) | 0);
    PX.ellipse(g, x, y, rx, Math.max(2, rx * 0.5), '#2a3138');
    PX.ellipse(g, x, y - 1, rx - 1, Math.max(1, rx * 0.35), '#33414a');
    g.fillStyle = 'rgba(170,200,205,0.25)'; g.fillRect(x - 1, y - 2, 2, 1);
  }

  function drawDecals(g, map) {
    const r = PX.rng('decal|' + (map.name || '') + '|' + map.w + 'x' + map.h);
    const total = Math.round(map.w * map.h * 0.62);
    for (let i = 0; i < total; i++) {
      const x = 2 + ((r() * (map.w - 4)) | 0), y = 2 + ((r() * (map.h - 4)) | 0);
      const idx = y * map.w + x;
      if (map.wall[idx]) continue;
      const mat = (map._mats || [])[map.ground[idx]];
      if (!mat) continue;
      if (mat === 'wood' || mat === 'woodold' || mat === 'carpet' || mat === 'flag' ||
        mat === 'cobble' || mat === 'iron' || mat === 'dirtfloor' || mat === 'stone') continue;
      const px = x * T + 4 + ((r() * 24) | 0), py = y * T + 4 + ((r() * 24) | 0);
      const k = r();
      if (mat === 'grass' || mat === 'moss') {
        if (k < 0.52) grassTuft(g, px, py, r);
        else if (k < 0.72) leaves(g, px, py, r);
        else if (k < 0.86) pebbles(g, px, py, r);
        else if (k < 0.93) { g.fillStyle = r() < 0.5 ? '#a89a72' : '#b9ac86'; g.fillRect(px, py, 1, 1); }
        else twig(g, px, py, r);
      } else if (mat === 'dirt' || mat === 'soil' || mat === 'mud') {
        if (k < 0.42) pebbles(g, px, py, r);
        else if (k < 0.66) twig(g, px, py, r);
        else if (k < 0.84) grassTuft(g, px, py, r);
        else puddle(g, px, py, r);
      } else if (mat === 'gravel') {
        if (k < 0.6) pebbles(g, px, py, r);
        else if (k < 0.8) grassTuft(g, px, py, r);
        else twig(g, px, py, r);
      } else if (mat === 'cave' || mat === 'ash') {
        if (k < 0.5) pebbles(g, px, py, r);
        else if (k < 0.7) leaves(g, px, py, r);
      }
    }
  }

  /* ---------------- 静态层 ---------------- */
  function buildStatic(map) {
    const { c, g } = PX.canvas(map.w * T, map.h * T);
    const SC = (typeof self !== 'undefined' ? self : globalThis).PXScenes || {};
    const MATS = SC.MATS || [];
    map._mats = MATS;
    const WALLS = SC.WALLS || ['stone'];
    const gi = i => MATS[map.ground[i]] || 'stone';

    // 1) 地表
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const i = y * map.w + x;
        g.drawImage(Tiles.groundTile(gi(i), ((map.gvar[i] * 5) + (x * 37 + y * 61)) & 15), x * T, y * T);
      }
    }

    // 2) 接缝过渡：不同材质之间撒对方材质的碎点，边界不再是直线
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const i = y * map.w + x, a = gi(i);
        if (x + 1 < map.w) {
          const b = gi(i + 1);
          if (a !== b) {
            const v = (x * 13 + y * 7) & 3;
            g.drawImage(Tiles.seamTile(a, b, 'e', v), x * T, y * T);
            g.drawImage(Tiles.seamTile(b, a, 'w', v), (x + 1) * T, y * T);
          }
        }
        if (y + 1 < map.h) {
          const b = gi(i + map.w);
          if (a !== b) {
            const v = (x * 5 + y * 11) & 3;
            g.drawImage(Tiles.seamTile(a, b, 's', v), x * T, y * T);
            g.drawImage(Tiles.seamTile(b, a, 'n', v), x * T, (y + 1) * T);
          }
        }
      }
    }

    // 3) 贴地物件（地毯、门廊、桥、铁轨）
    const flat = map.props.filter(p => {
      const d = Props.get(p.type);
      return d && (d.flat || p.flat);
    });
    for (const p of flat) {
      const sp = propSprite(p);
      if (!sp) continue;
      g.drawImage(sp.canvas, p.x * T, (p.y * T) - sp.oy);
    }

    // 4) 地被装饰（家具下面也铺，读起来更像地面而不是贴图）
    drawDecals(g, map);

    // 5) 墙投影：南侧 + 东侧，读成"墙立在地面上"
    g.save();
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const i = y * map.w + x;
        if (!map.wall[i]) continue;
        if (!(y + 1 < map.h && map.wall[i + map.w])) {
          const grd = g.createLinearGradient(0, (y + 1) * T, 0, (y + 1) * T + 12);
          grd.addColorStop(0, 'rgba(0,0,0,0.50)');
          grd.addColorStop(0.45, 'rgba(0,0,0,0.22)');
          grd.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = grd;
          g.fillRect(x * T, (y + 1) * T, T, 12);
        }
        if (!(x + 1 < map.w && map.wall[i + 1])) {
          const grd2 = g.createLinearGradient((x + 1) * T, 0, (x + 1) * T + 8, 0);
          grd2.addColorStop(0, 'rgba(0,0,0,0.30)');
          grd2.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = grd2;
          g.fillRect((x + 1) * T, y * T, 8, T);
        }
      }
    }
    g.restore();

    // 6) 墙
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const i = y * map.w + x;
        if (!map.wall[i]) continue;
        const mat = WALLS[map.wallMat[i]] || 'stone';
        const mask = {
          n: y > 0 && map.wall[i - map.w] === 1,
          s: y < map.h - 1 && map.wall[i + map.w] === 1,
          w: x > 0 && map.wall[i - 1] === 1,
          e: x < map.w - 1 && map.wall[i + 1] === 1,
        };
        g.drawImage(Tiles.wallTile(mat, mask, (x * 7 + y * 11) & 3), x * T, y * T);

        // 窗：嵌在立面上（有立面的墙才开窗）
        if (map.wall[i] === 3) {
          const fy = mask.s ? y * T + 4 : y * T + T - 14;
          const wx = x * T + 6, ww = T - 12, wh = Math.min(12, mask.s ? 10 : 11);
          g.fillStyle = '#2b2317'; g.fillRect(wx - 1, fy - 1, ww + 2, wh + 2);   // 窗框外沿
          g.fillStyle = '#6b5738'; g.fillRect(wx, fy, ww, wh);                   // 木框
          g.fillStyle = '#8a7048'; g.fillRect(wx, fy, ww, 1);
          g.fillStyle = '#2a3638'; g.fillRect(wx + 2, fy + 2, ww - 4, wh - 4);   // 玻璃
          g.fillStyle = '#47605f'; g.fillRect(wx + 2, fy + 2, ww - 4, 2);        // 反光
          g.fillStyle = 'rgba(180,205,200,0.30)'; g.fillRect(wx + 3, fy + 3, 3, 2);
          g.fillStyle = '#1f292b'; g.fillRect(wx + (ww >> 1) - 1, fy + 2, 2, wh - 4);  // 竖棂
          g.fillStyle = '#1f292b'; g.fillRect(wx + 2, fy + (wh >> 1), ww - 4, 1);      // 横棂
          g.fillStyle = '#9a7c50'; g.fillRect(wx - 1, fy + wh, ww + 2, 2);       // 窗台
          g.fillStyle = '#b09060'; g.fillRect(wx - 1, fy + wh, ww + 2, 1);
        }
      }
    }

    // 7) 墙脚环境光遮蔽：房间四周压一圈柔和暗边，屋子立刻有进深
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const i = y * map.w + x;
        if (!map.wall[i]) continue;
        const D = 8;
        if (y + 1 < map.h && !map.wall[i + map.w]) {
          const grd = g.createLinearGradient(0, (y + 1) * T, 0, (y + 1) * T + D);
          grd.addColorStop(0, 'rgba(10,8,6,0.42)'); grd.addColorStop(1, 'rgba(10,8,6,0)');
          g.fillStyle = grd; g.fillRect(x * T + 1, (y + 1) * T, T - 1, D);
        }
        if (y > 0 && !map.wall[i - map.w]) {
          const grd = g.createLinearGradient(0, y * T, 0, y * T - D);
          grd.addColorStop(0, 'rgba(10,8,6,0.30)'); grd.addColorStop(1, 'rgba(10,8,6,0)');
          g.fillStyle = grd; g.fillRect(x * T + 1, y * T - D, T - 1, D);
        }
        if (x + 1 < map.w && !map.wall[i + 1]) {
          const grd = g.createLinearGradient((x + 1) * T, 0, (x + 1) * T + D, 0);
          grd.addColorStop(0, 'rgba(10,8,6,0.34)'); grd.addColorStop(1, 'rgba(10,8,6,0)');
          g.fillStyle = grd; g.fillRect((x + 1) * T, y * T + 1, D, T - 1);
        }
        if (x > 0 && !map.wall[i - 1]) {
          const grd = g.createLinearGradient(x * T, 0, x * T - D, 0);
          grd.addColorStop(0, 'rgba(10,8,6,0.30)'); grd.addColorStop(1, 'rgba(10,8,6,0)');
          g.fillStyle = grd; g.fillRect(x * T - D, y * T + 1, D, T - 1);
        }
      }
    }

    // 8) 家具
    const sorted = map.props
      .filter(p => {
        const d = Props.get(p.type);
        if (!d) return false;
        if (d.flat || p.flat) return false;
        if ((d.oy || 0) > 0) return false;   // 树/高物件走动态层
        return true;
      })
      .sort((a, b) => ((a.y + (a.h || 1)) - (b.y + (b.h || 1))) || (a.x - b.x));
    for (const p of sorted) {
      const sp = propSprite(p);
      if (!sp) continue;
      g.drawImage(sp.canvas, p.x * T, p.y * T);
    }

    // 9) 屋顶
    if (map.roofs && map.roofs.length) {
      for (const rf of map.roofs) {
        for (let y = rf.y; y < rf.y + rf.h; y++) {
          for (let x = rf.x; x < rf.x + rf.w; x++) {
            if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
            if (map.wall[y * map.w + x] === 2) continue;
            if (map.props.some(p => p.door && p.x === x && p.y === y)) continue;
            g.drawImage(Tiles.roofTile(rf.mat || 'shingle', (x * 7 + y * 11 + rf.x) & 3), x * T, y * T);
          }
        }
        const midY = rf.y + Math.floor(rf.h / 2);
        g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(rf.x * T, midY * T - 1, rf.w * T, 4);
        g.fillStyle = '#6b6150'; g.fillRect(rf.x * T, midY * T - 1, rf.w * T, 1);
        g.fillStyle = '#8a806a'; g.fillRect(rf.x * T, midY * T, rf.w * T, 1);
        g.strokeStyle = 'rgba(20,16,12,0.85)';
        g.lineWidth = 3;
        g.strokeRect(rf.x * T + 1.5, rf.y * T + 1.5, rf.w * T - 3, rf.h * T - 3);
        const grd = g.createLinearGradient(0, rf.y * T, 0, (rf.y + rf.h) * T);
        grd.addColorStop(0, 'rgba(0,0,0,0.30)');
        grd.addColorStop(0.2, 'rgba(0,0,0,0.05)');
        grd.addColorStop(0.5, 'rgba(255,240,210,0.10)');
        grd.addColorStop(0.82, 'rgba(0,0,0,0.10)');
        grd.addColorStop(1, 'rgba(0,0,0,0.34)');
        g.fillStyle = grd;
        g.fillRect(rf.x * T, rf.y * T, rf.w * T, rf.h * T);
        g.save(); g.globalAlpha = 0.45; g.fillStyle = '#000';
        g.fillRect(rf.x * T, (rf.y + rf.h) * T, rf.w * T, 10);
        g.fillRect((rf.x + rf.w) * T, rf.y * T, 8, rf.h * T + 10);
        g.restore();
      }
    }

    // 10) 门洞暗底：只给「没有门扇」的纯洞口补黑。
    //     有 door 物件的格子由门自己绘制门扇/门框，否则关着的门会变成一个黑洞。
    const doorCells = new Set();
    for (const p of map.props) if (p.door) doorCells.add(p.y * map.w + p.x);
    for (let i = 0; i < map.wall.length; i++) {
      if (map.wall[i] !== 2) continue;
      if (doorCells.has(i)) continue;
      const x = i % map.w, y = (i / map.w) | 0;
      g.fillStyle = '#0d0b08';
      g.fillRect(x * T + 3, y * T + 2, T - 6, T - 3);
    }

    // 11) 大尺度明暗：低频噪声正片叠底 + 左上方向光
    {
      const cell = 4;
      const nw = Math.ceil(map.w / cell) + 2, nh = Math.ceil(map.h / cell) + 2;
      const nc = PX.canvas(nw, nh);
      const nr = PX.rng('macro|' + (map.name || '') + '|' + map.w + 'x' + map.h);
      for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) {
        const v = 238 + Math.round(nr() * 17);
        nc.g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
        nc.g.fillRect(i, j, 1, 1);
      }
      g.globalCompositeOperation = 'multiply';
      g.imageSmoothingEnabled = true;
      g.drawImage(nc.c, 0, 0, nw, nh, 0, 0, map.w * T, map.h * T);
      g.imageSmoothingEnabled = false;
      g.globalCompositeOperation = 'source-over';
      // 左上稍亮、右下稍暗（室外更明显）
      const a = map.outside ? 0.10 : 0.05;
      const lg = g.createLinearGradient(0, 0, map.w * T, map.h * T);
      lg.addColorStop(0, 'rgba(255,244,220,' + a + ')');
      lg.addColorStop(0.55, 'rgba(0,0,0,0)');
      lg.addColorStop(1, 'rgba(0,0,0,' + a + ')');
      g.fillStyle = lg; g.fillRect(0, 0, map.w * T, map.h * T);
    }

    map._static = c;
    map._overlay = map.props.filter(p => {
      const d = Props.get(p.type);
      return d && (d.oy || 0) > 0 && !p.flat;
    }).sort((a, b) => (a.y - b.y) || (a.x - b.x));
    return c;
  }

  function g2dot(ctx, x, y, r, dark, lit, rr) {
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lit;
    ctx.fillRect(Math.round(x - r * 0.4), Math.round(y - r * 0.5), Math.max(1, r * 0.7), 1);
    if (rr && rr() < 0.55) {
      ctx.fillStyle = dark;
      ctx.fillRect(Math.round(x + r + 1), Math.round(y + (rr() * 3 - 1)), 1, 1);
    }
  }

  /* ---------------- 每帧 ---------------- */
  let maskDraw = null;

  function draw(ctx, map, cam, vw, vh, ents, opts) {
    opts = opts || {};
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // 地图外的留白不当成"黑洞"：用与面板同族的深褐，读作桌面而不是渲染失败
    ctx.fillStyle = '#100e0b';
    ctx.fillRect(0, 0, vw, vh);
    if (!map._static) buildStatic(map);

    const s = cam.scale;
    ctx.setTransform(s, 0, 0, s, -cam.x * s, -cam.y * s);

    const sx = Math.max(0, Math.floor(cam.x)), sy = Math.max(0, Math.floor(cam.y));
    const sw = Math.min(map._static.width - sx, Math.ceil(vw / s) + 2);
    const sh = Math.min(map._static.height - sy, Math.ceil(vh / s) + 2);
    if (sw > 0 && sh > 0) ctx.drawImage(map._static, sx, sy, sw, sh, sx, sy, sw, sh);

    // 痕迹层：脚印 / 血迹 / 拖痕。普通泥点走地表纹理，只有"线索级"痕迹走这里，
    // 保证玩家不会把装饰噪点当成剧情痕迹。
    if (map.traces && map.traces.length) {
      for (const tr of map.traces) {
        const bx = tr.x * T + T / 2, by = tr.y * T + T / 2;
        const rr = PX.rng('tr|' + (tr.id || '') + tr.x + ',' + tr.y);
        if (tr.kind === 'blood') {
          g2dot(ctx, bx, by, 3, '#7c1f1a', '#a8322a', rr);
        } else if (tr.kind === 'drag') {
          ctx.fillStyle = 'rgba(60,14,12,0.62)';
          ctx.fillRect(bx - 11, by - 2, 22, 4);
          ctx.fillStyle = 'rgba(120,30,26,0.4)';
          ctx.fillRect(bx - 9, by - 1, 18, 1);
        } else if (tr.kind === 'print') {
          ctx.fillStyle = 'rgba(38,30,22,0.55)';
          ctx.fillRect(bx - 4, by - 2, 2, 4);
          ctx.fillRect(bx + 2, by + 1, 2, 4);
        } else {
          g2dot(ctx, bx, by, 2, '#3a3026', '#54463a', rr);
        }
      }
    }

    // 动态层：树冠 + 角色，按基底 y 排序
    const items = [];
    const vx0 = cam.x - 128, vy0 = cam.y - 160, vx1 = cam.x + vw / s + 128, vy1 = cam.y + vh / s + 128;
    for (const p of map._overlay) {
      const px = p.x * T, py = p.y * T;
      if (px < vx0 || px > vx1 || py < vy0 || py > vy1) continue;
      const sp = propSprite(p);
      if (!sp) continue;
      items.push({ y: (p.y + (p.h || 1)) * T, kind: 'prop', sp, px, py, pw: (p.w || 1) * T });
    }
    for (const e of ents) {
      const meta = Sprites.meta(e.kind);
      if (e.px < vx0 || e.px > vx1 || e.py < vy0 || e.py > vy1) continue;
      items.push({ y: e.py + T, kind: 'ent', e, meta });
    }
    items.sort((a, b) => a.y - b.y);

    for (const it of items) {
      if (it.kind === 'prop') {
        // 树冠遮住调查员时自动半透明
        let alpha = 1;
        const d = it.sp.def;
        if ((d.artW || 0) >= 2 && (d.oy || 0) > 40) {   // 阔叶树冠 artW=2、oy=56
          const cx = it.px + T / 2, cy = it.py - d.oy * 0.55;
          for (const e of ents) {
            const dx = (e.px + T / 2) - cx, dy = (e.py + T / 2) - cy;
            if (Math.abs(dx) < it.sp.w * 0.44 && Math.abs(dy) < d.oy * 0.62) { alpha = 0.46; break; }
          }
        }
        ctx.globalAlpha = alpha;
        ctx.drawImage(it.sp.canvas, Math.round(it.px - (it.sp.w - it.pw) / 2), it.py - it.sp.oy);
        ctx.globalAlpha = 1;
      } else {
        const e = it.e;
        const dir = e.dir || 'down';
        const frame = e.moving ? (2 + ((e.animT * 6) | 0) % 2) : 0;
        const img = Sprites.get(e.kind, dir, frame, e.spriteOpt);
        const w = it.meta.w, h = it.meta.h;
        // 脚下微光：让角色从深色地面里"浮"出来
        ctx.fillStyle = 'rgba(255,226,170,0.06)';
        ctx.beginPath();
        ctx.ellipse(e.px + T / 2, e.py + T - 3, 8, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(img, Math.round(e.px + T / 2 - w / 2), Math.round(e.py + T - h));
        if (e.ring) {
          ctx.strokeStyle = 'rgba(220,182,110,0.7)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(e.px + T / 2, e.py + T - 4, 12, 5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    if (opts.hover) {
      const h = opts.hover;
      ctx.strokeStyle = 'rgba(220,182,110,0.8)';
      ctx.lineWidth = 1;
      ctx.strokeRect(h.x * T + 1, h.y * T + 1, (h.w || 1) * T - 2, (h.h || 1) * T - 2);
    }

    if (opts.path && opts.path.length) {
      ctx.fillStyle = 'rgba(220,182,110,0.30)';
      for (const [x, y] of opts.path) ctx.fillRect(x * T + 13, y * T + 13, 6, 6);
    }

    for (const pt of map.portals) {
      if (pt.x < vx0 / T || pt.x > vx1 / T || pt.y < vy0 / T || pt.y > vy1 / T) continue;
      const t = (Date.now() % 2600) / 2600;
      const a = 0.16 + Math.sin(t * 6.28) * 0.06;
      ctx.fillStyle = 'rgba(210,180,120,' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.ellipse(pt.x * T + T / 2, pt.y * T + T / 2, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 光照遮罩
    if (!maskDraw) maskDraw = Light.createMask();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    maskDraw(ctx, { x: cam.x, y: cam.y, w: vw, h: vh, scale: s }, opts.lights || [], map, opts.opaque || new Uint8Array(map.w * map.h));

    // 时间色调 + 暗角
    grade(ctx, vw, vh, opts.tod || TOD);

    // 视口边缘轻微压暗：把视线收到画面中心，但不吃掉亮度
    const vg = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.42, vw / 2, vh / 2, Math.max(vw, vh) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, vw, vh);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  const GRADES = {
    day:   { mul: null, scr: 'rgba(255,238,206,0.014)' },
    dusk:  { mul: 'rgba(255,168,110,0.22)', scr: 'rgba(200,110,50,0.10)', amb: 0.62 },
    night: { mul: 'rgba(52,86,144,0.14)', scr: 'rgba(30,60,110,0.06)', amb: 0.34 },
  };
  function grade(ctx, vw, vh, tod) {
    const G = GRADES[tod] || GRADES.day;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (G.mul) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = G.mul; ctx.fillRect(0, 0, vw, vh); }
    if (G.scr) { ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = G.scr; ctx.fillRect(0, 0, vw, vh); }
    ctx.globalCompositeOperation = 'source-over';
  }
  function setTime(t) { TOD = t || 'day'; return GRADES[TOD] || GRADES.day; }

  return { buildStatic, draw, propSprite, setTime, GRADES, T };
});
