// 生成内置地图（SVG）
// 冷光俯视平面图：单层墙线、门扇与简洁家具。
const fs = require('fs');
const path = require('path');

// 房名不直接印在地图上：玩家该靠描述去认房间。
// 想印出来调成 true 再跑一次即可（位置已按"印在上、名在下"排好）。
const SHOW_ROOM_NAMES = true;

// COC：1920 年代调查卷宗 —— 旧打字纸、黑墨手绘、红铅笔圈注、胶带与咖啡渍
// DND：冒险者的羊皮手绘图 —— 焦边兽皮纸、棕墨、金线与铁胆墨
const THEMES = {
  coc: {table:'#101c20',tableB:'#091216',paperA:'#d1e7e6',paperB:'#24383b',paperC:'#182a2e',wash:'#547577',ink:'#b6cccc',wall:'#c7e2e3',soft:'#a0babb',faint:'#6e8f91',hair:'#49696c',seal:'#293f43',sealInk:'#cadfdb',label:'#d2e5df',sub:'#7fa1a1',rule:'#51777a',accent:'#cf7784',warm:'#779895'},
  dnd: {table:'#0c191e',tableB:'#071014',paperA:'#ccdee3',paperB:'#24343c',paperC:'#192831',wash:'#4f687c',ink:'#bacbd4',wall:'#b9dce5',soft:'#9bb2bf',faint:'#748f9f',hair:'#435d6c',seal:'#263f4b',sealInk:'#d4e4df',label:'#d0e2e5',sub:'#7f9aa9',rule:'#4f7184',accent:'#ce8d74',warm:'#ac9a6b'}
};

