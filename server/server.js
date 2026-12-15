/* ============ 界外 / Outsider · 联机服务器 v2 ============
 * Node + WebSocket，房间号隔离，JSON 文件持久化。
 * 端口 8787（80/443 已被服务器上的 Docker 占用）。
 *
 * v2 相比 v1 的改动：
 *  1) 静态服务白名单：只放行前端资源；/server 目录（源码 + 房间存档）不再对外暴露，
 *     目录穿越判断由 startsWith 改为 startsWith(WEB_ROOT + sep)，堵住 `../rpg-secret` 这类前缀绕过。
 *  2) 消息体上限 maxPayload，防止单条超大 JSON 打爆内存。
 *  3) 状态合并：聊天/日志按 id 求并集（并发写入不再互相覆盖导致消息消失），
 *     其余字段仍以最后一次写入为准；显式"重置"用 resetAt 打破并集。
 *  4) 入站状态做字段白名单 + 长度裁剪 + 类型校验，避免脏数据把前端打崩。
 *  5) 暗骰按 uid 过滤：只回传给投掷者本人。
 *  6) 空闲房间定时回收；进程退出前落盘。
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const roomService = require('./room-service');
const DndCombat=require('../src/dnd/combat-engine');
const DndTerrain=require('../src/dnd/terrain');
const SessionBattle=require('../src/shared/session-battle');
const storyEngine=require('./story-engine');
const director=require('./world-director'),proposals=new WeakMap(),writing=new WeakSet();
const PORT = Number(process.env.PORT) || 8787;
const lobby=process.env.RPG_TRIAL_QUEUE==='1'?require('./trial-lobby').createLobby({grace:Math.max(1000,Number(process.env.RPG_REJOIN_MS)||60000)}):null;
const WEB_ROOT = path.resolve(__dirname, '..');       // 前端文件在项目根
const DATA_DIR = process.env.RPG_DATA_DIR ? path.resolve(process.env.RPG_DATA_DIR) : path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'rooms.json');
const BG_DIR = path.join(DATA_DIR, 'bg');             // 上传的地图底图
const BG_RE = /^\/bg\/[a-f0-9]{8,40}\.(jpg|png|webp)$/;
const BG_MAX = 4 * 1024 * 1024;                       // 单次上传上限（base64 解码后）

const LIMIT = {
  payload: 256 * 1024,      // 单条 WS 消息上限
  messages: 500,
  logs: 1000,
  chars: 64,
  skills: 120,
  tokens: 200,
  text: 2000,
  id: 48,
  rooms: 500,
  idleMs: 6 * 3600 * 1000
};

/* ---------- 房间持久化 ---------- */
let rooms = Object.create(null);   // { [room]: { state, rev, clients:Set<ws>, updated, active } }

let persistTimer = null;
function persist() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(flushState, 200);
}
function flushState() {
  clearTimeout(persistTimer);
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const out = {};
    for (const [k, v] of Object.entries(rooms)) out[k] = { slotBook:v.slotBook||[],freeBattle:v.freeBattle||null,dndCombat:v.dndCombat||null, inventory:v.inventory||null, stage:v.stage||null, narrative:v.narrative||null, teamApi:v.teamApi||null, state: v.state, rev: v.rev, updated: v.updated, members:v.members || [], system:v.system || v.state?.system || 'coc', scenes:v.scenes || {},story:v.story || {},setup:v.setup||null,single:!!v.single,playerLimit:v.playerLimit||23 };
    const tmp = STATE_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(out), 'utf8');
    fs.renameSync(tmp, STATE_FILE);       // 原子落盘，避免写一半断电留下坏 JSON
  } catch (e) { console.error('[state] persist failed:', e.message); }
}

/* ---------- 状态清洗：所有外来数据都必须过这一关 ---------- */
const STATE_KEYS = require('../src/shared/state-sync').keys;
const TONES = ['eerie', 'horror', 'mystery', 'action'];
const MSG_TYPES = ['chat', 'whisper', 'sys', 'roll', 'rollcc', 'rolldnd', 'rollsan', 'rollcontest'];

const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
const num = (v, def, min, max) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.round(n)));
};

function sanitizeChar(c) {
  if (!c || typeof c !== 'object') return null;
  const name = clip(c.name, 40).trim();
  if (!name) return null;
  const out = {
    id: clip(c.id, LIMIT.id) || 'c_' + Math.random().toString(36).slice(2),
    name,
    ownerUid:clip(c.ownerUid,LIMIT.id),
    role: clip(c.role, 40),
    gender:c.gender==='female'?'female':'male',
    size:['tiny','small','medium','large','huge','gargantuan'].includes(c.size)?c.size:'medium',
    system: c.system === 'dnd' ? 'dnd' : 'coc',
    color: /^#[0-9a-f]{3,8}$/i.test(c.color) ? c.color : '#3a2e3f',
    notes: clip(c.notes, 4000),
    skills: []
  };
  const NUM = ['str', 'dex', 'siz', 'con', 'app', 'int', 'pow', 'edu', 'wis', 'cha',
    'hp', 'hpMax', 'san', 'mp', 'ac', 'level', 'profBonus',
    'age', 'luck', 'hd', 'acBonus', 'init'];
  for (const k of NUM) if (c[k] !== undefined) out[k] = num(c[k], 0, -99, 9999);
  // 车卡相关字段：职业 / 护甲 / 持盾（不带上就会在联机同步时被清空）
  if(c.system==='dnd'&&Array.isArray(c.abilityIds))out.abilityIds=[...new Set(c.abilityIds.filter(id=>typeof id==='string'&&id.length<=160))].slice(0,512);
  if (c.class) out.class = clip(c.class, 20);
  if (c.armor) out.armor = clip(c.armor, 20);
  if (c.occ) out.occ = clip(c.occ, 20);
  if (c.shield) out.shield = true;
  if(c.majorWound)out.majorWound=true;
  if(c.system==='dnd')for(const key of ['speed','darkvision','blindsight'])if(c[key]!=null)out[key]=num(c[key],0,0,300);
  if(c.temporaryInsanityHours)out.temporaryInsanityHours=num(c.temporaryInsanityHours,0,0,10);
  if(Array.isArray(c.saveProfs))out.saveProfs=c.saveProfs.filter(k=>['str','dex','con','int','wis','cha'].includes(k));
  if(c.deathSaves)out.deathSaves={successes:num(c.deathSaves.successes,0,0,3),failures:num(c.deathSaves.failures,0,0,3),stable:!!c.deathSaves.stable,dead:!!c.deathSaves.dead};
  if (Array.isArray(c.skills)) {
    out.skills = c.skills.slice(0, LIMIT.skills).map(s => {
      if (!s || typeof s !== 'object') return null;
      const n = clip(s.name, 40).trim();
      if (!n) return null;
      return { name: n, value: num(s.value, 0, 0, 999), ability: clip(s.ability, 4), proficient: !!s.proficient };
    }).filter(Boolean);
  }
  if (Array.isArray(c.weapons)) {
    out.weapons = c.weapons.slice(0, 12).map(w => {
      if (!w || typeof w !== 'object') return null;
      const n = clip(w.name, 20).trim();
      if (!n) return null;
      return { name: n, skill: clip(w.skill, 16), dmg: clip(w.dmg, 20) };
    }).filter(Boolean);
  }
  return out;
}

function sanitizeMsg(m) {
  if (!m || typeof m !== 'object' || !m.type) return null;
  const type = MSG_TYPES.includes(m.type) ? m.type : 'chat';
  const out = {
    type,
    id: clip(m.id, LIMIT.id) || 'm_' + Math.random().toString(36).slice(2),
    author: clip(m.author, 40) || '访客',
    time: clip(m.time, 10) || '--:--',
    text: clip(m.text, LIMIT.text),
    secret: !!m.secret,
    uid: clip(m.uid, LIMIT.id)
  };
  if (m.role === 'gm') out.role = 'gm';
  if (m.ts) out.ts = num(m.ts, 0, 0, 1e15);
  if (m.data && typeof m.data === 'object') {
    try { if (JSON.stringify(m.data).length <= 4000) out.data = m.data; } catch (e) { /* 丢弃循环引用 */ }
  }
  return out;
}

function sanitizeLog(l) {
  if (!l || typeof l !== 'object' || !l.tag) return null;
  return {
    time: clip(l.time, 10) || '--:--',
    tag: clip(l.tag, 16).toUpperCase(),
    text: clip(l.text, LIMIT.text),
    cls: clip(l.cls, 20)
  };
}

