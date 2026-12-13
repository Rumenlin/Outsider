/* 特殊场景：矿洞 / 天然洞穴。
   结构不是矩形房间拼接：先随机长出洞室，再用折线巷道连起来，最后沿巷道铺轨道、放支架。
   天然洞穴则用"随机游走 + 溶蚀"生成不规则通道，不做直走廊。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./seed.js'), require('./renderer.js'));
  else root.WGCaves = factory(root.WGSeed, root.WGRenderer);
})(typeof self === 'undefined' ? globalThis : self, function (Seed, Renderer) {
  'use strict';

  const S = 50;

  function build(world) {
    const mine = world.region === 'mining';
    const rng = Seed.stream(world.raw, mine ? 'mine' : 'cave');
    const w = mine ? 64 : 54, h = mine ? 56 : 48;
    const cells = Array.from({ length: h }, () => new Uint8Array(w));   // 0 岩 1 地面 2 井/梯 3 轨道
    const rooms = [];
    const objects = [];

    const carve = (x, y, rad, tag) => {
      for (let j = Math.max(1, y - rad); j <= Math.min(h - 2, y + rad); j++) {
        for (let i = Math.max(1, x - rad); i <= Math.min(w - 2, x + rad); i++) {
          const d = Math.hypot((i - x) / rad, (j - y) / (rad * 0.82));
          if (d <= 1 - rng() * 0.22) cells[j][i] = 1;
        }
      }
      rooms.push({ name: tag, x: Math.max(1, x - rad), y: Math.max(1, y - rad), w: rad * 2, h: Math.round(rad * 1.7) });
    };
    const tunnel = (x1, y1, x2, y2, wid) => {
      let x = x1, y = y1;
      let guard = 0;
      while ((x !== x2 || y !== y2) && guard++ < 400) {
        for (let j = -wid; j <= wid; j++) for (let i = -wid; i <= wid; i++) {
          const nx = x + i, ny = y + j;
          if (nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && Math.hypot(i, j) <= wid + 0.3) cells[ny][nx] = cells[ny][nx] || 1;
        }
        if (x !== x2) x += Math.sign(x2 - x);
        else y += Math.sign(y2 - y);
        // 折一下，避免笔直
        if (guard % 7 === 0 && rng() < 0.5) {
          const dx = rng() < 0.5 ? 1 : -1;
          const nx = Math.max(2, Math.min(w - 3, x + dx));
          for (let j = -wid; j <= wid; j++) if (cells[y + j]) cells[y + j][nx] = cells[y + j][nx] || 1;
        }
      }
    };

    // 洞室
    const count = mine ? 10 : 9;
    const pts = [];
    for (let i = 0; i < count; i++) {
      const x = 6 + Math.floor(rng() * (w - 12));
      const y = 6 + Math.floor(rng() * (h - 12));
      const rad = mine ? 3 + Math.floor(rng() * 3) : 2 + Math.floor(rng() * 4);
      carve(x, y, rad, mine ? (i === 0 ? '井口平台' : i < 3 ? '矿道' : i < 7 ? '工作面' : '废矿层') : (i === 0 ? '入口洞穴' : '洞穴'));
      pts.push([x, y]);
    }
    // 连接
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      tunnel(a[0], a[1], b[0], b[1], mine ? 1 : 1);
    }
    // 支路
    for (let i = 0; i < 3; i++) {
      const a = pts[Math.floor(rng() * pts.length)];
      const b = pts[Math.floor(rng() * pts.length)];
      tunnel(a[0], a[1], b[0], b[1], 1);
    }

    // 井口：最上面的洞室，放竖井
    const shaft = pts[0];
    cells[shaft[1]][shaft[0]] = 2;

    // 轨道：沿主巷道铺（矿洞）
    if (mine) {
      for (let i = 1; i < pts.length; i++) {
        const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
        let x = x1, y = y1, guard = 0;
        while ((x !== x2 || y !== y2) && guard++ < 300) {
          if (cells[y] && cells[y][x] === 1) cells[y][x] = 3;
          if (x !== x2) x += Math.sign(x2 - x); else y += Math.sign(y2 - y);
        }
      }
    }

    // 物件：支架、矿车、水泵、石笋
    const free = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (cells[y][x] === 1) free.push([x, y]);
    const put = (type, n, name) => {
      for (let i = 0; i < n && free.length; i++) {
        const idx = Math.floor(rng() * free.length);
        const [x, y] = free.splice(idx, 1)[0];
        objects.push({ x, y, w: 1, h: 1, type, name: name || type });
      }
    };
    if (mine) {
      put('winch', 1, '卷扬机');
      put('minecart', 3, '矿车');
      put('pump', 2, '排水泵');
      put('toolcab', 2, '工具柜');
      put('crate', 3, '货箱');
      put('rock', 6, '落石');
    } else {
      put('rock', 8, '石笋');
      put('niche', 2, '壁龛');
      put('altar', 1, '石台');
      put('pool', 3, '水潭');
    }

    // 可行走
    const walkable = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (cells[y][x] >= 1) walkable.push(x + ',' + y);
    }
    // 物件占地从可走里去掉（非挡路的不去）
    const blocked = new Set(objects.filter(o => ['winch', 'minecart', 'pump', 'toolcab', 'crate', 'rock', 'altar'].includes(o.type)).map(o => o.x + ',' + o.y));

    // 连通性检查：从井口洪水填充，把不可达区域填回岩石
    const start = shaft[0] + ',' + shaft[1];
    const seen = new Set([start]); const q = [start];
    while (q.length) {
      const [x, y] = q.shift().split(',').map(Number);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = (x + dx) + ',' + (y + dy);
        if (cells[y + dy] && cells[y + dy][x + dx] >= 1 && !seen.has(k)) { seen.add(k); q.push(k); }
      }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cells[y][x] >= 1 && !seen.has(x + ',' + y)) cells[y][x] = 0;
    const finalWalk = walkable.filter(k => seen.has(k) && !blocked.has(k));

    const svg = render(world, { w, h, cells, rooms, objects, mine });

    return {
      id: mine ? 'mine' : 'cave',
      name: mine ? (world.name + ' · 矿井') : (world.name + ' · 山体洞穴'),
      w, h, rooms, cells, objects,
      walkable: finalWalk,
      portals: [],
      entry: { x: shaft[0], y: shaft[1] },
      svg,
    };
  }

  function render(world, c) {
    const { w, h, cells, objects, mine } = c;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * S}" height="${h * S}" viewBox="0 0 ${w * S} ${h * S}">`;
    s += `<defs>
<pattern id="rockt" width="46" height="40" patternUnits="userSpaceOnUse"><path d="M0 0H46M0 20H46M14 0V20M34 20V40" stroke="#7a8b83" stroke-opacity=".1" stroke-width="1.6"/></pattern>
<pattern id="dirt" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="6" cy="7" r="1.6" fill="#6d6752" fill-opacity=".35"/><circle cx="17" cy="14" r="1.2" fill="#585442" fill-opacity=".3"/></pattern>
<radialGradient id="cavev"><stop stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
</defs>`;
    s += `<rect width="${w * S}" height="${h * S}" fill="#0e1613"/>`;
    // 岩体
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (cells[y][x] === 0) continue;
      s += `<rect x="${x * S}" y="${y * S}" width="${S}" height="${S}" fill="${mine ? '#262a24' : '#232b26'}"/>`;
      if (cells[y][x] === 3) s += `<rect x="${x * S}" y="${y * S + S * 0.32}" width="${S}" height="${S * 0.08}" fill="#7b6a4e"/><rect x="${x * S}" y="${y * S + S * 0.6}" width="${S}" height="${S * 0.08}" fill="#7b6a4e"/>`;
    }
    s += `<rect width="${w * S}" height="${h * S}" fill="url(#rockt)" opacity=".5"/>`;
    // 洞壁轮廓
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (cells[y][x] === 0) continue;
      const n = (dx, dy) => { const nx = x + dx, ny = y + dy; return nx < 0 || ny < 0 || nx >= w || ny >= h || cells[ny][nx] === 0; };
      if (n(0, -1)) s += `<path d="M${x * S} ${y * S}h${S}" stroke="#6f7d74" stroke-width="3.5"/>`;
      if (n(0, 1)) s += `<path d="M${x * S} ${(y + 1) * S}h${S}" stroke="#6f7d74" stroke-width="3.5"/>`;
      if (n(-1, 0)) s += `<path d="M${x * S} ${y * S}v${S}" stroke="#6f7d74" stroke-width="3.5"/>`;
      if (n(1, 0)) s += `<path d="M${(x + 1) * S} ${y * S}v${S}" stroke="#6f7d74" stroke-width="3.5"/>`;
    }
    // 物件
    for (const o of objects) s += Renderer.propArt(o.type, o.x, o.y, world, o);
    // 井口
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (cells[y][x] !== 2) continue;
      s += `<rect x="${x * S + 6}" y="${y * S + 6}" width="${S - 12}" height="${S - 12}" fill="#141d19" stroke="#9bb0a8" stroke-width="2"/>`;
      s += `<text x="${x * S + S / 2}" y="${y * S + S / 2 + 6}" text-anchor="middle" font-size="18" fill="#cfe0d6" font-family="Microsoft YaHei,sans-serif">梯</text>`;
    }
    s += `<rect width="${w * S}" height="${h * S}" fill="url(#cavev)" pointer-events="none"/>`;
    s += `<text x="${w * S / 2}" y="${h * S - 18}" text-anchor="middle" font-family="Microsoft YaHei,sans-serif" font-size="22" letter-spacing="4" fill="#c7d6c9" stroke="#0a110d" stroke-width="5" paint-order="stroke">${mine ? '矿井' : '山体洞穴'} · ${w}×${h} 格</text>`;
    s += '</svg>';
    return s;
  }

  return { build };
});