const rng = seed => { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
const N = n => Math.round(n * 10) / 10;

/* ---------------- 图元库 ---------------- */
function makeKit(T) {
  const wall = (x1, y1, x2, y2, o) => {
    const w = 4;
    const h = Math.abs(y2 - y1) < Math.abs(x2 - x1);
    let s = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${T.wall}" stroke-width="${w}" stroke-linecap="butt"/>`;
    return s;
  };
  // 门：只画「门扇实线 + 一段淡的开启弧」，墙上的缺口本身就是门洞，不再铺第二根虚线
  const doorH = (x1, x2, y, dir) => {
    const w = Math.abs(x2 - x1), s = dir >= 0 ? 1 : -1;
    return `<path d="M${x1} ${y} L${x1} ${N(y + s * w)}" stroke="${T.ink}" stroke-width="2"/>
      <path d="M${x1} ${N(y + s * w)} A${w} ${w} 0 0 ${s > 0 ? 1 : 0} ${x2} ${y}" fill="none" stroke="${T.faint}" stroke-width=".9" opacity=".5" stroke-dasharray="3 4"/>`;
  };
  const doorV = (x, y1, y2, dir) => {
    const w = Math.abs(y2 - y1), s = dir >= 0 ? 1 : -1;
    return `<path d="M${x} ${y1} L${N(x + s * w)} ${y1}" stroke="${T.ink}" stroke-width="2"/>
      <path d="M${N(x + s * w)} ${y1} A${w} ${w} 0 0 ${s > 0 ? 0 : 1} ${x} ${y2}" fill="none" stroke="${T.faint}" stroke-width=".9" opacity=".5" stroke-dasharray="3 4"/>`;
  };
  // 窗户在墙线上只用一条暗线标示，不叠加多根平行线。
  const winH = (x1,x2,y) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${T.faint}" stroke-width="4"/>`;
  const winV = (x,y1,y2) => `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="${T.faint}" stroke-width="4"/>`;
  const seal = (x,y,n,name,o) => `<text x="${x}" y="${y+12}" text-anchor="middle" fill="${T.label}" font-family="Microsoft YaHei, sans-serif" font-size="24" letter-spacing="2">${name || n}</text>`;

  const stairs=(x,y,w,h,opt)=>{
    const inset=8,n=5;
    return `<rect x="${x+inset}" y="${y+inset}" width="${w-inset*2}" height="${h-inset*2}" rx="2" fill="${T.ink}" fill-opacity=".05" stroke="${T.faint}" stroke-width="1"/>`+Array.from({length:n-1},(_,i)=>`<path d="M${x+inset} ${N(y+inset+(i+1)*(h-inset*2)/n)}h${w-inset*2}" stroke="${T.faint}" stroke-width="1" opacity=".5"/>`).join('');
  };
  const rect = (x, y, w, h, o) => {
    const p = o || {};
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${p.rx == null ? 2 : p.rx}"
      fill="${p.fill || 'none'}" stroke="${p.stroke || T.soft}" stroke-width="${p.sw == null ? 1.6 : p.sw}" opacity="${p.op == null ? 1 : p.op}"/>`;
  };
  const crate=(x,y,w,h)=>rect(x,y,w,h,{fill:T.ink,op:.28,sw:1});
  const shelf=(x,y,w,h)=>rect(x,y,w,h,{fill:T.ink,op:.28,sw:1});
  const bed=(x,y,w,h)=>`${rect(x,y,w,h,{rx:3,fill:T.ink,op:.28,sw:1})}<rect x="${x+6}" y="${y+6}" width="${w-12}" height="${N(h*.18)}" rx="2" fill="${T.soft}" opacity=".35"/>`;
  const chair = (x, y, s) => {
    const d = s || 13;
    return `<rect x="${x}" y="${y}" width="${d}" height="${d}" rx="2" fill="none" stroke="${T.soft}" stroke-width="1.2"/>
      <line x1="${x + 2}" y1="${y + 2}" x2="${x + d - 2}" y2="${y + 2}" stroke="${T.faint}" stroke-width="2" opacity=".7"/>`;
  };
  const table = (x, y, w, h, chairs) => {
    const out = [rect(x, y, w, h, { rx: 3, stroke: T.soft, sw: 1.8, fill: T.warm, op: .18 })];
    const d = 13;
    (chairs || []).forEach(side => {
      if (side.indexOf('t') >= 0) [.3, .7].forEach(f => out.push(chair(N(x + w * f - d / 2), N(y - d - 4), d)));
      if (side.indexOf('b') >= 0) [.3, .7].forEach(f => out.push(chair(N(x + w * f - d / 2), N(y + h + 4), d)));
      if (side.indexOf('l') >= 0) [.38, .68].forEach(f => out.push(chair(N(x - d - 4), N(y + h * f - d / 2), d)));
      if (side.indexOf('r') >= 0) [.38, .68].forEach(f => out.push(chair(N(x + w + 4), N(y + h * f - d / 2), d)));
    });
    return out.join('');
  };
  const sofa=(x,y,w,h)=>`${rect(x,y,w,h,{rx:4,fill:T.ink,op:.28,sw:1})}<rect x="${x+5}" y="${y+5}" width="${w-10}" height="${N(h*.2)}" rx="2" fill="${T.soft}" opacity=".3"/>`;
  const stove = (x, y, s) => {
    const out = [rect(x, y, s, s, { rx: 3, stroke: T.soft, sw: 1.7, fill: T.ink, op: .09 })];
    const r = s * 0.19;
    [[.28, .28], [.72, .28], [.28, .72], [.72, .72]].forEach(p =>
      out.push(`<circle cx="${N(x + s * p[0])}" cy="${N(y + s * p[1])}" r="${N(r)}" fill="none" stroke="${T.faint}" stroke-width="1.1"/>`));
    out.push(`<line x1="${N(x + s * .5)}" y1="${N(y + s * .1)}" x2="${N(x + s * .5)}" y2="${N(y - s * .42)}" stroke="${T.soft}" stroke-width="2.4"/>`);
    return out.join('');
  };
  const tub = (x, y, w, h) => `
    ${rect(x, y, w, h, { rx: N(Math.min(w, h) / 2.4), stroke: T.soft, sw: 1.9, fill: T.ink, op: .06 })}
    ${rect(x + 7, y + 9, w - 14, h - 18, { rx: N(Math.min(w, h) / 2.8), stroke: T.faint, sw: 1.1 })}
    <circle cx="${N(x + w / 2)}" cy="${N(y + h - 14)}" r="2.4" fill="none" stroke="${T.faint}" stroke-width="1"/>`;
  const counter = (x, y, w, h, sink) => {
    const out = [rect(x, y, w, h, { rx: 1, stroke: T.soft, sw: 1.6, fill: T.ink, op: .06 })];
    if (sink) out.push(`<rect x="${N(x + w * .26)}" y="${N(y + h * .22)}" width="${N(w * .48)}" height="${N(h * .5)}" rx="3" fill="none" stroke="${T.faint}" stroke-width="1.2"/>
      <circle cx="${N(x + w * .5)}" cy="${N(y + h * .84)}" r="3" fill="none" stroke="${T.faint}" stroke-width="1"/>`);
    return out.join('');
  };
  const rug=()=>'';
  const fireplace = (x, y, w, h) => `
    ${rect(x, y, w, h, { rx: 2, stroke: T.wall, sw: 9, fill: 'none', op: .95 })}
    ${rect(x + 11, y + 11, w - 22, h - 22, { rx: 2, stroke: T.soft, sw: 1.3, fill: T.ink, op: .14 })}
    <path d="M${x + 15} ${y + 18} q${N(w / 2 - 15)} -9 ${N(w - 30)} 0" fill="none" stroke="${T.faint}" stroke-width="1" opacity=".65"/>
    <path d="M${N(x + w / 2 - 9)} ${N(y + h - 20)} q9 -16 0 -26 q-9 10 0 26 z" fill="${T.accent}" opacity=".28"/>
    <path d="M${N(x + w / 2)} ${N(y + h - 20)} q7 -12 0 -20 q-7 8 0 20 z" fill="${T.warm}" opacity=".45"/>`;
  const barrel = (x, y, r) => `
    <circle cx="${x}" cy="${y}" r="${r}" fill="${T.ink}" opacity=".09" stroke="${T.soft}" stroke-width="1.6"/>
    <circle cx="${x}" cy="${y}" r="${N(r * .78)}" fill="none" stroke="${T.faint}" stroke-width="1"/>
    <circle cx="${x}" cy="${y}" r="${N(r * .5)}" fill="none" stroke="${T.faint}" stroke-width=".9" stroke-dasharray="3 3" opacity=".6"/>`;
  const cobweb=()=>'';
  const boards=()=>'';
  const torch = (x, y) => `
    <circle cx="${x}" cy="${y}" r="56" fill="url(#glow)"/>
    <path d="M${x - 4} ${y + 16} L${x + 4} ${y + 16} L${x + 3} ${y + 2} L${x - 3} ${y + 2} Z" fill="${T.soft}" stroke="${T.wall}" stroke-width="1"/>
    <path d="M${x} ${y - 12} q7 7 3 14 q-4 4 -7 0 q-5 -6 4 -14" fill="${T.warm}" opacity=".9"/>`;
  const flagstones=()=>'';
  return { wall, doorH, doorV, winH, winV, seal, stairs, rect, crate, shelf, bed, chair, table, sofa, stove, tub, counter, rug, fireplace, barrel, cobweb, boards, torch, flagstones };
}

/* ---------------- 纸张与图框 ---------------- */
// 手撕 / 毛边纸轮廓
function tornPath(x, y, w, h, amp, seed) {
  const r = rng(seed), pts = [], seg = 30;
  const j = (v, d) => N(v + (r() - .45) * amp * d);
  for (let px = x; px <= x + w; px += seg) pts.push([j(px, 1), j(y, 1)]);
  for (let py = y; py <= y + h; py += seg) pts.push([j(x + w, 1), j(py, 1)]);
  for (let px = x + w; px >= x; px -= seg) pts.push([j(px, 1), j(y + h, 1)]);
  for (let py = y + h; py >= y; py -= seg) pts.push([j(x, 1), j(py, 1)]);
  return 'M' + pts.map(p => p[0] + ' ' + p[1]).join(' L') + ' Z';
}

// 卷宗标题条：打字机字条 + 双线
function caption(T, kind, m, W) {
  const o = [], cx = W / 2, L = 66, Rr = W - 66;
  if (kind === 'dossier') {
    o.push(`<rect x="${cx - 260}" y="872" width="520" height="50" fill="#fdf7e6" opacity=".55" stroke="${T.rule}" stroke-width=".7"/>`);
    o.push(`<text x="${cx}" y="896" text-anchor="middle" font-size="22" letter-spacing="3"
      font-family="'Courier New',monospace" fill="${T.label}">${m.title}</text>`);
    o.push(`<text x="${cx}" y="914" text-anchor="middle" font-size="9" letter-spacing="2.2"
      font-family="'Courier New',monospace" fill="${T.sub}">${m.sub}</text>`);
    o.push(`<text x="${L}" y="898" font-size="9" letter-spacing="2" font-family="'Courier New',monospace" fill="${T.sub}" opacity=".85">${m.plate || ''}</text>`);
    o.push(`<text x="${Rr}" y="898" text-anchor="end" font-size="9" letter-spacing="2" font-family="'Courier New',monospace" fill="${T.sub}" opacity=".85">${m.scale || ''}</text>`);
    o.push(`<line x1="${L}" y1="905" x2="${L + 110}" y2="905" stroke="${T.rule}" stroke-width=".7" opacity=".5"/>`);
    o.push(`<line x1="${Rr - 110}" y1="905" x2="${Rr}" y2="905" stroke="${T.rule}" stroke-width=".7" opacity=".5"/>`);
    // 红色蜡笔手写批注
    o.push(`<text x="${Rr}" y="852" text-anchor="end" font-size="14" font-family="'Segoe Script','Bradley Hand',cursive" fill="${T.accent}" opacity=".62" transform="rotate(-3 ${Rr} 852)">${m.note || ''}</text>`);
  } else {
    o.push(`<path d="M${cx - 160} 886 h120 M${cx + 40} 886 h120" stroke="${T.rule}" stroke-width="1.2" opacity=".75"/>`);
    o.push(`<path d="M${cx} 878 l7 8 l-7 8 l-7 -8 z" fill="${T.rule}" opacity=".8"/>`);
    o.push(`<text x="${cx}" y="908" text-anchor="middle" font-size="26" letter-spacing="8"
      font-family="Georgia,'Noto Serif SC',serif" fill="${T.label}">${m.title}</text>`);
    o.push(`<text x="${cx}" y="936" text-anchor="middle" font-size="10" letter-spacing="3.6"
      font-family="Georgia,'Noto Serif SC',serif" fill="${T.sub}">${m.sub}</text>`);
    o.push(`<path d="M${cx - 320} 912 h30 M${cx + 290} 912 h30" stroke="${T.rule}" stroke-width=".9" opacity=".6"/>`);
    o.push(`<text x="${L + 4}" y="908" font-size="9.5" letter-spacing="2.4" font-family="Georgia,serif" fill="${T.sub}" opacity=".8">${m.plate || ''}</text>`);
    o.push(`<text x="${Rr + 4}" y="908" text-anchor="end" font-size="9.5" letter-spacing="2.4" font-family="Georgia,serif" fill="${T.sub}" opacity=".8">${m.scale || ''}</text>`);
  }
  return o.join('');
}


function compass(T, x, y, r) {
  const o = [];
  o.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${T.rule}" stroke-width="1" opacity=".6"/>`);
  o.push(`<circle cx="${x}" cy="${y}" r="${N(r * .66)}" fill="none" stroke="${T.rule}" stroke-width=".7" opacity=".4"/>`);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, len = i % 2 ? r * .62 : r * .9;
    o.push(`<line x1="${N(x + Math.sin(a) * 3)}" y1="${N(y - Math.cos(a) * 3)}" x2="${N(x + Math.sin(a) * len)}" y2="${N(y - Math.cos(a) * len)}" stroke="${T.soft}" stroke-width="${i % 2 ? .9 : 1.4}" opacity=".8"/>`);
  }
  o.push(`<path d="M${x} ${N(y - r * .82)} L${N(x + r * .2)} ${y} L${x} ${N(y + r * .2)} L${N(x - r * .2)} ${y} Z" fill="${T.ink}" opacity=".75"/>`);
  o.push(`<text x="${x}" y="${N(y - r - 7)}" text-anchor="middle" font-size="11" letter-spacing="2" font-family="Georgia,serif" fill="${T.sub}">N</text>`);
  return o.join('');
}

