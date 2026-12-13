/* 世界种子：一个字符串决定整个世界的可复现随机序列。
   同 seed 同结果；换 seed 结构不同。
   世界种子格式：<era>-<region>-<number>，例如 1926-coastal-837291 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WGSeed = factory();
})(typeof self === 'undefined' ? globalThis : self, function () {
  'use strict';

  const REGIONS = ['coastal', 'mountain', 'forest', 'mining', 'farm', 'manor'];
  const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  const ECONOMY = ['booming', 'steady', 'declining', 'abandoned'];

  function hash(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }

  function rng(seedStr) {
    let a = hash(String(seedStr));
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 从随机源派生独立子流，避免"多用一次随机"导致全盘错位
  function stream(seedStr, name) { return rng(seedStr + '|' + name); }

  function parse(text) {
    const raw = String(text || '').trim() || randomSeed();
    const parts = raw.split('-');
    const era = /^\d{4}$/.test(parts[0]) ? +parts[0] : 1926;
    const region = REGIONS.includes(parts[1]) ? parts[1] : 'coastal';
    const r = rng(raw);
    const season = SEASONS[Math.floor(r() * SEASONS.length)];
    const economy = ECONOMY[Math.floor(r() * ECONOMY.length)];
    return {
      raw, era, region, season, economy,
      population: 80 + Math.floor(r() * 12) * 40,
      industry: region,
      mythos: r(),
    };
  }

  function randomSeed(region) {
    const y = 1920 + Math.floor(Math.random() * 10);
    const rg = region || REGIONS[Math.floor(Math.random() * REGIONS.length)];
    return y + '-' + rg + '-' + (100000 + Math.floor(Math.random() * 899999));
  }

  return { hash, rng, stream, parse, randomSeed, REGIONS, SEASONS, ECONOMY };
});