function sanitizeMap(m) {
  const out = { size: num(m && m.size, 20, 8, 60), cells: {}, tokens: [], rm: {}, at: num(m && m.at, 0, 0, 1e15) };
  if (m && m.cells && typeof m.cells === 'object' && !Array.isArray(m.cells)) {
    let i = 0;
    for (const k of Object.keys(m.cells)) {
      if (i++ > 4000) break;
      if (!/^\d{1,2},\d{1,2}$/.test(k)) continue;
      const v = m.cells[k];
      if (v === 'mark') out.cells[k] = { v: 1, t: 0 };                  // 兼容旧客户端
      else if (v && typeof v === 'object') {
        out.cells[k] = { v: v.v ? 1 : 0, t: num(v.t, 0, 0, 1e15) };     // v=0 是“擦除”墓碑
      }
    }
  }
  if (m && Array.isArray(m.tokens)) {
    out.tokens = m.tokens.slice(0, LIMIT.tokens).map(t => {
      if (!t || typeof t !== 'object') return null;
      return {
        id: clip(t.id, LIMIT.id) || 't_' + Math.random().toString(36).slice(2),
        x: num(t.x, 0, 0, out.size - 1),
        y: num(t.y, 0, 0, out.size - 1),
        kind: t.kind === 'npc' ? 'npc' : 'pc',
        name: clip(t.name, 24),
        templateId:clip(t.templateId,80),presented:t.presented===true,size:['tiny','small','medium','large','huge','gargantuan'].includes(t.size)?t.size:'medium',
        label: clip(t.label, 2) || '●',
        color: /^#[0-9a-f]{3,8}$/i.test(t.color) ? t.color : '#7a4a8a',
        cid: clip(t.cid, LIMIT.id),
        hp: t.hp == null ? null : num(t.hp, 0, 0, 999),
        hpMax: t.hpMax == null ? null : num(t.hpMax, 0, 0, 999),
        init: t.init == null ? null : num(t.init, 0, -99, 99),
        t: num(t.t, 0, 0, 1e15)
      };
    }).filter(Boolean);
  }
  if (m && m.rm && typeof m.rm === 'object' && !Array.isArray(m.rm)) {
    for (const id of Object.keys(m.rm).slice(0, 500)) {
      out.rm[clip(id, LIMIT.id)] = num(m.rm[id], 0, 0, 1e15);
    }
  }
  const bg = (m && m.bg && typeof m.bg === 'object') ? m.bg : {};
  out.bg = {
    src: safeBgSrc(bg.src),
    fit: bg.fit === 'contain' ? 'contain' : 'cover',
    dim: Math.max(0, Math.min(0.85, Number(bg.dim) || 0))
  };
  out.terrain=DndTerrain.sanitize(m?.terrain,out.size);
  // 探索迷雾：已揭示的格子（开关 + 格子集合 + 重新罩住的时间戳）
  const fog = (m && m.fog && typeof m.fog === 'object') ? m.fog : {};
  out.fog = { on: !!fog.on, cells: {}, resetAt: num(fog.resetAt, 0, 0, 1e15) };
  if (fog.cells && typeof fog.cells === 'object' && !Array.isArray(fog.cells)) {
    let fn = 0;
    for (const k of Object.keys(fog.cells)) {
      if (fn++ > 4000) break;
      if (/^\d{1,2},\d{1,2}$/.test(k)) out.fog.cells[k] = 1;
    }
  }
  // 战斗：开关 / 轮次 / 当前行动者。整块按时间戳取较新，不做逐字段合并
  const cb = (m && m.combat && typeof m.combat === 'object') ? m.combat : {};
  out.combat = {
    on: !!cb.on,
    round: num(cb.round, 1, 1, 999),
    cur: cb.cur ? clip(cb.cur, LIMIT.id) : '',
    at: num(cb.at, 0, 0, 1e15),
    acted: sanitizeActed(cb.acted)
  };
  return out;
}

// 本轮已行动的棋子列表：只留 id 字符串，最多 80 个
function sanitizeActed(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const x of list) {
    if (out.length >= 80) break;
    if (typeof x === 'string' && x) out.push(clip(x, LIMIT.id));
  }
  return out;
}

// 底图只允许本地素材目录或本站上传目录
function safeBgSrc(src) {
  const s = String(src || '').trim();
  if (/^assets\/[\w\-./]+\.(png|jpe?g|webp|gif|svg)$/i.test(s)) return s;
  if (BG_RE.test(s)) return s;
  return '';
}

// 地图按“每个格子 / 每个棋子”取较晚的一次改动合并。
// 整块覆盖会让两个人同时改地图时互相抹掉（A 打标记、B 拖棋子，谁后发谁赢）。
function mergeMap(prev, next) {
  if (!prev) return next;
  if (!next) return prev;
  const size = next.size || prev.size;
  const out = { size, cells: {}, tokens: [], rm: {}, at: Math.max(prev.at || 0, next.at || 0) };

  const keys = new Set(Object.keys(prev.cells || {}).concat(Object.keys(next.cells || {})));
  let n = 0;
  for (const k of keys) {
    if (n++ > 4000) break;
    const a = prev.cells[k], b = next.cells[k];
    const pick = !a ? b : (!b ? a : ((b.t || 0) >= (a.t || 0) ? b : a));
    if (!pick) continue;
    const xy = k.split(',').map(Number);
    if (xy[0] >= size || xy[1] >= size) continue;
    out.cells[k] = pick;
  }

  const rmKeys = new Set(Object.keys(prev.rm || {}).concat(Object.keys(next.rm || {})));
  for (const id of rmKeys) {
    out.rm[id] = Math.max(prev.rm && prev.rm[id] || 0, next.rm && next.rm[id] || 0);
  }

  const byId = new Map();
  for (const t of (prev.tokens || []).concat(next.tokens || [])) {
    const old = byId.get(t.id);
    if (!old || (t.t || 0) >= (old.t || 0)) byId.set(t.id, t);
  }
  out.tokens = Array.from(byId.values())
    .filter(t => !(out.rm[t.id] >= (t.t || 0)))          // 删除时间更晚 → 棋子消失
    .slice(0, LIMIT.tokens);

  // 底图是整张图，按地图最后改动时间取较新的一份
  out.bg = (next.at >= prev.at ? next.bg : prev.bg) || { src: '', fit: 'cover', dim: 0 };
  out.terrain=(next.at>=prev.at?next.terrain:prev.terrain)||null;

  // 迷雾：平时是"单调累积"求并集；但 GM 点“重罩”会带一个更晚的 resetAt，
  // 这时旧记录必须整体作废，否则并集会把刚罩上的雾又全部揭开
  const pf = prev.fog || {}, nf = next.fog || {};
  const prAt = pf.resetAt || 0, nrAt = nf.resetAt || 0;
  const fogCells = {};
  let fn = 0;
  if (nrAt !== prAt) {
    const base = nrAt > prAt ? nf : pf;
    for (const k of Object.keys(base.cells || {})) {
      if (fn++ > 4000) break;
      if (/^\d{1,2},\d{1,2}$/.test(k)) fogCells[k] = 1;
    }
  } else {
    for (const k of new Set(Object.keys(pf.cells || {}).concat(Object.keys(nf.cells || {})))) {
      if (fn++ > 4000) break;
      if (/^\d{1,2},\d{1,2}$/.test(k)) fogCells[k] = 1;
    }
  }
  out.fog = {
    on: next.at >= prev.at ? !!nf.on : !!pf.on,
    cells: fogCells,
    resetAt: Math.max(prAt, nrAt)
  };

  // 战斗状态属于“整块”状态：轮次/当前行动者按较晚的一次改动为准
  const pcb = (prev && prev.combat) || {}, ncb = (next && next.combat) || {};
  const cbp = (ncb.at || 0) >= (pcb.at || 0) ? ncb : pcb;
  out.combat = { on: !!cbp.on, round: cbp.round || 1, cur: cbp.cur || '', at: cbp.at || 0, acted: sanitizeActed(cbp.acted) };

  // 墓碑长期累积会让房间存档越来越大，超过上限就丢掉最早的一批
  const rmIds = Object.keys(out.rm);
  if (rmIds.length > 400) {
    rmIds.sort((a, b) => out.rm[a] - out.rm[b]).slice(0, rmIds.length - 400).forEach(id => delete out.rm[id]);
  }
  return out;
}

function sanitizeState(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const s = {};
  for (const k of STATE_KEYS) {
    if (input[k] !== undefined && input[k] !== null) s[k] = input[k];
  }
  s.system = s.system === 'dnd' ? 'dnd' : 'coc';
  s.sceneName = clip(s.sceneName, 40) || '未命名场景';
  s.gmTheme = clip(s.gmTheme, 120);
  s.gmTone = TONES.includes(s.gmTone) ? s.gmTone : 'eerie';
  s.gmNotes = clip(s.gmNotes, 20000);
  s.gmOutput = clip(s.gmOutput, 4000);
  s.lastRoll = clip(s.lastRoll, 40);
  s.isGM = !!s.isGM;
  s.playMode=require('../play-mode').normalize(s.playMode);
  s.sessionDifficulty=['normal','hard','extreme'].includes(s.sessionDifficulty)?s.sessionDifficulty:'normal';
  s.autoCheck = s.autoCheck !== false;                 // 缺省视为开启
  s.dndDC = num(s.dndDC, 10, 1, 40);
  s.round = num(s.round, 1, 1, 999);
  s.activeCharId = s.activeCharId ? clip(s.activeCharId, LIMIT.id) : null;
  s.chars = Array.isArray(s.chars) ? s.chars.slice(0, LIMIT.chars).map(sanitizeChar).filter(Boolean) : [];
  s.messages = Array.isArray(s.messages) ? s.messages.slice(-LIMIT.messages).map(sanitizeMsg).filter(Boolean) : [];
  s.logs = Array.isArray(s.logs) ? s.logs.slice(-LIMIT.logs).map(sanitizeLog).filter(Boolean) : [];
  s.map = sanitizeMap(s.map);
  if (input.resetAt) s.resetAt = num(input.resetAt, 0, 0, 1e15);
  return s;
}

