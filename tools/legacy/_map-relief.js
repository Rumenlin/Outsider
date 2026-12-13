// 给平面图追加一层光影（阴森 + 立体感）：墙体投影与厚度、墙脚暗角、房间光池、暗角、颗粒。
// 只改 SVG 的绘制层，不动房间 / 可行走格 / 出入口等数据，可重复运行。
// 用法：node _map-relief.js  → 重写 assets/maps/*.svg 末尾的 <g id="ew-relief"> 层。
const fs = require('fs'), path = require('path');
const maps = JSON.parse(fs.readFileSync(path.join(require('node:path').resolve(__dirname,'..','..'), 'assets/maps/extra-maps.json'), 'utf8'));
const bySrc = new Map(maps.map(m => ['assets/maps/' + m.id + '.svg', m]));
const MARK = '<g id="ew-relief"';

function frame(svg) {
  const vb = (svg.match(/viewBox="([^"]+)"/) || [])[1];
  const [x, y, w, h] = (vb || '0 0 1000 1000').split(/[\s,]+/).map(Number);
  if (![x, y, w, h].every(Number.isFinite) || !w) return '';
  return x === 0 && y === 0 && w === 1000 && h === 1000 ? '' : `translate(${x} ${y}) scale(${w / 1000})`;
}

const defs = `<defs>
<radialGradient id="ewVig" cx="50%" cy="44%" r="74%"><stop offset="50%" stop-color="#000" stop-opacity="0"/><stop offset="82%" stop-color="#000" stop-opacity=".44"/><stop offset="100%" stop-color="#000" stop-opacity=".84"/></radialGradient>
<radialGradient id="ewPool" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#e2ece2" stop-opacity=".26"/><stop offset="52%" stop-color="#aebfb2" stop-opacity=".09"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="ewAoH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
<linearGradient id="ewAoV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
<filter id="ewShadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.1"/></filter>
<filter id="ewGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
</defs>`;

// 墙边 → 线段 + 内部方向（+1 / -1 / 0 表示两侧都是室内或都是墙）
function edges(m) {
  const walk = new Set(m.walkable || []), out = [];
  for (const e of m.wallEdges || []) {
    const p = e.split(':'), hor = p[0] === 'h';
    const y = hor ? +p[1] : +p[2], x = hor ? +p[2] : +p[1];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const x0 = x * 50, y0 = y * 50, x1 = hor ? x0 + 50 : x0, y1 = hor ? y0 : y0 + 50;
    let inward = 0;
    if (hor) {
      const up = walk.has(x + ',' + (y - 1)), down = walk.has(x + ',' + y);
      inward = down && !up ? 1 : up && !down ? -1 : 0;
    } else {
      const left = walk.has((x - 1) + ',' + y), right = walk.has(x + ',' + y);
      inward = right && !left ? 1 : left && !right ? -1 : 0;
    }
    out.push({ hor, x0, y0, x1, y1, inward });
  }
  return out;
}

function relief(m, transform) {
  const pools = (m.rooms || []).map(r => {
    const cx = (r.x + r.w / 2) * 50, cy = (r.y + r.h / 2) * 50;
    const rx = Math.max(40, r.w * 32), ry = Math.max(32, r.h * 28);
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#ewPool)"/>`;
  }).join('');
  const list = edges(m);
  const stroke = (dx, dy, attrs) => '<path d="' + list.map(e => `M${e.x0 + dx} ${e.y0 + dy}L${e.x1 + dx} ${e.y1 + dy}`).join('') + `" fill="none" stroke-linecap="square" ${attrs}/>`;
  const ao = list.filter(e => e.inward).map(e => {
    if (e.hor) {
      const y = e.inward > 0 ? e.y0 : e.y0 - 13;
      return `<rect x="${e.x0}" y="${y}" width="50" height="13" fill="url(#ewAoH)"${e.inward > 0 ? '' : ' transform="rotate(180 ' + (e.x0 + 25) + ' ' + (y + 6.5) + ')"'}/>`;
    }
    const x = e.inward > 0 ? e.x0 : e.x0 - 13;
    return `<rect x="${x}" y="${e.y0}" width="13" height="50" fill="url(#ewAoV)"${e.inward > 0 ? '' : ' transform="rotate(180 ' + (x + 6.5) + ' ' + (e.y0 + 25) + ')"'}/>`;
  }).join('');
  return `${defs}<g id="ew-relief"${transform ? ` transform="${transform}"` : ''}>`
    + `<g style="mix-blend-mode:screen" opacity=".9">${pools}</g>`
    + `<g filter="url(#ewShadow)" opacity=".95">${stroke(3, 4, 'stroke="#000" stroke-width="11"')}</g>`
    + stroke(0, 0, 'stroke="#0b1416" stroke-width="7.5"')
    + stroke(0, 0, 'stroke="#31454a" stroke-width="4.4"')
    + stroke(-1, -1.6, 'stroke="#cfe3dd" stroke-width="1.2" opacity=".24"')
    + `<g opacity=".92">${ao}</g>`
    + `<rect width="1000" height="1000" fill="#08100f" opacity=".16"/>`
    + `<rect width="1000" height="1000" fill="url(#ewVig)"/>`
    + `<rect width="1000" height="1000" filter="url(#ewGrain)" opacity=".07" style="mix-blend-mode:overlay"/>`
    + `</g>`;
}

let changed = 0;
for (const f of fs.readdirSync(path.join(require('node:path').resolve(__dirname,'..','..'), 'assets/maps'))) {
  if (!f.endsWith('.svg')) continue;
  const abs = path.join(require('node:path').resolve(__dirname,'..','..'), 'assets/maps', f);
  let svg = fs.readFileSync(abs, 'utf8');
  if (!svg.includes('</svg>')) continue;
  const cut = svg.indexOf(MARK);
  if (cut >= 0) svg = svg.slice(0, cut) + '</svg>';
  const m = bySrc.get('assets/maps/' + f), t = frame(svg);
  const layer = m
    ? relief(m, t)
    : `${defs}<g id="ew-relief"${t ? ` transform="${t}"` : ''}><rect width="1000" height="1000" fill="#08100f" opacity=".12"/><rect width="1000" height="1000" fill="url(#ewVig)" opacity=".9"/><rect width="1000" height="1000" filter="url(#ewGrain)" opacity=".06" style="mix-blend-mode:overlay"/></g>`;
  fs.writeFileSync(abs, svg.replace('</svg>', layer + '</svg>'));
  changed++;
}
console.log('relief applied to', changed, 'svg files');
