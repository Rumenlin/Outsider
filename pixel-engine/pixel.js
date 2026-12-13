/* 像素底层：调色板 + 离屏画布 + 逐像素绘制工具 + 确定性随机
   原则：
   1) 所有颜色来自同一套低饱和暗色盘，但整体亮度比上一版提高约 35%，
      让"阴森"由构图和局部阴影承担，而不是全屏压暗。
   2) 每种材质有 5 级明度（0 最暗 → 3 最亮，4 为阴影色），
      任何物件都至少用到 3 级，才会读成"有体积"。
   3) 光照方向固定左上，暗面偏冷、亮面偏暖，全图统一。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PX = factory();
})(typeof self === 'undefined' ? globalThis : self, function () {
  'use strict';

  /* ---------- 调色板 ---------- */
  const PAL = {
    void: '#0b0a08',
    ink: '#12100d',

    /* 地面：0 暗 1 基 2 中 3 亮 4 影 */
    ground: {
      soil:    ['#463928', '#534533', '#60523c', '#6e5f46', '#3a2f21'],
      dirt:    ['#4b3e2b', '#584a35', '#65563e', '#736349', '#3f3425'],
      grass:   ['#3e4e30', '#4b5e3a', '#576c43', '#647b4c', '#35452b'],
      moss:    ['#44593b', '#506a45', '#5c794f', '#6a8b5a', '#3b4e34'],
      gravel:  ['#565247', '#635e52', '#706a5c', '#7d7666', '#4b473e'],
      cobble:  ['#5b574b', '#686254', '#756e5d', '#827a6b', '#524d42'],
      flag:    ['#625b4c', '#6f6756', '#7c7361', '#89806b', '#565044'],
      wood:    ['#4c3b26', '#5c4830', '#6b5438', '#7a6142', '#43321f'],
      woodold: ['#42392c', '#4f4435', '#5c5040', '#695c48', '#383023'],
      dirtfloor:['#504331', '#5d4f3a', '#6a5a43', '#776649', '#463b2a'],
      carpet:  ['#6c3c37', '#7e4943', '#8c564e', '#9b6359', '#5c3430'],
      stone:   ['#5d584a', '#6a6456', '#777060', '#857d6a', '#555040'],
      sand:    ['#6c6041', '#7b6e4b', '#8a7c56', '#988b62', '#605639'],
      water:   ['#2c4151', '#355160', '#3e6171', '#4b7181', '#243541'],
      waterdeep:['#1f3341', '#284151', '#324f60', '#3c5e6f', '#192a34'],
      mud:     ['#463725', '#524232', '#5e4d39', '#6a5842', '#3a2e20'],
      snow:    ['#7f888d', '#8e969a', '#9ca4a9', '#abb2b7', '#757e82'],
      iron:    ['#4d4d53', '#5a5a60', '#67676e', '#74747a', '#45454b'],
      bone:    ['#605949', '#6e6655', '#7c7361', '#8a816c', '#575141'],
      cave:    ['#4c4338', '#584e42', '#64594b', '#706455', '#423a32'],
      ash:     ['#413d35', '#4c4740', '#57514a', '#625b53', '#39342d'],
    },

    /* 墙：top 顶面（受光少）、face 立面（有厚度，亮）、edge 顶棱、base 落地线 */
    wall: {
      stone:     { top: ['#453f36', '#504a40'], face: ['#6c6658', '#79705f', '#867c69', '#938871'] },
      brick:     { top: ['#4b3731', '#57413b'], face: ['#7c5046', '#8b5b4f', '#98665b', '#a47267'] },
      wood:      { top: ['#4b3a26', '#58462f'], face: ['#6e5535', '#7e6241', '#8c6e4a', '#9a7d56'] },
      plaster:   { top: ['#4b4334', '#564d3c'], face: ['#8b8270', '#968d7a', '#a19884', '#aca38e'] },
      // 木挂板：墙顶是受风雨的旧木板，不是水泥；立面偏暖灰白（刷过石灰的木板）
      clapboard: { top: ['#43341f', '#4f3e26'], face: ['#8d8571', '#9a9280', '#a69d8a', '#b1a894'] },
      cave:      { top: ['#3f382e', '#494134'], face: ['#5b5243', '#675c4b', '#736653', '#7f715a'] },
      iron:      { top: ['#3e3e43', '#48484e'], face: ['#575761', '#63636d', '#6e6e78', '#797983'] },
      hedge:     { top: ['#34462b', '#3e5233'], face: ['#4b6339', '#567041', '#617d49', '#6c8951'] },
    },

    /* 物件用色 */
    mat: {
      woodDark: '#3a2c1b', wood: '#52402a', woodLit: '#6d5638', woodHi: '#8a6e48',
      iron: '#3b3b40', ironLit: '#4e4e55', ironHi: '#64646c',
      brass: '#8a6c34', brassHi: '#b38f4c',
      cloth: '#523331', clothLit: '#68413b', clothHi: '#7d5147',
      paper: '#7b735a', paperLit: '#92896c',
      glass: '#3d5358', glassHi: '#5e7d7d',
      bone: '#7c7562', boneLit: '#958d77',
      flesh: '#523a38', fleshLit: '#674845',
      stone: '#4f4b40', stoneLit: '#645e50', stoneHi: '#797263',
      leaf: '#2f4026', leafLit: '#41562f', leafHi: '#526b3a',
      water: '#24394b', waterHi: '#3c5b6d',
      bark: '#3d2e1e', barkLit: '#55401f', barkDark: '#241a10',
    },

    /* 光源暖色 */
    light: { warm: '#a07a3a', warmHi: '#e0b466', flame: '#f0c878', wick: '#f8e4b4' },
    accent: { blood: '#8f322c', bloodHi: '#a94038', teal: '#36544f', tealHi: '#48706a' },

    /* 树种叶色（低饱和，靠明度分层而不是靠高饱和） */
    leaf: {
      oak:    ['#1f2c19', '#2b3c22', '#374c2b', '#465e35', '#546f40'],
      beech:  ['#26301b', '#344224', '#41522d', '#4f6337', '#5d7541'],
      birch:  ['#33401f', '#455427', '#556730', '#64783a', '#748a45'],
      maple:  ['#2b2a19', '#3b3a22', '#4d4a2b', '#5f5a34', '#716b3e'],
      elm:    ['#212e1e', '#2e3e28', '#3b4e31', '#485f3c', '#566f48'],
      pine:   ['#17241a', '#20321f', '#2a4227', '#344f2e', '#3f5d36'],
      spruce: ['#16211a', '#1e2d20', '#273a28', '#31462f', '#3b5437'],
      dead:   ['#2a251c', '#38301f', '#463c27', '#54482f', '#625438'],
    },
  };

  /* ---------- 确定性随机 ---------- */
  function rng(seedStr) {
    let a = 2166136261 >>> 0;
    const s = String(seedStr);
    for (let i = 0; i < s.length; i++) { a ^= s.charCodeAt(i); a = Math.imul(a, 16777619) >>> 0; }
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2(x, y, s) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /* 值噪声：用于地形斑块、树冠轮廓，避免"几何圆"和"方格" */
  function noise2(x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
    const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
  }
  function fbm(x, y, seed, oct) {
    let v = 0, amp = 0.5, f = 1, tot = 0;
    for (let i = 0; i < (oct || 3); i++) { v += noise2(x * f, y * f, seed + i * 97) * amp; tot += amp; amp *= 0.5; f *= 2; }
    return v / tot;
  }

  /* ---------- 画布 ---------- */
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return { c, g, w, h };
  }

  /* ---------- 颜色工具 ---------- */
  function hex2rgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb2hex(r, g, b) {
    const c = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + c(r) + c(g) + c(b);
  }
  function shade(col, k) {
    const [r, g, b] = hex2rgb(col);
    const f = 1 + k;
    return rgb2hex(r * f, g * f, b * f);
  }
  function mix(a, b, t) {
    const A = hex2rgb(a), B = hex2rgb(b);
    return rgb2hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  // 受光/背光：往暖黄或冷蓝偏，模拟日光与天光
  function warm(col, t) { return mix(col, '#ffdfa0', t); }
  function cool(col, t) { return mix(col, '#7fa6b0', t); }

  /* ---------- 逐像素工具 ---------- */
  function px(g, x, y, col) { g.fillStyle = col; g.fillRect(x | 0, y | 0, 1, 1); }
  function rect(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(x | 0, y | 0, w | 0, h | 0); }

  function ellipse(g, cx, cy, rx, ry, col) {
    if (col) g.fillStyle = col;
    for (let y = -ry; y <= ry; y++) {
      const t = 1 - (y * y) / (ry * ry + 0.001);
      if (t <= 0) continue;
      const w = Math.floor(rx * Math.sqrt(t));
      g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
    }
  }
  function disc(g, cx, cy, rad, col) {
    if (col) g.fillStyle = col;
    for (let y = -rad; y <= rad; y++) {
      const w = Math.floor(Math.sqrt(Math.max(0, rad * rad - y * y)));
      g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
    }
  }

  /* 有机团块：半径按角度用噪声扰动，得到"叶子/石头"的自然轮廓 */
  function blob(g, cx, cy, rx, ry, col, seed, wob) {
    const s = seed || 0, w = wob == null ? 0.22 : wob;
    if (col) g.fillStyle = col;
    for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) {
      const t = 1 - (y * y) / (ry * ry + 0.001);
      if (t <= 0) continue;
      const ww = Math.sqrt(t);
      for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
        const nx = x / rx, ny = y / ry;
        const d = Math.sqrt(nx * nx + ny * ny);
        if (d > 1) continue;
        const ang = Math.atan2(ny, nx);
        const k = 1 + (noise2(Math.cos(ang) * 2.2 + s * 7.13, Math.sin(ang) * 2.2, s) - 0.5) * w * 2;
        if (d <= k) g.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
      }
    }
  }

  function dither(g, x, y, w, h, col, density, r) {
    g.fillStyle = col;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        if ((i + j) % 2 === 0 && r() < density) g.fillRect(x + i, y + j, 1, 1);
      }
    }
  }

  function speckle(g, x, y, w, h, col, count, r) {
    g.fillStyle = col;
    for (let k = 0; k < count; k++) {
      g.fillRect(x + ((r() * w) | 0), y + ((r() * h) | 0), 1, 1);
    }
  }

  function vignette(g, w, h, strength, col) {
    const c = col || '#000000';
    g.save();
    g.globalAlpha = strength;
    g.fillStyle = c;
    g.fillRect(0, 0, w, 1);
    g.fillRect(0, h - 1, w, 1);
    g.fillRect(0, 1, 1, h - 2);
    g.fillRect(w - 1, 1, 1, h - 2);
    g.restore();
  }

  function bevel(g, x, y, w, h, litCol, darkCol) {
    g.fillStyle = litCol;
    g.fillRect(x, y, w, 1);
    g.fillRect(x, y, 1, h);
    g.fillStyle = darkCol;
    g.fillRect(x, y + h - 1, w, 1);
    g.fillRect(x + w - 1, y, 1, h);
  }

  function dropShadow(g, x, y, w, h, alpha) {
    g.save();
    g.globalAlpha = alpha == null ? 0.42 : alpha;
    g.fillStyle = '#000000';
    g.fillRect(x + 1, y + h, w, 1);
    g.fillRect(x + w, y + 1, 1, h);
    g.restore();
  }

  /* 接地影：所有物件统一用它，才有"站在地上"的感觉。
     两圈：内圈实、外圈虚，光源在左上，影子偏右下。 */
  function contact(g, cx, cy, rx, ry, a) {
    const A = a == null ? 0.34 : a;
    g.save();
    g.globalAlpha = A * 0.55;
    ellipse(g, cx + 1, cy + 1, rx + 2, ry + 1, '#000');
    g.globalAlpha = A;
    ellipse(g, cx, cy, rx, ry, '#000');
    g.restore();
  }

  return {
    PAL, rng, hash2, noise2, fbm, canvas, hex2rgb, rgb2hex, shade, mix, warm, cool,
    px, rect, ellipse, disc, blob, dither, speckle, vignette, bevel, dropShadow, contact,
  };
});
