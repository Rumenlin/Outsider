/* SVG 渲染：把地形 / 聚落 / 建筑楼层 / 洞穴画成俯视图。
   风格对齐项目现有地图：深青底、低饱和、石纹与木纹、物件有实体阴影，不用光晕和粒子。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WGRenderer = factory();
})(typeof self === 'undefined' ? globalThis : self, function () {
  'use strict';

  const S = 50;                       // 每格像素
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const R = (x, y, w, h, fill, extra) => `<rect x="${(x * S).toFixed(1)}" y="${(y * S).toFixed(1)}" width="${(w * S).toFixed(1)}" height="${(h * S).toFixed(1)}" fill="${fill}"${extra ? ' ' + extra : ''}/>`;
  const L = (x1, y1, x2, y2, stroke, sw, extra) => `<path d="M${(x1 * S).toFixed(1)} ${(y1 * S).toFixed(1)}L${(x2 * S).toFixed(1)} ${(y2 * S).toFixed(1)}" stroke="${stroke}" stroke-width="${sw}" fill="none"${extra ? ' ' + extra : ''}/>`;

  const GROUND = {
    coastal: { base: '#16241f', W: '#122b33', M: '#1b3327', S: '#3a382c', G: '#22301f', F: '#1a2a1d', R: '#2f3531', D: '#2a3326', d: '#33392a', fm: '#1d2c1e' },
    mountain: { base: '#151f1c', W: '#122b33', M: '#1b3327', S: '#3a382c', G: '#22301f', F: '#19281c', R: '#333834', D: '#2b3228', d: '#353a2c', fm: '#1e2c20' },
    forest: { base: '#121d16', W: '#122b33', M: '#1b3327', S: '#3a382c', G: '#20301f', F: '#152418', R: '#2f3531', D: '#293122', d: '#313829', fm: '#182619' },
    mining: { base: '#171d1b', W: '#122b33', M: '#1b3327', S: '#3a382c', G: '#232a1f', F: '#1b261a', R: '#383a35', D: '#2e3026', d: '#38392c', fm: '#1e2a1c' },
    farm: { base: '#1a2418', W: '#122b33', M: '#1b3327', S: '#3a382c', G: '#243020', F: '#1b2a1c', R: '#2f3531', D: '#3b3a26', d: '#474530', fm: '#202e20' },
    manor: { base: '#182319', W: '#122b33', M: '#1b3327', S: '#3a382c', G: '#25311f', F: '#1c2a1c', R: '#2f3531', D: '#2b3328', d: '#333b2c', fm: '#1f2e21' },
  };

  function defs(ground) {
    return `<defs>
<pattern id="gt" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M0 29H30" stroke="#2c3a30" stroke-opacity=".28" stroke-width="1"/><path d="M9 0V30M21 0V30" stroke="#212e28" stroke-opacity=".22" stroke-width="1"/></pattern>
<pattern id="wood" width="60" height="26" patternUnits="userSpaceOnUse"><path d="M0 25H60M0 12H60M30 0V12M15 12V25M47 12V25" stroke="#c2b191" stroke-opacity=".12" stroke-width="1.4" fill="none"/></pattern>
<pattern id="tile" width="34" height="34" patternUnits="userSpaceOnUse"><path d="M0 34V0H34" stroke="#abcac9" stroke-opacity=".13" fill="none" stroke-width="1.6"/></pattern>
<pattern id="stone" width="70" height="46" patternUnits="userSpaceOnUse"><path d="M0 0H70M0 23H70M18 0V23M52 23V46" stroke="#8fa6a0" stroke-opacity=".12" stroke-width="1.6"/></pattern>
<pattern id="cobble" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="5" cy="6" r="1.9" fill="#7b7b66" fill-opacity=".45"/><circle cx="16" cy="12" r="1.4" fill="#5f604f" fill-opacity=".4"/><circle cx="9" cy="18" r="1.6" fill="#8b8a70" fill-opacity=".32"/></pattern>
<radialGradient id="vign"><stop stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
</defs>`;
  }

  /* ---------- 区域图 ---------- */
  function area(world, terr) {
    const h = terr.length, w = terr[0].length;
    const g = GROUND[world.region] || GROUND.coastal;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * S}" height="${h * S}" viewBox="0 0 ${w * S} ${h * S}">`;
    s += defs(g);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = terr[y][x];
      s += R(x, y, 1, 1, g[c] || g.G);
    }
    // 草地/林地纹理
    s += `<rect width="${w * S}" height="${h * S}" fill="url(#gt)" opacity=".55"/>`;
    // 等高线（山地区域）
    if (world.region === 'mountain' || world.region === 'mining') {
      for (let i = 0; i < 26; i++) {
        const y = (i * 1.7) % h;
        s += `<path d="M0 ${(y * S).toFixed(0)}q${(w * S / 4).toFixed(0)} ${(18 + (i % 3) * 10)} ${(w * S / 2).toFixed(0)} 0t${(w * S / 2).toFixed(0)} 0" fill="none" stroke="#4a544a" stroke-opacity=".18" stroke-width="1.4"/>`;
      }
    }
    s += `<rect width="${w * S}" height="${h * S}" fill="url(#vign)" pointer-events="none"/>`;
    s += `<text x="${w * S / 2}" y="${h * S - 16}" text-anchor="middle" font-family="Microsoft YaHei,sans-serif" font-size="22" letter-spacing="4" fill="#c7d6c9" stroke="#0a110d" stroke-width="5" paint-order="stroke">${esc(world.name)} · 区域图 · ${w}×${h} 格 · seed ${esc(world.raw)}</text>`;
    s += '</svg>';
    return s;
  }

  /* ---------- 聚落图 ---------- */
  function settlement(world, st) {
    const { w, h, cells, buildings, props } = st;
    const g = GROUND[world.region] || GROUND.coastal;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * S}" height="${h * S}" viewBox="0 0 ${w * S} ${h * S}">`;
    s += defs(g);
    s += `<rect width="${w * S}" height="${h * S}" fill="${g.base}"/>`;
    // 地面
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = cells[y][x];
      if (c === '.') s += R(x, y, 1, 1, g.G);
      else if (c === 'r') { s += R(x, y, 1, 1, '#4a4b3a'); s += R(x, y, 1, 1, 'url(#cobble)'); }
      else if (c === 't') s += R(x, y, 1, 1, g.F);
      else if (c === 'w') s += R(x, y, 1, 1, g.W);
    }
    s += `<rect width="${w * S}" height="${h * S}" fill="url(#gt)" opacity=".5"/>`;
    // 路缘
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (cells[y][x] !== 'r') continue;
      const up = y > 0 && cells[y - 1][x] === 'r', dn = y < h - 1 && cells[y + 1][x] === 'r';
      const lf = x > 0 && cells[y][x - 1] === 'r', rt = x < w - 1 && cells[y][x + 1] === 'r';
      if (!up) s += L(x, y, x + 1, y, '#22241b', 3);
      if (!dn) s += L(x, y + 1, x + 1, y + 1, '#22241b', 3);
      if (!lf) s += L(x, y, x, y + 1, '#22241b', 3);
      if (!rt) s += L(x + 1, y, x + 1, y + 1, '#22241b', 3);
    }
    // 围墙
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (cells[y][x] !== 'f') continue;
      s += R(x + 0.18, y + 0.18, 0.64, 0.64, '#3b4640', 'stroke="#7c8d86" stroke-width="2"');
    }
    // 树
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (cells[y][x] !== 't') continue;
      const cx = x * S + S / 2, cy = y * S + S / 2;
      const rr = 13 + ((x * 7 + y * 13) % 9);
      s += `<ellipse cx="${cx}" cy="${cy + 8}" rx="${rr}" ry="${rr * 0.5}" fill="#0a1210" fill-opacity=".55"/>`;
      s += `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="#1b2a1c"/>`;
      s += `<circle cx="${cx - 4}" cy="${cy - 4}" r="${rr * 0.55}" fill="#26361f" fill-opacity=".85"/>`;
    }
    // 建筑
    for (const b of buildings) {
      s += buildingShell(b, world);
    }
    // 公共物件
    for (const p of props) s += propArt(p.type, p.x, p.y, world);
    s += `<rect width="${w * S}" height="${h * S}" fill="url(#vign)" pointer-events="none"/>`;
    s += `<text x="${w * S / 2}" y="${h * S - 20}" text-anchor="middle" font-family="Microsoft YaHei,sans-serif" font-size="24" letter-spacing="4" fill="#c7d6c9" stroke="#0a110d" stroke-width="5" paint-order="stroke">${esc(st.name)} · 聚落图 · ${w}×${h} 格</text>`;
    s += `<text x="${w * S / 2}" y="${h * S - 48}" text-anchor="middle" font-family="Microsoft YaHei,sans-serif" font-size="14" letter-spacing="2" fill="#7d9488">${esc(world.raw)} · ${buildings.length} 栋建筑 · 点击门口进入</text>`;
    s += '</svg>';
    return s;
  }

  function buildingShell(b, world) {
    const x = b.x * S, y = b.y * S, w = b.w * S, hh = b.h * S;
    const palette = {
      church: ['#3a3b34', '#4a4b41'], manor: ['#3d3730', '#4c443a'], farm_barn: ['#3a3028', '#4a3d31'],
      warehouse: ['#333b38', '#414a45'], inn: ['#3a332b', '#4a4136'], office: ['#353b3a', '#434a48'],
      clinic: ['#3a4040', '#484f4e'], archive: ['#383d3a', '#464c48'], morgue: ['#333a3c', '#414a4b'],
      dorm: ['#38382f', '#47473b'], cabin: ['#332c24', '#42392d'], station: ['#3a3a34', '#484840'],
      house: ['#3a352d', '#4a443a'], lighthouse: ['#3f4240', '#4d514e'],
    }[b.kind] || ['#383830', '#47473c'];
    let s = '';
    s += `<rect x="${x + 7}" y="${y + 9}" width="${w - 10}" height="${hh - 10}" fill="#0a110e" fill-opacity=".55"/>`;
    s += `<rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${hh - 8}" fill="${palette[1]}" stroke="#6b7264" stroke-width="2.5"/>`;
    s += `<rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${hh - 8}" fill="url(#stone)" opacity=".55"/>`;
    s += `<rect x="${x + 12}" y="${y + 12}" width="${w - 24}" height="${hh - 24}" fill="none" stroke="${palette[0]}" stroke-width="2"/>`;
    // 屋脊
    s += `<path d="M${x + 4} ${y + hh / 2}H${x + w - 4}" stroke="#20261f" stroke-width="3"/>`;
    s += `<path d="M${x + 4} ${y + hh / 2}L${x + 12} ${y + 12}M${x + w - 4} ${y + hh / 2}L${x + w - 12} ${y + 12}" stroke="#575e50" stroke-width="1.2" stroke-opacity=".7" fill="none"/>`;
    // 门
    const d = b.door;
    const dx = d.x * S, dy = d.y * S;
    const doorRect = d.side === 'n' || d.side === 's'
      ? [dx + 14, dy + 12, S - 28, S - 20] : [dx + 12, dy + 14, S - 20, S - 28];
    s += `<rect x="${doorRect[0]}" y="${doorRect[1]}" width="${doorRect[2]}" height="${doorRect[3]}" fill="#0f1611" stroke="#8a7d5e" stroke-width="1.8"/>`;
    // 名匾
    s += `<text x="${x + w / 2}" y="${y + hh / 2 + 6}" text-anchor="middle" font-family="Microsoft YaHei,sans-serif" font-size="19" fill="#dce6d8" stroke="#0b120e" stroke-width="5" paint-order="stroke">${esc(b.name)}</text>`;
    return s;
  }

  /* ---------- 建筑内部 ---------- */
  function interior(b, floor) {
    const { w, h, cells, rooms, objects } = floor;
    const bld = b;
    const kind = bld.kind;
    const palette = {
      church: ['#2a3130', '#333b39', 'url(#stone)'], manor: ['#2e2a25', '#38332c', 'url(#wood)'],
      farm_barn: ['#2b2620', '#353028', 'url(#wood)'], warehouse: ['#272e2c', '#303836', 'url(#stone)'],
      cabin: ['#2a241d', '#332c23', 'url(#wood)'],
    }[kind] || ['#28302d', '#323a36', 'url(#wood)'];
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * S}" height="${h * S}" viewBox="0 0 ${w * S} ${h * S}">`;
    s += defs();
    s += `<rect width="${w * S}" height="${h * S}" fill="#0c1412"/>`;
    // 墙与地板
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = cells[y][x];
      if (c === 0) s += R(x, y, 1, 1, '#151d1b');
      else if (c === 1 || c === 2 || c === 3) s += R(x, y, 1, 1, palette[0]);
    }
    s += `<rect x="${S}" y="${S}" width="${(w - 2) * S}" height="${(h - 2) * S}" fill="${palette[2]}" opacity=".5"/>`;
    // 墙体描边：只画地板/墙的分界
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const solid = cells[y][x] !== 0;
      if (!solid) continue;
      const n = (dx, dy) => { const nx = x + dx, ny = y + dy; return nx < 0 || ny < 0 || nx >= w || ny >= h || cells[ny][nx] === 0; };
      if (n(0, -1)) s += L(x, y, x + 1, y, '#8fa6a0', 3);
      if (n(0, 1)) s += L(x, y + 1, x + 1, y + 1, '#8fa6a0', 3);
      if (n(-1, 0)) s += L(x, y, x, y + 1, '#8fa6a0', 3);
      if (n(1, 0)) s += L(x + 1, y, x + 1, y + 1, '#8fa6a0', 3);
    }
    // 门
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (cells[y][x] !== 2) continue;
      s += `<rect x="${x * S + 6}" y="${y * S + 6}" width="${S - 12}" height="${S - 12}" fill="#6b5636" stroke="#c9a86a" stroke-width="2"/>`;
      s += `<path d="M${x * S + 10} ${y * S + S / 2}h${S - 20}" stroke="#e0c48d" stroke-width="1.6" stroke-opacity=".8"/>`;
    }
    // 楼梯
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (cells[y][x] !== 3) continue;
      s += `<rect x="${x * S + 4}" y="${y * S + 4}" width="${S - 8}" height="${S - 8}" fill="#3b4741" stroke="#9bb0a8" stroke-width="1.6"/>`;
      for (let i = 1; i < 4; i++) s += L(x + 0.15, y + i * 0.25, x + 0.85, y + i * 0.25, '#7d8f88', 1.4);
      s += `<text x="${x * S + S / 2}" y="${y * S + S / 2 + 5}" text-anchor="middle" font-size="16" fill="#cfe0d6" font-family="Microsoft YaHei,sans-serif">${floor.z > 0 ? '下' : '上'}</text>`;
    }
    // 家具
    for (const o of objects || []) s += propArt(o.type, o.x, o.y, null, o);
    // 房间名
    for (const rm of rooms) {
      if (rm.corridor) continue;
      s += `<text x="${(rm.x + rm.w / 2) * S}" y="${(rm.y + rm.h / 2) * S + 5}" text-anchor="middle" font-family="Microsoft YaHei,sans-serif" font-size="${Math.min(20, Math.max(11, Math.floor((rm.w * S - 16) / Math.max(2, rm.name.length))))}" fill="#cfdbd5" stroke="#122023" stroke-width="4" paint-order="stroke" opacity=".92">${esc(rm.name)}</text>`;
    }
    s += `<rect width="${w * S}" height="${h * S}" fill="url(#vign)" pointer-events="none"/>`;
    s += `<text x="${w * S / 2}" y="${h * S - 14}" text-anchor="middle" font-family="Microsoft YaHei,sans-serif" font-size="17" letter-spacing="2" fill="#7d9488">${esc(b.name)} · ${floor.z === 0 ? '一层' : floor.z > 0 ? floor.z + 1 + ' 层' : '地下'} · ${w}×${h} 格</text>`;
    s += '</svg>';
    return s;
  }

  /* ---------- 物件图形 ---------- */
  function propArt(type, gx, gy, world, obj) {
    const x = gx * S, y = gy * S;
    const w = (obj ? obj.w : 1) * S, h = (obj ? obj.h : 1) * S;
    const cx = x + w / 2, cy = y + h / 2;
    const shadow = `<rect x="${x + 4}" y="${y + 6}" width="${w - 6}" height="${h - 6}" rx="3" fill="#08100d" fill-opacity=".5"/>`;
    const box = (fill, stroke) => `<rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" rx="3" fill="${fill}" stroke="${stroke || '#8fa6a0'}" stroke-width="1.6"/>`;
    switch (type) {
      case 'bed': case 'cot': case 'bunk':
        return shadow + box('#5c4a38') + `<rect x="${x + 9}" y="${y + 9}" width="${w - 18}" height="${Math.min(h * 0.3, 26)}" fill="#c9c0ae" stroke="#8e8778"/>` +
          `<path d="M${x + 10} ${y + h * 0.55}h${w - 20}" stroke="#7d6a52" stroke-width="1.4"/>`;
      case 'wardrobe': case 'cabinet': case 'pantry': case 'toolcab': case 'locker': case 'shelf': case 'bookshelf_n':
        return shadow + box('#5b4632', '#a08560') + Array.from({ length: 3 }, (_, i) =>
          `<path d="M${x + 8 + i * (w - 16) / 3} ${y + 8}v${h - 16}" stroke="#3a2c1f" stroke-width="1.5"/>`).join('');
      case 'desk': case 'counter': case 'workbench': case 'labbench': case 'register':
        return shadow + box('#6a4f36', '#b08a60') + `<rect x="${x + 10}" y="${y + 9}" width="${w * 0.34}" height="${h - 20}" fill="#cdbf9c" fill-opacity=".9"/>` +
          `<circle cx="${x + w - 16}" cy="${y + h / 2}" r="4" fill="#202e2c"/>`;
      case 'table': case 'bench': case 'pew':
        return shadow + box('#6a4f36', '#b08a60') + `<path d="M${x + 10} ${y + h / 2}h${w - 20}" stroke="#8a6a48" stroke-width="1.4"/>`;
      case 'chair':
        return shadow + `<rect x="${cx - 11}" y="${cy - 11}" width="22" height="22" fill="#5e4632" stroke="#a58058" stroke-width="1.4"/>`;
      case 'sofa':
        return shadow + box('#4f4152', '#8b7a90') + `<path d="M${x + 12} ${y + h - 14}h${w - 24}" stroke="#6d5c72" stroke-width="4"/>`;
      case 'fireplace':
        return shadow + box('#4a3a34', '#8e7a6a') + `<rect x="${cx - 12}" y="${y + h - 26}" width="24" height="18" fill="#1a1512"/>` +
          `<circle cx="${cx}" cy="${y + h - 17}" r="5" fill="#c98b45" fill-opacity=".55"/>`;
      case 'rug': case 'tracks': case 'pipe':
        return `<rect x="${x + 8}" y="${y + 8}" width="${w - 16}" height="${h - 16}" rx="3" fill="#4a4238" fill-opacity=".55" stroke="#6f6455" stroke-dasharray="4 3"/>`;
      case 'clock': case 'mirror': case 'font': case 'basin': case 'anvil': case 'valve':
        return shadow + `<circle cx="${cx}" cy="${cy}" r="${Math.min(w, h) * 0.3}" fill="#3d4a46" stroke="#9bb0a8" stroke-width="1.8"/>`;
      case 'phonograph': case 'piano': case 'safe': case 'generator': case 'pump': case 'winch':
        return shadow + box(type === 'safe' ? '#38413d' : '#4a3d2e', '#9aa9a3') +
          (type === 'piano' ? `<path d="M${x + 12} ${y + h * 0.35}h${w - 24}M${x + 12} ${y + h * 0.55}h${w - 24}" stroke="#d8cfb8" stroke-width="2"/>` : '') +
          (type === 'safe' || type === 'generator' ? `<circle cx="${cx}" cy="${cy}" r="7" fill="none" stroke="#c9a86a" stroke-width="2"/>` : '');
      case 'trunk': case 'crate': case 'crates':
        return shadow + box('#6b4f34', '#b08a5e') + `<path d="M${x + 10} ${y + 10}L${x + w - 10} ${y + h - 10}M${x + w - 10} ${y + 10}L${x + 10} ${y + h - 10}" stroke="#c39a6c" stroke-width="2" stroke-opacity=".8"/>`;
      case 'barrel': case 'barrels':
        return shadow + `<circle cx="${cx}" cy="${cy}" r="${Math.min(w, h) * 0.36}" fill="#5b422a" stroke="#a87f52" stroke-width="2"/>` +
          `<circle cx="${cx}" cy="${cy}" r="${Math.min(w, h) * 0.2}" fill="none" stroke="#8a6642" stroke-width="1.5"/>`;
      case 'altar':
        return shadow + box('#4c534c', '#9aa69c') + `<rect x="${x + w * 0.3}" y="${y + h * 0.2}" width="${w * 0.4}" height="${h * 0.16}" fill="#c9b98a" fill-opacity=".6"/>`;
      case 'coffin': case 'sarcophagus':
        return shadow + `<path d="M${cx - w * 0.3} ${y + 8}h${w * 0.6}l${w * 0.12} ${h * 0.18}v${h * 0.62}l${-w * 0.12} ${h * 0.12}h${-w * 0.6}l${-w * 0.12} ${-h * 0.12}v${-h * 0.62}Z" fill="${type === 'coffin' ? '#5a4430' : '#565f57'}" stroke="#9aa69c" stroke-width="1.6"/>`;
      case 'slab':
        return shadow + box('#5b6660', '#a9b5aa') + `<path d="M${cx - 8} ${y + 14}v${h - 28}" stroke="#7e8a82" stroke-width="2"/>`;
      case 'tree': case 'bush': {
        const rr = type === 'tree' ? 17 : 12;
        return `<ellipse cx="${cx}" cy="${cy + 8}" rx="${rr}" ry="${rr * 0.5}" fill="#08100d" fill-opacity=".5"/>` +
          `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="#1c2b1d"/><circle cx="${cx - 4}" cy="${cy - 4}" r="${rr * 0.55}" fill="#27381f" fill-opacity=".9"/>`;
      }
      case 'stump':
        return shadow + `<circle cx="${cx}" cy="${cy}" r="13" fill="#4a3b28" stroke="#7d6547" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="6" fill="none" stroke="#6b563c" stroke-width="1.2"/>`;
      case 'log':
        return shadow + `<rect x="${x + 4}" y="${y + 14}" width="${w - 8}" height="${h - 28}" rx="9" fill="#4a3b28" stroke="#7d6547" stroke-width="1.6"/>` +
          `<circle cx="${x + 16}" cy="${cy}" r="7" fill="none" stroke="#8a7050" stroke-width="1.4"/>`;
      case 'rock':
        return shadow + `<path d="M${x + 8} ${y + h - 10}l${w * 0.2} ${-h * 0.5}l${w * 0.3} ${-h * 0.16}l${w * 0.3} ${h * 0.3}l${-w * 0.1} ${h * 0.36}Z" fill="#454c46" stroke="#7e8a80" stroke-width="1.6"/>`;
      case 'well':
        return shadow + `<circle cx="${cx}" cy="${cy}" r="${Math.min(w, h) * 0.38}" fill="#2a3530" stroke="#8f9d94" stroke-width="3"/>` +
          `<circle cx="${cx}" cy="${cy}" r="${Math.min(w, h) * 0.2}" fill="#132029"/>`;
      case 'fence':
        return `<path d="M${x + 8} ${y + h / 2}h${w - 16}" stroke="#8a7a5e" stroke-width="3"/><path d="M${cx} ${y + 10}v${h - 20}" stroke="#6f6149" stroke-width="2.4"/>`;
      case 'lamppost':
        return `<circle cx="${cx}" cy="${cy}" r="26" fill="#ffd9a0" fill-opacity=".08"/><path d="M${cx} ${y + h - 8}v${-h * 0.5}" stroke="#2c3a36" stroke-width="3"/><rect x="${cx - 5}" y="${y + h * 0.22}" width="10" height="11" rx="2" fill="#c9a86a" stroke="#8d7444"/>`;
      case 'tombstone':
        return `<ellipse cx="${cx + 1}" cy="${y + h - 9}" rx="14" ry="4" fill="#08100d" fill-opacity=".55"/><path d="M${cx - 8} ${y + h - 9}V${y + 16}a8 8 0 0 1 16 0V${y + h - 9}Z" fill="#7d8880" stroke="#a7b1a5" stroke-width="1.2"/>`;
      case 'statue':
        return shadow + `<rect x="${cx - 13}" y="${cy - 6}" width="26" height="14" fill="#3f4a44" stroke="#8b978c"/>` +
          `<rect x="${cx - 8}" y="${cy - 26}" width="16" height="21" fill="#586356" stroke="#9aa494"/><circle cx="${cx}" cy="${cy - 30}" r="5" fill="#6b7566" stroke="#a3ad9c"/>`;
      case 'niche': case 'secretdoor':
        return shadow + box('#3f4a44', '#8b978c') + `<path d="M${cx - 9} ${cy}h18M${cx} ${cy - 9}v18" stroke="#a3ad9c" stroke-width="1.4"/>`;
      case 'pit':
        return `<rect x="${x + 10}" y="${y + 12}" width="${w - 20}" height="${h - 24}" fill="#121a16" stroke="#6f7d72" stroke-dasharray="5 4"/>`;
      case 'minecart':
        return shadow + `<rect x="${x + 6}" y="${y + 14}" width="${w - 12}" height="${h - 26}" fill="#3d4744" stroke="#8f9d94" stroke-width="2"/><circle cx="${x + 16}" cy="${y + h - 12}" r="5" fill="#2a3330" stroke="#7d8a82"/><circle cx="${x + w - 16}" cy="${y + h - 12}" r="5" fill="#2a3330" stroke="#7d8a82"/>`;
      case 'trough':
        return shadow + box('#4a5550', '#8f9d94') + `<rect x="${x + 12}" y="${y + 14}" width="${w - 24}" height="${h - 28}" fill="#16323a"/>`;
      case 'specimen': case 'bookshelf_n2':
        return shadow + box('#3f4a44', '#8b978c') + `<rect x="${x + 10}" y="${y + 12}" width="${w - 20}" height="${h - 24}" fill="#2d3a36" stroke="#9bb0a8"/>`;
      default:
        return shadow + box('#4a5248', '#8fa6a0');
    }
  }

  return { area, settlement, interior, propArt, S };
});