/* ---------- 合并：聊天/日志只增不减，避免并发写入互相抹掉 ---------- */
const msgKey = m => m.id || `${m.time}|${m.author}|${m.text}`;
function unionArray(prev, next, max, keyFn) {
  const out = [];
  const seen = new Set();
  for (const item of (prev || [])) { const k = keyFn(item); if (!seen.has(k)) { seen.add(k); out.push(item); } }
  for (const item of (next || [])) {
    const k = keyFn(item);
    if (seen.has(k)) {
      const i = out.findIndex(x => keyFn(x) === k);
      if (i >= 0) out[i] = item;      // 同一条被编辑过，以新版本为准
    } else { seen.add(k); out.push(item); }
  }
  return out.slice(-max);
}
function mergeState(prev, next) {
  if (!prev) return next;
  // 显式重置（清空数据 / 换世界）：整体覆盖，不做并集
  if (next.resetAt && next.resetAt !== prev.resetAt) return next;
  const out = Object.assign({}, prev, next);
  out.messages = unionArray(prev.messages, next.messages, LIMIT.messages, msgKey);
  out.logs = unionArray(prev.logs, next.logs, LIMIT.logs,
    l => `${l.time}|${l.tag}|${l.text}`);
  out.map = mergeMap(prev.map, next.map);
  return out;
}

/* ---------- HTTP 静态服务（白名单） ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg'
};
const BLOCK_TOP = new Set(['_backup_mapstyle_20261212','server', '_backup_20261212', '.git', '.workbuddy', 'node_modules','work','tools','tests']);

function resolveStatic(urlPath) {
  const rel = urlPath.replace(/^\/+/, '');
  const segs = rel.split('/').filter(Boolean);
  if (!segs.length) return null;
  if (segs.some(s => s.startsWith('.'))) return null;         // .git / .env / 隐藏文件
  if (/^_backup/i.test(segs[0]) || BLOCK_TOP.has(segs[0].toLowerCase())) return null;      // 后端源码 + 房间存档
  const file = path.resolve(WEB_ROOT, segs.join(path.sep));
  if (file !== WEB_ROOT && !file.startsWith(WEB_ROOT + path.sep)) return null;  // 越界
  if (!MIME[path.extname(file).toLowerCase()]) return null;  // 只放行前端资源类型
  return file;
}

/* ---------- 地图底图上传 ---------- */
function bgFail(res, code, msg) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: msg }));
}

// 校验真实文件头，别看扩展名/Content-Type
function imageExt(buf) {
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

function handleBgUpload(req, res) {
  const chunks = [];
  let size = 0, aborted = false;
  req.on('data', c => {
    if (aborted) return;
    size += c.length;
    if (size > BG_MAX * 1.4) {                 // base64 会膨胀 ~33%
      aborted = true;
      bgFail(res, 413, '图片过大（上限 4MB）');
      req.destroy();
      return;
    }
    chunks.push(c);
  });
  req.on('end', () => {
    if (aborted || res.writableEnded) return;
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
    catch (e) { return bgFail(res, 400, '请求格式错误'); }

    const m = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(String(body && body.data || ''));
    if (!m) return bgFail(res, 400, '只支持 PNG / JPEG / WebP');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length < 1024) return bgFail(res, 400, '图片内容为空');
    if (buf.length > BG_MAX) return bgFail(res, 413, '图片过大（上限 4MB）');
    const ext = imageExt(buf);
    if (!ext) return bgFail(res, 400, '文件内容不是有效图片');

    const name = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 20) + '.' + ext;
    const dest = path.join(BG_DIR, name);
    fs.mkdir(BG_DIR, { recursive: true }, err => {
      if (err) return bgFail(res, 500, '服务端无法写入');
      fs.writeFile(dest, buf, err2 => {
        if (err2) return bgFail(res, 500, '保存失败');
        console.log('[bg] 收到底图', name, (buf.length / 1024).toFixed(0) + 'KB');
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ url: '/bg/' + name }));
      });
    });
  });
}

function serveBg(urlPath, res) {
  const name = path.basename(urlPath);
  if (!BG_RE.test(urlPath)) { res.writeHead(404); return res.end('404'); }
  const file = path.join(BG_DIR, name);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(data);
  });
}