function scaleBar(T, x, y, w) {
  const seg = w / 4, o = [];
  for (let i = 0; i < 4; i++) o.push(`<rect x="${N(x + i * seg)}" y="${y}" width="${N(seg)}" height="6" fill="${i % 2 ? 'none' : T.ink}" stroke="${T.ink}" stroke-width="1" opacity="${i % 2 ? .6 : .75}"/>`);
  o.push(`<text x="${x}" y="${y - 6}" font-size="9" font-family="Georgia,serif" fill="${T.sub}">0</text>`);
  o.push(`<text x="${N(x + w)}" y="${y - 6}" text-anchor="end" font-size="9" font-family="Georgia,serif" fill="${T.sub}">15 FT</text>`);
  return o.join('');
}

function sheet(T, kind, body, meta) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="110 180 780 780">
  <defs><radialGradient id="floor"><stop stop-color="${T.paperB}"/><stop offset="1" stop-color="${T.paperC}"/></radialGradient><radialGradient id="glow"><stop stop-color="${T.warm}" stop-opacity=".25"/><stop offset="1" stop-color="${T.warm}" stop-opacity="0"/></radialGradient><filter id="wallGlow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2"/></filter><pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0H4" stroke="#a6d5d5" stroke-opacity=".018"/></pattern></defs>
  <rect width="1000" height="1000" fill="url(#floor)"/>
  <g>${body}</g>
  <rect width="1000" height="1000" fill="url(#scan)" pointer-events="none"/>
  <text x="500" y="904" text-anchor="middle" fill="${T.label}" font-family="Microsoft YaHei,sans-serif" font-size="24" letter-spacing="5">${meta.title}</text><text x="500" y="932" text-anchor="middle" fill="${T.sub}" font-size="12" letter-spacing="3">${meta.sub}</text></svg>`;
}

/* ---------------- 科尔比特宅 · 一层 ---------------- */
function corbittGround(T) {
  const K = makeKit(T), p = [];
  const x0 = 150, x1 = 850, y0 = 250, y1 = 750, yM = 500;

  p.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${T.ink}" opacity=".03"/>`);
  p.push(K.boards(x0, y0, 340, 250, 24, false));
  p.push(K.boards(x1 - 150, yM, 150, 250, 22, true));
  p.push(K.boards(400, yM, 220, 250, 26, false));

  // 外墙（留出门窗洞口）
  p.push(K.wall(x0, y0, 430, y0, { w: 10 }), K.wall(490, y0, 600, y0, { w: 10 }), K.wall(660, y0, x1, y0, { w: 10 }));
  p.push(K.wall(x1, y0, x1, 640, { w: 10 }), K.wall(x1, 710, x1, y1, { w: 10 }));
  p.push(K.wall(x1, y1, 690, y1, { w: 10 }), K.wall(620, y1, 360, y1, { w: 10 }), K.wall(300, y1, 160, y1, { w: 10 }));
  p.push(K.wall(x0, y1, x0, 620, { w: 10 }), K.wall(x0, 550, x0, y0, { w: 10 }));

  // 内墙
  p.push(K.wall(x0, yM, 450, yM), K.wall(510, yM, 700, yM));
  p.push(K.wall(350, y0, 350, 380), K.wall(350, 440, 350, yM));
  p.push(K.wall(550, y0, 550, 380), K.wall(550, 440, 550, yM));
  p.push(K.wall(700, y0, 700, 380), K.wall(700, 440, 700, yM));
  p.push(K.wall(400, yM, 400, 590), K.wall(400, 650, 400, y1));
  p.push(K.wall(620, yM, 620, 590), K.wall(620, 650, 620, y1));

  // 门窗
  p.push(K.doorH(300, 360, y1, -1), K.doorH(600, 660, y0, 1));
  p.push(K.doorV(350, 380, 440, 1), K.doorV(550, 380, 440, 1), K.doorV(700, 380, 440, -1));
  p.push(K.doorH(450, 510, yM, -1), K.doorV(400, 590, 650, 1), K.doorV(620, 590, 650, 1));
  p.push(K.winH(430, 490, y0), K.winH(160, 230, y1), K.winH(700, 780, y1));
  p.push(K.winV(x0, 550, 620), K.winV(x1, 640, 710));

  // 1 储藏室
  p.push(K.shelf(166, 272, 34, 150));
  p.push(K.crate(224, 300, 46, 38), K.crate(216, 396, 54, 44));
  p.push(K.seal(290, 430, 1, '储藏室'));

  // 2 小储藏室（煤与柴）
  p.push(K.crate(374, 288, 56, 42), K.crate(442, 288, 42, 52));
  p.push(`<rect x="482" y="398" width="52" height="44" rx="2" fill="${T.ink}" opacity=".13" stroke="${T.soft}" stroke-width="1.4"/>`);
  p.push([0, 1, 2, 3].map(i => `<circle cx="${493 + (i % 2) * 24}" cy="${409 + Math.floor(i / 2) * 20}" r="5.5" fill="${T.wall}" opacity=".5"/>`).join(''));
  p.push(K.seal(440, 430, 2, '小储藏室'));

  // 3 泥泞门厅
  p.push(K.rect(604, 260, 54, 30, { rx: 2, stroke: T.soft, sw: 1.3, fill: T.wash, op: .2 }));
  p.push(`<path d="M612 272 h38 M612 280 h38" stroke="${T.faint}" stroke-width=".8" opacity=".55"/>`);
  p.push(K.seal(592, 456, 3, '泥泞门厅'));

  // 4 起居室
  p.push(K.rug(202, 552, 168, 100));
  p.push(K.sofa(212, 560, 144, 54));
  p.push(K.chair(246, 632, 20));
  p.push(K.fireplace(x0 + 4, 656, 58, 80));
  p.push(K.rect(330, 560, 34, 26, { rx: 3, stroke: T.soft, sw: 1.5 }));
  p.push(`<circle cx="347" cy="573" r="7" fill="none" stroke="${T.faint}" stroke-width="1"/>`);
  p.push(`<path d="M339 565 l16 16 M355 565 l-16 16" stroke="${T.faint}" stroke-width=".8" opacity=".55"/>`);
  p.push(K.seal(330, 700, 4, '起居室'));

  // 5 餐厅
  p.push(K.table(436, 566, 130, 74, ['t', 'b', 'l', 'r']));
  p.push(K.rect(410, 704, 100, 26, { rx: 1, stroke: T.soft, sw: 1.4, fill: T.ink, op: .06 }));
  p.push(K.seal(560, 690, 5, '餐厅'));

  // 6 厨房
  p.push(K.counter(806, 520, 44, 200, true));
  p.push(K.stove(700, 520, 46));
  p.push(K.rect(636, 620, 58, 44, { rx: 2, stroke: T.soft, sw: 1.5, fill: T.ink, op: .06 }));
  p.push(K.crate(628, 712, 50, 34));
  p.push(K.seal(740, 660, 6, '厨房'));

  // 楼梯
  p.push(K.stairs(700, y0, 150, yM - y0));
  p.push(`<text x="775" y="${yM - 14}" text-anchor="middle" font-size="10" letter-spacing="2.4" font-family="Georgia,serif" fill="${T.sub}">UP</text>`);
  p.push(`<text x="628" y="234" text-anchor="middle" font-size="10.5" font-family="'Noto Serif SC',serif" fill="${T.sub}">侧门 · 三道门闩</text>`);
  p.push(`<text x="330" y="776" text-anchor="middle" font-size="10.5" font-family="'Noto Serif SC',serif" fill="${T.sub}">正门</text>`);

  return sheet(T, 'dossier', p.join('\n'), {
    title: '科尔比特宅 · 一层', sub: 'GROUND FLOOR · ROOMS 1–6', plate: 'CASE FILE 01-A', scale: 'SCALE 1:100', note: '侧门被闩死了'
  });
}

