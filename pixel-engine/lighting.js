/* 光照与视野：射线投射 + 多边形遮罩。
   要点（用户明确要求，不能只糊一层黑）：
   - 墙挡光；关着的门挡光；开门后光从门洞漏出去
   - 提灯跟随调查员；手电有照射方向
   - 已探索区域保留极暗的记忆影像，当前视野内才清晰
   - 黑暗里不显示未发现的怪物 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root.PX);
  else root.PXLight = factory(root.PX);
})(typeof self === 'undefined' ? globalThis : self, function (PX) {
  'use strict';

  const T = 32;

  // 一次性构建遮光栅格：墙 + 高家具 + 关着的门
  function buildOpaque(map) {
    const n = map.w * map.h;
    const op = new Uint8Array(n);
    for (let i = 0; i < n; i++) if (map.wall[i] === 1) op[i] = 1;
    for (const p of map.props) {
      if (p.flat) continue;
      if (p.vision) op[p.y * map.w + p.x] = 1;
      if (p.door && !(p.state && p.state.open)) op[p.y * map.w + p.x] = 1;
    }
    // 门洞格（wall=2）默认算透光，由门 prop 决定是否封死
    for (let i = 0; i < n; i++) if (map.wall[i] === 2) op[i] = 0;
    for (const p of map.props) {
      if (p.door && !(p.state && p.state.open)) op[p.y * map.w + p.x] = 1;
    }
    return op;
  }

  // 单条射线：返回从原点出发能走多远（格）
  function rayLen(op, w, h, ox, oy, dx, dy, maxD) {
    const step = 0.1;
    let d = 0;
    while (d < maxD) {
      d += step;
      const x = ox + dx * d, y = oy + dy * d;
      const gx = x | 0, gy = y | 0;
      if (gx < 0 || gy < 0 || gx >= w || gy >= h) return d;
      if (op[gy * w + gx] && d > 0.4) return d;
    }
    return maxD;
  }

  /* 可见多边形：以 (ox,oy) 为中心，扇形 [a0,a1]。
     返回格坐标点列，供 canvas 画路径用。 */
  function castPoly(op, w, h, ox, oy, radius, a0, a1, rays) {
    const R = rays || 168;
    const pts = [];
    for (let k = 0; k <= R; k++) {
      const a = a0 + (a1 - a0) * (k / R);
      const dx = Math.cos(a), dy = Math.sin(a);
      const d = rayLen(op, w, h, ox, oy, dx, dy, radius);
      pts.push([ox + dx * d, oy + dy * d]);
    }
    return pts;
  }

  /* 光照遮罩绘制器 */
  function createMask() {
    let cv = null, g = null, w = 0, h = 0;
    return function (ctx, view, lights, map, op, opts) {
      // view: {x,y,w,h,scale} 视口（格坐标 + 像素缩放）
      const pw = view.w, ph = view.h;
      if (!cv) { cv = document.createElement('canvas'); g = cv.getContext('2d'); }
      if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, pw, ph);

      // 1) 底：未探索几乎全黑，探索过的留一点记忆
      const ambient = map.ambient == null ? 0.1 : map.ambient;
      const visited = map.visited;
      const sx = view.x / T, sy = view.y / T;   // 视口左上角（格）
      const cw = Math.ceil(pw / (T * view.scale)) + 1;
      const ch = Math.ceil(ph / (T * view.scale)) + 1;
      for (let j = 0; j < ch; j++) {
        for (let i = 0; i < cw; i++) {
          const gx = Math.floor(sx) + i, gy = Math.floor(sy) + j;
          if (gx < 0 || gy < 0 || gx >= map.w || gy >= map.h) continue;
          const seen = visited && visited[gy * map.w + gx];
          // 亮度基调：已探索区域只压一点点（0.06~0.14），细节必须读得出来；
          // 未探索区域才是"迷雾"（室外 0.82 / 室内 0.96）。
          // 恐怖感交给构图、光源与暗角，不再靠全屏压黑。
          const outdoor = map.outside;
          const tod = map.tod || 'day';
          // 可见区域保留可读性，未探索区域独立遮挡。
          const D = tod === 'night' ? { out: 0.23, in: 0.21 }
            : tod === 'dusk' ? { out: 0.14, in: 0.16 }
              : { out: 0.07, in: 0.13 };
          const seenDark = outdoor ? D.out : D.in;
          const fogDark = outdoor ? 0.94 : 0.985;
          const k = 1;
          g.fillStyle = seen
            ? 'rgba(0,0,0,' + Math.min(0.9, seenDark * k).toFixed(3) + ')'
            : 'rgba(0,0,0,' + Math.min(0.99, fogDark * k).toFixed(3) + ')';
          const px = (gx * T - view.x) * view.scale, py = (gy * T - view.y) * view.scale;
          g.fillRect(px, py, T * view.scale + 1, T * view.scale + 1);
        }
      }

      // 2) 光：在遮罩上挖洞
      g.globalCompositeOperation = 'destination-out';
      for (const L of lights) {
        const cx = (L.x * T + T / 2 - view.x) * view.scale;
        const cy = (L.y * T + T / 2 - view.y) * view.scale;
        const rad = L.r * T * view.scale;
        if (cx + rad < 0 || cy + rad < 0 || cx - rad > pw || cy - rad > ph) continue;

        g.save();
        if (L.nocast) {
          // 天光/月光不被树冠遮挡（头顶是开阔天空），只做距离衰减
          const grd0 = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
          const lv0 = L.level == null ? 0.9 : L.level;
          grd0.addColorStop(0, 'rgba(0,0,0,' + lv0 + ')');
          grd0.addColorStop(0.55, 'rgba(0,0,0,' + (lv0 * 0.85) + ')');
          grd0.addColorStop(0.85, 'rgba(0,0,0,' + (lv0 * 0.45) + ')');
          grd0.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = grd0;
          g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
          g.restore();
          continue;
        }
        if (L.dir != null) {
          // 有向光源（手电）：裁到扇形
          const poly = castPoly(op, map.w, map.h, L.x + 0.5, L.y + 0.5, L.r,
            L.dir - (L.spread || 0.32), L.dir + (L.spread || 0.32), 110);
          g.beginPath();
          g.moveTo(cx, cy);
          for (const [px, py] of poly) g.lineTo((px * T - view.x) * view.scale, (py * T - view.y) * view.scale);
          g.closePath();
          g.clip();
        } else {
          // 点光：裁到可见多边形，保证墙后不漏光
          const poly = castPoly(op, map.w, map.h, L.x + 0.5, L.y + 0.5, L.r, 0, Math.PI * 2, 180);
          g.beginPath();
          for (const [px, py] of poly) g.lineTo((px * T - view.x) * view.scale, (py * T - view.y) * view.scale);
          g.closePath();
          g.clip();
        }
        const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
        const lv = L.level == null ? 0.9 : L.level;
        grd.addColorStop(0, 'rgba(0,0,0,' + lv + ')');
        grd.addColorStop(0.45, 'rgba(0,0,0,' + (lv * 0.82) + ')');
        grd.addColorStop(0.78, 'rgba(0,0,0,' + (lv * 0.36) + ')');
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd;
        g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
        g.restore();
      }
      g.globalCompositeOperation = 'source-over';

      // 3) 暖色光晕（很淡，只做气氛，不遮操作）
      g.globalCompositeOperation = 'lighter';
      for (const L of lights) {
        if (!L.warm) continue;
        const cx = (L.x * T + T / 2 - view.x) * view.scale;
        const cy = (L.y * T + T / 2 - view.y) * view.scale;
        const rad = L.r * T * view.scale * 0.85;
        const grd = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
        grd.addColorStop(0, 'rgba(74,52,20,0.13)');
        grd.addColorStop(0.5, 'rgba(52,36,14,0.05)');
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd;
        g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      }
      g.globalCompositeOperation = 'source-over';

      ctx.drawImage(cv, 0, 0);
    };
  }

  function markVisited(map, px, py, radius) {
    if (!map.visited) map.visited = new Uint8Array(map.w * map.h);
    const r = radius || 6;
    for (let y = Math.floor(py - r); y <= py + r; y++) {
      for (let x = Math.floor(px - r); x <= px + r; x++) {
        if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
        const d = Math.hypot(x - px, y - py);
        if (d <= r) map.visited[y * map.w + x] = 1;
      }
    }
  }

  return { buildOpaque, castPoly, createMask, markVisited };
});