const remotePlay=process.env.RPG_FRIENDS==='1';
const sharedRooms=new Set();
const server = http.createServer((req, res) => {
  const guest=req.socket.server.friendGuest===true||(remotePlay&&req.socket.server===guestServer);
  if(remotePlay||guest){req.friendSession={guest,sharedRooms};}
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
  catch (e) { urlPath = '/'; }

  if(urlPath==='/api/web-friends'&&!remotePlay)return webFriends.handle(req,res);
  if(guest){
    if(urlPath==='/'||urlPath==='/home.html'||urlPath==='/online/'||urlPath==='/online'){
      res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});
      return res.end('这是临时联机入口，请使用房主发送的完整房间邀请链接。');
    }
    if(['/api/team-api','/api/gm-generate','/api/map-generate','/api/map-bg','/api/ai-host'].includes(urlPath)){
      res.writeHead(403,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'请由房主在本机操作'}));
    }
    const requested=req.headers['x-room-id'];
    if(requested&&!sharedRooms.has(requested)){res.writeHead(403);return res.end();}
  }
  // 联机入口旧地址：统一回世界选择页（保留相对路径，兼容子目录部署）
  if (urlPath === '/online' || urlPath === '/online/') {
    res.writeHead(302, { Location: 'home.html' });
    return res.end();
  }
  if(['/api/scenes','/api/map-generate','/api/dnd-terrain','/api/dnd-monster-action'].includes(urlPath))return bgFail(res,410,'实时地图探索已废除，请使用跑团桌面描述行动与布置场景');

  // 上传地图底图（JSON + base64），落盘到 server/data/bg，房间状态里只存短链接
  if(req.method==='POST' && ['/api/gm-generate','/api/map-generate','/api/map-bg'].includes(urlPath)){
    const roomId=req.headers['x-room-id'];
    if(roomId){const member=roomService.findMember(rooms[roomId],req.headers['x-room-token']);if(!member || member.role!=='gm')return bgFail(res,403,'只有房间 GM 能执行该操作');}
    else if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress))return bgFail(res,403,'请加入房间并使用 GM 身份');
  }
  if(urlPath==='/api/dnd-terrain'&&req.method==='POST'){
    const id=req.headers['x-room-id'],room=rooms[id],member=roomService.findMember(room,req.headers['x-room-token']);if(!member||member.role!=='gm')return bgFail(res,403,'只有主持人可以编辑地形');let raw='';req.on('data',chunk=>{raw+=chunk;if(raw.length>8000000&&!res.writableEnded)bgFail(res,413,'请求过长')});req.on('end',()=>{if(res.writableEnded)return;try{if(!room.state)throw Error('房间尚未同步');if(require('../narrative-flow').open(room.state.messages))throw Error('请先结算当前检定');const b=JSON.parse(raw),out=DndTerrain.act(room.state,b,member.role,t=>DndCombat.footprint(t));if(!out.duplicate){if(b.action==='generate'){fs.mkdirSync(DATA_DIR,{recursive:true});fs.writeFileSync(path.join(DATA_DIR,'terrain-backup-'+String(id).replace(/[^\w-]/g,'')+'.json'),JSON.stringify(room.state));}room.state=out.state;if(room.dndCombat)room.dndCombat.revision++;room.rev=(room.rev||0)+1;room.updated=Date.now();persist();broadcast(id,ws=>({type:'state',state:stateFor(ws,room.state),rev:room.rev}));}res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({state:stateFor({_room:id,_uid:member.uid,_role:member.role},room.state),duplicate:!!out.duplicate}));}catch(e){bgFail(res,400,e.message)}});return;
  }
  if(urlPath==='/api/dnd-monster-action'&&req.method==='POST'){
    const id=req.headers['x-room-id'],room=rooms[id],member=roomService.findMember(room,req.headers['x-room-token']);
    if(!member||member.role!=='gm')return bgFail(res,403,'只有主持人可决定怪物行动');
    let raw='';req.on('data',chunk=>{raw+=chunk;if(raw.length>24000&&!res.writableEnded)bgFail(res,413,'请求过长')});
    req.on('end',()=>{if(res.writableEnded)return;try{
      if(!room.state)throw Error('房间尚未同步');
      if(room.narrative?.journal?.battle)throw Error('请先结束文字模式的手动战斗');
      if(require('../narrative-flow').open(room.state.messages))throw Error('请先结算当前检定');
      const body=JSON.parse(raw),geometry=require('../exploration').doorMap(field.meta(room.state.map),room.story?.doors,room.state.map);
      const result=DndCombat.act(room.state,room.dndCombat,body,member.role,n=>crypto.randomInt(1,n+1),geometry);
      if(!result.duplicate){
        room.state=result.state;room.dndCombat=result.ledger;
        room.state.messages.push({id:'dnd_'+body.operationId,type:'chat',author:'战斗',role:'gm',uid:member.uid,text:DndCombat.describe(room.state,result.event),data:{dndEvent:result.event.id},ts:Date.now(),time:new Date().toLocaleTimeString('zh-CN')});
        room.state.messages=room.state.messages.slice(-LIMIT.messages);room.rev=(room.rev||0)+1;room.updated=Date.now();persist();
        broadcast(id,ws=>({type:'state',state:stateFor(ws,room.state),rev:room.rev}));
      }
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify({ok:true,duplicate:!!result.duplicate,state:stateFor({_room:id,_uid:member.uid,_role:member.role},room.state)}));
    }catch(error){bgFail(res,400,error.message)}});return;
  }
  if(urlPath==='/api/dnd-slots'&&req.method==='POST'){
    const id=req.headers['x-room-id'],room=rooms[id],member=roomService.findMember(room,req.headers['x-room-token']);
    if(!member)return bgFail(res,403,'请先加入房间');
    let raw='';
    req.on('data',data=>{if(res.writableEnded)return;raw+=data;if(raw.length>2048)bgFail(res,413,'请求过长');});
    req.on('end',()=>{
      if(res.writableEnded)return;
      try{
        const slots=require('../src/dnd/spell-slots'),body=JSON.parse(raw);
        if(!room.state||!body||typeof body.cid!=='string')throw Error('请选择角色');
        const busy=room.narrative?.journal?.battle||room.freeBattle?.journal?.battle||room.state.sessionBattle?.journal?.battle||require('../narrative-flow').open(room.state.messages);
        const result=slots.change(room.slotBook||=[],{...room.state,narrativeStage:room.stage},body,member,busy);
        if(!result.duplicate){
          room.rev=(room.rev||0)+1;persist();
          broadcast(id,ws=>({type:'state',state:stateFor(ws,room.state),rev:room.rev}));
        }
        res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});
        res.end(JSON.stringify({...result,slotBook:slots.view(room.slotBook,room.state.chars,member),rev:room.rev}));
      }catch(e){bgFail(res,e.code==='DENIED'?403:400,e.message);}
    });
    return;
  }
  if(urlPath==='/api/gm-inventory'&&req.method==='POST'){
    const id=req.headers['x-room-id'],room=rooms[id],member=roomService.findMember(room,req.headers['x-room-token']);if(!member||member.role!=='gm')return bgFail(res,403,'只有主持人可管理背包');let raw='';req.on('data',v=>{raw+=v;if(raw.length>6000&&!res.writableEnded)bgFail(res,413,'请求过长')});req.on('end',()=>{if(res.writableEnded)return;try{const b=JSON.parse(raw);if(require('../narrative-flow').open(room.state.messages))throw Error('请先结算当前检定再发放物品');if(b.sceneSrc!==room.state.map.bg?.src)throw Error('场景已变化，请重新确认');if(b.action==='use'&&(room.state.map.combat?.on||room.freeBattle?.journal?.battle||room.narrative?.journal?.battle))throw Error('战斗中请先由主持按行动顺序处理用药，本快捷入口用于战斗外');const out=require('../src/narrative/gm-inventory').act(room.inventory,b,room.state.chars,room.system,member.role,sides=>crypto.randomInt(1,sides+1));if(!out.duplicate){room.inventory=out.inventory;if(out.chars)room.state.chars=out.chars;room.state.messages.push({id:'item_'+b.operationId,type:'chat',role:'gm',uid:member.uid,author:'主持·物品记录',text:out.text,ts:Date.now(),time:new Date().toLocaleTimeString('zh-CN'),secret:false});room.state.messages=room.state.messages.slice(-500);room.rev++;persist();broadcast(id,ws=>({type:'state',state:stateFor(ws,room.state),rev:room.rev}));}res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,duplicate:!!out.duplicate}));}catch(e){bgFail(res,400,e.message)}});return;
  }
  if(urlPath==='/api/narrative-stage'&&req.method==='POST'){
    const id=req.headers['x-room-id'],room=rooms[id],member=roomService.findMember(room,req.headers['x-room-token']);
    if(!member)return bgFail(res,403,'请先加入房间');
    let raw='';req.on('data',v=>{raw+=v;if(raw.length>8000000&&!res.writableEnded)bgFail(res,413,'请求过长')});
    req.on('end',()=>{if(res.writableEnded)return;try{
      if(!room.state)throw Error('房间尚未同步');
      const model=require('../src/narrative/stage-model'),routing=require('../src/narrative/stage-routing'),b=JSON.parse(raw),src=room.state.map.bg?.src;
      const previous=room.stage?.sceneSrc===src?room.stage:{...model.fromBoard(room.state.map,room.state.chars),layouts:room.stage?.layouts||[]};
      if(previous.epoch&&b.sceneEpoch!==previous.epoch)throw Error('场景已更换，请重新确认');previous.system=room.state.system;if(b.abilityId)require('../src/dnd/ability-reference').authorize(room.state,previous,b);
      if(b.sceneSrc!==src||b.stageSrc!=null&&b.stageSrc!==previous.src)throw Error('地点已切换，请重新确认');
      const owned=room.state.chars.filter(c=>c.ownerUid===member.uid).map(c=>c.id);
      const scenarioBattle=room.narrative?.journal?.battle;
      const battle=scenarioBattle?{revision:room.rev,battleId:room.narrative.battleId,journal:room.narrative.journal,battleStats:room.narrative.battleStats,receipts:room.narrative.receipts||[]}:room.freeBattle;
      if(['map','layoutLoad','sceneImport','construct','scale','scaleMeters','terrainTemplate'].includes(b.action)&&(battle?.journal?.battle||require('../narrative-flow').open(room.state.messages)))throw Error('请先完成当前检定或战斗再修改场景');
      if(['hazardTrigger','hazardDisarm'].includes(b.action)&&require('../narrative-flow').open(room.state.messages))throw Error('请先完成当前检定并确认后果');
      let movedBattle=battle,movePath,resolved;const hazards=require('../src/narrative/stage-hazards');if(b.action==='moveRequest')throw Error('请通过移动操作请求路径');if(b.action==='combat'){if(member.role!=='gm')throw Error('只有主持人可决定怪物动作');if(require('../narrative-flow').open(room.state.messages))throw Error('请先完成检定');resolved=require('../src/narrative/stage-combat').act(room.state,previous,b,battle,n=>crypto.randomInt(1,n+1));movedBattle=resolved.book;}if(b.action==='hazardResolve'){if(member.role!=='gm')throw Error('只有主持人可以确认陷阱结算');resolved=hazards.resolve(room.state,previous,b,battle,n=>crypto.randomInt(1,n+1));movedBattle=resolved.book;}
      if(b.action==='token'&&b.cid){const c=room.state.chars.find(c=>c.id===b.cid&&(!c.system||c.system===room.state.system));if(!c||member.role!=='gm'&&c.ownerUid!==member.uid)throw Error('只能放置自己的角色');Object.assign(b,model.characterToken(c,room.state.system));if(!previous.receipts.includes(b.operationId)){if(member.role!=='gm'&&battle?.journal?.battle)throw Error('战斗已开始，请主持人安排入场');if(previous.elements.some(e=>e.cid===c.id))throw Error('角色已有棋子，请选择现有棋子移动');Object.assign(b,model.characterToken(c,room.state.system));const position=routing.placement(previous,{...b,id:b.operationId,visible:true},room.state);Object.assign(b,position);}}
      const actor=previous.elements.find(e=>e.id===b.target);
      if(b.action==='move'&&actor?.modelKey&&!previous.receipts.includes(b.operationId)){
        if(require('../narrative-flow').open(room.state.messages.filter(m=>!m.data?.narrative?.cid||m.data.narrative.cid===actor.cid)))throw Error('请先完成当前棋子的检定并确认后果再移动');if(previous.hazards?.some(h=>h.awaitingActor===actor.id))throw Error('请先结算已经确认触发的场景事件');
        if(member.role!=='gm'&&!owned.includes(actor.cid))throw Error('只能移动自己的棋子');
        if(b.battleRevision!=null&&b.battleRevision!==(battle?.revision||0))throw Error('回合已更新，请重新确认');
        const route=routing.route(previous,actor.id,{x:b.x,y:b.y},room.state);
        let skip;if(b.confirmedHazard){const pending=previous.pendingMoves?.[actor.id];if(member.role!=='gm'||!pending||pending.hazardId!==b.confirmedHazard||pending.from.x!==actor.x||pending.from.y!==actor.y)throw Error('途中事件或棋子位置已变化');skip=b.confirmedHazard;}else if(previous.pendingMoves?.[actor.id])throw Error('请主持人先确认途中事件');
        const hit=hazards.intercept(previous,actor,route,skip);if(hit){b.pending={hazardId:hit.hazardId,point:hit.point,from:{x:actor.x,y:actor.y},to:route.to,requestedBy:member.uid};b.action='moveRequest';}
        if(b.expectedCost!=null&&b.expectedCost!==route.cost)throw Error('路线消耗已变化，请重新确认');
        const checked=SessionBattle.move(room.state,battle,actor,actor,route.to,b.operationId,previous.feetAcross||100,route.cost);if(b.action==='move'){movedBattle=checked;movePath=route.path;b.x=route.to.x;b.y=route.to.y;}
      }
      const out=resolved?{stage:resolved.stage,duplicate:resolved.duplicate}:model.act(previous,b,require('../src/narrative/stage-catalog'),member.role,owned,{...room.state,sessionBattle:battle});if(out.book)movedBattle=out.book;if(b.triggerConfirmed&&b.action==='move'){const h=out.stage.hazards?.find(h=>h.id===b.confirmedHazard);if(h)h.awaitingActor=actor.id;}
      if(!out.duplicate){
        if(resolved){require('../src/dnd/spell-slots').damage(room.slotBook,room.state,resolved.state,out.stage);room.state=resolved.state;room.inventory||=require('../src/narrative/gm-inventory').base();room.inventory.revision++;}
        if(['map','layoutLoad','sceneImport','construct'].includes(b.action)){room.state.map.bg={src:out.stage.src,fit:'contain',dim:0};room.state.sceneName=out.stage.sceneName||require('../src/narrative/stage-catalog').find(m=>m.src===out.stage.src)?.name||'自由场景';}
        const h=out.stage.hazards?.find(h=>h.id===b.target);if(h?.revealed&&['hazardReveal','hazardTrigger','hazardDisarm'].includes(b.action)){room.state.messages.push({id:'hazard_'+b.operationId,type:'chat',role:'gm',author:'场景记录',text:(b.action==='hazardReveal'?'主持人公开：':b.action==='hazardTrigger'?'主持人确认触发：':'主持人确认解除：')+h.name+'。'+(b.action==='hazardTrigger'?'检定与实际后果按规则另行结算。':''),data:{sceneEvent:true},ts:Date.now(),time:new Date().toLocaleTimeString('zh-CN')});}room.stage={...out.stage,sceneSrc:room.state.map.bg?.src};
        if(movePath){room.stage.motion={id:b.operationId,target:actor.id,path:movePath,at:Date.now()};const moved=room.stage.elements.find(e=>e.id===actor.id);if(moved)moved.facing=require('../src/narrative/stage-motion').facing(require('../src/narrative/stage-motion').plan(movePath,require('../src/narrative/stage-routing').grid(room.stage).stepX,require('../src/narrative/stage-routing').grid(room.stage).aspect),1);}
        if(scenarioBattle&&movedBattle){room.narrative.journal=movedBattle.journal;room.narrative.battleStats=movedBattle.battleStats;}else room.freeBattle=movedBattle;
        room.rev=(room.rev||0)+1;persist();broadcast(id,ws=>({type:'state',state:stateFor(ws,room.state),rev:room.rev}));
      }
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({ok:true,duplicate:!!out.duplicate,paused:b.action==='moveRequest',state:stateFor({_room:id,_uid:member.uid,_role:member.role},room.state)}));
    }catch(e){bgFail(res,e.code==='STAGE_FORBIDDEN'?403:400,e.message)}});return;
  }
  if(urlPath==='/api/session-battle'&&req.method==='POST'){
    const id=req.headers['x-room-id'],room=rooms[id],member=roomService.findMember(room,req.headers['x-room-token']);if(!member)return bgFail(res,403,'请先加入房间');let raw='';req.on('data',v=>{raw+=v;if(raw.length>16000&&!res.writableEnded)bgFail(res,413,'请求过长')});req.on('end',()=>{if(res.writableEnded)return;try{if(!room.state||room.narrative)throw Error('自由桌面的战斗入口不可用于短团');const b=JSON.parse(raw),out=SessionBattle.act({...room.state,narrativeStage:room.stage},room.freeBattle,b,member);if(!out.duplicate){if(b.action==='battleDamage')require('../src/dnd/spell-slots').damage(room.slotBook,room.state,out.state,out.state.narrativeStage);room.state=out.state;if(out.state.narrativeStage)room.stage=out.state.narrativeStage;room.freeBattle=out.book;if(b.action==='battleDamage'){room.inventory||=require('../src/narrative/gm-inventory').base();room.inventory.revision++;}room.rev=(room.rev||0)+1;persist();broadcast(id,ws=>({type:'state',state:stateFor(ws,room.state),rev:room.rev}));}res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,duplicate:!!out.duplicate,state:stateFor({_room:id,_uid:member.uid,_role:member.role},room.state)}));}catch(e){bgFail(res,400,e.message)}});return;
  }
  if(urlPath==='/api/narrative-catalog'){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});return res.end(JSON.stringify(require('./narrative-scenarios').allCatalog().map(({id,system,title,hook,minutes,players})=>({id,system,title,hook,minutes,players}))));}
  if(urlPath==='/api/narrative-action'&&req.method==='POST'){
    const id=req.headers['x-room-id'],room=rooms[id],member=roomService.findMember(room,req.headers['x-room-token']);if(!member||member.role!=='gm'&&!room.narrative?.journal?.battle)return bgFail(res,403,'只有主持人可确认调查结果');let raw='';req.on('data',v=>{raw+=v;if(raw.length>16384&&!res.writableEnded)bgFail(res,413,'请求过长')});req.on('end',()=>{if(res.writableEnded)return;try{const request=JSON.parse(raw),result=require('./narrative-scenarios').transact(room,request,member);if(!result.duplicate){if(request.action==='battleDamage')require('../src/dnd/spell-slots').damage(room.slotBook,room.state,result.state,result.stage||room.stage);room.narrative=result.scenario;room.state=result.state;if(result.stage)room.stage=result.stage;if(result.inventory)room.inventory=result.inventory;if(room.narrative.journal.status==='finished'&&room.story?.aiHost)room.story.aiHost.enabled=false;room.rev++;persist();broadcast(id,ws=>({type:'state',state:stateFor(ws,room.state),rev:room.rev}));}res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,duplicate:!!result.duplicate}));}catch(e){bgFail(res,400,e.message)}});return;
  }
  if(urlPath==='/api/narrative-scene'&&req.method==='POST'){
    const id=req.headers['x-room-id'],room=rooms[id],member=roomService.findMember(room,req.headers['x-room-token']);if(!member||member.role!=='gm')return bgFail(res,403,'只有主持人可切换场景');let raw='';req.on('data',v=>{raw+=v;if(raw.length>2048&&!res.writableEnded)bgFail(res,413,'请求过长')});req.on('end',()=>{if(res.writableEnded)return;try{const result=require('./narrative-scenarios').changeScene(room,JSON.parse(raw),member);if(!result.duplicate){persist();broadcast(id,ws=>({type:'state',state:stateFor(ws,room.state),rev:room.rev}));}res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,duplicate:result.duplicate}));}catch(e){bgFail(res,400,e.message)}});return;
  }
  if(urlPath==='/api/team-api') return require('./team-api').handle(req,res);
  if(req.method==='GET' && urlPath==='/api/server-info'){
    let configured=remotePlay?friendsUrl:process.env.PUBLIC_BASE_URL;
    if(!configured&&!remotePlay)try{
      configured=JSON.parse(fs.readFileSync(path.join(__dirname,'invite-config.local.json'),'utf8').replace(/^\uFEFF/,'')).publicUrl;
    }catch{}
    const info=require('./invite').serverInfo(req,PORT,require('os').networkInterfaces(),configured);
    res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    if(remotePlay||guest){info.addresses=[];info.friends=true;if(guest&&!remotePlay)info.publicUrl='https://'+req.headers.host+'/';}
    else if(!info.publicUrl&&require('./web-friends').local(req,PORT))info.webFriends=true;
    return res.end(JSON.stringify(info));
  }
  if(req.method==='DELETE'&&urlPath==='/api/queue'){
    lobby?.cancel(req.headers['x-wait-ticket']);res.writeHead(204);res.end();return;
  }
  if (req.method==='POST' && urlPath==='/api/rooms') return roomService.handle(req,res,rooms,persist,LIMIT.rooms,lobby);
  if (['GET','POST'].includes(req.method) && urlPath === '/api/map-generate') return require('./interactive-map')(req,res,(m,plan)=>{
    const id=req.headers['x-room-id'],room=rooms[id];
    if(!room)return;
    room.story||={};(room.story.mechanisms||={})[m.id]=plan;
    commitStory(id,{state:room.state,scenes:room.scenes||{},story:room.story});
  });
  if(urlPath==='/api/ai-host')return bgFail(res,410,'房间由真人主持');
  if(urlPath==='/api/scenes'){
    const room=rooms[req.headers['x-room-id']],member=roomService.findMember(room,req.headers['x-room-token']);
    if(!member)return bgFail(res,403,'请先加入房间');
    if(req.method==='GET'){res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});return res.end(JSON.stringify({...storyEngine.options(room),...(member.role==='gm'?{preparation:storyEngine.preparation(room),cases:require('./encounters').catalog(room.state?.system),caseTitle:room.story?.caseTitle||''}:{})}));}
    if(req.method!=='POST')return bgFail(res,405,'不支持的请求方式');

    let bytes=0;const chunks=[];req.on('data',v=>{bytes+=v.length;if(bytes>2048 && !res.writableEnded)bgFail(res,413,'请求过长');else chunks.push(v);});
    req.on('end',async()=>{if(res.writableEnded)return;try{const body=JSON.parse(Buffer.concat(chunks));
    delete body.decision;
    if(require('../play-mode').rejectField({...room.state,scriptWorld:room.story?.world},body.action,member.role))throw Error('地图叙事模式请用文字描述行动，由主持人裁定');
    if(body.action==='share-fact'){
     const id=req.headers['x-room-id'];
     const story=structuredClone(room.story);
     const changed=require('./handouts').share({...room,story},member,body);
     if(changed)commitStory(id,{story,state:room.state,scenes:room.scenes||{}});
     res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({changed}));
    }
    if(body.action==='pitch'||body.action==='accept-pitch'){
     if(member.role!=='gm')throw Error('仅主持人可创建剧本');
     const id=req.headers['x-room-id'],seed=room.story?.npcSeed||room.members[0].uid;
     if(room.state?.system!=='coc'||room.story?.world||room.story?.caseTitle||Object.keys(room.story?.findings||{}).length||room.state.map.combat?.on||[room.state.map,...Object.values(room.scenes||{})].some(m=>m.tokens?.some(t=>t.kind==='npc')))throw Error('请在空白 COC 房间生成世界');
     let reply;
     if(body.action==='pitch'){
      if(writing.has(room))throw Error('正在编写剧本');
      writing.add(room);
      try{
       const reset=room.state.resetAt;
       if(body.difficulty&&!['normal','hard','extreme'].includes(body.difficulty))throw Error('游戏难度无效');
       const world=await director.propose(seed,body.theme,(instructions,input)=>require('./gm-service').structured(instructions,input,room.teamApi));
       if(body.playMode&&!['exploration','narrative'].includes(body.playMode))throw Error('游玩模式无效');
       world.draft.hostMode='human';
       world.draft.playMode=body.playMode||'exploration';
       world.draft.difficulty=body.difficulty||'normal';
       if(reset!==room.state.resetAt||room.story?.world)throw Error('房间已经变化');
       const ticket=require('crypto').randomUUID();
       proposals.set(room,{ticket,world,seed,reset,uid:member.uid});
       reply={ticket,world};
      }finally{writing.delete(room)}
     }else{
      const p=proposals.get(room);
      if(!p||p.ticket!==body.ticket||p.uid!==member.uid||p.seed!==seed||p.reset!==room.state.resetAt)throw Error('预览已过期，请重新生成');

      const draft={...p.world.draft,hostMode:'human'};
      
      const result=field.script(room,draft,0);
      result.story.world=structuredClone({...p.world,draft});





      commitStory(id,director.place(result));proposals.delete(room);

      reply={state:stateFor({_room:id,_uid:member.uid,_role:member.role},room.state)};
     }
     res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify(reply));
    }
    if(body.action==='bag:["talk"]'){
     body.decision=await require('./npc-decisions').decide(room,member,body,field,require('./gm-service').structured);
    }
    const inquiry=typeof body.action==='string'&&body.action.startsWith('ask:');
    if(inquiry){
     const local=field.view(room,member.uid),m=field.meta(local.map),t=local.map.tokens.find(v=>v.id===body.tokenId&&v.kind==='pc');
     if(!m||!t||m.src!==body.src||t.x!==body.x||t.y!==body.y||!local.chars.some(v=>v.id===t.cid&&(v.ownerUid===member.uid||member.role==='gm')))throw Error('请确认调查位置');
     if(room.story?.aiHost?.enabled&&!/^ask:(?:我?(?:告诉|转告|对)|(?:还记得)?我(?:之前|上次|刚才))/.test(body.action)){
      const reset=room.state.resetAt;
      body.decision=await require('./gm-service').interpret(req.headers['x-room-id'],body.action.slice(4,124),require('../exploration').site(m,t));
      if(room.state.resetAt!==reset||res.destroyed)return bgFail(res,409,'场景已重置');
     }
    }
    if(body.action==='teach-spell'){
     if(member.role!=='gm'||room.state.map.combat?.on)throw Error('仅守密人可在战斗外安排传授');
     const story=structuredClone(room.story||{}),state=structuredClone(room.state);
     const message=require('../magic').teach(story.findings||={},state.chars.find(v=>v.id===body.cid),body.id,body.method,body.teacher,n=>crypto.randomInt(1,n+1));
     commitStory(req.headers['x-room-id'],{story,state,scenes:room.scenes||{}});
     res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({message}));
    }
    if(body.action==='credit-reading'){
     if(member.role!=='gm'||room.state.map.combat?.on)throw Error('请由守密人在战斗外确认');
     const story=structuredClone(room.story);
     if(story.findings?.[body.key]?.remaining!==body.remaining)throw Error('进度已改变');
     require('../magic').credit(story.findings,body.key,body.weeks);
     commitStory(req.headers['x-room-id'],{story,state:room.state,scenes:room.scenes||{}});
     res.writeHead(200,{'Content-Type':'application/json'});return res.end('{}');
    }
    if(['magic:cast:omen','magic:push:omen'].includes(body.action)&&room.story?.aiHost?.enabled){
     const story=room.story,book=story.findings||{},options=require('../magic').hints(story.world,book);
     const local=field.view(room,member.uid),token=local.map.tokens.find(t=>t.id===body.tokenId&&t.kind==='pc');
     if(!token||!local.chars.some(c=>c.id===token.cid&&(c.ownerUid===member.uid||member.role==='gm')))throw Error('请检查施法角色');
     if(options&&!book[options.key]&&book['spell|'+token.cid+'|omen']){
      const choice=await require('./gm-service').chooseOmen(req.headers['x-room-id'],options.choices);
      if(room.story!==story)throw Error('现场已变化，请重新确认占卜');
      body.decision={choice};
     }
    }
    const objectAction=typeof body.action==='string'&&/^(object|bag|lamp|searchAt|story|ask|magic):/.test(body.action);if(member.role!=='gm'&&!objectAction&&!['portal','door','search','track','listen','push','observe'].includes(body.action))return bgFail(res,403,'只有 GM 能直接切换场景');if(['new-script','advance-script'].includes(body.action)){
      if(member.role!=='gm')throw Error('仅主持人可操作剧本');
      const advancing=body.action==='advance-script';
      if(advancing&&body.expectedElapsed!==undefined&&body.expectedElapsed!==room.story?.world?.elapsed)throw Error('世界时间已更新，请重新打开案卷');
      if(advancing&&body.minutes!==undefined&&![15,60,require('../exploration').daylight(room.story.world.elapsed).minutes].includes(body.minutes))throw Error('不支持的时长');
      const result=field.script(room,body.draft,advancing?(body.minutes||60):0);
      commitStory(req.headers['x-room-id'],result);
      res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({state:stateFor({_room:req.headers['x-room-id'],_uid:member.uid,_role:member.role},room.state)}));
    }
    if(room.story?.world&&['case','prepare'].includes(body.action))throw Error('自定义世界已锁定');
    if(body.action==='case'){
      if(!room.state||room.state.map.combat?.on)throw Error('请在战斗外选择剧本');
      if(!require('./encounters').catalog(room.state.system).some(v=>v.title===body.title))throw Error('剧本不存在');
      if(room.story?.caseTitle&&room.story.caseTitle!==body.title)throw Error('本房间已锁定案卷，新剧本请另建房间');
      room.story||={};
      const seed=room.story.npcSeed||room.members[0].uid;
      const events=field.evidence(seed,body.title);
      if(!room.story.caseTitle&&Object.keys(room.story.findings||{}).some(k=>k.endsWith('|track')))throw Error('已开始调查踪迹，无法事后添加案卷');
      Object.assign(room.story,{caseTitle:body.title,npcSeed:seed,evidence:events});room.rev=(room.rev||0)+1;persist();
      res.writeHead(200,{'Content-Type':'application/json'});return res.end('{}');
    }
    if(body.action==='portal-settings'){room.story||={};room.story.autoPortals=body.enabled===true;persist();res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({enabled:room.story.autoPortals}));}const result=(objectAction||['door','search','track','listen','push','observe'].includes(body.action)||body.action==='portal'&&member.role!=='gm')?field.act(room,member,body):body.action==='prepare'?storyEngine.prepare(room,body.assignments):body.action==='portal'?storyEngine.portalTravel(room,body.target,member,body.tokenId):storyEngine.travel(room,body.target);commitStory(req.headers['x-room-id'],result);res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({state:stateFor({_room:req.headers['x-room-id'],_uid:member.uid,_role:member.role},room.state),...result.report}));}catch(e){bgFail(res,400,e.message);}});return;
  }
  if (['GET','POST'].includes(req.method) && urlPath === '/api/gm-generate'){
    const roomId=req.headers['x-room-id'],room=rooms[roomId],member=roomService.findMember(room,req.headers['x-room-token']);
    return bgFail(res,410,'请由真人主持场景');
  }
  if (req.method === 'POST' && urlPath === '/api/map-bg') return handleBgUpload(req, res);
  if (req.method === 'GET' && BG_RE.test(urlPath)) return serveBg(urlPath, res);

  if (urlPath === '/' || urlPath === '') urlPath = '/index.html';

  const file = resolveStatic(urlPath);
  if (!file) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404 Not Found'); }
  const sourcePrep=require('./source-prep-access'),relativeFile=path.relative(WEB_ROOT,file);
  if(!sourcePrep.allowed(relativeFile,req.socket.remoteAddress,guest)){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});return res.end('404 Not Found');}

  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404 Not Found'); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': sourcePrep.privatePrep(relativeFile)?'no-store':'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(data);
  });
});