/* ---------------- 科尔比特宅 · 二层 ---------------- */
function corbittUpper(T) {
  const K = makeKit(T), p = [];
  const x0 = 150, x1 = 850, y0 = 250, yM = 556, y1 = 750;

  p.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${T.ink}" opacity=".03"/>`);
  p.push(K.boards(370, y0, 220, 306, 22, true));
  p.push(K.boards(590, y0, 170, 306, 20, true));
  p.push(K.boards(x0, yM, 550, 194, 24, false));

  p.push(K.wall(x0, y0, x1, y0, { w: 10 }), K.wall(x1, y0, x1, y1, { w: 10 }));
  p.push(K.wall(x1, y1, x0, y1, { w: 10 }), K.wall(x0, y1, x0, y0, { w: 10 }));

  // 走廊隔墙 + 三扇房门（门都开向走廊）
  p.push(K.wall(x0, yM, 300, yM), K.wall(360, yM, 470, yM), K.wall(530, yM, 620, yM), K.wall(680, yM, 700, yM));
  p.push(K.wall(370, y0, 370, yM), K.wall(590, y0, 590, yM));
  p.push(K.wall(760, y0, 760, 470), K.wall(760, 530, 760, yM));
  p.push(K.doorH(300, 360, yM, -1), K.doorH(470, 530, yM, -1), K.doorH(620, 680, yM, -1));
  p.push(K.doorV(760, 470, 530, -1));

  p.push(K.winH(230, 300, y0), K.winH(620, 690, y0), K.winH(180, 250, y1), K.winV(x0, 590, 660));
  p.push(K.winH(770, 830, y1));

  p.push(K.stairs(700, yM, 150, y1 - yM));

  // 1 主卧
  p.push(K.bed(196, 300, 104, 124, { double: true }));
  p.push(K.shelf(320, 330, 30, 106));
  p.push(`<circle cx="262" cy="450" r="10" fill="none" stroke="${T.soft}" stroke-width="1.3"/>`);
  p.push(K.seal(270, 500, 1, '主卧'));

  // 2 儿童房
  p.push(K.bed(398, 296, 66, 104), K.bed(486, 296, 66, 104));
  p.push(K.rug(406, 408, 132, 44));
  p.push(K.chair(556, 470, 16));
  p.push(K.seal(480, 510, 2, '儿童房'));

  // 3 备用卧室
  p.push(K.bed(606, 296, 72, 112));
  p.push(K.crate(720, 300, 30, 62));
  p.push(K.seal(675, 475, 3, '备用卧室'));

  // 4 浴室
  p.push(K.tub(776, 336, 62, 100));
  p.push(K.counter(776, 440, 62, 26));
  p.push(K.seal(805, 515, 4, '浴室'));

  // 走廊
  p.push(K.rug(202, 618, 286, 48));
  p.push(K.crate(556, 648, 56, 34));
  p.push(`<circle cx="662" cy="620" r="12" fill="none" stroke="${T.soft}" stroke-width="1.4"/>
    <path d="M654 612 q8 -13 16 0" fill="none" stroke="${T.faint}" stroke-width="1.2"/>`);
  p.push(`<text x="300" y="592" text-anchor="middle" font-size="10.5" letter-spacing="1"
    font-family="'Noto Serif SC',serif" fill="${T.sub}">走廊 · 深夜楼上会有脚步声</text>`);
  p.push(`<text x="775" y="${y1 - 12}" text-anchor="middle" font-size="10" letter-spacing="2.4" font-family="Georgia,serif" fill="${T.sub}">DOWN</text>`);

  return sheet(T, 'dossier', p.join('\n'), {
    title: '科尔比特宅 · 二层', sub: 'UPPER FLOOR · ROOMS 1–4', plate: 'CASE FILE 01-B', scale: 'SCALE 1:100', note: '别再独自上楼'
  });
}

