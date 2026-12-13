/* 地形层：值噪声 + 区域偏置。
   每种区域有各自的"地貌配方"，不是同一片噪声换色：
   - coastal：海面在西南，海岸线斜切，沙带 + 盐沼 + 内陆丘陵
   - mountain：山脊沿对角，谷底有溪流，坡上碎石
   - forest：整体林地，河与空地切开林冠
   - mining：山体 + 露天剥离面 + 矿渣堆
   - farm：大片田块（条带纹理）+ 河 + 零星林地
   - manor：缓丘 + 修剪林地 + 河湾 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./seed.js'));
  else root.WGTerrain = factory(root.WGSeed);
})(typeof self === 'undefined' ? globalThis : self, function (Seed) {
  'use strict';

  function valueNoise(seedStr, size) {
    const rng = Seed.rng;
    const r = rng(seedStr + '|noise');
    const g = new Float32Array(size * size);
    for (let i = 0; i < g.length; i++) g[i] = r();
    const at = (x, y) => g[((y % size) + size) % size * size + ((x % size) + size) % size];
    const smooth = t => t * t * (3 - 2 * t);
    return function (x, y) {
      const x0 = Math.floor(x), y0 = Math.floor(y);
      const fx = smooth(x - x0), fy = smooth(y - y0);
      const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
      return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
    };
  }

  function octaves(seedStr, size, oct) {
    const layers = [];
    for (let i = 0; i < (oct || 4); i++) layers.push(valueNoise(seedStr + ':' + i, Math.max(4, size >> i)));
    return function (x, y) {
      let v = 0, amp = 1, tot = 0, f = 1;
      for (let i = 0; i < layers.length; i++) {
        v += layers[i](x * f, y * f) * amp;
        tot += amp; amp *= 0.5; f *= 2;
      }
      return v / tot;
    };
  }

  // 返回 w×h 的字符地形图：W 水 M 沼泽 S 沙 G 草 F 林 R 岩 D 土/田 B 聚落底
  function generate(world, w, h) {
    const n = octaves(world.raw, 64, 4);
    const n2 = octaves(world.raw + '~detail', 64, 3);
    const out = [];
    const region = world.region;
    for (let y = 0; y < h; y++) {
      const row = [];
      for (let x = 0; x < w; x++) {
        const u = x / (w - 1), v = y / (h - 1);
        let e = n(x / w * 4, y / h * 4) * 0.72 + n2(x / w * 9, y / h * 9) * 0.28;

        if (region === 'coastal') {
          // 西南是海：距海岸线越远越高
          const shore = 0.78 - (u * 0.55 + v * 0.62);
          e = e * 0.55 + shore * 0.85;
          if (e < 0.16) row.push('W');
          else if (e < 0.24) row.push('M');
          else if (e < 0.31) row.push('S');
          else if (e < 0.45) row.push('G');
          else if (e < 0.62) row.push('F');
          else row.push('R');
        } else if (region === 'mountain') {
          const ridge = Math.abs(n(x / w * 3 + 4, y / h * 3 + 9) - 0.5) * 2;
          e = 0.6 + (1 - ridge) * 0.42 + (n2(x / w * 8, y / h * 8) - 0.5) * 0.22;
          if (e > 0.92) row.push('R');
          else if (e > 0.74) row.push('F');
          else if (e > 0.5) row.push('G');
          else if (e > 0.36) row.push('D');
          else row.push('W');
        } else if (region === 'forest') {
          e = e * 0.3 + 0.5;
          if (e > 0.52) row.push('F');
          else if (e > 0.42) row.push('fm');
          else row.push('G');
        } else if (region === 'mining') {
          e = e * 0.6 + 0.42;
          if (e > 0.8) row.push('R');
          else if (e > 0.62) row.push('F');
          else if (e > 0.42) row.push('D');
          else row.push('G');
        } else if (region === 'farm') {
          const band = Math.sin((y / h) * 34 + n2(x / w * 6, y / h * 6) * 2.2) > 0 ? 'D' : 'd';
          if (e < 0.22) row.push('W');
          else if (e < 0.3) row.push('G');
          else if (e > 0.72) row.push('F');
          else row.push(band);
        } else { // manor
          e = e * 0.5 + 0.44;
          if (e < 0.2) row.push('W');
          else if (e > 0.7) row.push('F');
          else if (e > 0.55) row.push('G');
          else row.push('G');
        }
      }
      out.push(row);
    }
    return out;
  }

  function isWater(c) { return c === 'W'; }
  function isBlocked(c) { return c === 'W' || c === 'R'; }

  return { generate, isWater, isBlocked, octaves };
});