/* ---------- WebSocket ---------- */
let friendsUrl='',tunnel;
const guestServer=remotePlay?http.createServer(server.listeners('request')[0]):null;
const webFriends=require('./web-friends').manager({server,port:PORT,rooms,sharedRooms,findMember:roomService.findMember});
const wss = new WebSocketServer({ noServer:true, path: '/ws', maxPayload: LIMIT.payload });
for(const listener of [server,guestServer].filter(Boolean)){
 listener.on('upgrade',(req,socket,head)=>{
  if(!wss.shouldHandle(req)){socket.destroy();return}
  wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));
 });
}

function send(ws, obj) {
  if (ws.readyState === 1) {
    try { ws.send(JSON.stringify(obj)); } catch (e) { /* 连接已坏，交给 close 处理 */ }
  }
}
function peersOf(room) {
  const r = rooms[room];
  if (!r) return [];
  return Array.from(r.clients).map(w => w._nick).filter(Boolean);
}

// 暗骰只回传给投掷者：其余玩家的 state 里把 secret 消息剔掉
const field=require('./field');const RulesEngine=require('../rules-engine');
function restoreBoard(st){
  const s=sanitizeState(st);
  if(s&&!s.map.bg.src&&!s.map.tokens.length&&!Object.keys(s.map.cells).length&&!s.map.at){
    s.map.size=20;s.map.bg={src:'assets/maps/stage/blank.svg',fit:'contain',dim:0};s.sceneName='跑团桌面';
  }
  return s;
}
function stateFor(ws, st) {
  const room=rooms[ws._room];
  if(st&&room&&ws._role!=='gm')st=field.view(room,ws._uid);
  if(!st)return st;
  let messages=(st.messages || []).filter(m=>!m.secret || m.uid===ws._uid);
  const sight=require('../exploration').doorMap(field.meta(st.map),room?.story?.doors,st.map);
  const narrativeMode=(room?.story?.world?.draft?.playMode||st.playMode)==='narrative';
  const map=narrativeMode?{...st.map,tokens:require('../play-mode').narrativeTokens(st.map.tokens,ws._role)}:ws._role!=='gm' && st.map?.fog?.on?{...st.map,tokens:st.map.tokens.filter(t=>t.kind!=='npc' || (st.map.fog.cells[t.x+','+t.y]&&(!sight?.doors?.length||st.map.tokens.some(pc=>pc.kind==='pc'&&RulesEngine.visibleCell(pc,t,sight)))))}:st.map;
  if(ws._role!=='gm'&&room?.dndCombat){const ids=map.tokens.map(t=>t.id);messages=messages.map(m=>{if(!m.data?.dndEvent)return m;const event=room.dndCombat.events.find(e=>e.id===m.data.dndEvent),visible=event&&DndCombat.view({...room.dndCombat,lastEvent:event},ids,false).lastEvent;return {...m,text:visible?DndCombat.describe({...st,map},visible):'一项战斗行动已记录'};});}
  const logs=messages.map(m=>({time:m.time,tag:m.type==='chat'?'CHAT':'ROLL',text:m.author+'：'+(m.text || m.data?.skill || '投骰'),cls:m.type==='chat'?'':'roll'}));
  const discoveries=Object.entries(room?.story?.findings||{}).filter(([k,v])=>v.found&&(k.startsWith('omen|')||ws._role==='gm'||st.chars.some(c=>c.id===v.owner&&c.ownerUid===ws._uid))).map(([k,v])=>({key:k,...v}));
  const inspected=Object.keys(room?.story?.findings||{}).filter(k=>k.includes('|object|'));
  const whereabouts=ws._role==='gm'&&room?room.members.filter(v=>v.role!=='gm').map(v=>v.nick+' · '+(field.meta(field.view(room,v.uid).map)?.name||'自定义地图')):[];
  const scriptBrief=require('../exploration').briefing(room?.story?.world,room?.story?.findings);
  const battleBook=room?.narrative?.journal?.battle?{revision:room.rev,battleId:room.narrative.battleId,journal:room.narrative.journal,battleStats:room.narrative.battleStats}:room?.freeBattle;
  st={...st,terrainRevision:map.terrain?.revision||0,sessionBattle:SessionBattle.view(battleBook,st,ws._uid,ws._role==='gm')};
  if(scriptBrief&&ws._role!=='gm'){
   scriptBrief.offDuty=scriptBrief.offDuty.filter(id=>id===sight?.id);
   const k=scriptBrief.keeperPosition;
   if(k&&(k.map!==sight?.id||map.fog?.on&&!map.fog.cells?.[k.x+','+k.y]))delete scriptBrief.keeperPosition;
  }
  return {...st,slotBook:require("../src/dnd/spell-slots").view(room?.slotBook,st.chars,{uid:ws._uid,role:ws._role}),dndCombat:DndCombat.view(room?.dndCombat,map.tokens.map(t=>t.id),ws._role==='gm',map.tokens.filter(t=>t.kind==='pc'&&st.chars.some(c=>c.id===t.cid&&c.ownerUid===ws._uid)).map(t=>t.id)),hostInventory:require('../src/narrative/gm-inventory').view(room?.inventory,st.chars,ws._uid,ws._role==='gm'),narrativeStage:require('../src/narrative/stage-model').view(room?.stage?.sceneSrc===st.map.bg?.src?room.stage:{...require('../src/narrative/stage-model').fromBoard(st.map,st.chars),layouts:room?.stage?.layouts||[]},ws._role==='gm'),narrativeScenario:require('./narrative-scenarios').publicView(room?.narrative),narrativeNotes:ws._role==='gm'?room?.narrative:undefined,singleSession:!!room?.single,playerCount:room?.playerLimit||23,sessionDifficulty:room?.setup?.difficulty||st.sessionDifficulty||'normal',hostMode:'human',hostError:'',handouts:require('./handouts').read(room?.story?.world,st.chars,ws._uid),roomRevision:room?.rev,roomKey:ws._room,scriptBrief,scriptWorld:ws._role==='gm'?room?.story?.world:undefined,doorStates:room?.story?.doors||{},npcSeed:room?.story?.npcSeed||room?.members?.[0]?.uid||'local',mechanisms:room?.story?.mechanisms||{},inspected,whereabouts,discoveries,takenLampKeys:Object.keys(room?.story?.findings||{}).filter(k=>/\|lamp\d+\|search$/.test(k)),map,messages,logs,isGM:ws._role==='gm',gmNotes:ws._role==='gm'?st.gmNotes:'',gmOutput:ws._role==='gm'?st.gmOutput:''};
}
function broadcast(room, builder, except) {
  const r = rooms[room];
  if (!r) return;
  for (const ws of r.clients) {
    if (ws === except) continue;
    send(ws, builder(ws));
  }
}