/* ---------------- 科尔比特宅 · 地下室 ---------------- */
function corbittBasement(T) {
  const K = makeKit(T), p = [];
  const x0 = 150, x1 = 850, y0 = 250, y1 = 750;

  p.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="${T.wash}" opacity=".06"/>`);
  p.push(K.wall(x0, y0, 480, y0, { w: 10 }), K.wall(540, y0, x1, y0, { w: 10 }));
  p.push(K.wall(x1, y0, x1, y1, { w: 10 }), K.wall(x1, y1, x0, y1, { w: 10 }), K.wall(x0, y1, x0, y0, { w: 10 }));
  p.push(K.wall(480, y0, 480, 600), K.wall(480, 660, 480, y1));
  p.push(K.wall(540, y0, 540, 600), K.wall(540, 660, 540, y1));
  p.push(K.wall(540, 380, 600, 380), K.wall(660, 380, x1, 380));
  p.push(K.doorV(480, 600, 660, -1), K.doorV(540, 600, 660, 1), K.doorH(600, 660, 380, 1));
  p.push(K.wall(700, 620, 700, y1));

  // 靠墙木架
  p.push(K.shelf(x0 + 20, 286, 34, 210));
  p.push(K.crate(200, 690, 44, 32));

  // 藏身处：床铺、桌子、纸堆
  p.push(K.bed(238, 520, 58, 108));
  p.push(K.table(318, 548, 62, 44));
  p.push(`<circle cx="336" cy="566" r="3.4" fill="${T.accent}" opacity=".7"/>`);
  p.push(`<circle cx="352" cy="574" r="3.4" fill="${T.accent}" opacity=".55"/>`);
  p.push(K.chair(392, 556, 15));
  p.push(K.seal(330, 670, 4, '地下室'));

  p.push(`<circle cx="252" cy="352" r="34" fill="url(#glow)"/>`);
  p.push(`<path d="M252 318 v22" stroke="${T.soft}" stroke-width="1.1" stroke-dasharray="3 3" opacity=".6"/>`);
  p.push(`<path d="M240 340 h24 l-4 12 h-16 z" fill="${T.ink}" opacity=".16" stroke="${T.soft}" stroke-width="1.1"/>`);

  // 竖井
  p.push(`<circle cx="510" cy="470" r="26" fill="${T.ink}" opacity=".09"/>`);
  p.push(`<circle cx="510" cy="470" r="26" fill="none" stroke="${T.wall}" stroke-width="4"/>`);
  p.push(`<circle cx="510" cy="470" r="18" fill="none" stroke="${T.soft}" stroke-width="1.2"/>`);
  p.push(`<path d="M500 484 l-7 10 M520 484 l8 10" stroke="${T.soft}" stroke-width="1.6"/>`);
  p.push(`<text x="510" y="428" text-anchor="middle" font-size="10" font-family="'Noto Serif SC',serif" fill="${T.sub}">竖井</text>`);

  // 1 储藏室（上层横条）
  p.push(K.shelf(556, 272, 30, 92), K.shelf(598, 272, 30, 92));
  p.push(K.crate(650, 268, 46, 36), K.crate(708, 272, 40, 34));
  p.push(K.seal(790, 320, 1, '储藏室'));

  // 2 小间
  p.push(K.shelf(560, 404, 28, 130), K.shelf(598, 404, 28, 130));
  p.push(K.crate(646, 410, 42, 34));
  p.push(K.seal(620, 660, 2, '小间'));

  p.push(K.stairs(700, 620, 150, 130, { label: 'UP' }));

  return sheet(T, 'dossier', p.join('\n'), {
    title: '科尔比特宅 · 地下室', sub: 'CELLAR · ROOMS 1–4', plate: 'CASE FILE 01-C', scale: 'SCALE 1:100', note: '有人下去过'
  });
}

/* ---------------- DND · 地牢石室 ---------------- */
function paving(T, x0, y0, w, h, rows, cols) {
  const r = rng(31);
  let s = '';
  const rh = h / rows, cw = w / cols;
  for (let j = 0; j < rows; j++) {
    const off = (j % 2) * cw * 0.5;
    for (let i = -1; i <= cols; i++) {
      const x = x0 + i * cw + off + (r() - .5) * 3;
      const y = y0 + j * rh + (r() - .5) * 3;
      const ww = cw - 3 + (r() - .5) * 2, hh = rh - 3 + (r() - .5) * 2;
      if (x < x0 - 4 || x + ww > x0 + w + 4) continue;
      const d = `x="${N(x)}" y="${N(y)}" width="${N(ww)}" height="${N(hh)}"`;
      s += `<rect ${d} fill="none" stroke="${T.hair}" stroke-width="1" opacity=".62"/>`;
      if (r() > .7) s += `<rect ${d} fill="${T.wash}" opacity=".09"/>`;
    }
  }
  return s;
}

function dungeon(T) {
  const K = makeKit(T), p = [];
  const x0 = 190, x1 = 810, y0 = 190, y1 = 810;
  const ax = 500, ay = 494;

  p.push(`<defs><clipPath id="roomClip"><rect x="${x0 + 8}" y="${y0 + 8}" width="${x1 - x0 - 16}" height="${y1 - y0 - 16}"/></clipPath>
    <radialGradient id="roomShade" cx=".5" cy=".46" r=".62">
      <stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#2a1608" stop-opacity=".3"/>
    </radialGradient></defs>`);

  // 地面：米色石浆 + 石板铺装 + 四周压暗
  p.push(`<rect x="${x0 + 8}" y="${y0 + 8}" width="${x1 - x0 - 16}" height="${y1 - y0 - 16}" fill="${T.wash}" opacity=".14"/>`);
  p.push(`<g clip-path="url(#roomClip)" opacity=".9">${paving(T, x0 + 10, y0 + 10, x1 - x0 - 20, y1 - y0 - 20, 10, 10)}</g>`);
  p.push(`<rect x="${x0 + 8}" y="${y0 + 8}" width="${x1 - x0 - 16}" height="${y1 - y0 - 16}" fill="url(#roomShade)"/>`);

  // 外墙（石块缝）
  p.push(K.wall(x0, y0, x1, y0, { w: 15, joints: true }), K.wall(x1, y0, x1, y1, { w: 15, joints: true }));
  p.push(K.wall(x1, y1, x0, y1, { w: 15, joints: true }), K.wall(x0, y1, x0, y0, { w: 15, joints: true }));
  p.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="none" stroke="${T.faint}" stroke-width="1" opacity=".4"/>`);

  // 四角火盆
  [[x0 + 58, y0 + 58], [x1 - 58, y0 + 58], [x0 + 58, y1 - 58], [x1 - 58, y1 - 58]].forEach(c => {
    p.push(K.torch(c[0], c[1]));
    p.push(`<rect x="${c[0] - 10}" y="${c[1] + 13}" width="20" height="7" fill="${T.soft}" opacity=".8"/>`);
  });

  // 四根石柱（顶视圆）
  [[358, 330], [642, 330], [358, 660], [642, 660]].forEach(c => {
    p.push(`<circle cx="${c[0]}" cy="${c[1]}" r="34" fill="${T.ink}" opacity=".10"/>`);
    p.push(`<circle cx="${c[0]}" cy="${c[1]}" r="30" fill="none" stroke="${T.soft}" stroke-width="2.6"/>`);
    p.push(`<circle cx="${c[0]}" cy="${c[1]}" r="19" fill="none" stroke="${T.faint}" stroke-width="1.1"/>`);
    p.push(`<path d="M${c[0] - 34} ${c[1]} h-8 M${c[0] + 34} ${c[1]} h8 M${c[0]} ${c[1] - 34} v-8 M${c[0]} ${c[1] + 34} v8" stroke="${T.soft}" stroke-width="1.4" opacity=".6"/>`);
  });

  // 中央祭坛
  const ar = 62, hex = [];
  for (let i = 0; i < 6; i++) hex.push([N(ax + Math.cos(Math.PI / 6 + i * Math.PI / 3) * ar), N(ay + Math.sin(Math.PI / 6 + i * Math.PI / 3) * ar)]);
  p.push(`<circle cx="${ax}" cy="${ay}" r="88" fill="${T.warm}" opacity=".1"/>`);
  p.push(`<path d="M${hex.map(q => q[0] + ' ' + q[1]).join(' L')} Z" fill="${T.ink}" opacity=".12" stroke="${T.soft}" stroke-width="2.4"/>`);
  p.push(`<circle cx="${ax}" cy="${ay}" r="84" fill="none" stroke="${T.faint}" stroke-width="1.1" stroke-dasharray="7 6" opacity=".62"/>`);
  p.push(`<circle cx="${ax}" cy="${ay}" r="38" fill="none" stroke="${T.soft}" stroke-width="1.4"/>`);
  p.push(`<circle cx="${ax}" cy="${ay}" r="24" fill="none" stroke="${T.accent}" stroke-width="1.8" opacity=".8"/>`);
  p.push(`<path d="M${ax} ${ay - 15} L${ax + 13} ${ay + 9} L${ax - 13} ${ay + 9} Z" fill="none" stroke="${T.accent}" stroke-width="1.4"/>`);
  hex.forEach(q => p.push(`<circle cx="${q[0]}" cy="${q[1]}" r="4" fill="${T.accent}" opacity=".7"/>`));
  p.push(`<text x="${ax}" y="${ay + ar + 44}" text-anchor="middle" font-size="10" letter-spacing="4.5" font-family="Georgia,serif" fill="${T.sub}">ALTAR</text>`);

  // 碎石、断柱、锁链、暗渍：气氛用，保持很淡，不抢结构
  const r = rng(1237);
  for (let i = 0; i < 34; i++) {
    const cx = x0 + 26 + r() * (x1 - x0 - 52), cy = y0 + 26 + r() * (y1 - y0 - 52);
    if (Math.hypot(cx - ax, cy - ay) < 100) continue;
    if ([[358, 330], [642, 330], [358, 660], [642, 660]].some(c => Math.hypot(cx - c[0], cy - c[1]) < 48)) continue;
    p.push(`<circle cx="${N(cx)}" cy="${N(cy)}" r="${N(1.2 + r() * 2.4)}" fill="${T.faint}" opacity="${N(.18 + r() * .26)}"/>`);
  }
  // 入口台阶
  p.push(K.stairs(430, 700, 140, 66, { n: 5 }));
  p.push(`<text x="500" y="684" text-anchor="middle" font-size="10" letter-spacing="3.4" font-family="Georgia,serif" fill="${T.sub}">ENTRANCE</text>`);

  return sheet(T, 'vellum', p.join('\n'), {
    title: '地牢石室', sub: 'DUNGEON HALL · 20 × 20 GRID', plate: 'MAP IV', scale: ''
  });
}

const outDir = path.join(require('node:path').resolve(__dirname,'..','..'), 'assets', 'maps');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'corbitt-ground.svg'), corbittGround(THEMES.coc));
fs.writeFileSync(path.join(outDir, 'corbitt-upper.svg'), corbittUpper(THEMES.coc));
fs.writeFileSync(path.join(outDir, 'corbitt-basement.svg'), corbittBasement(THEMES.coc));
fs.writeFileSync(path.join(outDir, 'dnd-dungeon.svg'), dungeon(THEMES.dnd));
console.log('written 4 svg');