function commitStory(roomId,result){
  if(result.story?.world?.director)director.manifest(result);
  const room=rooms[roomId];room.state=sanitizeState(result.state);room.scenes=result.scenes;room.story=result.story;room.rev=(room.rev || 0)+1;room.updated=Date.now();room.active=Date.now();persist();
  broadcast(roomId,ws=>({type:'state',state:stateFor(ws,room.state),rev:room.rev,members:roomService.publicMembers(room),peers:peersOf(roomId),fromUid:'story-engine'}));
}

wss.on('connection', (ws, req) => {
  let urlObj;
  try { urlObj = new URL(req.url, 'http://x'); } catch (e) { urlObj = new URL('/ws', 'http://x'); }

  const room = (urlObj.searchParams.get('room') || 'lobby').slice(0, 40).replace(/[^\w\u4e00-\u9fa5-]/g, '') || 'lobby';
  let nick = (urlObj.searchParams.get('nick') || '匿名调查员').slice(0, 20);
  const r=rooms[room];
  const m=roomService.findMember(r,urlObj.searchParams.get('token'));
  if(!m){send(ws,{type:'error',message:'房间成员凭证无效，请从首页重新加入'});ws.close(1008);return;}
  if(lobby&&!lobby.allowed(room)){ws.close(4012,'请重新排队');return;}
  if((req.socket.server.friendGuest||guestServer&&req.socket.server===guestServer)&&(!sharedRooms.has(room)||m.role==='gm')){ws.close(1008);return;}
  ws._room=room;ws._uid=m.uid;ws._nick=m.nick;ws._role=m.role;
  const uid=m.uid;nick=m.nick;
  // 同一成员重连时替换旧连接，避免双开造成重复广播。
  for(const old of r.clients){if(old._uid===uid)old.close(4001,'已在另一窗口连接');}
  r.clients.add(ws);
  r.active = Date.now();

  // 初始同步：下发服务端当前房间状态（无状态时前端据此决定是否用本地数据播种）
  send(ws, {
    type: 'init', state: stateFor(ws, r.state), rev: r.rev, peers: peersOf(room),
    nick:ws._nick, uid, role:ws._role, members:roomService.publicMembers(r), serverTime: Date.now()
  });
  broadcast(room, () => ({ type: 'peer', peers: peersOf(room), members:roomService.publicMembers(r), note: nick + ' 加入了房间' }), ws);

  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch (e) { return; }
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'state') {
      let clean = sanitizeState(msg.state);
      if (!clean) return;
      if(!r.state && ws._role!=='gm')r.state=sanitizeState({system:r.system,sceneName:'跑团桌面',map:{size:20,bg:{src:'assets/maps/stage/blank.svg',fit:'contain',dim:0}}});
      const base=ws._role==='gm'?r.state:field.view(r,ws._uid);
      const previousMap=base?.map,previousSrc=previousMap?.bg?.src;
      clean.playMode=r.story?.world?.draft?.playMode||(require('../narrative-flow').open(base?.messages||[])?base?.playMode:ws._role==='gm'?clean.playMode:base?.playMode);
      clean.map=require('../play-mode').protectMap(clean.map,previousMap,ws._role,r.story?.world?.draft?.playMode||base?.playMode);
      const previousPositions=new Map((previousMap?.tokens||[]).map(t=>[t.id,t]));
      if(ws._role!=='gm'&&previousSrc!==clean.map.bg?.src)clean.map=previousMap;
      clean=roomService.authorizeState(ws,{state:base,system:r.system,doors:r.story?.doors,aiHosting:!!r.story?.aiHost?.enabled},clean);
      clean=DndCombat.protect(base,clean,r.dndCombat,msg.state?.dndCombat?.revision??-1);
      clean.playMode='narrative';if(base?.map&&(clean.resetAt||0)===(base.resetAt||0))clean.map=structuredClone(base.map);clean.map.combat.on=false;r.dndCombat=null;
      if(base?.map.terrain&&(msg.state?.terrainRevision??-1)!==base.map.terrain.revision)clean.map=structuredClone(base.map);
      if(base?.map.bg?.src===clean.map.bg?.src)clean.map.terrain=base.map.terrain||null;else clean.map.terrain=null;
      clean.chars=require('../src/narrative/gm-inventory').protectVitals(clean.chars,base?.chars||[],msg.state?.hostInventory?.revision??-1,r.inventory?.revision||0);
      clean.map=require('../play-mode').protectMap(clean.map,previousMap,ws._role,r.story?.world?.draft?.playMode||base?.playMode);
      const senderUid = ws._uid;
      if(previousMap?.combat?.on&&ws._role!=='gm'){
        clean.map.rm=previousMap.rm;
        clean.map.tokens=clean.map.tokens.filter(t=>{
          const old=previousPositions.get(t.id);
          return old&&old.cid===t.cid&&previousMap.combat.cur===t.id;
        });
      }
      const geometry=require('../exploration').doorMap(field.meta(previousMap),r.story?.doors,previousMap);
      if(geometry&&clean.map.bg.src===previousSrc)clean.map.tokens=clean.map.tokens.filter(t=>{
        const origin=previousPositions.get(t.id);
        if(!geometry.walkable.includes(t.x+','+t.y))return false;
        return !origin||origin.x===t.x&&origin.y===t.y||!!RulesEngine.route(geometry,origin,t,previousMap.tokens.filter(v=>v.id!==t.id&&(previousMap.combat.on||r.story?.autoPortals===false||!geometry.portals.some(p=>p.x===t.x&&p.y===t.y&&v.x===p.x&&v.y===p.y))));
      });
      const next=mergeState(base,clean);
      if(base&&next.resetAt!==base.resetAt){r.scenes={};r.narrative=null;r.slotBook=[];r.inventory=null;r.stage=null;r.freeBattle=null;r.dndCombat=null;const seed=crypto.randomUUID();r.story={npcSeed:seed,evidence:field.evidence(seed)};}
      field.store(r,base,next);
      if(ws._role!=='gm'&&geometry&&r.story?.autoPortals!==false){
        for(const t of next.map.tokens){
          const old=previousPositions.get(t.id);
          if(old&&old.x===t.x&&old.y===t.y)continue;
          const gate=geometry.portals.find(p=>p.x===t.x&&p.y===t.y);
          if(!gate||!next.chars.some(c=>c.id===t.cid&&c.ownerUid===ws._uid))continue;
          try{commitStory(room,field.act(r,{uid:ws._uid,role:'player'},{action:'portal',target:gate.target,tokenId:t.id}));return;}
          catch(err){send(ws,{type:'notice',message:err.message});}
        }
      }
      r.rev = (r.rev || 0) + 1;
      r.updated = Date.now();
      r.active = Date.now();
      persist();
      broadcast(room, w => ({
        type: 'state', state: stateFor(w, r.state), rev: r.rev, from: nick,
        fromUid: senderUid, at: r.updated, peers: peersOf(room), members:roomService.publicMembers(r)
      }));

    } else if(msg.type==='map-ping'){
      const size=r.state?.map?.size || 20;
      if(!Number.isInteger(msg.x)||!Number.isInteger(msg.y)||msg.x<0||msg.y<0||msg.x>=size||msg.y>=size)return;
      if(ws._role!=='gm' && r.state?.map?.fog?.on && !r.state.map.fog.cells[msg.x+','+msg.y])return;
      if(Date.now()-(ws._lastMapPing || 0)<800)return;ws._lastMapPing=Date.now();
      broadcast(room,()=>({type:'map-ping',x:msg.x,y:msg.y,nick:ws._nick}));
    } else if (msg.type === 'sync') {           // 客户端要求重新对齐
      send(ws, {
        type: 'init', state: stateFor(ws, r.state), rev: r.rev, peers: peersOf(room),
        nick:ws._nick, uid, role:ws._role, members:roomService.publicMembers(r), serverTime: Date.now()
      });
    } else if (msg.type === 'ping') {
      send(ws, { type: 'pong', at: Date.now() });
    }
  });

  ws.on('close', () => {
    r.clients.delete(ws);
    if(!r.clients.size)lobby?.disconnected(room);
    r.active = Date.now();
    broadcast(room, () => ({ type: 'peer', peers: peersOf(room), members:roomService.publicMembers(r), note: nick + ' 离开了房间' }));
  });
  ws.on('error', () => {});
});

/* ---------- 空闲房间回收 ---------- */
setInterval(() => {
  const cutoff = Date.now() - LIMIT.idleMs;
  let changed = false;
  for (const [k, v] of Object.entries(rooms)) {
    if (v.clients.size === 0 && v.active < cutoff) {
      delete rooms[k];
      changed = true;
      console.log('[room] 回收空闲房间:', k);
    }
  }
  if (changed) persist();
}, 10 * 60 * 1000).unref();

/* ---------- 优雅退出：退出前落盘 ---------- */
let closing = false;
function shutdown(sig) {
  if (closing) return;
  closing = true;
  console.log('[server] 收到 ' + sig + '，正在保存房间状态…');
  flushState();
  webFriends.close();
  try { tunnel?.kill();guestServer?.close(); } catch {}
  try { wss.close(); } catch (e) {}
  try { server.close(); } catch (e) {}
  setTimeout(() => process.exit(process.exitCode||0), 200);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', err => { console.error('[fatal]', err); flushState(); });

try {
  const saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8').replace(/^\uFEFF/, ''));
  for (const [k, v] of Object.entries(saved)) {
    const st = v && v.state ? v.state : v;
    rooms[k] = {
      dndCombat:null,slotBook:v.slotBook||[],inventory:v.inventory||null,freeBattle:v.freeBattle||null,stage:v.stage||null,narrative:v.narrative||null,teamApi:v.teamApi||null,setup:v.setup||null,single:!!v.single,playerLimit:v.playerLimit||23,state: restoreBoard(st), scenes:Object.fromEntries(Object.entries(v.scenes || {}).slice(0,24).map(([id,map])=>[id,sanitizeMap(map)])),story:{...v.story,aiHost:{enabled:false}}, members:Array.isArray(v.members)?v.members:[], system:v.system || st?.system || 'coc',
      rev: Number(v && v.rev) || 1,
      clients: new Set(),
      updated: Number(v && v.updated) || Date.now(),
      active: Number(v && v.updated) || Date.now()
    };
    try{require('./narrative-scenarios').restoreShortBoard(rooms[k]);}
    catch(error){console.warn('[state] preserved original board:',error.message);}
  }
  console.log('[state] loaded rooms:', Object.keys(rooms).join(', ') || '(none)');
} catch (e) { console.log('[state] no saved state, starting fresh'); }


if(remotePlay){
 server.once('error',err=>{console.error(err.code==='EADDRINUSE'?'异地联机已启动或 8788 端口被占用。':'无法启动本地游戏服务');process.exit(1)});
 guestServer.once('error',()=>{console.error('无法启动访客入口');process.exit(1)});
}
server.listen(PORT, remotePlay?'127.0.0.1':'0.0.0.0', () => {
  if(remotePlay){
    guestServer.listen(0,'127.0.0.1',()=>{
      tunnel=require('./friends-tunnel').start(guestServer.address().port,PORT,url=>{friendsUrl=url},message=>{
        if(closing)return;
        console.error(message);process.exitCode=1;shutdown('联机入口关闭');
      });
    });
    return;
  }
  console.log(`[server] 界外 / Outsider联机服务已启动: http://0.0.0.0:${PORT}`);
  console.log(`[server] 静态目录: ${WEB_ROOT}（/server 不对外）`);
});

