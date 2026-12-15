/* ============ 界外 / Outsider · 本地跑团桌面 ============ */
(function(){
'use strict';

const $  = (s,el=document)=>el.querySelector(s);
const $$ = (s,el=document)=>Array.from(el.querySelectorAll(s));
const now = ()=>Date.now();
const timeStr = (ts=new Date())=>ts.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});

// 本机唯一标识：联机时用于判断"哪些消息是我发的"、以及暗骰只回传给本人
let UID = (function(){
  try{
    let u = localStorage.getItem('ew_uid');
    if(!u){ u = 'u_'+Date.now().toString(36)+Math.random().toString(36).slice(2,8); localStorage.setItem('ew_uid', u); }
    return u;
  }catch(e){ return 'u_'+Math.random().toString(36).slice(2,10); }
})();
window.EW_UID = UID;

/* ---------- 通用 UI ---------- */
let toastTimer;
let diceAdvMode = null;      // DND 优势/劣势：'adv' | 'dis' | null（面板上的开关）
let cocDifficulty='normal';
try{cocDifficulty=localStorage.getItem('ew_coc_difficulty') || 'normal';}catch{}
if(!['normal','hard','extreme'].includes(cocDifficulty))cocDifficulty='normal';
let cocBonusMode = null;     // COC 奖励/惩罚骰：'bonus' | 'penalty' | null（面板上的开关）
let lastCheck = null;        // 最近一次技能检定 { cmd, label, at }，供「↻ 再投」复用
let lastExprAt = 0;          // 最近一次纯骰式投掷的时间，用来判断「再投」该重放哪一个
// 武器攻击：先记下「这把武器的伤害骰」，紧接着的那次检定卡就能带上「投伤害」按钮
let pendingWeapon = null;
function toast(msg){
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>t.classList.remove('show'), 2200);
}
function openModal(title, bodyHTML, footHTML){
  $('#modal').classList.remove('builder-modal');
  $('#modalTitle').textContent = title;
  $('#modalBody').innerHTML = bodyHTML;
  $('#modalBody').scrollTop = 0;     // 再次打开时不要沿用上一次的滚动位置
  $('#modalFoot').innerHTML = footHTML || '<button class="btn" data-close>关闭</button>';
  $('#modalBackdrop').classList.add('show');
}
function closeModal(){ $('#modalBackdrop').classList.remove('show'); }

/* ===== 骰子引擎 ===== */
// 随机数：优先 crypto（拒绝采样，避免取模偏差），不可用时退回 Math.random
function rnd(n){
  n = Math.max(2, Math.floor(n) || 2);
  const c = window.crypto || window.msCrypto;
  if(c && c.getRandomValues){
    try{
      const buf = new Uint32Array(1);
      const limit = Math.floor(0x100000000 / n) * n;
      for(let i=0;i<64;i++){
        c.getRandomValues(buf);
        if(buf[0] < limit) return buf[0] % n + 1;
      }
    }catch(e){ /* 落到 Math.random */ }
  }
  return Math.floor(Math.random()*n) + 1;
}

// 骰式解析：2d6+1d4+3 / 4d6kh3 / d20 / 1d100 / 2d6-1
// 只解析不投掷，便于先校验表达式是否合法
function parseDiceExpr(expr){
  const s = String(expr==null?'':expr).toLowerCase().replace(/\s+/g,'');
  if(!s || s.length>60) return null;
  const parts = [];
  let i = 0, sign = 1, diceCount = 0;
  while(i < s.length){
    const rest = s.slice(i);
    let m;
    if((m = rest.match(/^([+-])/))){ sign = m[1]==='-' ? -1 : 1; i += 1; continue; }
    if((m = rest.match(/^(\d*)d(\d+)(?:(kh|kl)(\d+))?/))){
      const count = Math.min(parseInt(m[1]||'1')||1, 50);
      const sides = parseInt(m[2]);
      if(sides < 2 || sides > 1000) return null;
      let keep = null, mode = null;
      if(m[3]){
        keep = Math.min(Math.max(parseInt(m[4])||1, 1), count);
        mode = m[3];
        if(keep >= count) keep = null;     // 全取等于不取，省掉高亮
      }
      diceCount += count;
      if(diceCount > 100) return null;
      parts.push({ kind:'dice', sign, count, sides, keep, mode });
      i += m[0].length; sign = 1; continue;
    }
    if((m = rest.match(/^(\d+)/))){
      if(m[1].length > 4) return null;
      parts.push({ kind:'const', sign, value:parseInt(m[1]) });
      i += m[0].length; sign = 1; continue;
    }
    return null;
  }
  return parts.length ? { parts } : null;
}
function isRollable(expr){ return !!parseDiceExpr(expr); }
function normalizeExpr(expr){ return String(expr||'').toLowerCase().replace(/\s+/g,''); }

// 执行解析结果：逐项投掷并汇总，保留 rolls/sides/modifier 兼容旧渲染
function execDice(plan){
  if(!plan) return null;
  const parts = [], allRolls = [];
  let total = 0, modifier = 0, sides = 0;
  for(const p of plan.parts){
    if(p.kind === 'const'){
      modifier += p.sign * p.value;
      total += p.sign * p.value;
      parts.push({ kind:'const', sign:p.sign, value:p.value, subtotal:p.sign*p.value });
      continue;
    }
    if(!sides) sides = p.sides;
    const rolls = [];
    for(let i=0;i<p.count;i++) rolls.push(rnd(p.sides));
    allRolls.push(...rolls);
    let kept = null, sum;
    if(p.keep){
      kept = rolls.slice().sort((a,b)=> p.mode==='kh' ? b-a : a-b).slice(0, p.keep);
      sum = kept.reduce((a,b)=>a+b, 0);
    } else {
      sum = rolls.reduce((a,b)=>a+b, 0);
    }
    total += p.sign * sum;
    parts.push({ kind:'dice', sign:p.sign, count:p.count, sides:p.sides,
                 keep:p.keep, mode:p.mode, rolls, kept, subtotal:p.sign*sum });
  }
  const keepPart = parts.find(p=>p.kept);
  return {
    parts, rolls:allRolls, sides, modifier, total,
    count: allRolls.length,
    kept: keepPart ? keepPart.kept : null,
    dropMode: keepPart ? keepPart.mode : null
  };
}
// 旧接口
function parseDice(expr){ return execDice(parseDiceExpr(expr)); }

// 裸骰式识别：从聊天文本里抠出骰子表达式（允许前后有文字）
const DICE_EXPR_RE = /\d*d\d+(?:(?:kh|kl)\d+)?(?:\s*[+-]\s*\d+(?:d\d+)?(?:(?:kh|kl)\d+)?)*/i;
function extractDiceExpr(text){
  const m = String(text||'').match(DICE_EXPR_RE);
  return m ? normalizeExpr(m[0]) : null;
}

// 按规则体系的常用骰：COC 重 d100 / d6，DND 重 d20 / 生成属性
const DICE_PRESETS = {
  coc: [
    { expr:'1d100', label:'d100' }, { expr:'2d6', label:'2d6' },
    { expr:'1d6', label:'d6' }, { expr:'1d10', label:'d10' },
    { expr:'1d8', label:'d8' }, { expr:'1d4', label:'d4' }
  ],
  dnd: [
    { expr:'d20', label:'d20' }, { expr:'2d6', label:'2d6' },
    { expr:'4d6kh3', label:'4d6kh3' }, { expr:'1d8', label:'d8' },
    { expr:'1d12', label:'d12' }, { expr:'1d6', label:'d6' }
  ]
};
const DICE_MAIN = { coc:'1d100', dnd:'d20' };

// 统一投掷入口：解析→记录→推送→日志→展示（所有投骰都走这里，便于记忆"再投"）
function rollExpression(expr, secret, label){
  const data = parseDice(expr);
  if(!data){ toast('骰式无效，例如 2d6+3、d20、4d6kh3、2d6+1d4'); return false; }
  if(label) data.label = String(label).slice(0,24);      // 例如武器名，显示在卡片标题上
  const clean = normalizeExpr(expr);
  state.lastRoll = clean;
  lastExprAt = now();
  const author = currentAuthor();
  const isSecret = !!secret;
  pushMessage({ type:'roll', author, self:true, role:state.isGM?'gm':'', secret:isSecret, data });
  addLog('ROLL', `${author} 投掷 ${data.label?data.label+' ':''}${data.count}d${data.sides} = ${data.total}` + (data.parts.length>1?'（'+clean+'）':''), 'roll');
  showDiceResult(data, isSecret, clean);
  addDiceHistory({ cmd:'/roll '+clean, label:(label?label+' · ':'')+clean, total:data.total, secret:isSecret });
  save();
  return true;
}

// 渲染骰子面板（按当前规则体系）
function renderDicePanel(){
  const sys = state.system==='dnd' ? 'dnd' : 'coc';
  const mainExpr = DICE_MAIN[sys];
  const mainBtn = document.getElementById('dieMain');
  if(mainBtn){ mainBtn.dataset.expr = mainExpr; mainBtn.querySelector('.die-main-face').textContent = mainExpr.replace(/^\d*d/,'d'); }
  const quick = document.getElementById('diceQuick');
  if(quick){
    quick.innerHTML = DICE_PRESETS[sys].map(p=>
      `<button class="die die-sm" data-expr="${p.expr}" title="投 ${p.expr}">${p.label}</button>`).join('');
  }
  renderDiceModes(sys);
  const autoBox = document.getElementById('autoCheck');
  if(autoBox) autoBox.checked = state.autoCheck !== false;
}

// 面板上的「检定模式」随规则体系换：COC 给奖励/惩罚骰，DND 给优势/劣势 + DC
// 这些开关都是「下一次检定」的一次性状态，用掉即清空，免得下次忘记关
function renderDiceModes(sys){
  const row = document.getElementById('diceAdvRow');
  if(row){
    row.innerHTML = sys==='dnd'
      ? `<button type="button" class="adv-chip" data-act="adv" title="下一次 d20 检定掷两个取高">▲ 优势</button>
         <button type="button" class="adv-chip" data-act="dis" title="下一次 d20 检定掷两个取低">▼ 劣势</button>
         <button type="button" class="adv-chip adv-chip-act" data-act="contest" title="对抗检定">⚔ 对抗</button>`
      : `<button type="button" class="adv-chip" data-act="bonus" title="下一次手动检定额外掷十位骰、取较优">＋ 奖励骰</button>
         <button type="button" class="adv-chip" data-act="penalty" title="下一次手动检定额外掷十位骰、取较劣">− 惩罚骰</button>
         <button type="button" class="adv-chip adv-chip-act" data-act="san" title="理智检定（COC）">🧠 理智</button>
         <button type="button" class="adv-chip adv-chip-act" data-act="contest" title="对抗检定">⚔ 对抗</button>`;
  }

  const dcRow = document.getElementById('diceDcRow');
  if(dcRow){
    if(sys!=='dnd'){
      dcRow.style.display='';dcRow.innerHTML='<span class="dc-label">难度</span>'+[['normal','普通'],['hard','困难'],['extreme','极限']].map(([id,name])=>`<button type="button" class="adv-chip" data-coc-difficulty="${id}">${name}</button>`).join('');
      dcRow.querySelectorAll('[data-coc-difficulty]').forEach(button=>button.onclick=()=>{cocDifficulty=button.dataset.cocDifficulty;try{localStorage.setItem('ew_coc_difficulty',cocDifficulty);}catch{}syncDiceChips();});
    }
    else{
      dcRow.style.display='';
      dcRow.innerHTML = `<span class="dc-label">DC</span>`
        + [5,10,15,20,25,30].map(n=>`<button type="button" class="adv-chip" data-dc="${n}">${n}</button>`).join('')
        + `<input id="dndDcInput" type="number" min="1" max="40" value="${state.dndDC||10}" title="自定义 DC（点击技能检定即用）">`;
      const inp = dcRow.querySelector('#dndDcInput');
      inp.oninput = ()=>{
        state.dndDC = Math.max(1, Math.min(40, parseInt(inp.value)||10));
        save(); syncDiceChips();
      };
    }
  }
  syncDiceChips();
}

// 只切 active 类，不重建按钮——否则点一下按钮会在动画中途被换掉
function syncDiceChips(){
  previewCheck();
  const sys = state.system==='dnd' ? 'dnd' : 'coc';
  const mode = sys==='dnd' ? diceAdvMode : cocBonusMode;
  $$('#diceAdvRow [data-act]').forEach(b=>b.classList.toggle('active', b.dataset.act===mode));
  $$('#diceDcRow [data-coc-difficulty]').forEach(b=>b.classList.toggle('active',b.dataset.cocDifficulty===cocDifficulty));
  $$('#diceDcRow [data-dc]').forEach(b=>b.classList.toggle('active', parseInt(b.dataset.dc)===(state.dndDC||10)));
}

// COC 技能检定：按 rules-data 中的成功等级表逐条判定（数据驱动）
// rule.type: exact | ratio | lteSkill | fumble | else
function matchLevel(rule, d, sv){
  switch(rule.type){
    case 'exact':    return d === rule.value;
    case 'ratio':    return d <= Math.max(rule.min||0, Math.floor(sv/rule.divisor));
    case 'lteSkill': return d <= sv;
    case 'fumble':   return d === rule.always || (sv < rule.skillBelow && d >= rule.lowSkillThreshold);
    case 'else':     return true;
    default:         return false;
  }
}
// 技能值归一：0 是合法值（例如未训练的「克苏鲁神话」），不能像以前那样 0 被当成 50
function toSkillValue(v){
  const n = Number(v);
  if(!Number.isFinite(n)) return 50;
  return Math.max(0, Math.min(150, Math.round(n)));
}
function cocCheck(skillValue){
  const d = rnd(100);
  const sv = toSkillValue(skillValue);
  const levels = COC_RULES.skillCheck.levels;
  const level = levels.find(l=>matchLevel(l.rule, d, sv)) || levels[levels.length-1];
  return { d, sv, verdict: level.label, cls: level.cls, levelId: level.id };
}

// 奖励骰 / 惩罚骰：额外掷十位骰，按 keep 取较优/较劣的十位数
// extra：额外骰个数（COC 规则最多 2 个）
function cocCheckWithBonus(skillValue, mode, extra){
  if(mode !== 'bonus' && mode !== 'penalty') return cocCheck(skillValue);
  const sv = toSkillValue(skillValue);
  const bp = COC_RULES.skillCheck.bonusPenalty[mode];
  const extraCount = Math.max(1, Math.min(2, Number(extra)||bp.extraTens||1));
  const ones = rnd(10) - 1;                            // 个位 0-9，掷一次共用
  const tens = [];
  for(let i=0;i<extraCount+1;i++) tens.push((rnd(10) - 1) * 10);
  const selected = RulesEngine.percentile(ones,tens,mode);
  const chosen = selected.chosenTens;
  const d = selected.d;                     // 00+0 记作 100
  const levels = COC_RULES.skillCheck.levels;
  const level = levels.find(l=>matchLevel(l.rule, d, sv)) || levels[levels.length-1];
  return { d, sv, verdict: level.label, cls: level.cls, levelId: level.id,
           bonus: extraCount>1 ? bp.name+' ×'+extraCount : bp.name,
           bonusMode: mode, ones, allTens: tens, chosenTens: chosen };
}

// 属性检定（力量/敏捷…）与幸运检定：直接拿属性值当技能值
function cocAttributeCheck(c, name){
  if(!c) return null;
  const key = String(name||'').toLowerCase();
  if(name==='幸运' || key==='luck') return cocCheck(c.luck!=null?c.luck:50);
  const attr = COC_RULES.attributes.find(a=>
    a.name===name || a.abbr.toLowerCase()===key || a.key===key);
  if(!attr) return null;
  return cocCheck(c[attr.key]);
}

// 对抗检定：比较双方成功等级，返回胜方
function cocContest(skillA,skillB){
  const a=cocCheck(skillA),b=cocCheck(skillB);
  const tieRolls=a.levelId===b.levelId && skillA===skillB?[rnd(100),rnd(100)]:null;
  const winner=RulesEngine.opposed(a,b,skillA,skillB,tieRolls);
  return {a,b,winner,tieRolls};
}

/* ===== DND 5e 检定引擎 ===== */
// 属性修正值 = floor((score - 10) / 2)
function abilityMod(score){
  const n=Number(score);return Math.floor(((Number.isFinite(n)?n:10)-10)/2);
}
// d20 检定：d20 + 修正 [+熟练] 对比 DC；支持优势/劣势、自然20/1
function dndCheck(mod, opts){
  opts=opts || {};
  const adv=opts.adv==='adv' || opts.adv===true,dis=opts.dis==='dis' || opts.dis===true;
  const rolls=Array.from({length:adv!==dis?2:1},()=>rnd(20));
  const dc=opts.dc!=null?Number(opts.dc):10;
  const result=RulesEngine.d20(rolls,Number(mod)||0,dc,{adv,dis,attack:opts.attack});
  const level=DND_RULES.skillCheck.levels.find(l=>l.id===result.levelId);
  return {...result,rolls,mod:Number(mod)||0,dc,verdict:level.label,cls:level.cls};
}
// 对抗检定：各掷 d20+修正，高者胜
function dndContest(modA, modB){
  const a = dndCheck(modA,{dc:0}), b = dndCheck(modB,{dc:0});
  const winner = a.total>b.total ? 'A' : (b.total>a.total ? 'B' : 'tie');
  return { a, b, winner };
}

/* 掷骰卡片渲染：所有来自 data 的字段都要当成不可信输入（联机时可能是别人推来的） */
const numOr = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : (d || 0); };
const safeCls = v => /^v-[a-z-]{1,20}$/.test(String(v||'')) ? v : 'v-normal';
const diceArr = v => Array.isArray(v) ? v.map(x=>numOr(x)) : [];

function termLabel(p, first){
  const sign = p.sign < 0 ? '−' : (first ? '' : '+');
  if(p.kind === 'const') return sign + numOr(p.value);
  const mode = (p.mode === 'kh' || p.mode === 'kl') ? p.mode : '';
  return sign + numOr(p.count,1) + 'd' + numOr(p.sides,6) + (p.keep ? mode + numOr(p.keep) : '');
}
function exprLabel(data){
  return (data.parts||[]).map((p,i)=>termLabel(p, i===0)).join(' ');
}

// 武器攻击检定成功后，卡片上直接给一个「投伤害」按钮
function weaponFollowHTML(data, successCls){
  const wp = (data && data.weapon && typeof data.weapon === 'object') ? data.weapon : null;
  if(!wp || !wp.dmg) return '';
  const name = String(wp.name || '武器').slice(0, 20);
  const critical=data.dnd?.attack && data.dnd?.levelId==='critical';
  const damage=critical?RulesEngine.criticalDamage(wp.dmg):wp.dmg;
  if(critical && (!damage || !isRollable(damage)))return '<div class="roll-followup muted">暴击：该伤害表达式需 GM 手动计算骰数翻倍</div>';
  if(/^v-(crit-)?success$/.test(String(successCls||''))){
    return `<div class="roll-followup"><button type="button" class="btn btn-ghost" data-roll-dmg="${esc(damage)}" data-roll-name="${esc(name)}" title="投 ${esc(name)} 的伤害">🎲 ${critical?'暴击':'命中'} · 投伤害 ${esc(damage)}</button></div>`;
  }
  return `<div class="roll-followup muted">未命中 · 这张卡不结算伤害</div>`;
}

function rollCardHTML(data, secret){
  if(!data || typeof data !== 'object') return '<div class="roll-card"><div class="roll-title">（无效的投骰数据）</div></div>';
  const secretTag = secret ? ' <span class="roll-secret">🔒 暗骰</span>' : '';
  const autoWord = (data.auto && typeof data.auto==='object') ? String(data.auto.word||'').slice(0,12) : '';
  const autoTag = autoWord ? ` <span class="roll-auto" title="由「${esc(autoWord)}」自动识别">⚡ ${esc(autoWord)}</span>` : '';

  if(data.fieldRoll){
    const f=data.fieldRoll;
    return '<div class="roll-card"><div class="roll-title">现场 · '+esc(f.skill)+'</div><div class="roll-total">'+numOr(f.roll)+'</div><div class="roll-detail">'+esc(f.detail)+'</div></div>';
  }
  if(data.death){
    const d=data.death;
    return `<div class="roll-card"><div class="roll-title">死亡豁免${secretTag}</div><div class="roll-main"><span class="roll-total">${numOr(d.roll)}</span></div><div class="roll-detail">${d.hp?'自然 20：恢复 1 HP':d.dead?'三次失败：死亡':d.stable?'三次成功：稳定':`成功 ${numOr(d.successes)}/3 · 失败 ${numOr(d.failures)}/3`}</div></div>`;
  }
  if(data.dnd && typeof data.dnd === 'object'){
    const d = data.dnd;
    const rolls = diceArr(d.rolls);
    const modeText = (d.mode==='优势' || d.mode==='劣势') ? d.mode : '';
    const modeLabel = modeText ? ` · ${modeText}` : '';
    const detail = rolls.length>1
      ? `掷骰 [${rolls.join(', ')}] 取${modeText==='优势'?'高':'低'} · ` : '';
    return `<div class="roll-card ${secret?'secret':''}">
      <div class="roll-title">${data.save?'豁免检定':d.attack?'攻击检定':'属性检定'} · ${esc(data.skill)}${modeLabel}${autoTag}${secretTag}</div>
      <div class="roll-main">
        <span class="roll-total">${numOr(d.total)}</span>
        <span class="roll-formula">= d20(${numOr(d.d20)}) ${numOr(d.mod)>=0?'+':''}${numOr(d.mod)} / ${d.attack?'AC':'DC'} ${numOr(d.dc)}</span>
      </div>
      <span class="roll-verdict ${safeCls(d.cls)}">${esc(d.verdict)}</span>
      <div class="roll-detail">${detail}${d.attack?'攻击：自然 20 命中且暴击，自然 1 失手':'技能/豁免按总点数对比 DC，自然 20/1 不自动决定结果'}</div>
      ${weaponFollowHTML(data, d.cls)}
    </div>`;
  }

  if(data.coc && typeof data.coc === 'object'){
    const c = data.coc;
    const level = COC_RULES.skillCheck.levels.find(l=>l.id===c.levelId);
    const bonus = (c.bonusMode==='bonus' || c.bonusMode==='penalty')
      ? `<span class="roll-secret">${c.bonusMode==='bonus'?'奖励骰':'惩罚骰'}</span>` : '';
    const tens = diceArr(c.allTens);
    const tensLine = tens.length
      ? `<div class="roll-detail">十位掷骰 [${tens.join(', ')}] → 取${c.bonusMode==='bonus'?'低':'高'} ${numOr(c.chosenTens)} ＋ 个位 ${numOr(c.ones)} ＝ ${numOr(c.d)}${numOr(c.d)===100?'（00 记作 100）':''}</div>`
      : '';
    return `<div class="roll-card ${secret?'secret':''}">
      <div class="roll-title">技能检定 · ${esc(data.skill)}${bonus}${autoTag}${secretTag}</div>
      <div class="roll-main">
        <span class="roll-total">${numOr(c.d)}</span>
        <span class="roll-formula">/ 技能值 ${numOr(c.sv)}</span>
      </div>
      <span class="roll-verdict ${safeCls(c.cls)}">${esc(c.verdict)}</span>
      ${c.reason?'<div class="roll-detail">'+esc(c.reason)+'</div>':''}
      ${tensLine}
      ${level?`<div class="roll-detail">判定依据：${level.note}</div>`:''}
      ${weaponFollowHTML(data, c.cls)}
    </div>`;
  }

  if(data.san && typeof data.san === 'object'){
    const s = data.san;
    const success = !!s.success;
    return `<div class="roll-card san-card ${secret?'secret':''}">
      <div class="roll-title">理智检定 · 损失 ${esc(s.spec||'—')}${secretTag}</div>
      <div class="roll-main">
        <span class="roll-total">${numOr(s.d)}</span>
        <span class="roll-formula">/ 当前理智 ${numOr(s.sv)}</span>
      </div>
      <span class="roll-verdict ${success?'v-success':'v-fail'}">${success?'理智稳住':'理智动摇'}</span>
      <div class="roll-detail">损失 ${numOr(s.loss)} 点 · 理智 ${numOr(s.before)} → ${numOr(s.after)}</div>
      ${s.intCheck?`<div class="roll-warn">INT ${numOr(s.intCheck.d)}/${numOr(s.intCheck.sv)}：${s.intCheck.understands?'临时疯狂 '+numOr(s.intCheck.hours)+' 小时（由 GM 处理表现）':'暂时未理解恐怖，未陷入临时疯狂'}</div>`:s.insanity?`<div class="roll-warn">单次损失 ≥5，需做 INT 检定判断是否临时疯狂</div>`:''}
      ${numOr(s.after)<=0?`<div class="roll-warn">理智归零：角色陷入永久疯狂</div>`:''}
    </div>`;
  }

  if(data.contest && typeof data.contest === 'object'){
    const ct = data.contest;
    const side = (x, tag) => {
      x = x && typeof x === 'object' ? x : {};
      return `<div class="contest-side ${ct.winner===tag?'win':''}">
        <div class="cs-name">${esc(x.label)}</div>
        <div class="cs-main">${numOr(x.main)}<small>${esc(x.sub)}</small></div>
        <div class="cs-verdict ${safeCls(x.cls)}">${esc(x.verdict)}</div>
      </div>`;
    };
    return `<div class="roll-card contest-card ${secret?'secret':''}">
      <div class="roll-title">对抗检定${secretTag}</div>
      <div class="contest-grid">${side(ct.a,'A')}${side(ct.b,'B')}</div>
      <div class="roll-detail">${ct.tieBreak?'同技能同等级另掷 D100：'+diceArr(ct.tieBreak).join(' / '):''}</div><div class="contest-result">${ct.winner==='tie'?'平局，由守密人裁定':(ct.winner==='A'?'左侧胜出':'右侧胜出')}</div>
    </div>`;
  }

  // 普通骰：支持多项
  const parts = Array.isArray(data.parts) ? data.parts : [];
  const detail = parts.map(p=>{
    if(!p || typeof p !== 'object') return '';
    if(p.kind === 'const') return `${p.sign<0?'−':'+'} ${numOr(p.value)}`;
    const kept = Array.isArray(p.kept) ? ` → ${p.mode==='kh'?'取高':'取低'}[${diceArr(p.kept).join(', ')}]` : '';
    return `${p.sign<0?'−':''}${numOr(p.count,1)}d${numOr(p.sides,6)} [${diceArr(p.rolls).join(', ')}]${kept}`;
  }).filter(Boolean).join('<br>');
  const title = (data.label ? data.label+' · ' : '') + (parts.length ? `投掷 ${exprLabel(data)}` : '投掷');
  return `<div class="roll-card ${secret?'secret':''}">
    <div class="roll-title">${esc(title)}${secretTag}</div>
    <div class="roll-main">
      <span class="roll-total">${numOr(data.total)}</span>
      <span class="roll-formula">${numOr(data.count)} 颗骰</span>
    </div>
    ${detail?`<div class="roll-detail">${detail}</div>`:''}
  </div>`;
}

/* ===== 状态存储 ===== */
const entryStorageParams=new URLSearchParams(location.search);
const entryStorageSystem=['dnd','coc'].includes(entryStorageParams.get('system'))?entryStorageParams.get('system'):'';
const STORE_KEY=entryStorageSystem?(entryStorageParams.get('prepare')==='1'&&!entryStorageParams.get('room')?'outsider_prepare_v1_':'outsider_save_v1_')+entryStorageSystem:'outsider_save_v1';
// 分世界与准备草稿保存；旧存档原样保留，仅迁移与当前体系一致的正常会话。
try{
 if(localStorage.getItem(STORE_KEY)===null&&entryStorageParams.get('prepare')!=='1'){
  const old=localStorage.getItem('outsider_save_v1')||localStorage.getItem('eldritch_whisper_save_v1');
  if(old){const previous=JSON.parse(old);if((!entryStorageSystem||previous.system===entryStorageSystem)&&(!previous.narrativeStage?.system||previous.narrativeStage.system===previous.system))localStorage.setItem(STORE_KEY,old);}
 }
}catch{}
let state = loadState();
let evidenceSeed,localEvidence;
function prepareEvidence(){
 if(window.EW_NET?.enabled)return;
 state.npcSeed||=Math.random().toString(36).slice(2);
 const version=JSON.stringify([state.npcSeed,state.fieldCase]);
 if(evidenceSeed!==version){
  localEvidence=[Fieldwork.buildEvidence(window.EXTRA_MAPS,state.npcSeed)];
  if(Fieldwork.caseTitles(state.system).includes(state.fieldCase))localEvidence.push(Fieldwork.buildEvidence(window.EXTRA_MAPS,state.npcSeed,state.fieldCase));
  evidenceSeed=version;
 }
}
prepareEvidence();

function defaultState(){
  return {
    system: 'coc',                 // 当前规则体系：'coc' | 'dnd'
    chars: [],
    activeCharId: null,
    messages: [],
    logs: [],
    map: { size:20, cells:{}, tokens:[], rm:{}, at:0, bg:{ src:'assets/maps/stage/blank.svg', fit:'contain', dim:0 }, fog:{ on:false, cells:{}, resetAt:0 }, combat:{ on:false, round:1, cur:'', at:0, acted:[] } },
    gmNotes:'', gmTheme:'浓雾笼罩的废弃小镇', gmTone:'eerie',
    sceneName:'跑团桌面', sceneSnapshots:{}, isGM:false, round:1,
    playMode:'narrative',autoCheck: false, dndDC: 10,
    gmOutput:'', lastRoll:'', resetAt:0
  };
}
function loadState(){
  try{
    const raw = localStorage.getItem(STORE_KEY);
    if(!raw) return defaultState();
    return normalizeState(JSON.parse(raw));
  }catch(e){ return defaultState(); }
}

// 地图数据规范化：cells 每格带时间戳（v=1 有标记 / v=0 已擦除），棋子与墓碑同理。
// 时间戳是为了联机合并——两个人同时改地图时，服务器能按"谁更晚"逐格取舍，而不是整块覆盖。
function normalizeMap(m){
  const out = { size:20, cells:{}, tokens:[], rm:{}, at:0 };
  if(!m || typeof m!=='object') return out;
  out.size = Math.max(8, Math.min(60, parseInt(m.size)||20));
  out.at = parseInt(m.at)||0;

  const cells = (m.cells && typeof m.cells==='object' && !Array.isArray(m.cells)) ? m.cells : {};
  let n = 0;
  for(const k of Object.keys(cells)){
    if(n++ > 4000) break;
    if(!/^\d{1,2},\d{1,2}$/.test(k)) continue;
    const xy = k.split(',').map(Number);
    if(xy[0] >= out.size || xy[1] >= out.size) continue;      // 改小网格后越界的标记直接丢弃
    const v = cells[k];
    if(v === 'mark') out.cells[k] = { v:1, t:0 };             // 老存档：字符串标记
    else if(v && typeof v === 'object') out.cells[k] = { v: v.v?1:0, t: parseInt(v.t)||0 };
  }

  if(Array.isArray(m.tokens)){
    out.tokens = m.tokens.filter(t => t && t.id && Number.isFinite(t.x) && Number.isFinite(t.y))
      .slice(0, 200)
      .map(t => ({
        id: String(t.id).slice(0, 40),
        x: Math.min(out.size-1, Math.max(0, t.x|0)),
        y: Math.min(out.size-1, Math.max(0, t.y|0)),
        kind: t.kind === 'npc' ? 'npc' : 'pc',
        name: t.name ? String(t.name).slice(0, 24) : '',
        templateId:String(t.templateId||'').slice(0,80),
        size:['tiny','small','medium','large','huge','gargantuan'].includes(t.size)?t.size:'medium',
        label: String(t.label || '●').slice(0, 2),
        color: /^#[0-9a-f]{3,8}$/i.test(t.color) ? t.color : '#7a4a8a',
        cid: t.cid ? String(t.cid).slice(0, 40) : '',
        // 战斗数据：血量与先攻。没有这两项的老棋子照样能拖动，只是不显示血条
        hp: t.hp==null ? null : Math.max(0, Math.min(999, parseInt(t.hp)||0)),
        hpMax: t.hpMax==null ? null : Math.max(0, Math.min(999, parseInt(t.hpMax)||0)),
        init: t.init==null ? null : Math.max(-99, Math.min(99, parseInt(t.init)||0)),
        t: parseInt(t.t)||0
      }));
  }

  if(m.rm && typeof m.rm==='object' && !Array.isArray(m.rm)){
    for(const id of Object.keys(m.rm).slice(0, 500)){
      out.rm[id] = parseInt(m.rm[id])||0;
    }
  }
  // 删除时间晚于棋子最后移动 → 视为已删除
  out.tokens = out.tokens.filter(t => !(out.rm[t.id] >= t.t));

  // 探索迷雾：记录"已看见"的格子，没记录的格子由前端盖住
  out.fog = { on: !!(m.fog && m.fog.on), cells: {}, resetAt: parseInt(m.fog && m.fog.resetAt)||0 };
  if(m.fog && m.fog.cells && typeof m.fog.cells === 'object' && !Array.isArray(m.fog.cells)){
    let fn = 0;
    for(const k of Object.keys(m.fog.cells)){
      if(fn++ > 4000) break;
      if(!/^\d{1,2},\d{1,2}$/.test(k)) continue;
      const xy = k.split(',').map(Number);
      if(xy[0] >= out.size || xy[1] >= out.size) continue;   // 改小网格后越界的“已看见”一并丢掉
      out.fog.cells[k] = 1;
    }
  }

  const bg = (m.bg && typeof m.bg === 'object') ? m.bg : {};
  out.bg = {
    src: safeBgSrc(bg.src),
    fit: (bg.fit === 'contain' || bg.fit === 'cover') ? bg.fit : 'cover',
    dim: Math.max(0, Math.min(0.85, Number(bg.dim) || 0))
  };
  out.terrain=window.DndTerrain?.sanitize(m.terrain,out.size)||null;
  // 战斗轮次：开关 / 第几轮 / 当前行动的棋子（存 id 而不是序号，排序变了也不会指错人）
  const cb = (m.combat && typeof m.combat === 'object') ? m.combat : {};
  out.combat = {
    on: !!cb.on,
    round: Math.max(1, Math.min(999, parseInt(cb.round)||1)),
    cur: cb.cur ? String(cb.cur).slice(0, 40) : '',
    at: parseInt(cb.at)||0,
    // 本轮已经行动过的棋子（跳过 / 自动推进都会记进来，轮次刷新时清空）
    acted: Array.isArray(cb.acted)
      ? cb.acted.filter(x=>typeof x === 'string' && x).slice(0, 80).map(x=>String(x).slice(0, 40))
      : []
  };
  // 当前棋子已经被删掉时，战斗里指不到人就退到第一个
  if(out.combat.cur && !out.tokens.some(t=>t.id===out.combat.cur)) out.combat.cur = '';
  return out;
}
// 底图只允许本地素材目录或服务器上传目录，挡掉 data:/javascript: 之类的花招
function safeBgSrc(src){
  const s = String(src || '').trim();
  if(!s) return '';
  if(/^assets\/[\w\-./]+\.(png|jpe?g|webp|gif|svg)$/i.test(s)) return s;
  if(/^\/bg\/[a-f0-9]{8,40}\.(png|jpe?g|webp)$/i.test(s)) return s;
  return '';
}

// 统一把外部数据（本地存档 / 远端房间状态）修成可用形状：
// 老版本存档可能缺字段，直接 Object.assign 会让 renderMap 之类在 undefined 上崩掉
function normalizeState(raw){
  const base = defaultState();
  const s = Object.assign(base, (raw && typeof raw==='object' && !Array.isArray(raw)) ? raw : {});
  s.system = s.system==='dnd' ? 'dnd' : 'coc';
  s.chars = Array.isArray(s.chars) ? s.chars.filter(c=>c && c.id) : [];
  s.messages = Array.isArray(s.messages) ? s.messages : [];
  s.logs = Array.isArray(s.logs) ? s.logs : [];
  s.map = normalizeMap(s.map);if(['暮港 · 小镇总图','跑团桌面'].includes(s.sceneName)&&s.map.bg?.src==='assets/maps/town-square.svg'&&!s.map.at&&!s.map.tokens.length&&!Object.keys(s.map.cells).length&&!s.map.terrain&&!s.narrativeStage?.elements?.length&&!s.narrativeStage?.drawings?.length&&!s.narrativeStage?.hazards?.length&&!Object.keys(s.narrativeStage?.terrain||{}).length&&!s.narrativeScenario&&!s.scriptWorld){s.map.bg={src:'assets/maps/stage/blank.svg',fit:'contain',dim:0};s.sceneName='跑团桌面';}
  s.playMode='narrative';s.map.combat.on=false;if(new URLSearchParams(location.search).get('prepare')==='1'&&!new URLSearchParams(location.search).get('room')){s.isGM=true;s.hostMode='human';s.autoCheck=false;}
  s.round = parseInt(s.round)||1;
  s.autoCheck = s.autoCheck !== false;                       // 缺字段的老存档按开启处理
  s.dndDC = Math.max(1, Math.min(40, parseInt(s.dndDC)||10));
  if(typeof s.gmNotes!=='string') s.gmNotes='';
  if(typeof s.gmTheme!=='string') s.gmTheme=base.gmTheme;
  if(typeof s.sceneName!=='string' || !s.sceneName) s.sceneName=base.sceneName;
  if(!s.activeCharId || !s.chars.some(c=>c.id===s.activeCharId)) s.activeCharId = null;
  return s;
}

// 保存：本地写入与联机广播都做合并，避免边打字边整份 JSON 落盘/上线
let saveTimer = null;
function save(){
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 200);
  if(window.EW_NET && window.EW_NET.enabled && !window.EW_NET.applying){
    window.EW_NET.broadcast(state,!!pendingAction?.move);
  }
}
function flushSave(){
  clearTimeout(saveTimer);
  try{ localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch(e){ toast('保存失败：本地存储空间不足'); }
}
window.addEventListener('beforeunload', flushSave);

// 接收远端状态（由 online.js 调用）
// 聊天取并集：并发发言时，对方推来的整份状态里可能还没有我刚发出的那条，
// 直接覆盖会让自己的消息在本地"消失"（服务器其实已收到）。并集 + ts 排序可消除这个竞态。
function unionMessages(a, b){
  const out = [], seen = new Set();
  const key = m => m.id || (m.time+'|'+m.author+'|'+m.text);
  for(const list of [a||[], b||[]]){
    for(const m of list){
      if(!m || typeof m!=='object') continue;
      const k = key(m);
      if(seen.has(k)) continue;
      seen.add(k); out.push(m);
    }
  }
  out.sort((x,y)=>(x.ts||0)-(y.ts||0));
  return out.slice(-500);
}
function applyRemoteState(remote){
  if(!remote || typeof remote!=='object') return;
  const local = state;
  if(remote.roomRevision!=null&&local.roomRevision!=null&&remote.roomKey===local.roomKey&&remote.roomRevision<local.roomRevision)return;
  acknowledgeMove(remote);
  const next = normalizeState(remote);
  // 房间被显式重置（换世界/清空数据）→ 整体采用远端，不做并集
  const resetByRemote = next.resetAt && next.resetAt !== (local.resetAt||0);
  if(resetByRemote||next.map.bg?.src!==local.map.bg?.src) resetMapHistory();
  if(!resetByRemote){
    // 只并回"本次页面会话里我自己刚发、服务器还没合并进去"的消息：
    // 既避免并发发言时自己的话被对方推送冲掉，也不会把本机其它团的历史灌进这个房间
    const net = window.EW_NET;
    const since = (net && net.enabled) ? (net.sessionStart || 0) : Infinity;
    next.messages = unionMessages(next.messages,
      local.messages.filter(m => m && m.uid===UID && (m.ts||0) >= since));
  }
  next.activeCharId=local.activeCharId;
  if(window.EW_NET && window.EW_NET.enabled)next.isGM=window.EW_NET.role==='gm';
  state = next;
  window.EW_NET.applying = true;
  try{ localStorage.setItem(STORE_KEY, JSON.stringify(state)); }catch(e){}
  renderAll();
  window.EW_NET.applying = false;

}

/* ===== 渲染：角色列表 ===== */
function renderChars(){
  previewCheck();
  const box = document.getElementById('charList');
  const visible = state.chars.filter(c=>(c.system||'coc')===state.system&&(state.isGM||canControlChar(c)));
  // 确保当前选中的角色属于本体系
  if(visible.length && !visible.some(c=>c.id===state.activeCharId)){
    const mine=visible.find(canControlChar);
    state.activeCharId = mine ? mine.id : null;
  }
  if(!visible.length){
    box.innerHTML = state.system==='dnd'
      ? '<div class="char-detail-empty">玩家进入时建立冒险者；主持人可从素材库布置NPC</div>'
      : '<div class="char-detail-empty">玩家进入时建立调查员；守密人可从素材库布置NPC</div>';
  } else {
    box.innerHTML = visible.map(c=>{
      const isDnd = c.system==='dnd';
      const hpPct = Math.max(0,Math.min(100,(c.hp/(c.hpMax||1))*100));
      const second = isDnd
        ? `<div class="vital-bar" title="AC ${c.ac!=null?c.ac:10}"><i class="vital-ac" style="width:${Math.min(100,((c.ac||10)/20)*100)}%"></i></div>`
        : `<div class="vital-bar" title="SAN ${c.san}"><i class="vital-san" style="width:${Math.max(0,Math.min(100,(c.san/99)*100))}%"></i></div>`;
      return `<div class="char-item ${c.id===state.activeCharId?'active':''}" data-char="${c.id}">
        <div class="char-avatar" style="background:${c.color||'#241f28'}">${c.name.slice(0,1)}</div>
        <div class="char-meta">
          <div class="char-name">${esc(c.name)}</div>
          <div class="char-role">${esc(c.role||(isDnd?'冒险者':'调查员'))}</div>
          <div class="char-vitals">
            <div class="vital-bar" title="HP ${c.hp||0}/${c.hpMax||0}"><i class="vital-hp" style="width:${hpPct}%"></i></div>
            ${second}
          </div>
        </div>
      </div>`;
    }).join('');
  }
  const systemLabel = state.system==='dnd'?'名冒险者':'名调查员';
  document.getElementById('charCount').textContent = `${visible.length} ${systemLabel}`;
  renderCharDetail();
  renderDesk();
  const actor=activeChar(),own=actor&&canControlChar(actor);$('#narrativeBag').disabled=!own;$('#narrativeRecords').disabled=!own&&!state.narrativeScenario;$('#narrativeBag').textContent='背包'+(own?' · '+inventory(actor).length:'');
}

function renderCharDetail(){
  const box = document.getElementById('charDetail');
  const c = state.chars.find(x=>x.id===state.activeCharId);
  if(c && !canControlChar(c)){box.className='char-detail char-detail-empty';box.textContent='这是其他玩家的角色，请选择自己的角色';return;}
  if(!c){ box.className='char-detail char-detail-empty'; box.textContent='选择或新建一名角色'; return; }
  box.className='char-detail';
  const isDnd = c.system==='dnd';
  const actions = !state.isGM ? `<small>角色属性由主持人管理</small>` : `<div class="detail-actions">
      <button class="btn" id="btnEditChar">编辑</button>
      <button class="btn btn-ghost" id="btnDelChar">删除</button><button class="btn btn-ghost" id="btnRecalcChar">按规则重算派生</button>
    </div>`;
  const extra = `<div class="detail-extra">
      ${!state.isGM?'':isDnd ? '<button class="btn btn-ghost" id="btnDeathSave">死亡豁免</button>' : '<button class="btn btn-ghost" id="btnSanCheck" title="按 1/1D6 做理智检定">🧠 理智检定</button>'}
      <button class="btn btn-ghost" id="btnContest" title="双方各掷一次，比较成功等级">⚔ 对抗检定</button>
    </div>`;
  const filter = `<input class="sk-filter" id="skillFilter" placeholder="筛选技能…" autocomplete="off">`;

  if(isDnd){
    const d = dndDerived(c);
    const pb = c.profBonus!=null ? c.profBonus : d.profBonus;
    box.innerHTML = `
      <div class="detail-name">${esc(c.name)}</div>
      <div class="detail-role">${esc(c.role||'冒险者')}${c.class?' · '+esc(c.class):''} · Lv ${d.level}${c.deathSaves?.dead?' · 死亡':c.deathSaves?.stable?' · 稳定':''}</div>
      <div class="detail-bars">
        ${barHTML('生命 HP', c.hp, c.hpMax||1, 'hp', 'hp')}
        <div class="dnd-quickstats">
          <div><b>${c.ac!=null?c.ac:d.ac}</b><span>AC 护甲</span></div>
          <div><b>+${pb}</b><span>熟练加值</span></div>
          <div><b>${d.init>=0?'+':''}${d.init}</b><span>先攻</span></div>
        </div>
      </div>
      <div class="attr-grid dnd-attrs">
        ${DND_RULES.attributes.map(a=>`<div class="attr" data-ability="${a.key}" title="点击进行 ${a.name} 检定"><div class="attr-name">${a.abbr} ${a.name}</div><div class="attr-val">${c[a.key]!=null?c[a.key]:10}<small>(${abilityMod(c[a.key])>=0?'+':''}${abilityMod(c[a.key])})</small></div></div>`).join('')}
      </div>
      ${slotButton(c)}
      ${weaponListHTML(c)}
    <div class="skills-title">技能 <span class="muted">（点击检定）</span></div>
      ${filter}
      <div class="skill-scroll" id="skillScroll">
      ${(c.skills||[]).length ? c.skills.map(s=>{
        const ab = s.ability||'str';
        const mod = abilityMod(c[ab]) + (s.proficient?pb:0);
        const abbr = (DND_RULES.attributes.find(x=>x.key===ab)||{}).abbr||'';
        return `<div class="skill-row"><span>${s.proficient?'✦ ':''}${esc(s.name)} <em class="muted">${abbr}</em></span><span class="val" data-dndskill="${esc(s.name)}" title="点击进行 d20 检定">${mod>=0?'+':''}${mod} ⚄</span></div>`;
      }).join('') : '<div class="muted">暂无技能，点「编辑」载入标准技能</div>'}
      </div>
      ${extra}${actions}`;
    bindDetailFilter();
    return;
  }

  const d = cocDerived(c);
  const attrNames = {str:'力量',dex:'敏捷',siz:'体型',con:'体质',app:'外貌',int:'智力',pow:'意志',edu:'教育'};
  box.innerHTML = `
    <div class="detail-name">${esc(c.name)}</div>
    <div class="detail-role">${esc(c.role||'调查员')}${c.age?' · '+c.age+' 岁':''}${c.majorWound?' · 重伤（需 GM 处理）':''}</div>
    <div class="detail-bars">
      ${barHTML('生命 HP', c.hp, c.hpMax, 'hp', 'hp')}
      ${barHTML('理智 SAN', c.san, cocSanMax(c), 'san', 'san')}
      ${barHTML('魔法 MP', c.mp, Math.max(1,Math.floor(c.pow/5)), 'mp', 'mp')}
    </div>
    <div class="stat-strip">
      <div class="luck-chip" data-luck title="点击进行幸运检定"><b>${c.luck!=null?c.luck:50}</b><span>幸运</span></div>
      <div title="移动力"><b>${d.mov}</b><span>MOV</span></div>
      <div title="体格"><b>${d.build>=0?'+':''}${d.build}</b><span>体格</span></div>
      <div title="伤害加成"><b>${d.db}</b><span>伤害加成</span></div>
    </div>
    <div class="attr-grid coc-attrs">
      ${COC_RULES.attributes.map(a=>`<div class="attr" data-cocattr="${a.key}" title="点击进行 ${attrNames[a.key]} 检定"><div class="attr-name">${attrNames[a.key]}</div><div class="attr-val">${c[a.key]||0}</div></div>`).join('')}
    </div>
    ${weaponListHTML(c)}
    <div class="skills-title">技能 <span class="muted">（点击检定）</span></div>
    ${filter}
    <div class="skill-scroll" id="skillScroll">
    ${(c.skills||[]).length ? c.skills.map(s=>`<div class="skill-row"><span>${esc(s.name)}</span><span class="val" data-skill="${esc(s.name)}" title="点击进行检定">${s.value}% ⚄</span></div>`).join('') : '<div class="muted">暂无技能</div>'}
    </div>
    ${extra}${actions}`;
  bindDetailFilter();
}

// 技能筛选：只隐藏行，不重绘——重绘会让输入框每敲一个字就失焦
function bindDetailFilter(){
  const inp = document.getElementById('skillFilter');
  if(!inp) return;
  inp.oninput = ()=>{
    const q = inp.value.trim().toLowerCase();
    $$('#skillScroll .skill-row').forEach(row=>{
      row.style.display = (!q || row.textContent.toLowerCase().includes(q)) ? '' : 'none';
    });
  };
}

function barHTML(label, val, max, cls, vital){
  const pct = Math.max(0,Math.min(100,(val/(max||1))*100));
  const ctl = vital && state.isGM ? `<span class="bar-ctl">
      <button type="button" data-vital="${vital}" data-d="-1" title="点击 −1（Shift 点击 −5）">−</button>
      <button type="button" data-vital="${vital}" data-d="1" title="点击 +1（Shift 点击 +5）">＋</button>
    </span>` : '';
  return `<div class="bar-row"><div class="bar-label"><span>${label}</span><span class="bar-num">${val}/${max}${ctl}</span></div><div class="bar-track"><div class="bar-fill ${cls}" style="width:${pct}%"></div></div></div>`;
}

/* ===== 渲染：聊天 ===== */
function renderChat(){
  const box = document.getElementById('chatArea');
  if(!box) return;
  window.SessionDesktop?.renderJournal(state);
  // 正在往上翻旧记录时，来了新消息不该把人拽回底部
  if(!box._stickBound){
    box._stickBound = true;
    box.addEventListener('scroll', ()=>{
      box.dataset.stick = (box.scrollHeight - box.scrollTop - box.clientHeight < 64) ? '1' : '0';
    });
  }
  const stick = box.dataset.stick !== '0';
  updateMapChatStatus();
  if(!state.messages.length){
    box.innerHTML = '<div class="sys-msg">— 雾渐浓，故事由此开始 —</div>';
    window.SessionDesktop?.renderFeed(state);
    return;
  }
  box.innerHTML = state.messages.map(m=>{
    if(m.type==='sys') return `<div class="sys-msg">${esc(m.text)}</div>`;
    // 是否"自己发的"按 uid 判定：状态是整份广播的，不能把 self 写死在消息里，
    // 否则别人的发言在所有人屏幕上都会右对齐成自己的
    const self = (m.uid ? m.uid===UID : !!m.self) ? 'self' : '';
    const gm = m.role==='gm'?'gm':'';
    const whisper = m.type==='whisper'?'whisper':'';
    let body='';
    if(NarrativeFlow.meta(m)?.kind==='proposal'){const p=NarrativeFlow.meta(m);body='<section class="action-proposal"><strong>申请行动检定 · '+esc(state.chars.find(c=>c.id===p.cid)?.name||m.author)+'</strong><p>'+esc(p.reason)+'</p><small>由主持人决定是否检定、适用规则和难度。</small>'+(state.isGM&&p.src===state.map.bg?.src?'<button class="btn" data-action-proposal="'+esc(m.id)+'">指定检定</button>'+(p.cast&&state.system==='dnd'?'<button class="btn" data-cast-proposal="'+esc(m.id)+'">确认施放</button>':''):'')+'</section>';}
    else if(m.role==='gm'&&NarrativeFlow.meta(m)?.kind==='request'){body=narrativeRequestCard(m);}
    else if(m.type==='roll' || m.type==='rollcc' || m.type==='rolldnd'
       || m.type==='rollsan' || m.type==='rollcontest'){
      body = rollCardHTML(m.data, m.secret);
      if(NarrativeFlow.meta(m)?.kind==='roll'){const who=state.chars.find(c=>c.id===NarrativeFlow.meta(m).cid);body='<small class="request-roll-label">'+esc((who?.name||'调查员')+' · 响应主持人检定请求')+'</small>'+body+(NarrativeFlow.meta(m).weatherReasons?.length?'<p class="request-weather">'+esc(NarrativeFlow.meta(m).weatherReasons.join('；'))+'</p>':'');}
    } else {
      body = `<div class="msg-bubble">${esc(m.text)}</div>`;
    }
    return `<div class="msg ${self} ${gm} ${whisper}" data-msgid="${esc(m.id)}">
      <div class="msg-head"><span class="msg-author">${esc(m.author)}</span><span class="msg-time">${esc(m.time || (Number.isFinite(m.ts)?timeStr(new Date(m.ts)):""))}</span></div>
      ${body}
    </div>`;
  }).join('');
  box.querySelectorAll('[data-narrative-roll]').forEach(b=>b.onclick=()=>rollNarrativeRequest(b.dataset.narrativeRoll));box.querySelectorAll('[data-narrative-result]').forEach(b=>b.onclick=()=>resolveNarrativeRequest(b.dataset.narrativeResult));box.querySelectorAll('[data-narrative-cancel]').forEach(b=>b.onclick=()=>resolveNarrativeRequest(b.dataset.narrativeCancel,true));
  box.querySelectorAll('[data-narrative-push]').forEach(b=>b.onclick=()=>approveNarrativePush(b.dataset.narrativePush));
  box.querySelectorAll('[data-cast-proposal]').forEach(b=>b.onclick=async()=>{
   const p=NarrativeFlow.meta(state.messages.find(m=>m.id===b.dataset.castProposal));
   if(!state.isGM||!p?.cast||p.cast.cid!==p.cid||p.src!==p.cast.src)return toast('申请已失效');
   b.disabled=true;
   try{await NarrativeStage.approveCast(p.cast);b.textContent='已施放';}
   catch(error){toast(error.message);b.disabled=false;}
  });
  box.querySelectorAll('[data-action-proposal]').forEach(b=>b.onclick=()=>{const p=NarrativeFlow.meta(state.messages.find(m=>m.id===b.dataset.actionProposal));if(p?.src===state.map.bg?.src)openNarrativeCheck(p);else toast('场景已变化，请重新申请');});
  window.SessionDesktop?.renderFeed(state);
  if(stick) box.scrollTop = box.scrollHeight;
  // 搜索开着的时候重绘：重新标命中项，并尽量停在原来那一条
  if(chatQuery && document.getElementById('chatSearch') && document.getElementById('chatSearch').classList.contains('on')){
    const keep = chatHitIdx;
    runChatSearch(chatQuery);
    if(keep > 0 && chatHits.length) gotoChatHit(Math.min(keep, chatHits.length-1));
  }
}

/* ===== 聊天搜索（Ctrl+F） ===== */
let chatQuery = '', chatHits = [], chatHitIdx = -1;
function setChatSearch(open){
  if(open&&!isNarrative()){toggleMapChat(true);if(!$('#tab-map').classList.contains('active'))$('[data-tab="map"]').click();}
  const bar = document.getElementById('chatSearch');
  if(!bar) return;
  bar.classList.toggle('on', !!open);
  const inp = document.getElementById('chatSearchInput');
  if(open){
    if(inp){ inp.focus(); inp.select(); }
  } else {
    chatQuery = ''; chatHits = []; chatHitIdx = -1;
    if(inp) inp.value = '';
    $$('#chatArea .msg').forEach(el=>el.classList.remove('hit','hit-cur'));
    const c = document.getElementById('chatSearchCount');
    if(c) c.textContent = '0/0';
  }
}
function runChatSearch(q){
  chatQuery = String(q||'').trim();
  const msgs = $$('#chatArea .msg');
  msgs.forEach(el=>el.classList.remove('hit','hit-cur'));
  const ql = chatQuery.toLowerCase();
  chatHits = chatQuery ? msgs.filter(el=>el.textContent.toLowerCase().includes(ql)) : [];
  chatHits.forEach(el=>el.classList.add('hit'));
  const c = document.getElementById('chatSearchCount');
  if(!chatHits.length){
    chatHitIdx = -1;
    if(c) c.textContent = '0/0';
    return;
  }
  gotoChatHit(0);
}
function gotoChatHit(i){
  if(!chatHits.length) return;
  chatHitIdx = (i + chatHits.length) % chatHits.length;
  chatHits.forEach((el,k)=>el.classList.toggle('hit-cur', k===chatHitIdx));
  const c = document.getElementById('chatSearchCount');
  if(c) c.textContent = (chatHitIdx+1)+'/'+chatHits.length;
  const box = document.getElementById('chatArea');
  if(box) box.dataset.stick = '0';          // 搜索结果优先，别被"自动滚到底"打断
  try{ chatHits[chatHitIdx].scrollIntoView({ block:'center', behavior:'smooth' }); }catch(e){}
}

/* ===== 渲染：日志 ===== */
// 日志最多存 1000 条，每条消息都全量重建一遍太浪费；条数 + 末条不变就跳过
let _logSig = '';
function renderLog(){
  window.SessionDesktop?.renderJournal(state);
  const box = document.getElementById('logView');
  const last = state.logs.length ? state.logs[state.logs.length-1] : null;
  const sig = state.logs.length + '|' + (last ? last.time + last.tag + last.text : '');
  if(sig === _logSig) return;
  _logSig = sig;
  document.getElementById('logStats').textContent = `共 ${state.logs.length} 条记录`;
  if(!state.logs.length){ box.innerHTML='<div class="muted">暂无记录</div>'; return; }
  box.innerHTML = state.logs.map(l=>`<div class="log-line ${l.cls||''}">
    <span class="ts">[${l.time}]</span><span class="tag">${l.tag}</span>${esc(l.text)}
  </div>`).join('');
  applyLogFilter();
  box.scrollTop = box.scrollHeight;
}
// 日志筛选：只改 display，不重建 DOM——重建会让输入框每敲一个字就失焦
let logFilterQ = '';
function applyLogFilter(){
  const box = document.getElementById('logView');
  if(!box) return;
  const q = logFilterQ.toLowerCase();
  let shown = 0;
  box.querySelectorAll('.log-line').forEach(row=>{
    const hit = !q || row.textContent.toLowerCase().includes(q);
    row.style.display = hit ? '' : 'none';
    if(hit) shown++;
  });
  const stats = document.getElementById('logStats');
  if(stats) stats.textContent = q ? `筛出 ${shown} / ${state.logs.length} 条` : `共 ${state.logs.length} 条记录`;
}

function addLog(tag, text, cls){
  state.logs.push({ time:nowTime(), tag, text, cls:cls||'' });
  if(state.logs.length>1000) state.logs.shift();
  if($('#logView')) renderLog();
}

/* ===== 渲染：地图 ===== */
// 单元格基础尺寸；缩放只改视图，不写进房间状态（各看各的舒服）
const CELL_BASE = 40;
const ZOOM_STEPS = [0.25,0.35,0.45,0.55,0.7,0.85,1,1.2,1.4,1.6,1.8,2,2.4,2.8];
let mapZoom = (function(){
  const v = parseFloat(localStorage.getItem('ew_view_zoom'));
  return ZOOM_STEPS.includes(v) ? v : 1.2;
})();
function cellPx(){ return Math.max(10, Math.round(CELL_BASE * mapZoom)); }
function colName(i){
  let s = '';
  i = i|0;
  do { s = String.fromCharCode(65 + i % 26) + s; i = Math.floor(i/26) - 1; } while(i >= 0);
  return s;
}
function cellCoordLabel(x, y){ return colName(x) + (y+1); }
function mapCellMarked(x, y){
  const c = state.map.cells[x+','+y];
  return !!(c && (c === 'mark' || c.v));
}
function setMapCell(x, y, on){
  markMap(on ? '标记格子' : '擦除标记');
  const key = x+','+y;
  const ts = now();
  state.map.cells[key] = { v: on?1:0, t: ts };
  state.map.at = ts;
  // 墓碑超过 2000 条时清掉最早的一批，避免存档越滚越大
  const keys = Object.keys(state.map.cells);
  if(keys.length > 2000){
    keys.filter(k => !state.map.cells[k].v)
        .sort((a,b) => state.map.cells[a].t - state.map.cells[b].t)
        .slice(0, keys.length - 1500)
        .forEach(k => delete state.map.cells[k]);
  }
}
// 地图重绘很贵（40×40 = 1600 个格子 + 迷雾层）。联机时每来一条聊天消息都会走 renderAll，
// 地图其实没变，所以先比签名，没变就只刷新提示行。
let _mapSig = '';

/* ===== 地图撤销 / 重做 =====
 * 只记地图（标记、棋子、迷雾、底图、网格），不记聊天。
 * 撤销时把所有时间戳重写成“现在”，否则服务端按时间合并会认为旧状态更早而丢掉撤销。
 */
const MAP_HISTORY_MAX = 30;
let mapUndo = [], mapRedo = [];
let pendingDragSnap = null;

function cloneMap(){
  try{ return JSON.parse(JSON.stringify(state.map)); }catch(e){ return null; }
}
function markMap(label){
  const snap = cloneMap();
  if(!snap) return null;
  pushMapSnapshot(snap, label);
  return snap;
}
function pushMapSnapshot(snap, label){
  if(!snap) return;
  mapUndo.push({ snap, label: label || '', at: now() });
  if(mapUndo.length > MAP_HISTORY_MAX) mapUndo.shift();
  mapRedo = [];
  updateUndoButtons();
}
function restoreMap(snap){
  const ts = now();
  const cells = {};
  const cur = state.map.cells || {}, old = snap.cells || {};
  for(const k of new Set(Object.keys(cur).concat(Object.keys(old)))){
    const s = old[k];
    cells[k] = s ? { v: s.v ? 1 : 0, t: ts } : { v: 0, t: ts };   // 撤销新增的标记 → 写墓碑
  }
  const tokens = (snap.tokens || []).map(t => Object.assign({}, t, { t: ts }));
  const keep = new Set(tokens.map(t => t.id));
  const rm = Object.assign({}, state.map.rm || {});
  (state.map.tokens || []).forEach(t => { if(!keep.has(t.id)) rm[t.id] = ts; });

  state.map.size = snap.size || state.map.size;
  state.map.cells = cells;
  state.map.tokens = tokens;
  state.map.rm = rm;
  state.map.bg = Object.assign({ src:'', fit:'cover', dim:0 }, snap.bg || {});
  const sf = snap.fog || {};
  state.map.fog = { on: !!sf.on, cells: Object.assign({}, sf.cells || {}), resetAt: ts };
  const sc = snap.combat || {};
  state.map.combat = { on: !!sc.on, round: sc.round || 1, cur: sc.cur || '', at: ts };
  state.map.at = ts;
  _mapSig = '';
}
// 联机时撤销是"整块回退"，会连同伴这段时间的改动一起覆盖，先问一句
function requestUndo(){
  if(!state.isGM){ toast('只有守密人 (GM) 能撤销地图操作'); return; }
  if(window.EW_NET && window.EW_NET.enabled){
    openModal('撤销地图操作',
      '<p>联机时撤销会把地图回退到上一步，可能同时覆盖同伴刚做的改动。</p>',
      '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnDoUndo">仍然撤销</button>');
    document.getElementById('btnDoUndo').onclick = ()=>{ closeModal(); undoMap(); };
    return;
  }
  undoMap();
}
function requestRedo(){
  if(!state.isGM){ toast('只有守密人 (GM) 能重做地图操作'); return; }
  if(window.EW_NET && window.EW_NET.enabled){
    openModal('重做地图操作',
      '<p>联机时重做同样会整块覆盖地图，可能抹掉同伴刚做的改动。</p>',
      '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnDoRedo">仍然重做</button>');
    document.getElementById('btnDoRedo').onclick = ()=>{ closeModal(); redoMap(); };
    return;
  }
  redoMap();
}
function undoMap(){
  if(!mapUndo.length){ toast('没有可撤销的地图操作'); return; }
  const entry = mapUndo.pop();
  mapRedo.push({ snap: cloneMap(), label: entry.label, at: now() });
  restoreMap(entry.snap);
  save(); renderMap(true); renderChars();
  toast('已撤销' + (entry.label ? '：' + entry.label : ''));
  updateUndoButtons();
}
function redoMap(){
  if(!mapRedo.length){ toast('没有可重做的操作'); return; }
  const entry = mapRedo.pop();
  mapUndo.push({ snap: cloneMap(), label: entry.label, at: now() });
  restoreMap(entry.snap);
  save(); renderMap(true); renderChars();
  toast('已重做' + (entry.label ? '：' + entry.label : ''));
  updateUndoButtons();
}
function resetMapHistory(){
  mapUndo = []; mapRedo = []; pendingDragSnap = null;
  updateUndoButtons();
}
function updateUndoButtons(){
  const u = document.getElementById('btnUndo'), r = document.getElementById('btnRedo');
  if(u) u.disabled = !mapUndo.length;
  if(r) r.disabled = !mapRedo.length;
}

function sceneLamps(m){
 return state.system==='coc'?Fieldwork.lamps(m,window.EW_NET?.enabled?Object.fromEntries((state.takenLampKeys||[]).map(k=>[k,true])):state.findings,state.npcSeed):[];
}
function lampIcon(p,px){
 const art=p.name.includes('街灯')?'<path fill="#495458" d="M14 37h12l-4-4V20h-4v13zM10 9l10-7 10 7z"/><path fill="#eace93" d="M12 9h16l-3 12H15z"/><path d="M20 10v10"/>':
 p.fixed?'<path fill="#b88b4b" d="M10 35q2-4 8-5V19h-7v-3h18v3h-7v11q6 1 8 5z"/><path fill="#eedbb0" d="M16 16V9h8v7z"/><path fill="#f6b858" d="M20 10q-5-2 1-9 5 9-1 9Z"/>':
 p.name.includes('手电')?'<g transform="rotate(35 20 20)"><rect fill="#788885" x="15" y="12" width="10" height="24" rx="2"/><path fill="#b69b68" d="M11 6h18v7l-4 4H15l-4-4z"/><ellipse cx="20" cy="6" rx="9" ry="3" fill="#ede0b3"/><path d="M18 21v10M22 21v10"/></g>':
 '<path fill="none" stroke="#b48b58" d="M12 17Q7 -7 20 3Q33 -7 28 17"/><path fill="#dbb37c" d="M13 15h14l1 14H12z"/><path fill="#99704a" d="M10 15l6-6h8l6 6zM10 35l3-6h14l3 6z"/><path d="M14 16l12 12m0-12L14 28"/>';
 return `<svg class="period-lamp" aria-hidden="true" viewBox="0 0 40 40" style="position:absolute;pointer-events:none;z-index:2;left:${p.x*px}px;top:${p.y*px}px;width:${px}px;height:${px}px" stroke="#141c1c" stroke-width="1.6" stroke-linejoin="round">${art}</svg>`;
}
function sceneMeta(){return window.DndTerrain?.geometry(state.map)||Fieldwork.doorMap(Fieldwork.decorate(window.EXTRA_MAPS.find(m=>m.src===state.map.bg?.src&&m.grid===state.map.size),state.mechanisms),state.doorStates,state.map);}
let pendingAction=null,lastInput=null,moveTimeout;
function actionStatus(text=''){
 const el=$('#fieldFeedback');
 if(el){el.hidden=!text;el.textContent=text;}
}
function blockedAction(){
 if(pendingAction){toast(pendingAction.label+'，请稍候');return true;}
 if(window.EW_NET?.enabled&&!window.EW_NET.synced){toast('等待房间同步');return true;}
 return false;
}
function repeatedInput(key){
 const time=performance.now();
 if(lastInput?.key===key&&time-lastInput.time<450)return true;
 lastInput={key,time};return false;
}
async function runAction(key,label,fn){
 if(blockedAction()||repeatedInput(key))return;
 const job={label};pendingAction=job;
 actionStatus(label+'…');
 try{return await fn();}
 finally{if(pendingAction===job){pendingAction=null;if($('#fieldFeedback')?.textContent===label+'…')actionStatus();}}
}
function watchMove(t){
 if(!t||!window.EW_NET?.enabled||state.isGM)return;
 const job={label:'正在确认落点',move:t.id,x:t.x,y:t.y,src:state.map.bg?.src};
 pendingAction=job;actionStatus(job.label+'…');
 clearTimeout(moveTimeout);
 moveTimeout=setTimeout(()=>{if(pendingAction===job){pendingAction=null;actionStatus('移动尚未确认，请核对位置');}},5000);
}
function acknowledgeMove(remote){
 const job=pendingAction;
 if(!job?.move)return;
 const t=remote.map?.tokens?.find(v=>v.id===job.move);
 if(remote.map?.bg?.src!==job.src||t&&t.x===job.x&&t.y===job.y||(remote.resetAt||0)!==(state.resetAt||0)){
  clearTimeout(moveTimeout);pendingAction=null;actionStatus();
 }
}
let deskTarget=null;
function chooseDesk(kind,key){
 const m=sceneMeta();
 if(!m)return;
 if(!pendingAction)actionStatus();
 deskTarget={kind,key,src:m.src,cid:activeChar()?.id};
 renderDesk();
 const side=$('.side-panel');
  if(window.SessionDesktop){SessionDesktop.focusContext();return;}
 if(getComputedStyle(side).position==='fixed'&&!side.classList.contains('open'))$('#btnDrawer').click();
}
function briefWorld(){
 return window.EW_NET?.enabled?state.scriptBrief:Fieldwork.briefing(state.scriptWorld,state.findings);
}
async function commitScript(draft,minutes=60){
 try{
  if(draft)draft.hostMode='human';
  if(window.EW_NET?.enabled){
   const r=await fetch('api/scenes',{method:'POST',headers:roomHeaders(),body:JSON.stringify({action:draft?'new-script':'advance-script',draft,minutes,expectedElapsed:briefWorld()?.elapsed})});
   const out=await r.json();if(!r.ok)throw Error(out.error);applyRemoteState(out.state);
  }else{
   if(!state.isGM||state.map.combat?.on)throw Error('请在主持人探索阶段操作');
   if(draft){
    if(state.fieldCase||state.scriptWorld||Object.keys(state.findings||{}).length||state.map.tokens.some(v=>v.kind==='npc'))throw Error('已有调查、怪物或案卷，请从新世界开始');
    state.scriptWorld=Fieldwork.scriptWorld(window.EXTRA_MAPS,draft,state.npcSeed);
   }else Fieldwork.advanceStory(state.scriptWorld,minutes);
   save();
  }
  updatePlayMode();renderMap(true);openScript();
 }catch(e){toast(e.message);}
}
function keeperHistory(w){
 const facts=Object.values(w.facts||{}),people=Object.values(w.people||{});
 const name=id=>window.EXTRA_MAPS.find(m=>m.id===id)?.name||id;
 const online=window.EW_NET?.enabled;
 const recipients=online?state.chars.filter(c=>c.ownerUid):[];
 const picker=recipients.length?'<label>线索接收人<select id="factRecipient">'+recipients.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select></label>':'';
 const entries=facts.map((v,i)=>{
  const who=state.chars.find(c=>c.id===v.who)?.name||(v.type==='日程'?'值班记录':'守秘人');
  const other=w.people?.[v.data.npc]?.name;
  const share=picker&&['交谈','发现','调查进展'].includes(v.type)?'<button class="btn" data-share-row="'+i+'">分享此条</button><small></small>':'';
  return '<p>'+esc([Fieldwork.clock(v.minute/60),name(v.map),who,other,v.type,v.data.detail||v.data.entity].filter(Boolean).join(' · '))+share+'</p>';
 }).join('');
 return '<details><summary>守秘人记录 · '+facts.length+' 条</summary>'+picker+entries+'</details><details><summary>居民与记忆 · '+people.length+' 人</summary>'+people.map(n=>'<p>'+esc([name(n.map),n.name,n.activity,n.skills&&Object.entries(n.skills).map(([s,v])=>s+v).join(' / '),n.shift&&Fieldwork.shifts[n.shift]?.map(h=>String(h).padStart(2,'0')+':00').join('–'),n.goal,n.memory.length+' 条记忆',...Object.values(n.relations).map(r=>r.name+' 信任 '+r.trust+' 怀疑 '+r.suspicion+' 恐惧 '+r.fear+' 敌意 '+r.hostility)].join(' · '))+'</p>').join('')+'</details>'+(w.ruleSources?.length?'<details><summary>编剧检索依据</summary>'+w.ruleSources.map(v=>'<p>'+esc(v)+'</p>').join('')+'</details>':'');
}
function openScript(){
 if(state.narrativeScenario){const s=state.narrativeScenario,j=s.journal||{};return openModal(s.title,'<p>'+esc(s.hook)+'</p><p>当前地点：'+esc(s.scenes[s.current].name)+'</p><p>状态：'+(j.status==='finished'?'已结团':'调查中')+' · 用时 '+(j.minutes||0)+'分钟</p><p>在叙事桌面的主持资料中确认线索、物品和场景切换。</p>','<button class="btn" data-close>关闭</button>');}
 const w=state.scriptWorld,b=briefWorld(),gm=state.isGM;
 const close='<button class="btn" data-close>关闭</button>';
 const notes=v=>'<p>'+esc(v.actor+' · '+v.cause)+'</p><p>'+esc(v.segments.map(s=>window.EXTRA_MAPS.find(m=>m.id===s.map).name+' '+cellCoordLabel(s.points[0].x,s.points[0].y)+' → '+cellCoordLabel(s.points.at(-1).x,s.points.at(-1).y)).join(' / '))+'</p><p>'+esc(v.origin+' '+v.final)+'</p>';
 if(b){
  const point=b.end||b.start;
  const m=sceneMeta();
  const daylight=b.daylight||Fieldwork.daylight(b.elapsed||0);
  const duration=n=>[Math.floor(n/60)?Math.floor(n/60)+' 小时':'',n%60?n%60+' 分钟':''].filter(Boolean).join(' ')||'0 分钟';
  const actor=w?.ritualActor;
  const journal=gm&&actor?'<details><summary>守秘人 · '+esc(actor.name+' · '+actor.phase+' · 校准 '+actor.progress+'/60 分钟')+'</summary>'+w.journal.map(e=>'<p>'+esc(Fieldwork.clock(e.minute/60)+' '+cellCoordLabel(e.x,e.y)+' '+e.phase+' '+e.detail)+'</p>').join('')+'</details>':'';
  const timing=(state.hostMode==='ai'?'<p>AI难度 · '+esc({normal:'标准',hard:'紧张',extreme:'严酷'}[b.difficulty||'normal'])+'（创建时固定）</p>':'')+'<p>'+esc(daylight.name+' · 距'+daylight.next+'还有 '+duration(daylight.minutes))+'</p>'+ (b.deadline&&b.status==='open'?'<p>距交会还有 '+duration(b.remainingMinutes)+'</p>':'')+'<details><summary>昼夜与现实时间</summary><p>05–06 黎明 · 06–18 白天 · 18–20 黄昏 · 20–次日 05 夜晚。</p><p>短团参考节奏为一天约 90 分钟，白天约 45 分钟，含晨昏的其余时段约 45 分钟。没有现实倒计时。调查按行动结算，赶路或休息时主持人可快进。</p></details>';
  const history=gm&&w?keeperHistory(w):'';
 const flow=isNarrative()?'<p>请用文字描述调查意图、方法和目标，由主持人裁定。检定、物品变化和时间推进由主持人确认；无需放置棋子。</p>':'<p>全队共享世界时间，自由探索无需结束回合。首次核对交接联、查验现场、干扰校准各推进 15 分钟。走路、切图、普通搜索和复查不推进时间。主持人可主动推进。</p>';
  openModal(b.title,timing+journal+history+'<p>'+esc(b.time+' · '+b.phase+' '+b.deadline)+'</p><p>'+esc(b.outcome||b.lead)+'</p><p>'+esc((b.end?'下一处现场 · ':'调查起点 · ')+window.EXTRA_MAPS.find(v=>v.id===point.map).name+' '+cellCoordLabel(point.x,point.y))+'</p>'+flow+(b.ritual?'<p>交会时若未完成校准，召唤失败。提前取走校星盘可直接中止召唤。</p>':'')+'<p>现实等待或离线不会改变世界时间。</p>'+(gm&&w?notes(w.events[0]):''),close+(gm&&b.status==='open'?'<button class="btn" id="advanceQuarter">推进 15 分钟</button><button class="btn" id="advanceHour">推进 1 小时</button><button class="btn" id="advancePeriod">快进至'+daylight.next+'</button>':'')+(point.map===m?.id&&!gm?'<button class="btn btn-primary" id="followLead">查看现场</button>':''));
  if(gm&&w)for(const button of document.querySelectorAll('[data-share-row]')){
   const factId=Object.values(w.facts)[+button.dataset.shareRow].id;
   button.onclick=async()=>{
    const pick=$('#factRecipient'),recipient=pick.value,label=pick.selectedOptions[0].textContent;
    button.disabled=true;
    try{
     const res=await fetch('api/scenes',{method:'POST',headers:roomHeaders(),body:JSON.stringify({action:'share-fact',factId,recipient})});
     const out=await res.json();if(!res.ok)throw Error(out.error);
     button.nextElementSibling.textContent=(out.changed?'已发给 ':'此前已发给 ')+label;
    }catch(e){button.nextElementSibling.textContent=e.message}finally{button.disabled=false}
   };
  }
  for(const id of ['advanceQuarter','advanceHour','advancePeriod']){
   const button=document.getElementById(id);
   if(button)button.onclick=async()=>{
    const minutes=id==='advancePeriod'?daylight.minutes:id==='advanceQuarter'?15:60;
    const crossing=b.ritual&&w&&Math.round(w.elapsed*60)+minutes>=w.draft.hour*60;
    if((crossing||id==='advancePeriod')&&!confirm('推进 '+duration(minutes)+'？'+(crossing?'将到达仪式交会时刻并立即结算。':'所有人的世界时间会同步推进。')))return;
    const buttons=[$('#advanceQuarter'),$('#advanceHour'),$('#advancePeriod')];
    buttons.forEach(v=>v.disabled=true);
    try{await commitScript(null,minutes)}finally{buttons.forEach(v=>v.disabled=false)}
   };
  }
  if($('#followLead'))$('#followLead').onclick=()=>{closeModal();if(isNarrative()){openReferenceMap();return;}$('[data-tab=map]').click();chooseDesk('object',point.x+','+point.y);};
  return;
 }
 if(!gm)return toast('主持人尚未发布调查委托');
 const options=arr=>arr.map(v=>'<option>'+esc(v)+'</option>').join('');
 const locations=arr=>arr.map(m=>'<option value="'+esc(m.id)+'">'+esc(m.name)+'</option>').join('');
 const maps=window.EXTRA_MAPS.filter(m=>m.objects?.length);
 openModal('剧本生成世界 · 暮港','<div class="scriptForm"><label>游玩模式<select id="casePlayMode"><option value="exploration">跑团桌面 · 自由场景与棋子行动</option><option value="narrative">地图叙事 · 文字行动与主持裁定</option></select></label><input type="hidden" id="caseHostMode" value="human"><label>剧情压力<select id="caseDifficulty"><option value="normal">标准 · 常规调查节奏</option><option value="hard">紧张 · 更少提示与更大威胁</option><option value="extreme">严酷 · 稀缺资源与严重后果</option></select></label><small>生成前确定，创建后固定。剧情压力作为主持参考；每次检定难度按具体行动裁定。</small><label>地下剧本<select id="casePreset"><option value="">自定义</option>'+options(Fieldwork.expeditions.map(v=>v.title))+'</select></label><label><input id="caseStar"  type="checkbox" style="width:auto">本夜毕宿五可见</label><label>案名<input id="caseName" maxlength="36" value="第十三张星图"></label><label>事件<select id="caseMode"><option value="ritual">星象召唤</option><option value="incident">生物直接造成事件</option></select></label><label>幕后存在<select id="caseActor"></select></label><label>调查起点<select id="caseStart">'+locations(maps)+'</select></label><label>事件终点<select id="caseEnd"></select></label><label id="skyLabel">虚构星象<select id="caseSky">'+options(Fieldwork.skies)+'</select></label><label id="timeLabel">交会时刻<select id="caseHour">'+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'">'+Fieldwork.clock(i+1)+'</option>').join('')+'</select></label></div><details><summary>手稿安排 · 默认按剧情选择</summary><label><input type="checkbox" id="manualBooks">自定本局手稿，全部留空表示无手稿</label><div id="bookChoices"></div></details><div id="caseReview"></div>',close+'<button class="btn btn-primary" id="makeWorld">锁定剧本并生成</button>');
 const q=id=>document.getElementById('case'+id);
 q('PlayMode').value=PlayMode.get(state);q('Difficulty').value=state.sessionDifficulty||'normal';q('HostMode').value='human';
 q('Difficulty').closest('label').hidden=q('HostMode').value!=='ai';
 if(window.EW_NET?.enabled){
  const panel=document.createElement('div');
  panel.innerHTML='<label>AI 原创剧本<input maxlength="120" placeholder="可选，例如潮水退去后，一位医生收到自己的讣告"></label><button class="btn" type="button">编写并审查</button><p></p>';
  q('Preset').closest('.scriptForm').before(panel);
  const button=panel.querySelector('button'),status=panel.querySelector('p');
  const send=async body=>{
   const r=await fetch('api/scenes',{method:'POST',headers:roomHeaders(),body:JSON.stringify(body)});
   const out=await r.json();if(!r.ok)throw Error(out.error);return out;
  };
  button.onclick=async()=>{
   button.disabled=true;status.textContent='正在编写、核对通路并审查故事…';
   try{
    const {ticket,world:w}=await send({action:'pitch',hostMode:q('HostMode').value,playMode:q('PlayMode').value,difficulty:q('Difficulty').value,theme:panel.querySelector('input').value});
    if(!panel.isConnected)return;
    const d=w.director;
    openModal('主持人预览 · '+esc(w.draft.title),'<p>'+esc(w.lead)+'</p><h3>证词 · '+esc(d.npc)+'</h3><p>'+esc(d.testimony)+'</p>'+notes(w.events[0])+'<h3>沿途物证</h3><p>'+esc(d.clueMap+' / '+d.clueArea+' · '+d.clue)+'</p><h3>现场与物资</h3>'+d.steps.map(v=>'<p>'+esc(v.map+' / '+v.area+' · '+v.stock)+'</p>').join('')+(w.evidenceChain||[]).map(r=>'<h3>证据链 · '+esc(r.conclusion)+'</h3>'+r.evidence.map(e=>'<p>'+esc(e.location+'：'+e.fact+'；失败后续：'+e.fallback)+'</p>').join('')).join('')+'<p>终点遭遇 · '+esc(d.monster)+' '+cellCoordLabel(d.slot.x,d.slot.y)+'</p><p>已通过地图与模型审查。按下方选择确定主持方式。</p><p id="pitchError"></p>','<button class="btn" id="pitchBack">重新编写</button><button class="btn btn-primary" id="pitchAccept">创建此世界</button>');
    $('#pitchBack').onclick=openScript;
    $('#pitchAccept').onclick=async e=>{
     const b=e.currentTarget;b.disabled=true;
     try{const out=await send({action:'accept-pitch',ticket,host:false});applyRemoteState(out.state);if(b.isConnected)openScript()}
     catch(err){if(b.isConnected){$('#pitchError').textContent=err.message;b.disabled=false}}
    };
   }catch(err){status.textContent=err.message}finally{button.disabled=false}
  };
 }
 $('#bookChoices').innerHTML=Object.entries(TownMagic.spells).map(([k,v])=>'<label><input type="checkbox" data-volume="'+k+'">'+v[0]+'</label>').join(' ');
 q('Start').value='town-library';q('Hour').value=6;
 let draft;
 const preview=()=>{
  draft={hostMode:q('HostMode').value,playMode:q('PlayMode').value,difficulty:q('Difficulty').value,books:$('#manualBooks').checked?[...document.querySelectorAll('[data-volume]:checked')].map(v=>v.dataset.volume):undefined,aldebaran:q('Star').checked,title:q('Name').value.trim(),entity:q('Actor').value,mode:q('Mode').value,source:q('Start').value,destination:q('End').value,sky:q('Sky').value,hour:+q('Hour').value};
  try{
   const v=Fieldwork.scriptWorld(window.EXTRA_MAPS,draft,state.npcSeed);
   q('Review').innerHTML='<p>剧情压力 · '+esc({normal:'标准',hard:'困难',extreme:'严酷'}[v.draft.difficulty])+'</p><p>手稿 · '+(TownMagic.available(v).map(id=>TownMagic.sources[id][0]).join('、')||'无')+'</p><h3>调查委托</h3><p>'+esc(v.lead)+'</p><h3>幕后经过 · 通路已核验</h3>'+notes(v.events[0]);$('#makeWorld').disabled=false;
  }catch(e){q('Review').textContent=e.message;$('#makeWorld').disabled=true;}
 };
 const destinations=()=>{q('End').innerHTML=locations(maps.filter(m=>Fieldwork.profiles[q('Actor').value][4].includes(m.id)&&m.id!==q('Start').value));preview();};
 const actors=()=>{const ritual=q('Mode').value==='ritual';$('#skyLabel').hidden=$('#timeLabel').hidden=!ritual;q('Actor').innerHTML=options(Object.keys(Fieldwork.profiles).filter(n=>ritual||n!=='外神化身'));destinations();};
 q('Mode').onchange=actors;q('Actor').onchange=q('Start').onchange=destinations;
 for(const id of ['Name','End','Sky','Hour','Star','Difficulty','PlayMode','HostMode'])q(id).oninput=preview;
 $('#manualBooks').onchange=preview;$('#bookChoices').onchange=()=>{$('#manualBooks').checked=true;preview();};
 q('Preset').onchange=()=>{
  const v=Fieldwork.expeditions.find(v=>v.title===q('Preset').value);
  if(!v)return;
  q('Name').value=v.title;q('Start').value=v.source;q('Mode').value=v.mode;q('Hour').value=v.hour;
  actors();q('Actor').value=v.entity;destinations();q('End').value=v.destination;preview();
 };
 q('HostMode').onchange=()=>{q('Difficulty').closest('label').hidden=q('HostMode').value!=='ai';preview();};
 actors();$('#makeWorld').onclick=()=>commitScript(draft);
}
function openPlaceIndex(){
 const m=sceneMeta(),entries=[];
 if(!m)return;
 const visible=p=>state.isGM||!state.map.fog?.on||state.map.fog.cells[p.x+','+p.y];
 function group(label,items,fn){
  if(!items.length)return '';
  return '<h3>'+label+'</h3>'+items.map(v=>{
   const i=entries.push(()=>fn(v))-1;
   return '<button data-place="'+i+'"><b>'+esc(v.label||v.name)+'</b><span>'+esc(Fieldwork.site(m,v))+'</span><code>'+cellCoordLabel(v.x,v.y)+'</code></button>';
  }).join('');
 }
 const npc=contact(m);
 const body=group('出入口',m.portals.filter(visible),v=>goGate(v.target))+
 group('在场居民',npc&&visible(npc)?[npc]:[],()=>state.isGM?talk():chooseDesk('npc',''))+
 group('调查物件',(m.objects||[]).filter(visible).map(v=>({...v,label:(objectSeen(m,v)?'✓ ':'')+v.name})),v=>inspectObject(m,v));
 openModal(m.name+' · 地点索引','<div class="placeIndex">'+(body||'暂未发现可互动目标')+'</div>','<button class="btn" data-close>关闭</button>');
 $('#modalBody').querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{
  if(sceneMeta()?.id!==m.id)return closeModal();
  closeModal();if($('.side-panel.open'))$('#btnDrawer').click();$('[data-tab=map]').click();entries[b.dataset.place]();
 });
}
const conversations=new Map();
function showConversation(key){
 const log=$('#conversation');
 log.hidden=!key;
 log.replaceChildren();
 if(!key)return;
 for(const line of conversations.get(key)||[]){
  const row=document.createElement('p');row.textContent=line.text;row.className=line.mine?'myLine':'npcLine';log.append(row);
 }
 if(!log.childElementCount)log.textContent='打个招呼，或直接说出你的请求。';
 log.scrollTop=log.scrollHeight;
}
function renderDesk(){
 if(isNarrative()){ $('#actionDesk').hidden=true;$('#fieldAsk').hidden=true;deskTarget=null;return; }
 const box=$('#actionDesk'),m=sceneMeta(),c=activeChar();
 if(!box)return;
 box.replaceChildren();
 document.querySelectorAll('.deskFocus').forEach(el=>el.classList.remove('deskFocus'));
 box.hidden=!!state.isGM||!m||!c||!canControlChar(c);
 const form=$('#fieldAsk');
 const actor=state.map.tokens.find(v=>v.kind==='pc'&&v.cid===c?.id);
 form.hidden=box.hidden||!actor;
 const speaker=m&&contact(m);
 $('#askText').placeholder=c?.system==='coc'&&briefWorld()&&actor&&speaker&&Math.abs(actor.x-speaker.x)+Math.abs(actor.y-speaker.y)<=1?'例如：我劝他帮忙调查，或观察他的神情':'这串印子是什么形状？';
 const chatting=!form.hidden&&deskTarget?.kind==='npc'&&deskTarget.cid===c.id&&deskTarget.src===m.src&&speaker&&(!state.map.fog?.on||state.map.fog.cells[speaker.x+','+speaker.y])&&Fieldwork.site(m,actor)===Fieldwork.site(m,speaker)&&Math.abs(actor.x-speaker.x)+Math.abs(actor.y-speaker.y)<=1;
 const thread=chatting?JSON.stringify([state.roomKey,state.resetAt,state.npcSeed,c.id,speaker.id]):'';
 if(form.dataset.thread&&!thread&&deskTarget?.kind==='npc')deskTarget=null;
 form.dataset.thread=thread;
 form.querySelector('label').textContent=chatting?'与 '+speaker.name+' 交谈':'现场调查';
 form.querySelector('button').textContent=chatting?'发送':'调查';
 if(chatting)$('#askText').placeholder='例如：你那晚看见了什么？';
 showConversation(thread);
 const context=[c?.id,m?.id,actor?.x,actor?.y,thread].join('|');
 if(form.dataset.context!==context){
  form.dataset.context=context;$('#askText').value='';$('#askReply').textContent='';
 }
 form.onsubmit=async e=>{
  e.preventDefault();
  const q=$('#askText').value.trim();
  if(!q||blockedAction())return;
  const button=form.querySelector('button');button.disabled=true;
  try{await investigate((thread?'ask:对白·':'ask:')+q);}finally{button.disabled=false;}
 };
 window.SessionDesktop?.renderContext();
 if(box.hidden){deskTarget=null;return;}
 const t=state.map.tokens.find(v=>v.kind==='pc'&&v.cid===c.id);
 const add=(tag,text,cls='')=>{const el=document.createElement(tag);el.textContent=text;el.className=cls;box.append(el);return el;};
 const btn=(label,fn,cls='')=>{const b=add('button',label,'btn '+cls);b.onclick=fn;return b;};
 const showMap=()=>{if($('.side-panel.open'))$('#btnDrawer').click();$('[data-tab="map"]').click();};
 const reset=()=>{deskTarget=null;renderDesk();};
 const visible=p=>p&&(!state.map.fog?.on||state.map.fog.cells[p.x+','+p.y]);
 const same=p=>t&&p.x===t.x&&p.y===t.y;
 const near=p=>t&&Fieldwork.site(m,p)===Fieldwork.site(m,t)&&Math.abs(t.x-p.x)+Math.abs(t.y-p.y)<=1;
 const npc=contact(m),props=(m.objects||[]).filter(visible),doors=(m.doors||[]).filter(d=>d.sides.some(visible));
 if(deskTarget?.src!==m.src||deskTarget?.cid!==c.id)deskTarget=null;
 const {kind,key}=deskTarget||{};
 if(kind==='lamp'){
  const lamp=sceneLamps(m).find(p=>visible(p)&&p.x+','+p.y===key);
  btn('返回',reset,'deskBack');
  if(!lamp)return void add('small','灯具已被取走或不可见');
  add('h3',lamp.name);
  add('small',cellCoordLabel(lamp.x,lamp.y)+(lamp.fixed?' · 固定照明，范围 3 格':' · 可带走，照明范围 '+Fieldwork.lightRange(lamp.name)+' 格'));
  if(lamp.fixed&&!state.map.fog?.on)add('small','此处未启用迷雾，周围已可见');
  else if(near(lamp))btn(lamp.fixed?'照亮附近':'放入背包',()=>investigate('lamp:'+key),'btn-primary');
  else if(t)btn('走近灯具',()=>walkDesk(lamp));
  else add('small','请先放置角色');
  return;
 }
 const target=kind==='token'&&state.map.tokens.find(v=>v.id===key&&visible(v)&&(v.kind!=='npc'||!state.map.fog?.on||t&&RulesEngine.visibleCell(t,v,m)));
 if(target&&t){
  btn('返回',reset,'deskBack');
  add('small',c.name+' · '+cellCoordLabel(t.x,t.y));
  add('h3',tokenName(target));
  const attack=target.kind==='npc';
  const options=attack?['攻击']:c.system==='dnd'?['稳定伤势']:['急救','医学治疗'];
  for(const op of options){
   const request={id:key,op};
   const plan=targetCheck(c,request,true);
   if(plan.notice){add('small',plan.notice);break;}
   btn(attack?'徒手攻击':op,()=>autoCheckText('我对'+tokenName(target)+'进行'+op,$('#secretRoll').checked,request),'btn-primary');
  }
  if(!attack)btn('背包',openBag);
  if(attack&&c.system==='coc')btn('施法',()=>openMagic(target));
  return;
 }
 const d=kind==='door'&&doors.find(v=>v.edge===key);
 const o=kind==='object'&&props.find(v=>v.x+','+v.y===key);
 const person=kind==='npc'&&visible(npc)&&npc;
 if(kind&&!d&&!o&&!person)return reset();
 if(kind)btn('返回',reset,'deskBack');
 add('small',c.name+' · '+m.name+(t?' / '+cellCoordLabel(t.x,t.y):''));
 if(!kind){
  const title=add('h3',t?Fieldwork.site(m,t):'选择落脚点');
  const scale=document.createElement('span');scale.className='mapScale';scale.textContent=m.metersPerCell+' 米/格';title.append(scale);
  const shortcuts=add('div','','deskGrid');
  const action=(id,label)=>shortcuts.append(btn(label,()=>$('#fieldBar [data-act="'+id+'"]')?.click()));
  if(t){action('search',state.system==='dnd'?'调查搜索':'搜索物资');action('track','寻找踪迹');action('listen','侧耳倾听');action('book','调查记录');}
  shortcuts.append(btn('地点索引',openPlaceIndex),btn('背包 · '+inventory(c).length,openBag));
  if(!t)add('small','在跑团桌面用移动工具点击可通行的地格放置角色。');
  const mission=briefWorld();
  if(mission)btn('世界 '+mission.time+' · '+mission.phase,openScript,'btn-primary');
  if(!$('#tab-map').classList.contains('active'))btn('跑团桌面',showMap,'btn-primary');
  if(t&&c.system==='coc')shortcuts.append(btn('术法',()=>openMagic()));
  const more=add('details','','deskMore');
  const summary=document.createElement('summary');summary.textContent='更多行动与规则';more.append(summary);
  for(const [id,label] of [state.system==='dnd'?['observe','察觉搜索']:['risk','孤注一掷'],['rules','探索规则']])
   more.append(btn(label,()=>$('#fieldBar [data-act="'+id+'"]')?.click()));
  if(!t)return;
  const targets=[...props.filter(near).map(p=>[p.name,'object',p.x+','+p.y]),...doors.filter(v=>v.sides.some(same)).map(v=>[v.to+' · '+(v.locked?'已锁':v.closed?'关':'开'),'door',v.edge])];
  if(visible(npc)&&near(npc))targets.push([npc.name,'npc','']);
  if(targets.length)add('small','身边可互动','nearby');
  for(const [label,k,id] of targets)btn(label,()=>chooseDesk(k,id));
  for(const gate of doors.filter(v=>v.sides.some(same)&&v.closed&&!v.locked&&!v.holder&&(v.latch||v.keyId)&&doorKey(v)))
   btn('锁门 · '+cellCoordLabel(gate.sides[0].x,gate.sides[0].y),()=>performDoor(gate.edge,'lock'));
  return;
 }
 const p=o||person||d.sides.find(visible);
 const ready=d?d.sides.some(same):near(p);
 const seen=o&&objectSeen(m,o);
 const exit=o?.chain&&[0,3].includes(o.index)&&m.objects.some(v=>v.chain===o.chain&&v.index===3&&objectSeen(m,v));
 const title=d?'门 · '+(d.locked?'已锁':d.holder?'已顶住':d.closed?'关闭':'敞开'):p.name;
 add('h3',title);
 add('div',d?d.from+' ↔ '+d.to:person?'靠近后可以交谈或易物。剧本中可输入“我告诉他……”或“我之前说过什么？”。':exit?'暗道已经开启。':seen?o.result:o.hint);
 add('small',(d?d.sides:[p]).map(v=>cellCoordLabel(v.x,v.y)).join(' / ')+(ready?' · 触手可及':' · 尚未靠近'));
 $('#mapGrid .cell[data-x="'+p.x+'"][data-y="'+p.y+'"]')?.classList.add('deskFocus');
 if(!t)btn('先放置角色',showMap);
 else if(!ready){
  const cells=d?d.sides:[[0,1],[0,-1],[1,0],[-1,0],[0,0]].map(([x,y])=>({x:p.x+x,y:p.y+y})).filter(v=>Fieldwork.site(m,v)===Fieldwork.site(m,p));
  const occupied=[...state.map.tokens.filter(v=>v.id!==t.id),...m.portals.filter(v=>!same(v))];
  const shortest=map=>cells.map(v=>RulesEngine.route(map,t,v,occupied)).filter(Boolean).sort((a,b)=>a.length-b.length)[0];
  const path=shortest(m);
  if(path)btn('走近 · '+(path.length-1)+' 格',()=>walkDesk(path.at(-1)),'btn-primary');
  else {
   const closed=doors.filter(v=>v.closed);
   const route=shortest({...m,wallEdges:m.wallEdges.filter(e=>!closed.some(v=>v.edge===e))});
   const blocker=route?.map((v,i)=>i&&closed.find(g=>[v,route[i-1]].every(a=>g.sides.some(b=>a.x===b.x&&a.y===b.y)))).find(Boolean);
   if(blocker){
    add('small','沿途有门关闭 · '+blocker.from+' ↔ '+blocker.to);
    btn('查看这扇门',()=>chooseDesk('door',blocker.edge),'btn-primary');
   }else add('small','通路受阻，请检查沿途的门或占用情况。');
  }
 }else if(d){
  doorMenu(d.edge,box);
  if(d.locked&&!doorKey(d)&&visible(d.spot)&&!objectSeen(m,d.spot))
   btn('找钥匙 · '+cellCoordLabel(d.spot.x,d.spot.y),()=>chooseDesk('object',d.spot.x+','+d.spot.y));
 }
 else if(person){
  btn('打招呼',talk,'btn-primary');
  if(briefWorld()?.end&&objectTalked(m,c))btn('出示交接联',()=>investigate('bag:'+JSON.stringify(['showReceipt'])));
  btn('打开背包',openBag);
 }
 else if(!seen||exit)btn(exit?'穿过暗道':o.verb,()=>investigate('object:'+key),'btn-primary');
 else add('small','已调查 · 发现已记入记录');
 if(o&&ready){
  const b=briefWorld(),here=v=>v&&v.map===m.id&&v.x===o.x&&v.y===o.y;
  if(here(b?.start))btn(b.end?'复核交接联':'核对交接联 · 15 分钟',()=>investigate('story:origin'),'btn-primary');
  if(here(b?.end)){
   btn(b.inspected||b.status!=='open'?'查看事件现场':'查验事件现场 · 15 分钟',()=>investigate('story:inspect'),'btn-primary');
   if(b.inspected&&b.status==='open'){
    if(b.ritual&&!b.delayed)btn('干扰校准 · 15 分钟',()=>investigate('story:delay'));
    if(b.dilemma){
     if(!b.dilemma.compared)btn('比对两处物证 · 15 分钟',()=>investigate('story:compare'),'btn-primary');
     else for(const [id,label] of [['preserve',b.dilemma.choice],['resolve',b.dilemma.take]])btn(label,()=>{
      openModal('确认结局','<p>'+esc(label)+'将决定全队结局，无法撤回。</p>','<button class="btn" data-close>再想想</button><button class="btn btn-primary" id="finishStory">确认</button>');
      $('#finishStory').onclick=()=>{closeModal();investigate('story:'+id);};
     });
    }else btn(b.ritual?'取走校星盘':'找回失物',()=>investigate('story:resolve'));
   }
  }
 }
 if(o&&ready&&!exit){
  btn('搜查物资',()=>investigate('searchAt:'+key));
  btn('辨认足迹与血迹方向',()=>investigate('track'));
  add('small','物资与踪迹按房间记录，重复点击不会重复投骰。');
 }
 btn('补充行动描述',()=>{
  if($('.side-panel.open'))$('#btnDrawer').click();
  $('[data-tab="table"]').click();
  const input=$('#chatInput');
  if(!input.value)input.value='我对'+(d?d.from+'与'+d.to+'之间的门':p.name);
  input.focus();previewCheck();
 });
}
function walkDesk(p){
 const c=activeChar();
 if(!c||!canControlChar(c))return toast('请先选择自己的角色');
 if(window.EW_NET?.enabled&&!window.EW_NET.synced)return toast('等待房间同步');
 handleCommand('/move '+cellCoordLabel(p.x,p.y));
}
function doorKey(d){
 const t=state.map.tokens.find(v=>v.cid===activeChar()?.id);
 return state.isGM||d.latch&&t?.x===d.latchSide.x&&t.y===d.latchSide.y||inventory(activeChar()).some(([k])=>k===d.keyId);
}
function quickDoor(edge){
 if(state.isGM)return doorMenu(edge);
 const d=sceneMeta()?.doors.find(v=>v.edge===edge),t=state.map.tokens.find(v=>v.cid===activeChar()?.id);
 if(!d)return;
 if(d.holder||!t||!d.sides.some(p=>p.x===t.x&&p.y===t.y)||d.locked&&!doorKey(d))return chooseDesk('door',edge);
 deskTarget={kind:'door',key:edge,src:sceneMeta().src,cid:t.cid};
 performDoor(edge,d.locked?'unlock':d.closed?'open':'close');
}
function doorMenu(edge,inline){
 const m=sceneMeta(),d=m?.doors.find(x=>x.edge===edge);if(!d)return;
 const t=state.map.tokens.find(v=>state.isGM&&state.map.combat?.on?v.id===state.map.combat.cur:v.kind==='pc'&&v.cid===state.activeCharId);
 const btn=(op,name)=>'<button class="btn" data-door-op="'+op+'">'+name+'</button>';
 const controls=d.holder?(t?.id===d.holder?btn('release','松手'):'')+(state.isGM?btn('force','裁定突破并打开'):''):
 d.locked?(doorKey(d)?btn('unlock','解锁并打开'):d.latch?'<small>门从里面闩住了</small>':(state.system==='coc'?btn('pick','锁匠检定'):'')+'<small>需要'+esc(d.to)+'钥匙</small>'):
 d.closed?btn('open','开门')+((d.keyId||d.latch)&&doorKey(d)?btn('lock','上锁'):'')+btn('hold','顶住门'):btn('close','关门');
 if(inline)inline.insertAdjacentHTML('beforeend',controls);
 else openModal('门 · '+(d.locked?'已锁':d.holder?'已顶住':d.closed?'关闭':'敞开'),'<p>'+esc(d.from+' ↔ '+d.to)+'</p><p>门边格 '+d.sides.map(p=>cellCoordLabel(p.x,p.y)).join(' / ')+'。关门阻挡通行和视线。顶门者离开后门仍关闭。突破由主持人根据现场情况裁定。</p>',controls+'<button class="btn" data-close>取消</button>');
 (inline||$('#modalFoot')).querySelectorAll('[data-door-op]').forEach(b=>b.onclick=async()=>{
  await performDoor(edge,b.dataset.doorOp,!inline);
 });
}
function performDoor(edge,op,modal=false){
 return runAction('door:'+edge,'操作门锁',()=>submitDoor(edge,op,modal));
}
async function submitDoor(edge,op,modal){
 const m=sceneMeta(),t=state.map.tokens.find(v=>state.isGM&&state.map.combat?.on?v.id===state.map.combat.cur:v.kind==='pc'&&v.cid===state.activeCharId);
  try{
   if(window.EW_NET?.enabled){
    const res=await fetch('api/scenes',{method:'POST',headers:roomHeaders(),body:JSON.stringify({action:'door',edge,op,src:m.src,tokenId:t?.id,x:t?.x,y:t?.y,expected:JSON.stringify(state.doorStates?.[m.id]?.[edge]||null)})});
    const out=await res.json();if(!res.ok)throw Error(out.error);applyRemoteState(out.state);toast(out.doorMessage);
   }else{
    toast(Fieldwork.changeDoor(m,state.doorStates||={},state.map,t,state.isGM,edge,op,activeChar(),state.findings));save();renderMap(true);
   }
   if(modal)closeModal();
  }catch(e){toast(e.message)}
}
function turnOK(id){
 const cb=state.map.combat;
 if(!cb?.on||id&&cb.cur===id)return true;
 toast('战斗中只能移动当前行动棋子');return false;
}
function freeSquare(x,y,id){
 const m=sceneMeta(),start=state.map.tokens.find(t=>t.id===id);
 if(start&&m&&!RulesEngine.route(m,start,{x,y},state.map.tokens.filter(t=>t.id!==id)))return false;
 return !m||m.walkable.includes(x+','+y)&&!state.map.tokens.some(t=>t.id!==id&&t.x===x&&t.y===y);
}
function afterStep(t){
 watchMove(t);
 if(!t||t.kind!=='pc'||window.EW_NET?.enabled)return;
 const gate=sceneMeta()?.portals.find(p=>p.x===t.x&&p.y===t.y);
 if(gate)switchLocalScene(gate.target);
}
function goGate(target){
 if(blockedAction())return;
 const m=sceneMeta(),p=m?.portals.find(p=>p.target===target);
 if(!p)return;
 if(state.map.combat?.on)return toast('战斗中不能切换场景');
 if(state.isGM)return useMapPortal(target);
 const c=activeChar();
 if(!canControlChar(c))return toast('请先选择自己的角色');
 const t=state.map.tokens.find(t=>t.cid===c.id);
 if(t&&t.x===p.x&&t.y===p.y)return useMapPortal(target);
 if(t&&!RulesEngine.route(m,t,p))return toast('通路被门阻隔，请先开门');
 if(!freeSquare(p.x,p.y,t?.id)&&!window.EW_NET?.enabled)return toast('入口有人，请等对方移开');
 if(!window.EW_NET?.enabled){moveCharToken(c.id,p.x,p.y);return switchLocalScene(target);}
 watchMove(moveCharToken(c.id,p.x,p.y));save();renderMap(true);
}
function contact(m){
 if(!state.npcSeed&&!window.EW_NET?.enabled)state.npcSeed=Math.random().toString(36).slice(2);
 return Fieldwork.resident(m,state.npcSeed,window.EW_NET?.enabled?state.scriptBrief:state.scriptWorld);
}
function openHostItems(action='grant',target='',recipient=''){
 if(!state.isGM)return toast('只有主持人可管理物品');
 const data=state.hostInventory||GMInventory.base(),items=data.items.filter(i=>i.quantity>0),options=state.chars.map(c=>'<option value="'+esc(c.id)+'" '+(c.id===recipient?'selected':'')+'>'+esc(c.name)+'</option>').join('');
 if(action==='manage'){openModal('房间物品管理','<label>搜索物品<input id="hostInventorySearch" placeholder="名称、说明、持有人…"></label><p id="hostInventoryCount" role="status"></p><p>物品发放由主持确认；使用效果与规则检定另外结算。</p>'+items.map(i=>'<section data-host-search="'+esc(i.name+' '+i.description+' '+(state.chars.find(c=>c.id===i.cid)?.name||''))+'"><strong>'+esc(i.name)+' ×'+i.quantity+'</strong><p>持有人：'+esc(state.chars.find(c=>c.id===i.cid)?.name||i.cid)+'</p><button class="btn" data-host-item="transfer" data-target="'+i.id+'">转交</button><button class="btn" data-host-item="consume" data-target="'+i.id+'">消耗</button>'+ (GMInventory.catalog.some(t=>t.id===i.templateId&&t.healingDice)?'<button class="btn" data-host-item="use" data-target="'+i.id+'">使用治疗药水</button>':'')+'</section>').join('')+(items.length?'':'<p>暂无已发放物品。</p>'),'<button class="btn" data-close>关闭</button><button class="btn btn-primary" id="hostGrantNew">发放新物品</button>');const filter=()=>{const q=$('#hostInventorySearch').value.trim().toLocaleLowerCase();let count=0;$$('[data-host-search]').forEach(el=>{el.hidden=!el.dataset.hostSearch.toLocaleLowerCase().includes(q);if(!el.hidden)count++});$('#hostInventoryCount').textContent=count+' / '+items.length+'项';};$('#hostInventorySearch').oninput=filter;filter();$('#hostGrantNew').onclick=()=>openHostItems();$$('[data-host-item]').forEach(b=>b.onclick=()=>openHostItems(b.dataset.hostItem,b.dataset.target));return;}
 const templates=GMInventory.catalog.filter(i=>i.system===state.system);
 let form=action==='grant'?'<label>搜索规则物品<input id="hostPresetSearch" placeholder="名称、效果、来源…"></label><label>规则物品 / 自定义<select id="hostItemPreset"><option value="">主持自定义物品</option>'+templates.map(t=>'<option value="'+t.id+'">'+esc(t.name)+'</option>').join('')+'</select></label><label>名称<input id="hostItemName" maxlength="80" placeholder="例如：仓库钥匙、治疗药水"></label><label>说明<textarea id="hostItemDescription" maxlength="1000"></textarea></label><label>搜索或发放的裁定理由<input id="hostItemReason" maxlength="300" placeholder="例如：搜查书桌抽屉后发现钥匙"></label><p id="hostItemSource"></p>':'<p>'+esc(data.items.find(i=>i.id===target)?.name||'物品')+' · '+(action==='use'?'确认由持有人饮用1瓶，程序掷恢复骰并更新HP；此入口用于战斗外。':action==='consume'?'确认减少数量，效果不自动结算。':'选择接收角色，原持有人数量同步减少。')+'</p>';
 if(!['consume','use'].includes(action))form+='<label>接收角色<select id="hostItemOwner">'+options+'</select></label>';form+='<label>数量<input id="hostItemQty" type="number" min="1" max="999" value="1"></label><p id="hostItemError" role="alert"></p>';
 openModal(action==='grant'?'主持发放物品':action==='use'?'使用治疗药水':action==='consume'?'确认消耗物品':'转交物品',form,'<button class="btn" data-close>取消</button><button class="btn btn-primary" id="hostItemConfirm">确认</button>');
 if(action==='grant'){$('#hostPresetSearch').oninput=()=>{const q=$('#hostPresetSearch').value.trim().toLocaleLowerCase(),select=$('#hostItemPreset'),selected=select.value;select.innerHTML='<option value="">主持自定义物品</option>'+templates.filter(t=>t.id===selected||(t.name+' '+t.description+' '+t.source).toLocaleLowerCase().includes(q)).map(t=>'<option value="'+t.id+'">'+esc(t.name)+'</option>').join('');select.value=selected;};}if(action==='grant')$('#hostItemPreset').onchange=()=>{const t=templates.find(t=>t.id===$('#hostItemPreset').value);$('#hostItemName').value=t?.name||'';$('#hostItemDescription').value=t?.description||'';$('#hostItemName').readOnly=$('#hostItemDescription').readOnly=!!t;$('#hostItemSource').textContent=t? t.source+(t.weight!=null?' · 单件重量 '+t.weight+'磅':''):'主持自定义，不自动获得加成或能力';};
 const operationId=window.StateSync.operationId(),revision=data.revision,sceneSrc=state.map.bg?.src;
 $('#hostItemConfirm').onclick=async e=>{const button=e.currentTarget;button.disabled=true;try{const body={action,target,operationId,revision,sceneSrc,quantity:Number($('#hostItemQty').value)};if(!['consume','use'].includes(action))body.cid=$('#hostItemOwner').value;if(action==='grant'){body.preset=$('#hostItemPreset').value;body.name=$('#hostItemName').value;body.description=$('#hostItemDescription').value;body.reason=$('#hostItemReason').value;}if(window.EW_NET?.enabled){const r=await fetch('api/gm-inventory',{method:'POST',headers:roomHeaders(),body:JSON.stringify(body)});const out=await r.json();if(!r.ok)throw Error(out.error);}else{if(NarrativeFlow.open(state.messages))throw Error('请先结算当前检定');if(action==='use'&&(state.map.combat?.on||state.sessionBattle?.journal?.battle||state.narrativeScenario?.journal?.battle))throw Error('战斗中请按行动顺序处理用药');const out=GMInventory.act(state.hostInventory,body,state.chars,state.system,'gm');state.hostInventory=out.inventory;if(out.chars)state.chars=out.chars;pushMessage({type:'chat',text:out.text,author:'主持·物品记录',role:'gm',self:true});save();renderAll();}closeModal();}catch(err){if($('#hostItemError'))$('#hostItemError').textContent=err.message;button.disabled=false;}};
}
function inventory(c){
 if(!c)return [];
 const book=window.EW_NET?.enabled?Object.fromEntries((state.discoveries||[]).map(v=>[v.key,v])):state.findings||{};
 return Fieldwork.packed(book,c).concat((state.hostInventory?.items||[]).filter(i=>i.cid===c.id&&i.quantity>0).map(i=>['host:'+i.id,{...i,found:i.name+' ×'+i.quantity+' · '+i.description}]));
}
function openMagic(target){
 const c=activeChar(),m=sceneMeta(),t=state.map.tokens.find(v=>v.cid===c?.id);
 if(!m||!t||!canControlChar(c))return;
 const book=window.EW_NET?.enabled?Object.fromEntries((state.discoveries||[]).map(v=>[v.key,v])):state.findings||{};
 const w=briefWorld(),area=Fieldwork.site(m,t);
 let html='<p>'+esc(c.name)+' · POW '+c.pow+'　MP '+c.mp+'　SAN '+c.san+'</p><p class="muted-sm">本团使用可读译本。初读后开始研读，通常需要 2D6 周，由守密人确认实际学习时间。完成后进行困难智力检定，首次施法进行困难意志检定。</p>';
 const actions=[];
 for(const [id,[name,loc,cost,map,room]] of Object.entries(TownMagic.spells)){
  const record=book['spell|'+c.id+'|'+id],known=record&&!record.retry;
  const page=inventory(c).find(([,v])=>v.manuscript===id);
  const reading=book['reading|'+c.id+'|'+id];
  if(!page&&!reading&&!record)continue;
  const tome=book['tome|'+c.id+'|'+id];
  if(page&&!tome){
   const i=actions.push(()=>{closeModal();investigate('magic:read:'+id);})-1;
   html+='<section class="spellEntry"><b>'+esc(TownMagic.sources[id][0])+' · '+TownMagic.tomes[id][0]+'</b><p>初读将损失 1D3 SAN，克苏鲁神话 +1（本团典籍设定）。</p><button class="btn" data-magic="'+i+'">接受代价并初读</button></section>';
   if(!reading&&!record)continue;
  }
  if(page&&tome){
   html+='<section class="spellEntry">'+esc(TownMagic.sources[id][0])+' · 深入研究';
   if(tome.remaining)html+='还需 '+tome.remaining+' 周';
   else{
    const i=actions.push(()=>{closeModal();investigate('magic:full:'+id);})-1;
    html+='<button class="btn" data-magic="'+i+'">完成研究 · 损失 1D3 SAN</button>';
   }
   html+='</section>';
  }
  const hint={omen:'扩展规则 · 每阶段全队一次，仅提供一条意象。',gate:'仅侦测视线内的仪式时空门。',seal:'仅适用于已查验的外神化身通道，必须在交会前完成。',drain:'选择地图上的怪物后施法，按双方意志对抗。',call:'本夜需毕宿五可见，在广场持守钟人的铜哨。抵达需 2D10 分钟，不含束缚。'}[id];
  html+='<section class="spellEntry"><b>'+name+' · '+(known?'已习得':record?'首次施法失败':'研读中')+'</b><p>'+cost+'</p><small>'+hint+'</small>';
  const cached=id==='omen'&&w?.omenKey&&book[w.omenKey];
  if(cached)html+='<p>'+esc(cached.found)+'</p>';
  if(record?.retry&&(page||reading?.teacher)){
   const i=actions.push(()=>{closeModal();investigate('magic:relearn:'+id);})-1;
   html+='<button class="btn" data-magic="'+i+'">重新学习</button>';
  }
  if(!record&&reading?.remaining)html+='<p>还需研读 '+reading.remaining+(reading.teacher?' 天':' 周')+'</p>';
  if(reading?.teacher)html+='<p>导师 · '+esc(reading.teacher)+'</p>';else if(!known)html+='<p>'+esc(TownMagic.sources[id][0])+' · '+(page?'已在背包':esc(TownMagic.sources[id][1]))+'</p>';
  if((!cached||!known)&&(!record?!!(page||reading?.teacher)&&!reading?.remaining:id!=='drain'||target)){
   const varying=!!record&&['drain','call'].includes(id);
   if(varying)html+='<label>投入 MP <input type="number" min="1" max="'+c.mp+'" id="points'+id+'" value="'+(id==='drain'?2:1)+'"></label>';
   const index=actions.push(()=>{
    if(c.id!==activeChar()?.id||m.id!==sceneMeta()?.id)return toast('角色或场景已变化');
    const amount=varying?Number($('#points'+id).value):0;
    if(varying&&(!Number.isInteger(amount)||amount<1||amount>c.mp||id==='drain'&&amount%2))return toast('请核对魔法值，萎缩术按偶数投入');
    const op='magic:'+(record?.retry?'push':known?'cast':'study')+':'+id+(varying?':'+amount+':'+(target?.id||''):'');
    const description=!record?'进行困难智力检定。':id==='drain'?'目标 '+tokenName(target)+'，消耗 '+amount+' MP、'+amount/2+' SAN。':id==='call'?'消耗 '+amount+' MP、1D4 SAN，吟唱 '+amount*5+' 分钟。':cost;
    openModal(name,'<p>'+esc(description)+(record?.retry?' 孤注一掷将再次付费。失败仍会施法，并产生严重后果。':'')+'</p><p>结算后不可撤回，可能推进星象事件。</p>','<button class="btn" data-close>取消</button><button class="btn btn-primary" id="doMagic">确认</button>');
    $('#doMagic').onclick=()=>{closeModal();if(activeChar()?.id!==c.id||sceneMeta()?.id!==m.id)return toast('请重新选择角色');investigate(op);};
   })-1;
   html+='<button class="btn" data-magic="'+index+'">'+(record?.retry?'孤注一掷':known?'施放':'学习检定')+'</button>';
  }
  html+='</section>';
 }
 if(!html.includes('spellEntry'))html+='<p>尚未找到手稿。调查物件或查阅本案档案，只有实际发现的典籍会出现在这里。</p>';
 openModal('术法手册'+(w?' · '+w.time:''),html,'<button class="btn" data-close>关闭</button>');
 $('#modalBody').querySelectorAll('[data-magic]').forEach(b=>b.onclick=actions[b.dataset.magic]);
}
function openInvestigationRecords(){
 if(state.narrativeScenario){const j=state.narrativeScenario.journal||{clues:[],items:[]};return openModal('队伍调查记录',j.clues.map(c=>'<h3>'+esc(c.title)+'</h3><p>'+esc(c.text)+'</p>').join('')+j.items.map(i=>'<p>'+esc(i.name+' · '+i.owner)+'</p>').join('')+(j.summary?'<h3>'+esc(j.summary.outcome)+'</h3><p>'+esc(j.summary.note)+'</p>':'')||'<p>暂无已公开线索。</p>','<button class="btn" data-close>关闭</button>');}
 const c=activeChar();if(!c||!canControlChar(c))return toast('请先选择自己的角色');
 const list=window.EW_NET?.enabled?state.discoveries||[]:Object.entries(state.findings||{}).map(([key,v])=>({key,...v}));
 const notes=list.filter(v=>v.found&&v.owner===c.id).map(v=>{const [id,area]=v.key.split('|');return '<p>'+esc((window.EXTRA_MAPS.find(a=>a.id===id)?.name||'调查')+' · '+area+' — '+v.found)+'</p>';});
 const outcomes=state.messages.filter(m=>m.role==='gm'&&NarrativeFlow.meta(m)?.kind==='result'&&state.messages.some(q=>q.id===NarrativeFlow.meta(m).requestId&&NarrativeFlow.meta(q)?.cid===c.id));
 if(outcomes.length)notes.unshift('<h3>主持人裁定</h3>'+outcomes.map(m=>'<p>'+esc(m.time+' · '+m.text)+'</p>').join(''));
 const shared=(state.handouts||[]).filter(v=>v.owner===c.id);
 if(shared.length)notes.unshift('<h3>守密人分享</h3>'+shared.map(v=>'<p>'+esc([Fieldwork.clock(v.minute/60),window.EXTRA_MAPS.find(m=>m.id===v.map)?.name,v.speaker||v.type,v.text].filter(Boolean).join(' · '))+'</p>').join(''));
 openModal(c.name+' · 调查记录',notes.join('')||'<p>暂无已记录的发现。主持人公开的线索也可在聊天中查看。</p>','<button class="btn" data-close>关闭</button>');
}
function openBag(){
 const c=activeChar(),m=sceneMeta();
 if(!canControlChar(c))return toast('请先选择自己的角色');
 if(isNarrative()){const items=inventory(c);openModal(c.name+' · 背包（'+items.length+'）','<label>搜索背包<input id="bagSearch" placeholder="物品名称、说明、来源…"></label><p id="bagSearchCount" role="status"></p><p>描述使用或转交意图，由主持确认结果。</p>'+items.map(([,v])=>'<section data-bag-search="'+esc(v.found+' '+(v.source||''))+'"><p>'+esc(v.found)+'</p>'+(v.source?'<p class="muted-sm">'+esc(v.source)+'</p>':'')+'</section>').join('')+(items.length?'':'<p>暂无已记录的物品。</p>'),'<button class="btn" data-close>关闭</button>');const filter=()=>{const q=$('#bagSearch').value.trim().toLocaleLowerCase();let visible=0;$$('[data-bag-search]').forEach(el=>{el.hidden=!el.dataset.bagSearch.toLocaleLowerCase().includes(q);if(!el.hidden)visible++});$('#bagSearchCount').textContent=visible+' / '+items.length+'项'+(visible===0&&items.length?' · 没有匹配物品':'');};$('#bagSearch').oninput=filter;filter();return;}

 const items=inventory(c),npc=contact(m),t=state.map.tokens.find(v=>v.cid===c.id);
 const near=p=>t&&p&&Math.abs(t.x-p.x)+Math.abs(t.y-p.y)<=1&&Fieldwork.site(m,t)===Fieldwork.site(m,p);
 const others=state.chars.filter(v=>v.id!==c.id&&near(state.map.tokens.find(p=>p.cid===v.id&&p.kind==='pc')));
 const rows=items.map(([key,v],i)=>{
  const origin=window.EXTRA_MAPS.find(a=>a.id===key.split('|')[0]);
  const button=(op,text)=>'<button class="btn" data-pack="'+op+'" data-item="'+i+'">'+esc(text)+'</button>';
  return '<div style="padding:12px 0;border-bottom:1px solid #647675"><b>'+esc(v.found)+'</b>　<small>'+esc((origin?.name||'')+' · '+key.split('|')[1])+'</small><div>'+
   (v.manuscript?button('read','打开术法手册'):'')+
   (Fieldwork.lightRange(v.found)?button('use','照明 · '+Fieldwork.lightRange(v.found)+' 格'+(v.found.includes('手电筒')?' · 余 '+v.charge+' 次':'')):'')+
   (near(npc)&&!v.manuscript&&!v.doorKey&&!v.found.includes('火柴')?button('trade','换一盒火柴'):'')+
   others.map((o,j)=>button('give'+j,'交给 '+o.name)).join('')+'</div></div>';
 }).join('');
 openModal(c.name+' · 背包（'+items.length+'）','<p>搜索成功后自动收纳。靠近同伴可转交，和附近居民交谈后可易物。火柴用后消耗，煤油灯可重复使用。手电筒每组干电池可用三次，耗尽后自动换上背包里的备用电池。</p>'+(rows||'<p>背包还是空的。到新房间搜索物资试试。</p>'));
 $('#modalBody').querySelectorAll('[data-pack]').forEach(b=>b.onclick=()=>{
  if(b.dataset.pack==='read'){closeModal();return openMagic();}
  const op=b.dataset.pack,give=op.startsWith('give'),recipient=give?others[Number(op.slice(4))]?.id:null;
  closeModal();investigate('bag:'+JSON.stringify([give?'give':op,items[Number(b.dataset.item)][0],recipient]));
 });
}
function objectTalked(m,c){
 const key=[m.id,'交谈',c.id].join('|');
 return window.EW_NET?.enabled?state.discoveries?.some(v=>v.key===key):state.findings?.[key];
}
function talk(){return investigate('bag:'+JSON.stringify(['talk']));}
async function askFromConversation(){
 const form=$('#fieldAsk'),input=$('#chatInput'),q=input.value.trim(),context=form.dataset.context;
 if(form.hidden)return toast('先选择自己的棋子或地图上的调查目标');if(!q)return toast('在对话框中填写调查问题');
 const result=await investigate((form.dataset.thread?'ask:对白·':'ask:')+q);
 if(result===true&&form.dataset.context===context&&input.value.trim()===q)input.value='';
}
function investigate(action){
 if(isNarrative())return toast('请描述行动，由主持人处理调查与检定');
 return runAction('field:'+action,'正在调查',()=>submitInvestigation(action));
}
async function submitInvestigation(action){
 const thread=$('#fieldAsk').dataset.thread;
 const phrase=action.startsWith('ask:对白·')?action.slice(7):action==='bag:["talk"]'?'打招呼':action==='bag:["showReceipt"]'?'出示交接联':'';
 const m=sceneMeta(),c=activeChar(),t=state.map.tokens.find(t=>t.cid===c?.id);
 if(!t||!canControlChar(c))return toast('先选择自己的角色并放置棋子');
 try{
  let message,fieldRoll;
  if(action.startsWith('ask:'))pushMessage({type:'chat',author:c.name,self:true,secret:true,text:phrase||action.slice(4)});
  if(window.EW_NET?.enabled){
   const r=await fetch('api/scenes',{method:'POST',headers:roomHeaders(),body:JSON.stringify({action,tokenId:t.id,src:m.src,x:t.x,y:t.y})});
   const out=await r.json();if(!r.ok)throw Error(out.error);
   applyRemoteState(out.state);message=out.message;fieldRoll=out.fieldRoll;
  }else{
   message=Fieldwork.resolveField(state.findings||={},m,t,c,action,n=>1+Math.floor(Math.random()*n),state.dndDC,state.map,state.chars,state.npcSeed,localEvidence,state.scriptWorld,null,v=>fieldRoll=v);
   pushMessage({type:'chat',author:'探索记录',text:message});save();if(action.startsWith('magic:'))renderChars();renderMap(true);
  }
  if(fieldRoll)showDiceResult({fieldRoll},false);
  else if(/^magic:(cast|push):/.test(action))playActionEffect('arcane');
  if(thread&&phrase){
   const rows=conversations.get(thread)||[];
   rows.push({mine:true,text:phrase},{text:message});
   conversations.set(thread,rows.slice(-40));
   if($('#fieldAsk').dataset.thread===thread){
    showConversation(thread);
    if($('#askText').value.trim()===phrase)$('#askText').value='';
   }
   return true;
  }
  if(action.startsWith('ask:')){
   if(c.id===activeChar()?.id&&m.src===sceneMeta()?.src){
    $('#askReply').textContent=message;
    if($('#askText').value.trim()===action.slice(4))$('#askText').value='';
   }
   return true;
  }
  if(window.SessionDesktop)return true;
  if(!state.isGM&&$('#tab-map').classList.contains('active')&&!action.startsWith('bag:')){
   actionStatus(message);return;
  }
  openModal(action.startsWith('bag:')?'行动结果':action.startsWith('object:')?'调查结果':'现场检定','<p>'+esc(message)+'</p>','<button class="btn" data-close>关闭</button>');
 }catch(e){toast(e.message);return false;}
}
function objectSeen(m,o){
 const key=[m.id,Fieldwork.site(m,o),'object',o.x,o.y].join('|')+(o.chain?'|'+o.chain:'');
 return window.EW_NET?.enabled?state.inspected?.includes(key):!!state.findings?.[key];
}
function inspectObject(m,o){
 if(!state.isGM)return chooseDesk('object',o.x+','+o.y);
 const passage=o.chain&&[0,3].includes(o.index)&&objectSeen(m,m.objects.find(v=>v.chain===o.chain&&v.index===3));
 const seen=objectSeen(m,o)&&!passage,coord=cellCoordLabel(o.x,o.y);
 openModal(o.name+' · '+coord,'<p>'+esc(passage?'暗道已经开启，可从此处往返。':seen?o.result:o.hint)+'</p>'+(seen?'':'<p class="muted-sm">移动到物件所在格或同房间上下左右相邻格，再进行调查。</p>'),'<button class="btn" data-close>关闭</button>'+(seen?'':'<button class="btn btn-primary" id="doInspect">'+esc(passage?'穿过暗道':o.verb)+'</button>'));
 if(!seen)$('#doInspect').onclick=()=>{closeModal();investigate('object:'+o.x+','+o.y);};
}
function personMiniature(name,resident=false,character=null){
 if(state.system==='dnd'&&!resident&&window.DndPlayerCatalog){const c=character||state.chars.find(c=>c.name===name),classes={'野蛮人':'barbarian','吟游诗人':'bard','牧师':'cleric','德鲁伊':'druid','战士':'fighter','武僧':'monk','圣武士':'paladin','游侠':'ranger','盗贼':'rogue','术士':'sorcerer','邪术师':'warlock','法师':'wizard'},key='hero-'+(classes[c?.class]||'fighter')+'-'+(c?.gender==='female'?'female':'male'),p=window.DndPlayerCatalog[key];if(p)return `<span class="mini-figure hi pixel-mini" role="img" aria-label="${esc(name)}"><img class="pixel-strip" src="${esc(p.src)}" alt="" draggable="false"></span>`;}
 return '<img class="person-miniature" src="assets/tokens/'+(resident?'resident':'investigator')+'.svg" alt="'+esc(name)+'">';
}
function renderField(){
 if(isNarrative()){ $('#fieldBar').hidden=true;return; }
 prepareEvidence();
 renderDesk();
 const el=document.getElementById('fieldBar'),m=sceneMeta();
 if(state.map.terrain&&state.map.bg?.src===window.DndTerrain?.SRC){el.hidden=false;el.textContent='地形工作台 · '+DndTerrain.NAMES[state.map.terrain.kind]+' · 每格5尺 · 困难地形、水域与掩护已接入规则';return;}
 el.hidden=!!m&&!state.isGM;
 if(!m){el.textContent='当前底图没有场景数据，请主持人从「地点」进入暮港。';return;}
 const c=activeChar(),t=state.map.tokens.find(t=>t.cid===c?.id);
 const btn=(k,v,label)=>'<button class="btn" data-'+k+'="'+esc(v)+'">'+esc(label)+'</button>';
 const expanded=el.dataset.scene===m.id&&el.querySelector('details')?.open;
 el.dataset.scene=m.id;
 const exits=m.portals.filter(p=>state.isGM||!state.map.fog?.on||state.map.fog.cells[p.x+','+p.y]);
 const mission=briefWorld();
 el.innerHTML='<strong>主持工作台 · '+esc(m.name)+'</strong> '+
 btn('act','script',mission?'剧本与世界时间':'创建剧本')+
 (mission?'<small>'+esc(mission.title+' · '+mission.time+' · '+mission.phase)+'</small>':'<small>先创建剧本，再安排人物与遭遇</small>')+
 '<details '+(expanded?'open':'')+'><summary>场景管理 · '+exits.length+' 个地点</summary><div>'+exits.map(p=>btn('gate',p.target,p.label)).join('')+'</div></details>';
 if(state.isGM&&state.system==='coc'&&mission)el.insertAdjacentHTML('beforeend',btn('act','pages','手稿分布'));
 if(!state.isGM){
  el.innerHTML=(t?(state.system==='dnd'?btn('act','observe','察觉搜索'):btn('act','risk','孤注一掷'))+btn('act','search','搜索物资')+btn('act','track','寻找踪迹')+btn('act','listen','侧耳倾听'):'')+btn('act','bag','背包')+btn('act','book','调查记录')+btn('act','rules','探索规则')+(mission?btn('act','script','调查委托'):'');
 }
 if(state.isGM&&state.whereabouts?.length){
  const roster=document.createElement('div');roster.textContent='玩家位置　'+state.whereabouts.join('　/　');el.append(roster);
 }
 el.onclick=e=>{
  const {gate,act,object}=e.target.dataset;
  if(act==='pages'&&state.isGM){
   const book=window.EW_NET?.enabled?Object.fromEntries((state.discoveries||[]).map(v=>[v.key,v])):state.findings||{};
   const studies=Object.entries(book).filter(([k,v])=>(k.startsWith('reading|')||k.startsWith('tome|'))&&v.remaining>0);
   const rows=TownMagic.manuscripts(state.npcSeed,window.EXTRA_MAPS,Fieldwork.site).filter(v=>TownMagic.available(state.scriptWorld).includes(v.id)||book[v.key]).map(v=>{
    const entry=window.EW_NET?.enabled?state.discoveries?.find(r=>r.key===v.key):state.findings?.[v.key];
    const owner=state.chars.find(a=>a.id===entry?.owner);
    return '<section class="spellEntry"><b>'+esc(TownMagic.spells[v.id][0]+' · '+v.title)+'</b><p>'+esc([v.location,v.area,cellCoordLabel(v.x,v.y),v.object].join(' / '))+'</p><small>'+esc(entry?'已取走 · '+(owner?.name||'原持有人已离开'):'等待调查')+'</small></section>';
   });
   const progress=studies.map(([key,v],i)=>'<section class="spellEntry">'+esc((state.chars.find(c=>c.id===v.owner)?.name||'调查员')+' · '+v.found)+'<p>还需 '+v.remaining+(v.teacher?' 天':' 周')+'</p><button class="btn" data-credit="'+i+'">确认已研读 1 '+(v.teacher?'天':'周')+'</button></section>').join('');
   const teacher='<div class="scriptForm"><label>调查员<select id="student">'+state.chars.filter(c=>c.system==='coc').map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select></label><label>法术<select id="teachId">'+Object.entries(TownMagic.spells).map(([id,v])=>'<option value="'+id+'">'+v[0]+'</option>').join('')+'</select></label><label>传授来源<input id="teacherName" maxlength="40" placeholder="已登场的导师或存在"></label><label>方式<select id="method"><option value="npc">单独教学 · 1D8 天</option><option value="entity">神话传授 · 立即损失 1D6 SAN</option></select></label></div><button class="btn" id="teachSpell">确认安排传授</button>';
   openModal('手稿与研读 · 主持人',teacher+'<p>只登记实际经过的研读时间，不改变场景时钟。</p>'+progress+(rows.join('')||'本局未安排手稿'),'<button class="btn" data-close>关闭</button>');
   $('#teachSpell').onclick=async e=>{
    const payload={action:'teach-spell',teacher:$('#teacherName').value,cid:$('#student').value,id:$('#teachId').value,method:$('#method').value};
    const btn=e.currentTarget;btn.disabled=true;
    try{
     if(state.map.combat?.on)throw Error('请在战斗外安排');
     let message;
     if(window.EW_NET?.enabled){
      const r=await fetch('api/scenes',{method:'POST',headers:roomHeaders(),body:JSON.stringify(payload)});
      const out=await r.json();if(!r.ok)throw Error(out.error);message=out.message;
     }else{
      message=TownMagic.teach(state.findings||={},state.chars.find(v=>v.id===payload.cid),payload.id,payload.method,payload.teacher,rnd);save();renderChars();
     }
     openModal('传授记录','<p>'+esc(message)+'</p>','<button class="btn" data-close>关闭</button>');
    }catch(err){toast(err.message);btn.disabled=false;}
   };
   $('#modalBody').querySelectorAll('[data-credit]').forEach(b=>b.onclick=async()=>{
    const [key,v]=studies[b.dataset.credit];b.disabled=true;
    try{
     if(window.EW_NET?.enabled){
      const res=await fetch('api/scenes',{method:'POST',headers:roomHeaders(),body:JSON.stringify({action:'credit-reading',key,remaining:v.remaining,weeks:1})});
      if(!res.ok)throw Error((await res.json()).error);
     }else{if(state.map.combat?.on)throw Error('战斗外确认');TownMagic.credit(book,key,1);save();}
     closeModal();toast('已登记研读进度');
    }catch(e){toast(e.message);b.disabled=false;}
   });
   return;
  }
  if(act==='script')return openScript();
  if(act==='evidence'&&state.isGM&&!window.EW_NET?.enabled){
   const locked=state.fieldCase||Object.keys(state.findings||{}).some(k=>k.endsWith('|track'));
   const notes=localEvidence.map(v=>'<p>'+esc(v.id==='dock-injury-v1'?'码头擦伤 · 独立支线':v.id)+' · '+esc(v.actor)+' · '+esc(v.cause)+'</p><p>'+esc(v.segments.map(s=>window.EXTRA_MAPS.find(a=>a.id===s.map).name+' '+cellCoordLabel(s.points[0].x,s.points[0].y)+' → '+cellCoordLabel(s.points.at(-1).x,s.points.at(-1).y)).join(' / '))+'</p><p>'+esc(v.origin+' '+v.final)+'</p>').join('<hr>');
   openModal('主持人 · 事发经过',notes+(locked?'<p>现场已锁定。</p>':'<p>选定后锁定，首次查找踪迹后也不能再追加案卷。</p>'+Fieldwork.caseTitles(state.system).map(title=>btn('case',title,title)).join('')),'<button class="btn" data-close>关闭</button>');
   $('#modalBody').querySelectorAll('[data-case]').forEach(b=>b.onclick=()=>{
    Fieldwork.buildEvidence(window.EXTRA_MAPS,state.npcSeed,b.dataset.case);
    state.fieldCase=b.dataset.case;prepareEvidence();save();closeModal();el.querySelector('[data-act=evidence]').click();
   });return;
  }
  if(act==='bag')return openBag();
  if(act==='talk')return talk();
  if(object){const o=props.find(o=>o.x+','+o.y===object);if(o)inspectObject(m,o);return;}
  if(gate)return goGate(gate);
  if(act==='risk'){
   openModal('孤注一掷 · 彻查现场','<p>普通搜索失败后，可以花额外时间翻遍此处，再掷一次侦查。若仍失败，动静会引来注意，由守密人裁定后果。</p>','<button class="btn" data-close>放弃</button><button class="btn" id="tryPush">承担风险并彻查</button>');
   $('#tryPush').onclick=()=>{closeModal();investigate('push');};return;
  }
  if(act==='rules'){
   const rules=state.system==='dnd'?
    '<p>发现隐藏物件用感知（察觉），根据细节推断藏匿处用智力（调查）。辨认足迹用感知（生存），听门后的谈话用感知（察觉）。</p><p>D20 + 属性调整值 + 适用的熟练加值 ≥ DC。当前 DC '+state.dndDC+'。常用难度为 5、10、15、20、25、30。</p>':
    '<p>寻找隐藏物品用侦查，辨认脚印用追踪，辨听声音用聆听。普通检定掷 D100，按技能值、二分之一和五分之一判定普通、困难和极限成功。</p><p>本场景自动修正（房规）按同一区域、同一行动判断。相邻同伴曾尝试但未发现时奖励一骰，战斗中惩罚一骰，两者抵消。右栏加减按钮仅用于手动检定。</p><p>搜索失败后，可花额外时间彻查一次。孤注一掷失败的后果由守密人裁定。</p>';
   openModal('探索规则',rules+'<hr><p>本场景约定：每个区域每人每种行动一次，共用同一处物资。物资和声音、足迹是场景线索，不代表其他玩家的实时行踪。物资不自动改变属性。</p>','<button class="btn" data-close>关闭</button>');return;
  }
  if(act==='book')return openInvestigationRecords();
  if(act)investigate(act);
 };
}

let cameraScene;
function renderMap(force){
  if(isNarrative())return;
  if(cameraScene!==state.map.bg?.src){actionStatus();cameraScene=state.map.bg?.src;requestAnimationFrame(focusBoard);}
  renderField();
  const grid = document.getElementById('mapGrid');
  if(!grid) return;
  grid.dataset.period=briefWorld()?.daylight?.id||'day';
  const size = state.map.size;
  const px = cellPx();
  const fog = state.map.fog || { on:false, cells:{} };
  const cb = state.map.combat || { on:false, cur:'', round:1 };
  const interactive=sceneMeta();
  const resident=contact(interactive);
  const sig = [JSON.stringify(state.doorStates),resident?.name,resident?.x,resident?.y,interactive?.objects?.map(o=>(o.chain||'')+Number(!!objectSeen(interactive,o))).join(','),size, px, state.map.at||0, fog.on?1:0, fog.resetAt||0,
    sceneLamps(interactive).map(p=>p.key).join(),Object.keys(state.map.cells).length, Object.keys(fog.cells||{}).length,
    state.map.tokens.length, (state.map.bg && state.map.bg.src) || '',
    cb.on?1:0, cb.round||1, cb.cur||'',
    state.map.tokens.map(t=>t.id+':'+(t.hp==null?'-':t.hp)+':'+(t.init==null?'-':t.init)).join(',')
  ].join('|');
  if(!force && sig === _mapSig){ updateMapHint(); return; }
  _mapSig = sig;
  grid.style.gridTemplateColumns = `repeat(${size}, ${px}px)`;
  grid.style.gridTemplateRows = `repeat(${size}, ${px}px)`;
  grid.style.width = size*px+'px';
  grid.style.height = size*px+'px';
  grid.dataset.terrain=state.map.bg?.src===window.DndTerrain?.SRC?state.map.terrain?.kind||'':'';
  // 放大后在格子够大时标出坐标（列字母 / 行号），便于说“我在 D7”
  const showLabel = px >= 24;
  const parts = [];
  for(let y=0;y<size;y++){
    for(let x=0;x<size;x++){
      const marked = mapCellMarked(x,y) ? ' marked' : '';
      const colLbl = (showLabel && y===0) ? ` data-col="${colName(x)}"` : '';
      const rowLbl = (showLabel && x===0) ? ` data-row="${y+1}"` : '';
      const terrain=grid.dataset.terrain?state.map.terrain?.cells[x+','+y]||'floor':'',hint=window.DndTerrain?.TILES[terrain]||'';
      parts.push(`<div class="cell${marked}"${colLbl}${rowLbl} data-x="${x}" data-y="${y}" data-terrain="${terrain}" ${hint?'title="'+esc(hint)+'"':''}></div>`);
    }
  }
  const tp = Math.round(Math.min(px*.94, Math.max(34,px*.84),68));
  state.map.tokens.forEach(t=>{
    const name = tokenName(t);
    const npc = t.kind === 'npc';
    if(npc&&!state.isGM&&fog.on&&(!fog.cells[t.x+','+t.y]||interactive?.doors?.length&&!state.map.tokens.some(pc=>pc.kind==='pc'&&RulesEngine.visibleCell(pc,t,interactive))))return;
    const max = tokenHpMax(t), hp = tokenHp(t);
    const hasHp = max > 0;
    const pct = hasHp ? Math.max(0, Math.min(100, Math.round(hp / max * 100))) : 0;
    const dead = hasHp && hp <= 0 ? ' down' : '';
    const cur = cb.on && cb.cur === t.id ? ' cur' : '';
    const miniature=npc?monsterMiniature(t):personMiniature(name,false,charOfToken(t));
    const tier=npc&&/首领/.test(t.name)?' boss':npc&&/精英/.test(t.name)?' elite':'';
    const dnd=state.system==='dnd'&&window.DndCombat,foot=dnd?DndCombat.footprint(t,state.dndCombat?.cellFeet||5):{n:1},box=dnd?px*foot.n:tp;
    const ratio=npc?(/adult-red/.test(t.templateId)?3.4:/young-.*dragon/.test(t.templateId)?2.5:/hydra/.test(t.templateId)?3.2:({tiny:.75,small:1.05,medium:1.6,large:2.25,huge:3.2,gargantuan:4.3}[window.DndCombat?.model(t)?.size]||1.6)):({small:1.0,large:2.3,huge:3.3}[t.size]||1.6);
    parts.push(`<div class="token${npc?' npc mini-token sz-'+(window.tokenSize?window.tokenSize(t.templateId):'medium'):''}${tier}${dead}${cur}${dnd?' dnd-footprint':''}" data-token="${esc(t.id)}" data-kind="${npc?'npc':'pc'}" data-name="${esc(t.name||'')}" data-cid="${esc(t.cid||'')}" data-x="${t.x}" data-y="${t.y}" title="${esc(name)}（${cellCoordLabel(t.x,t.y)}）"
      style="left:${t.x*px + (dnd?0:Math.round((px-tp)/2))}px;top:${t.y*px + (dnd?0:Math.round((px-tp)/2))}px;width:${box}px;height:${box}px;--figure-height:${Math.round(px*ratio)}px;--dnd-ground:${Math.round(box/2)}px;background:${esc(t.color||'#7a4a8a')};font-size:${Math.max(8,Math.round(px*0.42))}px">${miniature||esc(t.label||'●')}</div>`);
  });
  const geometry=(window.EXTRA_MAPS||[]).find(m=>m.src===state.map.bg?.src&&m.grid===size);
  if(geometry)for(const p of geometry.portals||[]){if(!state.isGM&&state.map.fog?.on&&!state.map.fog.cells[p.x+','+p.y])continue;parts.push(`<button class="map-portal" data-portal="${esc(p.target)}" data-kind="${esc(p.kind)}" data-edge="${p.x<3?'left':p.x>=state.map.size-3?'right':''} ${p.y<2?'top':''}" data-return="${p.label.startsWith('返回')}" aria-label="${esc(p.label)}" style="left:${p.x*px}px;top:${p.y*px}px;width:${px}px;height:${px}px"></button>`);}
  for(const p of sceneLamps(interactive))if(state.isGM||!fog.on||fog.cells[p.x+','+p.y])parts.push(lampIcon(p,px));
  for(const o of interactive?.objects||[]){
    if(!state.isGM&&fog.on&&!fog.cells[o.x+','+o.y])continue;
    const seen=objectSeen(interactive,o);
    parts.push(`<span style="position:absolute;pointer-events:none;z-index:2;display:grid;place-items:center;left:${o.x*px}px;top:${o.y*px}px;width:${px}px;height:${px}px;font-size:${px*.55}px;color:#ffe0a3;background:#152727b0;border:1px solid #c29658;border-radius:50%">${seen?'✓':o.chain?['✧','⚙','◈','⌂'][o.index]:'◇'}</span>`);
  }
  if(resident&&(state.isGM||!fog.on||fog.cells[resident.x+','+resident.y]))parts.push(`<button class="map-portal" data-resident title="${esc(resident.name)} · 交谈" style="left:${resident.x*px}px;top:${resident.y*px}px;width:${px}px;height:${px}px;border-radius:50%;background:#235255;color:#b6efe3;border-color:#81d3bf">${personMiniature(resident.name,true)}</button>`);
  for(const d of interactive?.doors||[]){
    if(!state.isGM&&fog.on&&!d.sides.some(p=>fog.cells[p.x+','+p.y]))continue;
    const side=d.sides[1],w=d.h?px:14,h=d.h?14:px;
    if(!d.closed)parts.push(`<svg class="door-sweep" aria-hidden="true" style="left:${side.x*px}px;top:${(side.y-(d.h?1:0))*px}px;width:${px}px;height:${px}px" viewBox="0 0 50 50"><g transform="${d.h?'translate(0 50) rotate(-90)':'translate(0 0)'}"><path d="M43 0A43 43 0 0 1 0 43" fill="none" stroke="#dfc28c" stroke-opacity=".69" stroke-width="1.45" stroke-dasharray="3 3"/><path d="M1 1H43V6H1Z" fill="#825d40" stroke="#301f1b"/><path d="M3 2H41" stroke="#d3a36b"/><circle cx="37" cy="6" r="1.8" fill="#edcb8d"/></g></svg>`);
    parts.push(`<button class="swing-door ${d.closed?'shut':''} ${d.holder?'braced':''}" data-door="${d.edge}" style="left:${side.x*px-(d.h?0:7)}px;top:${side.y*px-(d.h?7:0)}px;width:${w}px;height:${h}px" title="${esc(d.from+' ↔ '+d.to)} · ${d.locked?'已锁':d.holder?'已顶住':d.closed?'关门中':'敞开'}">${d.locked?'🔒':d.holder?'✕':d.closed?'◆':'◇'}</button>`);
  }
  grid.innerHTML = parts.join('');
  if(deskTarget)renderDesk();
  renderMapBg(grid);
  renderMapFog(grid);
  const gs = document.getElementById('gridSize');
  if(gs && document.activeElement !== gs) gs.value = size;
  updateMapHint();
  renderInitBar();
}
/* ===== 战斗：血量与先攻 ===== */
// 玩家的血量以角色卡为准（一个角色只有一份血），怪物用棋子自带的 hp
function charOfToken(t){ return t.cid ? state.chars.find(c=>c.id===t.cid) : null; }
function tokenHpMax(t){
  const c = charOfToken(t);
  const v = c ? c.hpMax : t.hpMax;
  return Math.max(0, parseInt(v)||0);
}
function tokenHp(t){
  const c = charOfToken(t);
  const v = c ? c.hp : t.hp;
  return Math.max(0, parseInt(v)||0);
}
function setTokenHp(t, val){
  if(!state.isGM)return tokenHp(t);
  const max = tokenHpMax(t);
  const v = Math.max(0, Math.min(max || 999, Math.round(val)));
  const c = charOfToken(t);
  if(c){
    const before=c.hp,damage=Math.max(0,before-Number(val));c.hp=v;
    if(c.system==='coc' && damage>=max/2 && damage>0){c.majorWound=true;toast(c.name+' 受到重伤，需 CON 检定；0 HP 时进入濒死');}
    if(c.system==='dnd'){
      if(v>0)c.deathSaves={successes:0,failures:0,stable:false,dead:false};
      else if(damage>0 && -Number(val)>=max)c.deathSaves={successes:0,failures:3,stable:false,dead:true};
      else if(before===0 && damage>0){const ds=c.deathSaves || {successes:0,failures:0};c.deathSaves={...ds,failures:Math.min(3,ds.failures+1),stable:false,dead:ds.failures+1>=3};}
    }
  }
  t.hp = v;                                   // 棋子也留一份：角色被删掉后仍能显示最后的血量
  if(!t.hpMax) t.hpMax = Math.max(v, 1);
  t.t = now(); state.map.at = now();
  return v;
}
// COC 7 版按 DEX 排先后，不投骰；DND 掷 d20 + 敏捷修正
function tokenInitBase(t){
  const c = charOfToken(t);
  const dex=c?.dex??monsterFor(t)?.dex;
  if(state.system==='dnd')return dex==null?0:abilityMod(dex);
  return dex??10;
}
function combatOrder(){
  if(state.system==='dnd'&&state.dndCombat?.on&&state.dndCombat.order)return state.dndCombat.order.map(id=>state.map.tokens.find(t=>t.id===id)).filter(Boolean);
  return state.map.tokens.slice().sort((a,b)=>{
    const ia = a.init==null ? -999 : a.init;
    const ib = b.init==null ? -999 : b.init;
    if(ib !== ia) return ib - ia;
    return String(tokenName(a)).localeCompare(String(tokenName(b)), 'zh');
  });
}
function rollInitiative(){
  if(state.system==='dnd'&&window.DndMonsterUI)return window.DndMonsterUI.send('start');
  if(!state.isGM){ toast('只有守密人 (GM) 能投先攻'); return; }
  const ts = now();
  const dnd = state.system === 'dnd';
  state.map.tokens.forEach(t=>{
    t.init = tokenInitBase(t) + (dnd ? rnd(20) : 0);
    t.t = ts;
  });
  state.map.at = ts;
  const cb = state.map.combat;
  cb.on = true; cb.round = 1; cb.at = ts; cb.acted = [];
  const order = combatOrder();
  cb.cur = order.length ? order[0].id : '';
  save();
  if(!order.length){ toast('场上还没有棋子，先放几个再投先攻'); return; }
  addLog('COMBAT', `投先攻：${order.map(t=>tokenName(t)+' '+t.init).join('，')}`, 'gm');
  toast('先攻排好：' + tokenName(order[0]) + ' 先手');
  renderMap(true); renderInitBar();
}
// 本轮已行动的棋子（数组不存在时补一个，老存档也能直接用）
function combatActed(){
  const cb = state.map.combat;
  if(!Array.isArray(cb.acted)) cb.acted = [];
  return cb.acted;
}
function markActed(id){
  if(!id) return;
  const acted = combatActed();
  if(acted.indexOf(id) < 0) acted.push(id);
}
// 推进到下一位还没行动的棋子；一圈走完就进下一轮并清空「已行动」
function combatNext(reason){
  if(state.system==='dnd'&&state.dndCombat?.on)return window.DndMonsterUI.send('next');
  if(!state.isGM){ toast('只有守密人 (GM) 能推进回合'); return; }
  const cb = state.map.combat;
  if(!cb || !cb.on){ toast('还没有开始战斗'); return; }
  const order = combatOrder();
  if(!order.length){ toast('场上没有棋子'); return; }
  markActed(cb.cur);
  let remaining = order.filter(t=>combatActed().indexOf(t.id) < 0);
  if(!remaining.length){
    cb.round = Math.max(1, (cb.round||1)) + 1;
    cb.acted = [];
    remaining = order;
    addLog('COMBAT', `第 ${cb.round} 轮开始`, 'gm');
  }
  const t = remaining[0];
  cb.cur = t.id; cb.at = now(); state.map.at = now();
  save(); renderMap(true); renderInitBar();
  const dead = tokenHpMax(t) > 0 && tokenHp(t) <= 0 ? '（已倒下）' : '';
  addLog('COMBAT', `轮到 ${tokenName(t)}${t.init!=null?'（先攻 '+t.init+'）':''}${dead}${reason?' · '+reason:''}`, 'gm');
  scrollTokenIntoView(t.id);
}
// 跳过：把当前这位记为已行动，直接交给下一位
function combatSkip(){
  if(!state.isGM){ toast('只有守密人 (GM) 能操作回合'); return; }
  const cb = state.map.combat;
  if(!cb || !cb.on){ toast('还没有开始战斗'); return; }
  const cur = state.map.tokens.find(t=>t.id===cb.cur);
  combatNext('跳过');
  if(cur) toast(tokenName(cur)+' 跳过这一回合');
}
// 延迟：本回合让过，排到这一轮最后（用 init 微调实现，轮末自动恢复原始先攻）
function combatDelay(){
  if(state.system==='dnd'&&state.dndCombat?.on)return toast('按 DND 5e 先攻顺序行动；可选择跳过当前回合');
  if(!state.isGM){ toast('只有守密人 (GM) 能操作回合'); return; }
  const cb = state.map.combat;
  if(!cb || !cb.on){ toast('还没有开始战斗'); return; }
  const order = combatOrder();
  const cur = order.find(t=>t.id===cb.cur);
  if(!cur){ toast('还没有当前行动者'); return; }
  const lowest = order.reduce((m,t)=>Math.min(m, t.init==null?999:t.init), 999);
  cur.init = lowest - 1;                    // 排到队尾：先攻最低
  cur.t = now(); state.map.at = now();
  markActed(cur.id);
  const next = order.filter(t=>t.id!==cur.id && combatActed().indexOf(t.id) < 0)[0];
  if(!next){                                 // 只有他一个人：算开局
    cb.round = Math.max(1, (cb.round||1)) + 1; cb.acted = [];
  } else {
    cb.cur = next.id;
  }
  cb.at = now();
  save(); renderMap(true); renderInitBar();
  toast(tokenName(cur)+' 延迟到本轮最后');
  addLog('COMBAT', `${tokenName(cur)} 延迟行动`, 'gm');
}
function endCombat(){
  if(state.system==='dnd'&&state.dndCombat?.on)return window.DndMonsterUI.send('end');
  if(!state.isGM){ toast('只有守密人 (GM) 能结束战斗'); return; }
  const cb = state.map.combat;
  if(!cb || !cb.on) return;
  cb.on = false; cb.round = 1; cb.cur = ''; cb.at = now(); cb.acted = [];
  const ts = now();
  state.map.tokens.forEach(t=>{ t.init = null; t.t = ts; });
  state.map.at = ts;
  save(); renderMap(true); renderInitBar();
  addLog('COMBAT', '战斗结束');
  toast('战斗结束');
}
function scrollTokenIntoView(id){
  const el = document.querySelector(`.token[data-token="${id}"]`);
  if(!el) return;
  try{ el.scrollIntoView({ block:'center', inline:'center', behavior:'smooth' }); }catch(e){}
}
function renderInitBar(){
  const bar = document.getElementById('initBar');
  if(!bar) return;
  const cb = state.map.combat || { on:false };
  if(!cb.on){ bar.style.display='none'; bar.innerHTML=''; return; }
  bar.style.display='';
  const order = combatOrder();
  const cur = order.find(t=>t.id===cb.cur) || order[0] || null;
  const acted = Array.isArray(cb.acted) ? cb.acted : [];
  const doneCount = order.filter(t=>acted.indexOf(t.id) >= 0).length;
  bar.innerHTML = `
    <div class="init-head">
      <span class="init-round">第 ${cb.round||1} 轮</span>
      <span class="init-now">${cur ? '当前 · '+esc(tokenName(cur)) : '场上没有棋子'}</span>
      ${order.length ? `<span class="init-progress" title="本轮已行动 ${doneCount} / ${order.length}">${doneCount}/${order.length}</span>` : ''}
      <div class="init-actions">
        ${state.isGM ? `
        <button class="tool" id="btnInitNext" title="轮到下一位（当前这位记为已行动）">下一回合 ▶</button>
        ${state.system==='dnd'&&state.dndCombat?.on?'':`<button class="tool" id="btnInitSkip" title="当前这位放弃这一回合">⏭ 跳过</button>
        <button class="tool" id="btnInitDelay" title="当前这位让过，排到本轮最后">⏳ 延迟</button>
        <button class="tool" id="btnInitRoll" title="重新为场上棋子投先攻">↻ 先攻</button>`}
        <button class="tool" id="btnInitPanel" title="血量与名单">名单</button>
        <button class="tool" id="btnInitEnd" title="结束战斗">✕ 结束</button>
        ` : `<button class="tool" id="btnInitPanel" title="查看当前名单">名单</button>`}
      </div>
    </div>
    <div class="init-strip">${order.length ? order.map(t=>{
      const max = tokenHpMax(t), hp = tokenHp(t);
      const pct = max > 0 ? Math.max(0, Math.min(100, Math.round(hp/max*100))) : 0;
      const dead = max > 0 && hp <= 0 ? ' dead' : '';
      const hasDone = acted.indexOf(t.id) >= 0 ? ' done' : '';
      return `<button class="init-chip${t.id===cb.cur?' cur':''}${dead}${hasDone}" data-itoken="${esc(t.id)}" title="${esc(tokenName(t))}${hasDone?'（本轮已行动）':''}">
        <span>${esc(tokenName(t))}</span>
        ${hasDone?'<em class="ic-done">✓</em>':''}
      </button>`;
    }).join('') : '<span class="init-empty">先放棋子，再点「↻ 先攻」</span>'}</div>`;
}

// 场上的空格：从给定位置向外一圈圈找，找不到就返回 null
function freeCellNear(cx, cy){
  const size = state.map.size;
  const taken = new Set(state.map.tokens.map(t=>t.x+','+t.y));
  for(let r=0; r<size; r++){
    for(let dy=-r; dy<=r; dy++){
      for(let dx=-r; dx<=r; dx++){
        if(Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = cx+dx, y = cy+dy;
        if(x<0 || y<0 || x>=size || y>=size) continue;
        const geometry=(window.EXTRA_MAPS || []).find(m=>m.src===state.map.bg?.src && m.grid===size);
        if(geometry && !geometry.walkable.includes(x+','+y))continue;
        if(taken.has(x+','+y)) continue;
        return { x, y };
      }
    }
  }
  return null;
}
// 批量加怪：同类多只自动编号（食尸鬼 A / B / C），一次操作只占一步撤销
function spawnMonsters(preset, count){
  if(!state.isGM){ toast('只有守密人 (GM) 能放怪物'); return []; }
  if(!preset) return [];
  const n = Math.max(1, Math.min(12, parseInt(count)||1));
  const size = state.map.size;
  const base = String(preset.name || '怪物').slice(0, 20);
  // 已经有「食尸鬼 A」就接着往下编号，不重名
  let used = 0;
  state.map.tokens.forEach(t=>{
    if(t.kind !== 'npc') return;
    const m = String(t.name||'').match(new RegExp('^'+base.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s*([A-Z])$'));
    if(m) used = Math.max(used, m[1].charCodeAt(0) - 64);
  });
  markMap(n > 1 ? `加怪 ×${n}` : '放置怪物');
  const made = [];
  for(let i=0; i<n; i++){
    const cell = freeCellNear(Math.floor(size/2), Math.floor(size/2));
    if(!cell) break;
    const suffix = String.fromCharCode(65 + (used + i) % 26);
    const t = {
      id: genTokenId(), x: cell.x, y: cell.y, kind:'npc',
      name: `${base} ${suffix}`, label: String(preset.glyph||'？').slice(0, 2),
      color: preset.color || '#8c2f26', cid:'',
      hp: Math.max(1, parseInt(preset.hp)||10), hpMax: Math.max(1, parseInt(preset.hp)||10),
      init: null, t: now()
    };
    state.map.tokens.push(t);
    made.push(t);
  }
  state.map.at = now();
  if(made.length){
    save(); renderMap(true); renderInitBar();
    addLog('COMBAT', `放入 ${made.length} 只 ${base}（${made.map(t=>tokenName(t)).join('、')}）`, 'gm');
    toast(`放入 ${made.length} 只 ${base}`);
  } else {
    toast('场上没有空格了，先清理一下棋子');
  }
  return made;
}

/* ===== 血量：聊天指令与名单面板共用的查询/修改 ===== */
// 按名字找棋子：先精确，再包含；「食尸鬼2」「食尸鬼 B」这类后缀也能对上
function findTokensByName(raw){
  const q = String(raw||'').trim();
  if(!q) return [];
  const norm = s => String(s||'').toLowerCase().replace(/\s+/g,'');
  const nq = norm(q);
  const exact = state.map.tokens.filter(t=>norm(tokenName(t)) === nq);
  if(exact.length) return exact;
  // 「食尸鬼2」→ 食尸鬼 B（第 2 只）
  const m = q.match(/^(.*\S)\s*[#＃]?\s*(\d{1,2})$/);
  if(m){
    const group = state.map.tokens.filter(t=>norm(tokenName(t)).startsWith(norm(m[1])));
    const idx = parseInt(m[2]) - 1;
    if(group[idx]) return [group[idx]];
  }
  return state.map.tokens.filter(t=>norm(tokenName(t)).includes(nq));
}
// /hp 食尸鬼 -5 | /hp 食尸鬼 12（设为 12）| /hp 食尸鬼（只看）| /hp（开名单）
function hpCommand(arg){
  if(!state.map.tokens.length){ toast('场上还没有棋子'); return; }
  const cb = state.map.combat;
  const curToken = cb && cb.cur ? state.map.tokens.find(t=>t.id===cb.cur) : null;
  if(!arg){
    openCombatPanel();
    return;
  }
  // 只有数字 → 作用在当前行动者身上
  let name = '', valText = arg;
  const onlyNum = arg.match(/^([+-]?\d{1,4})$/);
  if(!onlyNum){
    const m = arg.match(/^(.+?)\s+([+-]?\d{1,4})$/);
    if(m){ name = m[1].trim(); valText = m[2]; }
    else { name = arg.trim(); valText = ''; }
  }
  let targets = name ? findTokensByName(name) : (curToken ? [curToken] : []);
  if(!targets.length){
    toast(name ? `场上没有「${name}」` : '还没有当前行动者，写清楚名字：/hp 食尸鬼 -5');
    return;
  }
  if(!valText){
    // 只报数：不写值就当前血量（玩家和 GM 都能查）
    toast(targets.slice(0,3).map(t=>`${tokenName(t)} ${tokenHp(t)}/${tokenHpMax(t)||'—'}`).join('　'));
    return;
  }
  // 改血量是 GM 专属
  if(!state.isGM){ toast('只有守密人 (GM) 能改血量'); return; }
  const delta = /^[+-]/.test(valText);
  const num = parseInt(valText);
  if(!Number.isFinite(num)){ toast('格式：/hp 食尸鬼 -5（伤害）｜/hp 食尸鬼 +3（回复）｜/hp 食尸鬼 12（设为 12）'); return; }
  const changed = [];
  targets.forEach(t=>{
    const max = tokenHpMax(t);
    const before = tokenHp(t);
    const after = setTokenHp(t, delta ? before + num : num);
    if(after !== before) changed.push(`${tokenName(t)} ${before}→${after}${max?('/'+max):''}`);
  });
  save(); renderChars(); renderMap(true); renderInitBar();
  const downs = targets.filter(t=>tokenHpMax(t)>0 && tokenHp(t)<=0).map(t=>tokenName(t));
  if(changed.length){
    addLog('COMBAT', `血量：${changed.join('，')}`, 'gm');
    toast(changed.length > 1 ? `${changed.length} 个棋子血量已更新` : changed[0]);
  } else {
    toast('血量没有变化（已经到上限或下限）');
  }
  if(downs.length) toast(downs.join('、')+' 倒下了');
}

// 战斗名单：血量在这里改，先攻打乱后也能手动点某一位「由他行动」——GM 专属
function openCombatPanel(){
  if(!state.isGM){ toast('只有守密人 (GM) 能操作血量与先攻'); return; }
  openModal('战斗 · 血量与先攻', '<div id="combatList" class="combat-list"></div>',
    '<button class="btn" data-close>关闭</button><button class="btn btn-ghost" id="btnCbtEnd">结束战斗</button><button class="btn btn-primary" id="btnCbtRoll">⚔ 投先攻</button>');
  const list = document.getElementById('combatList');
  const paint = ()=>{
    const cb = state.map.combat;
    const order = combatOrder();
    const acted = Array.isArray(cb.acted) ? cb.acted : [];
    const presets = MONSTER_SETS[state.system === 'dnd' ? 'dnd' : 'coc'];
    const addRow = `<div class="cbt-add">
        <div class="cbt-add-title">快速加怪<span>（自动编号、自动找空格）</span></div>
        <div class="cbt-add-grid">${presets.map((m,i)=>`
          <div class="cbt-add-btn">
            <button type="button" class="cbt-add-main" data-add="${i}" title="放一只 ${esc(m.name)}">${esc(m.name)}<i>${m.hp}HP</i></button>
            <button type="button" class="cbt-add-more" data-add="${i}" data-add-n="3" title="一次放三只">+3</button>
          </div>`).join('')}</div>
      </div>`;
    if(!order.length){
      list.innerHTML = addRow + '<p class="muted combat-empty">场上还没有棋子。上面点一下就能放怪，或用「👹 怪物」在地图上摆。</p>';
      return;
    }
    list.innerHTML = addRow
      + `<div class="cbt-hint">${cb.on ? `第 ${cb.round||1} 轮 · 已行动 ${order.filter(t=>acted.indexOf(t.id)>=0).length}/${order.length} · 点一行让该棋子成为当前行动者` : '还没开始战斗，点下方「⚔ 投先攻」'}</div>`
      + order.map(t=>{
        const max = tokenHpMax(t), hp = tokenHp(t);
        const pct = max>0 ? Math.max(0,Math.min(100,Math.round(hp/max*100))) : 0;
        const dead = max>0 && hp<=0 ? ' dead' : '';
        const hasDone = acted.indexOf(t.id)>=0 ? ' done' : '';
        return `<div class="cbt-row${t.id===cb.cur?' cur':''}${dead}${hasDone}" data-ctoken="${esc(t.id)}">
          <div class="cbt-name"><b>${esc(tokenName(t))}</b><span>${t.kind==='npc'?'怪物':'玩家'} · ${cellCoordLabel(t.x,t.y)}${hasDone?' · 已行动':''}</span></div>
          <div class="cbt-init" title="先攻">${t.init==null?'—':t.init}</div>
          <div class="cbt-hp">
            ${max>0?`<i class="cbt-bar"><u style="width:${pct}%"></u></i><span class="cbt-num">${hp}/${max}</span>`:'<span class="cbt-num">无血量</span>'}
          </div>
          <div class="cbt-ctl" style="${state.isGM?'':'display:none'}">
            <button type="button" data-dmg="-5" title="受 5 点伤害">−5</button>
            <button type="button" data-dmg="-1">−1</button>
            <button type="button" data-dmg="1">+1</button>
            <button type="button" data-dmg="5" title="回复 5 点">+5</button>
            <button type="button" data-hpinit title="掷先攻（重置这一位）">↻</button>
            <button type="button" data-acted title="标记/取消「本轮已行动」">✓</button>
          </div>
        </div>`;
      }).join('');
  };
  paint();
  list.addEventListener('click', e=>{
    const addBtn = e.target.closest('[data-add]');
    if(addBtn){
      const presets = MONSTER_SETS[state.system === 'dnd' ? 'dnd' : 'coc'];
      const p = presets[+addBtn.dataset.add];
      spawnMonsters(p, addBtn.dataset.addN ? parseInt(addBtn.dataset.addN) : 1);
      paint();
      return;
    }
    const row = e.target.closest('[data-ctoken]');
    if(!row) return;
    const t = state.map.tokens.find(x=>x.id===row.dataset.ctoken);
    if(!t) return;
    const dmg = e.target.closest('[data-dmg]');
    const initBtn = e.target.closest('[data-hpinit]');
    const actedBtn = e.target.closest('[data-acted]');
    if(dmg){
      setTokenHp(t, tokenHp(t) + parseInt(dmg.dataset.dmg));
      if(tokenHpMax(t)>0 && tokenHp(t)<=0) toast(tokenName(t)+' 倒下了');
    } else if(initBtn){
      t.init = tokenInitBase(t) + (state.system==='dnd' ? rnd(20) : 0);
      t.t = now(); state.map.at = now();
      toast(tokenName(t)+' 先攻 '+t.init);
    } else if(actedBtn){
      const acted = combatActed();
      const i = acted.indexOf(t.id);
      if(i >= 0) acted.splice(i, 1); else acted.push(t.id);
      state.map.combat.at = now();
      toast(i >= 0 ? tokenName(t)+' 标回未行动' : tokenName(t)+' 记为本轮已行动');
    } else {
      state.map.combat.cur = t.id;
      state.map.combat.at = now();
      state.map.combat.on = true;
    }
    save(); renderChars(); renderMap(true); renderInitBar(); paint();
  });
  document.getElementById('btnCbtRoll').onclick = ()=>{ rollInitiative(); paint(); };
  document.getElementById('btnCbtEnd').onclick = ()=>{ endCombat(); paint(); };
}

// 底图铺在网格下面：图随棋盘尺寸缩放，网格线再压在上面
function renderMapBg(grid){
  const bg = state.map.bg || {};
  let layer = grid.querySelector('.map-bg');
  const styleButton=document.getElementById('mapStyle');
  const builtIn=window.EXTRA_MAPS?.find(m=>m.src===bg.src&&m.grid===state.map.size);
  const pixel=PlayMode.terrain(PlayMode.get(state))==='pixel';
  styleButton.hidden=true;
  styleButton.onclick=null;
  if(!bg.src){
    if(layer) layer.remove();
    grid.classList.remove('has-bg');
    return;
  }
  if(!layer){
    layer = document.createElement('div');
    layer.className = 'map-bg';
    grid.insertBefore(layer, grid.firstChild);
  }
  let terrain;
  if(pixel && builtIn){
    try{terrain=DesktopPixels.draw(builtIn)}catch(error){console.warn(error)}
  }
  if(terrain){
    terrain.style.cssText='width:100%;height:100%;display:block;image-rendering:pixelated';
    layer.replaceChildren(terrain);
    layer.style.backgroundImage='none';
  }else{
    layer.replaceChildren();
    layer.style.backgroundImage='url("'+bg.src+'")';
  }

  layer.style.backgroundSize = bg.fit === 'contain' ? 'contain' : 'cover';
  layer.style.opacity = String(1 - (bg.dim || 0) * 0.85);
  grid.classList.add('has-bg');
}
/* ===== 探索迷雾 ===== */
// 只渲染"没看见过"的格子：探索得越多，节点越少，越省
function renderMapFog(grid){
  const size = state.map.size, px = cellPx(), w = size*px;
  let layer = grid.querySelector('.fog-layer');
  const fog = state.map.fog || { on:false, cells:{} };
  if(!fog.on){
    if(layer) layer.remove();
    grid.classList.remove('has-fog');
    const fb0 = document.getElementById('btnFog');
    if(fb0) fb0.classList.remove('on');
    updateFogLabel();
    return;
  }
  if(!layer){
    layer = document.createElement('div');
    layer.className = 'fog-layer';
    grid.appendChild(layer);
  }
  layer.style.width = w+'px'; layer.style.height = w+'px';
  const seen = fog.cells || {};
  let html = '';
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    if(seen[x+','+y]) continue;
    html += `<i style="left:${x*px}px;top:${y*px}px;width:${px+1}px;height:${px+1}px"></i>`;
  }
  layer.innerHTML = html;
  grid.classList.add('has-fog');
  const fb = document.getElementById('btnFog');
  if(fb) fb.classList.add('on');
  updateFogLabel();
}

// 揭示以 (x,y) 为心的圆：半径 1 = 身边一圈（含斜角）
function revealAround(x, y, r, manual){
  const geometry=sceneMeta();
  const fog = state.map.fog; if(!fog) return 0;
  const R = r == null ? 1 : r;
  let n = 0;
  for(let dy=-R; dy<=R; dy++) for(let dx=-R; dx<=R; dx++){
    const nx = x+dx, ny = y+dy;
    if(nx<0 || ny<0 || nx>=state.map.size || ny>=state.map.size) continue;
    if(dx*dx + dy*dy > R*R + R) continue;
    if(!manual && !RulesEngine.visibleCell({x,y},{x:nx,y:ny},geometry))continue;
    const k = nx+','+ny;
    if(!fog.cells[k]){ fog.cells[k] = 1; n++; }
  }
  if(n) state.map.at = now();
  return n;
}

function setFogOn(on){
  if(!state.isGM){ toast('只有守密人 (GM) 能开关迷雾'); return; }
  markMap(on ? '打开迷雾' : '关闭迷雾');
  state.map.fog = state.map.fog || { on:false, cells:{} };
  state.map.fog.on = !!on;
  // 一开迷雾，先把棋子脚下点亮，不至于开局伸手不见五指
  if(on) state.map.tokens.filter(t=>t.kind!=='npc').forEach(t => revealAround(t.x, t.y, 1));
  state.map.at = now();
  save(); renderMap();
  toast(on ? '迷雾开启：棋子走到哪看到哪' : '迷雾关闭');
}

function revealAll(){
  if(!state.isGM){ toast('只有守密人 (GM) 能全图揭示'); return; }
  markMap('全揭地图');
  const size = state.map.size;
  state.map.fog = state.map.fog || { on:false, cells:{} };
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) state.map.fog.cells[x+','+y] = 1;
  state.map.at = now();
  save(); renderMap();
  toast('整张地图已揭示');
}

function allRevealed(){
  const fog = state.map.fog;
  if(!fog || !fog.on) return false;
  return Object.keys(fog.cells || {}).length >= state.map.size * state.map.size;
}
// 全揭按钮兼作“重新罩住”：全亮时点它就是收雾，GM 看完地形能立刻盖回去
function updateFogLabel(){
  const b = document.getElementById('btnRevealAll');
  if(!b) return;
  const full = allRevealed();
  b.textContent = full ? '🌫 重罩' : '👁 全揭';
  b.title = full ? '把地图重新罩住，只留棋子脚下' : '把整张地图都揭示出来';
}

// 重新罩住整张图（GM 看完地形后收回）：清空已揭示记录，只留棋子脚下
// resetAt 必须带上：联机服务端对 fog.cells 是求并集，不带重置时间的话"重新起雾"会被旧记录立刻盖回来
function coverAll(){
  if(!state.isGM){ toast('只有守密人 (GM) 能重罩迷雾'); return; }
  markMap('重新罩雾');
  state.map.fog = state.map.fog || { on:false, cells:{}, resetAt:0 };
  state.map.fog.cells = {};
  state.map.fog.on = true;
  state.map.fog.resetAt = now();
  state.map.tokens.filter(t=>t.kind!=='npc').forEach(t => revealAround(t.x, t.y, 1));
  state.map.at = now();
  save(); renderMap();
  toast('已重新罩住，只留棋子脚下');
}

function monsterMiniature(t){
 if(state.system==='dnd'&&window.DndPixelCatalog?.[t.templateId]){const p=window.DndPixelCatalog[t.templateId];return `<span class="mini-figure hi pixel-mini" role="img" aria-label="${esc(t.name||'怪物棋子')}"><img class="pixel-strip" src="${esc(p.src)}" alt="" draggable="false"></span>`;}
 const list=MONSTER_SETS[state.system==='dnd'?'dnd':'coc'];
 const m=[...MONSTER_SETS.coc,...MONSTER_SETS.dnd].find(v=>v.id===t.templateId)||list.find(v=>String(t.name||'').startsWith(v.name));
 const b=window.Bestiary[m?.id]||{};
 const desk=/^coc-custom-[0-5]$/.test(m?.id)?'assets/tokens/desk-'+m.id.slice(-1)+'.svg':null;
 // 立绘优先：早期 coc-custom-0..5 只有 desk 图标，现在这批也有了 art2 立绘，
 // 桌面图标退为兜底，免得棋盘上同一批怪物一半立体一半平面。
 const hi=b.artHi;
 const src=hi||desk||b.art;
 const fbSrc=hi?[desk,b.art].filter(Boolean).join('|'):(desk&&b.art?b.art:null);
 if(!src) return `<span class="mini-standee">${esc(t.label||'怪')}</span>`;
 // 立绘优先；文件缺失时自动退回矢量剪影，避免棋盘上出现空白
 const fb=hi&&fbSrc?` data-fallback="${fbSrc}" onerror="const q=this.dataset.fallback.split('|').filter(Boolean);if(q.length){this.src=q.shift();this.dataset.fallback=q.join('|');if(!q.length){this.classList.remove('hi');this.onerror=null;}}"`:'';
 return `<img class="mini-figure${hi?' hi':''}" src="${src}" alt="${esc(m.name)}" draggable="false"${fb}>`;
}
function tokenName(t){  if(t.kind === 'npc') return t.name || '怪物';
  const c = state.chars.find(c => c.id === t.cid);
  return c ? c.name : (t.name || t.label || '棋子');
}

/* ===== 右键菜单（通用） ===== */
// 一个简单的浮层菜单：点空白 / Esc / 再右键都收起
let ctxMenuEl = null;
function hideCtxMenu(){
  if(ctxMenuEl){ ctxMenuEl.remove(); ctxMenuEl = null; }
}
function showCtxMenu(x, y, items){
  hideCtxMenu();
  const el = document.createElement('div');
  el.className = 'ctx-menu';
  el.innerHTML = items.map(it=>{
    if(it.sep) return '<div class="ctx-sep"></div>';
    return `<button type="button" class="ctx-item${it.danger?' danger':''}" data-ctx="${it.id||''}">
      ${it.icon?`<i>${it.icon}</i>`:''}<span>${esc(it.label)}</span></button>`;
  }).join('');
  document.body.appendChild(el);
  // 先量尺寸再定位，避免菜单右下角越出视口
  const r = el.getBoundingClientRect();
  const mx = Math.min(x, window.innerWidth - r.width - 8);
  const my = Math.min(y, window.innerHeight - r.height - 8);
  el.style.left = Math.max(8, mx) + 'px';
  el.style.top  = Math.max(8, my) + 'px';
  el.querySelectorAll('.ctx-item').forEach(b=>{
    b.onclick = ()=>{
      const it = items.find(i=>i.id === b.dataset.ctx);
      hideCtxMenu();
      if(it && it.fn) it.fn();
    };
  });
  ctxMenuEl = el;
}
// 点击任意处 / 滚动 / 缩放时收起菜单
document.addEventListener('pointerdown', e=>{
  if(ctxMenuEl && !ctxMenuEl.contains(e.target)) hideCtxMenu();
}, true);
document.addEventListener('wheel', ()=>{ if(ctxMenuEl) hideCtxMenu(); }, true);
document.addEventListener('keydown', e=>{
  if(e.key === 'Escape' && ctxMenuEl){ hideCtxMenu(); e.preventDefault(); }
});

// 棋子右键菜单：改名 / 改血 / 改色 / 设为当前行动者 / 删除（多为 GM 专属，玩家只能移除自己的棋子）
function openTokenMenu(t, x, y){
  const isPc = t.kind !== 'npc';
  const isGM = !!state.isGM;
  const isOwn = isPc && t.cid === state.activeCharId;
  const max = tokenHpMax(t), hp = tokenHp(t);
  const items = [];
  if(isGM){
    if(state.system==='dnd'&&window.DndMonsterUI)items.push({icon:'◇',label:'防御、体型与状态',id:'dnd-defense',fn:()=>window.DndMonsterUI.defense(t)});
    if(state.system==='dnd'&&t.kind==='npc'&&window.DndMonsterUI)items.push({icon:'⚔',label:'选择攻击与吐息',id:'dnd-actions',fn:()=>window.DndMonsterUI.select(t.id)});
    if(!isPc&&monsterFor(t))items.push({icon:'◇',label:'怪物能力与伤害裁定',id:'resolve',fn:()=>monsterRuling(t,monsterFor(t))});
    items.push({ icon:'✏️', label:'改名字', id:'rename', fn:()=>{
      const v = prompt('给这个棋子起个名字：', tokenName(t));
      if(v == null) return;
      const name = String(v).trim().slice(0, 20);
      if(!name){ toast('名字不能为空'); return; }
      markMap('棋子改名');
      t.name = name;
      if(t.kind === 'npc'){ t.label = name.slice(0,1); }
      t.t = now(); state.map.at = now();
      save(); renderMap(); renderInitBar();
      toast('已改名：' + name);
    }});
    if(max > 0){
      items.push({ icon:'🩸', label:`血量 ${hp}/${max} · 直接设置`, id:'hpset', fn:()=>{
        const v = prompt(`设置「${tokenName(t)}」当前血量（0~${max}）：`, String(hp));
        if(v == null) return;
        const n = parseInt(v);
        if(isNaN(n) || n < 0){ toast('请输入 0 或更大的数字'); return; }
        const after = setTokenHp(t, n);
        save(); renderMap(true); renderInitBar();
        toast(tokenName(t) + ' 血量 → ' + after);
        if(max > 0 && after <= 0) toast(tokenName(t) + ' 倒下了');
      }});
    }
    items.push({ icon:'🎨', label:'换颜色', id:'recolor', fn:()=>{
      const v = prompt('颜色（十六进制，如 #7a4a8a）：', t.color || '#7a4a8a');
      if(v == null) return;
      const c = String(v).trim();
      if(!/^#?[0-9a-fA-F]{6}$/.test(c)){ toast('格式不对，例如 #7a4a8a'); return; }
      markMap('棋子换色');
      t.color = c[0]==='#' ? c : '#'+c;
      t.t = now(); state.map.at = now();
      save(); renderMap();
    }});
  }
  if(isGM && !isPc && !state.dndCombat?.on){
    items.push({ icon:'⚔️', label:'设为当前行动者', id:'setcur', fn:()=>{
      state.map.combat.on = true;
      state.map.combat.cur = t.id;
      state.map.combat.at = now();
      save(); renderMap(true); renderInitBar();
      scrollTokenIntoView(t.id);
      toast('由 ' + tokenName(t) + ' 行动');
    }});
  }
  items.push({ sep:true });
  // 删除：GM 可删任何棋子；玩家只能移除自己放的那颗棋子
  if(isGM || (isOwn&&!state.map.combat?.on)){
    items.push({ icon:'🗑️', label: isPc ? (isOwn?'移除我的棋子':'移除棋子') : '删除怪物', id:'del', danger:true, fn:()=>{
      removeToken(t.id); save(); renderMap(); renderInitBar();
      toast('已移除：' + tokenName(t));
    }});
  } else {
    items.push({ icon:'🔒', label:'只能由守密人操作', id:'locked', fn:()=>{} });
  }
  showCtxMenu(x, y, items);
}
// 拖动时只挪棋子元素本身：整块棋盘 40×40 = 1600 个格子，每次 pointermove 全量重绘会明显卡顿
function moveTokenEl(id, x, y){
  const grid = document.getElementById('mapGrid');
  const px = cellPx();
  const tp=Math.round(Math.min(px*.94,Math.max(34,px*.84),68));
  const tok = state.map.tokens.find(t => t.id === id) || { id, kind:'pc', cid:'' };
  for(const el of grid.children){
    if(el.dataset && el.dataset.token===id){
      el.style.left = (x*px + (state.system==='dnd'?0:Math.round((px-tp)/2)))+'px';
      el.style.top  = (y*px + (state.system==='dnd'?0:Math.round((px-tp)/2)))+'px';
      el.dataset.x = x; el.dataset.y = y;
      el.title = tokenName(tok) + '（' + cellCoordLabel(x,y) + '）';
      return;
    }
  }
}
function updateMapHint(x, y, extra){
  const el = document.getElementById('mapCursor');
  if(!el) return;
  if(Number.isInteger(x) && Number.isInteger(y) && x>=0 && y>=0 && x<state.map.size && y<state.map.size){
    const tk = state.map.tokens.filter(t => t.x===x && t.y===y);
    const seg = [`坐标 ${cellCoordLabel(x,y)}`];
    const meta=sceneMeta();
    if(meta&&(state.isGM||!state.map.fog?.on||state.map.fog.cells[x+','+y])){
      const room=meta.rooms.find(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h);
      const fixture=meta.fixtures?.find(f=>x>=f.x&&x<f.x+f.w&&y>=f.y&&y<f.y+f.h);
      if(fixture)seg.push(fixture.kind+' · 占用格');
      if(room)seg.push(room.name+' '+Number((room.w*meta.metersPerCell).toFixed(2))+' × '+Number((room.h*meta.metersPerCell).toFixed(2))+' 米');
    }
    if(mapCellMarked(x,y)) seg.push('已标记');
    if(tk.length) seg.push(tk.map(t=>tokenName(t)).join('、'));
    if(extra) seg.push(extra);
    el.textContent = seg.join(' · ');
  } else {
    const geometry=(window.EXTRA_MAPS||[]).find(m=>m.src===state.map.bg?.src);
    el.textContent = `网格 ${state.map.size}×${state.map.size}${state.system==='dnd'?' · 战斗网格每格'+(state.dndCombat?.cellFeet||5)+'尺':geometry?.metersPerCell?' · 每格'+geometry.metersPerCell+'米':''} · 棋子 ${state.map.tokens.length}`;
  }
}
function fitMapZoom(){
  const wrap = document.querySelector('.map-wrap');
  const grid = document.getElementById('mapGrid');
  if(!wrap || !grid) return;
  const size = state.map.size;
  const availW = wrap.clientWidth - 44, availH = wrap.clientHeight - 44;
  if(availW <= 0 || availH <= 0) return;
  const fit = Math.min(availW, availH) / size / CELL_BASE;
  // 取“能装下的最大档”，四舍五入会选出放不下的档位，导致还得多滚一点
  const best = ZOOM_STEPS.filter(z => z <= fit).pop() || ZOOM_STEPS[0];
  setMapZoom(best);
}
function focusBoard(){
 const wrap=$('.map-wrap'),grid=$('#mapGrid');
 if(!wrap.clientWidth)return;
 const at=state.map.tokens.find(t=>t.cid===state.activeCharId&&t.kind==='pc')||state.map.tokens.find(t=>t.id===state.map.combat?.cur);
 const mid=state.map.size/2;
 wrap.scrollLeft=(at?at.x+.5:mid)*cellPx()+20-wrap.clientWidth/2;
 wrap.scrollTop=(at?at.y+.5:mid)*cellPx()+20-wrap.clientHeight/2;
}
function setMapZoom(z,event){
  const wrap=$('.map-wrap'),grid=$('#mapGrid'),box=wrap.getBoundingClientRect(),old=grid.getBoundingClientRect();
  const x=event?.clientX??box.left+wrap.clientWidth/2,y=event?.clientY??box.top+wrap.clientHeight/2;
  const u=(x-old.left-2)/cellPx(),v=(y-old.top-2)/cellPx();
  mapZoom = Math.max(ZOOM_STEPS[0], Math.min(ZOOM_STEPS[ZOOM_STEPS.length-1], z));
  try{ localStorage.setItem('ew_view_zoom', String(mapZoom)); }catch(e){}
  const lab = document.getElementById('zoomLabel');
  if(lab) lab.textContent = Math.round(mapZoom*100) + '%';
  renderMap();
  const rect=grid.getBoundingClientRect();
  wrap.scrollLeft+=rect.left+2+u*cellPx()-x;
  wrap.scrollTop+=rect.top+2+v*cellPx()-y;
}

/* ===== 消息处理 ===== */
function pushMessage(m){
 if(narrativeRollContext&&['rollcc','rolldnd'].includes(m.type))m.data={...m.data,narrative:{...narrativeRollContext}};
  const msg = Object.assign({
    time: nowTime(), ts: now(),
    id: 'm_'+now().toString(36)+Math.random().toString(36).slice(2,7),
    uid: UID
  }, m);
  state.messages.push(msg);
  if(state.messages.length>500) state.messages.shift();
  renderChat(); save();
}
function nowTime(){
  const d=new Date();
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}
function esc(s){ return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
// 复制到剪贴板：优先异步 API，退回 execCommand（兼容 http 非安全上下文）
function copyText(txt){
  if(navigator.clipboard && navigator.clipboard.writeText){
    return navigator.clipboard.writeText(txt);
  }
  return new Promise((res, rej)=>{
    try{
      const ta = document.createElement('textarea');
      ta.value = txt; ta.style.position='fixed'; ta.style.opacity='0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      ok ? res() : rej(new Error('copy failed'));
    }catch(e){ rej(e); }
  });
}

function canControlChar(c){return !!c && (!(window.EW_NET && window.EW_NET.enabled) || state.isGM || c.ownerUid===UID);}
function activeChar(){
  return state.chars.find(x=>x.id===state.activeCharId) || null;
}
function currentAuthor(){
  const c = activeChar();
  if(state.isGM&&state.hostMode!=='ai') return '守密人 (GM)';
  if(c) return c.name;
  // 联机时用进房昵称；单机没建角色时叫"调查员"，不再是含糊的"访客"
  if(window.EW_NET && window.EW_NET.enabled && window.EW_NET.nick) return window.EW_NET.nick;
  return '调查员';
}

// 把名字解析成 COC 目标值：技能 / 属性 / 幸运 / 直接数字
function cocResolveTarget(c, name){
 if(c&&name==='幸运')return {sv:c.luck??0,label:'幸运',kind:'luck'};
  name = String(name||'').trim();
  if(!name) return null;
  if(/^\+?\d+$/.test(name)) return { sv: parseInt(name), label: name, kind:'num' };
  if(!c) return null;
  const sk = (c.skills||[]).find(s=>s.name===name);
  if(sk) return { sv: sk.value, label: sk.name, kind:'skill' };
  if(name === '幸运' || name.toLowerCase() === 'luck'){
    return { sv: c.luck!=null ? c.luck : 50, label:'幸运', kind:'luck' };
  }
  const attr = COC_RULES.attributes.find(a=>
    a.name===name || a.abbr.toLowerCase()===name.toLowerCase() || a.key===name.toLowerCase());
  if(attr) return { sv: parseInt(c[attr.key])||0, label: attr.name, kind:'attr' };
  return null;
}

// 按名称解析 DND 技能/属性检定，返回 { mod, label }；也接受直接写 +3 / 5
function resolveDNDCheck(c, name){
  name = String(name||'').trim();
  if(/^[+-]?\d+$/.test(name)) return { mod: parseInt(name), label: name };
  // 先匹配角色卡上已有的技能行（可能覆盖了属性/熟练）
  const sk = (c.skills||[]).find(s=>s.name===name);
  if(sk){
    const ab = sk.ability||'str';
    const mod = abilityMod(c[ab]) + (sk.proficient?(c.profBonus||2):0);
    return { mod, label:sk.name };
  }
  // 角色卡没列出的标准技能也能查：未熟练就是纯属性修正（5e 技能本就允许未受训使用）
  const def = (DND_RULES.skills||[]).find(s=>s.name===name);
  if(def){
    const prof = (c.skills||[]).some(s=>s.name===name && s.proficient);
    const pb = c.profBonus!=null ? c.profBonus : dndDerived(c).profBonus;
    return { mod: abilityMod(c[def.ability]) + (prof?pb:0), label:def.name, ability:def.ability, prof, untrained:!prof };
  }
  // 再匹配属性（中文名 / 缩写 / key）
  const attr = DND_RULES.attributes.find(a=>a.name===name || a.abbr.toLowerCase()===name.toLowerCase() || a.key===name.toLowerCase());
  if(attr) return { mod:abilityMod(c[attr.key]), label:attr.name+' 检定' };
  return null;
}

// 角色卡没练过的 COC 技能，按规则书默认值检定（侦查 25、听觉 20……），比一律按 50 更贴近规则
function cocDefaultSkill(name){
  return (COC_RULES.defaultSkills||[]).find(s=>s.name===name) || null;
}
// 损失表达式 → 实际点数（"1D6" 或 "3"）
function rollLossValue(spec){
  const s = String(spec||'').trim();
  if(!s) return 0;
  if(/^\d+$/.test(s)) return parseInt(s);
  const d = parseDice(s);
  return d ? Math.max(0, d.total) : 0;
}

// 理智检定：结果自动扣减到角色卡（0 理智是合法状态，不会被"治疗"回满）
function sanityCheckCommand(spec, secret){
  if(!state.isGM)return toast("请主持人进行数值结算");
  const c = activeChar();
  if(!c || c.system!=='coc'){ toast('请先选择一名 COC 调查员'); return; }
  spec = String(spec||'1/1D6').trim();
  if(!/^\d{1,3}(?:[dD]\d{1,3})?(?:[+-]\d{1,3})?\/\d{1,3}(?:[dD]\d{1,3})?(?:[+-]\d{1,3})?$/.test(spec)){toast('理智损失格式错误，如 0/1D6；未进行检定');return;}
  const seg = spec.split('/');
  const succSpec = (seg[0]||'0').trim();
  const failSpec = (seg[1]||'1D6').trim();
  const before = Math.max(0, parseInt(c.san)||0);
  const roll = cocCheck(before);
  const success = roll.d <= before;
  const lossSpec = success ? succSpec : failSpec;
  const loss = Math.max(0, Math.min(999, rollLossValue(lossSpec)));
  const after = Math.max(0, before - loss);
  c.san = after;
  let intCheck=null;
  if(loss>=5){const d=rnd(100),understands=d<=c.int;intCheck={d,sv:c.int,understands,hours:understands?rnd(10):0};if(understands)c.temporaryInsanityHours=intCheck.hours;}
  const author = currentAuthor();
  const data = { characterId:c.id, san: { d:roll.d, sv:before, success, loss, spec, lossSpec, before, after,
                        insanity: loss >= 5, intCheck }, skill:'理智检定' };
  pushMessage({ type:'rollsan', author, self:true, role:state.isGM?'gm':'', secret:!!secret, data });
  addLog('SAN', `${author} 理智检定 ${roll.d}/${before} → ${success?'成功':'失败'}，损失 ${loss}，理智 ${before}→${after}`, 'roll');
  // 理智检定会扣 SAN，不能被「↻ 再投」无意识重放
  lastCheck = { kind:'san', label:'理智检定', at:now() };
  showDiceResult(data, !!secret);
  addDiceHistory({ label:'理智检定 '+spec, total:roll.d, verdict:success?'稳住':'动摇', secret:!!secret, noReroll:true });
  save();
}

// 对抗检定：比较成功等级（COC）或总点数（DND）
function contestCommand(aName, bName, secret){
  const c = activeChar();
  if(!c){ toast('请先选择一个角色'); return; }
  const author = currentAuthor();
  let data, summary;
  if(c.system === 'dnd'){
    const A = resolveDNDCheck(c, aName), B = resolveDNDCheck(c, bName);
    if(!A || !B){ toast('未找到技能/属性：'+(!A?aName:bName)); return; }
    const a = dndCheck(A.mod, { dc:0 }), b = dndCheck(B.mod, { dc:0 });
    const winner = a.total > b.total ? 'A' : (b.total > a.total ? 'B' : 'tie');
    const tag = w => w==='A' ? ['胜出','v-success'] : (w==='tie' ? ['平','v-normal'] : ['落败','v-fail']);
    const [va, ca] = tag(winner), [vb, cb] = tag(winner==='A'?'B':(winner==='B'?'A':'tie'));
    data = { contest:{
      a:{ label:A.label, main:a.total, sub:`= d20(${a.d20}) ${A.mod>=0?'+':''}${A.mod}`, verdict:va, cls:ca },
      b:{ label:B.label, main:b.total, sub:`= d20(${b.d20}) ${B.mod>=0?'+':''}${B.mod}`, verdict:vb, cls:cb },
      winner, system:'dnd'
    }};
    summary = `${A.label} ${a.total} vs ${B.label} ${b.total} → ${winner==='tie'?'平局':(winner==='A'?A.label:B.label)+'胜'}`;
  } else {
    const A = cocResolveTarget(c, aName), B = cocResolveTarget(c, bName);
    if(!A || !B){ toast('未找到技能/属性：'+(!A?aName:bName)); return; }
    const a = cocCheck(A.sv), b = cocCheck(B.sv);
    const order = COC_RULES.skillCheck.contestOrder;
    const tieBreak=a.levelId===b.levelId && A.sv===B.sv?[rnd(100),rnd(100)]:null;
    const winner=RulesEngine.opposed(a,b,A.sv,B.sv,tieBreak);
    data = { contest:{
      a:{ label:A.label, main:a.d, sub:'/ '+a.sv, verdict:a.verdict, cls:a.cls },
      b:{ label:B.label, main:b.d, sub:'/ '+b.sv, verdict:b.verdict, cls:b.cls },
      winner, system:'coc', tieBreak
    }};
    summary = `${A.label} ${a.d}(${a.verdict}) vs ${B.label} ${b.d}(${b.verdict}) → ${winner==='tie'?'平局':(winner==='A'?A.label:B.label)+'胜'}`;
  }
  pushMessage({ type:'rollcontest', author, self:true, role:state.isGM?'gm':'', secret:!!secret, data });
  addLog('CONTEST', `${author} 对抗 ${summary}`, 'roll');
  lastCheck = { kind:'contest', cmd:`/contest ${aName} vs ${bName}`, label:'对抗检定', at:now() };
  showDiceResult(data, !!secret);
  addDiceHistory({ cmd:`/contest ${aName} vs ${bName}`, label:'对抗 '+aName+' vs '+bName, total:'—',
                   verdict: data.contest.winner==='tie' ? '平局' : ((data.contest.winner==='A'?aName:bName)+'胜'), secret:!!secret });
  save();
}

/* ===== 自动检定：把「我搜查书桌」这类动作映射到技能 =====
 * 只收明确的动作动词，宁可漏判也不乱投；裸技能名必须跟「检定/判定」一起出现才算。
 * 顺序有意义：先命中先投（开枪优先于侦查），所以把专指的动作排在前面。
 */
const CHECK_HINTS = {
  coc: [
    { skill:'手枪',   words:['开枪','射击','开火','扣扳机'] },
    { skill:'步枪',   words:['步枪射击','猎枪射击','霰弹枪射击'] },
    { skill:'斗殴',   words:['挥拳','拳头','揍他','揍她','扭打','格斗','打倒他'] },
    { skill:'闪避',   words:['闪避','躲开','闪开','避开攻击'] },
    { skill:'攀爬',   words:['攀爬','爬上','爬墙','翻墙','攀上','攀登'] },
    { skill:'跳跃',   words:['跳过','跳下','跳上','跳过去','起跳','一跃'] },
    { skill:'游泳',   words:['游泳','下水','渡河','游过去'] },
    { skill:'潜行',   words:['潜行','悄悄','蹑手蹑脚','溜过去','摸过去','偷偷','屏息'] },
    { skill:'追踪',   words:['追踪','跟踪','循着痕迹','辨认足迹','检查脚印'] },
    { skill:'导航',   words:['导航','辨向','认路','找路','辨别方向'] },
    { skill:'侦查',   words:['搜查','搜身','搜索','搜寻','翻找','翻查','查看','观察','检查','侦查','打量','环顾','找线索','勘察','审视','搜'] },
    { skill:'听觉',   words:['聆听','偷听','倾听','侧耳','谛听','听动静','听声音','听门外','听一下','听听','听墙'] },
    { skill:'图书馆使用', words:['查阅','查资料','翻档案','图书馆','查书','查文献','翻资料','检索'] },
    { skill:'心理学', words:['察言观色','看穿','揣摩','判断他','判断她','读心','说谎','识破'] },
    { skill:'话术',   words:['撒谎','糊弄','编个','找借口','忽悠','信口','套话'] },
    { skill:'说服',   words:['说服','劝说','劝他','劝她','游说','讲道理','谈判','恳求'] },
    { skill:'恐吓',   words:['恐吓','威胁','逼问','吓唬','审问'] },
    { skill:'妙手',   words:['扒窃','偷东西','摸口袋','顺手牵羊','偷走'] },
    { skill:'机械维修', words:['修理','维修','拆开机器','修好','重启机器'] },
    { skill:'电气维修', words:['接线','电路','通电','修电话','电闸'] },
    { skill:'急救',   words:['急救','止血','包扎'] },
    { skill:'医学',   words:['验尸','尸检','诊断','解剖'] },
    { skill:'驾驶',   words:['开车','驾驶','发动汽车','飙车','追车'] },
    { skill:'估价',   words:['估价','值多少钱','鉴定价值'] },
    { skill:'会计',   words:['查账','账本','账目'] },
    { skill:'考古学', words:['考古','遗迹','文物'] },
    { skill:'人类学', words:['人类学','民俗'] },
    { skill:'历史',   words:['史料','典故'] },
    { skill:'易容',   words:['易容','伪装','化妆'] },
    { skill:'骑术',   words:['骑马'] },
    { skill:'生存',   words:['觅食','野外扎营','露营','生火'] },
    { skill:'投掷',   words:['投掷','扔过去','抛过去','扔出'] },
    { skill:'幸运',   words:['碰运气','赌一把','听天由命'] },
    { skill:'心理分析', words:['安抚','心理疏导'] },
    { skill:'克苏鲁神话', words:['克苏鲁神话','神话知识','禁忌知识'] }
  ],
  dnd: [
    { skill:'运动', words:['攀爬','爬上','翻墙','游泳','渡河','跳过去','跳过','推开门','推开','搬开','举起'] },
    { skill:'体操', words:['闪避','躲开','翻滚','翻越','保持平衡','钻过去'] },
    { skill:'巧手', words:['扒窃','偷东西','开锁','撬锁','藏进袖','塞进兜','动手脚','摸口袋'] },
    { skill:'隐匿', words:['潜行','悄悄','偷偷','藏起来','躲起来','溜过去','摸过去','隐蔽','屏住呼吸'] },
    { skill:'察觉', words:['察觉','观察','环顾','四顾','查看','聆听','侧耳','倾听','听动静','听声音','听门外','注意四周','搜索','寻找','盯住','嗅'] },
    { skill:'调查', words:['调查','搜查','翻找','翻查','检查','分析','研究','推理','查阅','查资料'] },
    { skill:'洞悉', words:['察言观色','看穿','洞察','判断他','判断她','读心','说谎'] },
    { skill:'欺瞒', words:['撒谎','欺骗','糊弄','伪装','假扮','骗'] },
    { skill:'威吓', words:['威胁','恐吓','逼问','吓唬','审问'] },
    { skill:'说服', words:['说服','劝说','游说','讲道理','谈判','恳求'] },
    { skill:'表演', words:['表演','唱歌','演奏','演讲','弹琴'] },
    { skill:'奥秘', words:['魔法','符文','奥术','神秘符号','法阵'] },
    { skill:'历史', words:['历史','典故','古籍'] },
    { skill:'生存', words:['追踪','觅食','野外','生火','辨向','循迹','寻找踪迹'] },
    { skill:'自然', words:['植物','动物','天气','地形','追踪痕迹'] },
    { skill:'宗教', words:['宗教','祈祷','神祇','仪式','圣徽'] },
    { skill:'驯兽', words:['驯服','安抚动物','骑马','骑乘'] },
    { skill:'医药', words:['治疗','包扎','急救','诊断','验伤','解毒'] }
  ]
};

// 返回 { skill, word } 或 null。疑问句、长句一律不猜——玩家真要查就问出来了
function recognizeCheck(text, system){
  return DiceIntent.recognize(text, system, CHECK_HINTS[system==='dnd'?'dnd':'coc']);
}

// 自动检定：原话照常留在聊天里，只是多一张检定卡；没有对应技能时不猜
let lastAutoAction=null;
function targetCheck(c,{op,id},preview=false){
 const m=sceneMeta(),board=state.map,t=board.tokens.find(v=>v.kind==='pc'&&v.cid===c.id),v=board.tokens.find(v=>v.id===id);
 const attack=op==='攻击',isDnd=c.system==='dnd';
 if(!m||!t||!v||!canControlChar(c)||state.isGM||window.EW_NET?.enabled&&!window.EW_NET.synced)return {notice:'请确认角色、棋子与连接'};
 if(board.combat?.on&&board.combat.cur!==t.id)return {notice:'请等待你的回合'};
 if(tokenHpMax(t)&&tokenHp(t)<=0)return {notice:'倒地时请由主持人裁定'};
 if(board.fog?.on&&!board.fog.cells[v.x+','+v.y]||!RulesEngine.visibleCell(t,v,m)||Math.hypot(t.x-v.x,t.y-v.y)*(m.metersPerCell||1)>1.55)return {notice:'请靠近目标并确保中间没有墙或关着的门'};
 if(attack&&tokenHpMax(v)&&!tokenHp(v))return {notice:'目标已倒地'};
 if(!attack&&tokenHpMax(v)&&tokenHp(v)>=tokenHpMax(v))return {notice:'目标生命值已满，无需治疗'};
 if(!attack&&isDnd&&tokenHp(v)>0)return {notice:'稳定伤势只用于倒地角色，恢复生命需要具体治疗来源'};
 const skill=attack?(isDnd?'徒手攻击':'斗殴'):isDnd?'医药':op==='急救'?'急救':'医学';
 const dc=isDnd?(attack?monsterFor(v)?.ac:10):undefined;
 if(isDnd&&attack&&!dc)return {notice:'缺少目标护甲等级，请主持人确认'};
 const dndR=isDnd?(attack?{mod:abilityMod(c.str)+(c.profBonus??dndDerived(c).profBonus),label:skill}:resolveDNDCheck(c,skill)):null;
 const actionKey=[c.id,id,op,board.combat?.round].join('|');
 if(!preview&&lastAutoAction?.key===actionKey&&now()-lastAutoAction.at<8000)return {notice:'刚刚已经检定过'};
 return {isDnd,attack,dc,dndR,actionKey,hit:{skill,word:op},target:tokenName(v),cocT:cocResolveTarget(c,skill),dflt:cocDefaultSkill(skill),mod:{}};
}
function traceIntent(text){
 return /^(?:我)?(?:仔细)?(?:检查|观察|辨认|查看|搜索|寻找|追踪)(?:地上|地面|桌底|桌下|附近|这里|脚下)?的?(?:血迹|血滴|足迹|脚印|鞋印|踪迹)(?:的?(?:方向|走向|去向))?[。！]?$/.test(text);
}
function planCheck(text){
  if(!text || isNarrative() || state.autoCheck===false || text.startsWith('/') || DiceIntent.diceExpression(text, extractDiceExpr))return;
  // 只有本机玩家发送的行动触发；旁白与远端同步不会再次投骰。
  if(state.isGM || (window.EW_NET && window.EW_NET.applying)) return false;
  const c = activeChar();
  if(!c || !canControlChar(c)) return false;
  if(traceIntent(text))return {notice:'按所在位置核对现场记录，有可辨认痕迹才检定',trace:true};
  const intent=text.match(/^(?:我)?(攻击|治疗|急救|包扎|医学治疗|稳定伤势)([^，。！？?、]+)[。！]?$/);
  if(intent){
   const matches=state.map.tokens.filter(v=>tokenName(v)===intent[2]&&(intent[1]==='攻击'?v.kind==='npc':v.kind==='pc'));
   if(matches.length===1)return targetCheck(c,{id:matches[0].id,op:['治疗','包扎'].includes(intent[1])?'急救':intent[1]});
   if(matches.length>1)return {notice:'有多名同名目标，请点击棋子'};
  }
  const hit = recognizeCheck(text, c.system);
  if(!hit) return false;
  if(hit.ambiguous)return {notice:'可能涉及多项检定，请拆分行动。本次仅发文字'};
  const actionKey = [c.id,state.sceneName,state.round,text.replace(/[\s，,。.!！]/g,'')].join('|');
  if(lastAutoAction && lastAutoAction.key===actionKey && now()-lastAutoAction.at<8000){
    return {notice:'刚检定过相同行动，本次仅发文字',retry:8001-(now()-lastAutoAction.at)};
  }
  const isDnd = c.system === 'dnd';
  const dndR = isDnd ? resolveDNDCheck(c, hit.skill) : null;
  const cocT = isDnd ? null : (hit.skill==='听觉' && cocResolveTarget(c,'聆听')) || cocResolveTarget(c, hit.skill);
  const dflt = (isDnd || cocT) ? null : cocDefaultSkill(hit.skill);
  if(isDnd ? !dndR : (!cocT && !dflt)) return false;

  const fieldAction=({侦查:'search',追踪:'track',听觉:'listen'})[hit.skill];
  const mod=!isDnd&&fieldAction?Fieldwork.modifier(state.findings,sceneMeta(),state.map.tokens.find(v=>v.cid===c.id),c,fieldAction,state.map,state.chars):{};
  return {actionKey,isDnd,dndR,cocT,dflt,hit,c,mod};

}
let previewTimer;
function previewCheck(){
  clearTimeout(previewTimer);
  const box=$('#checkPreview'), input=$('#chatInput');
  if(!box || !input)return;
  const plan=planCheck(input.value.trim());
  box.hidden=!plan;
  if(!plan){ $('#skipCheck').checked=false; return; }
  box.querySelector('label').hidden=!!plan.notice&&!plan.trace;
  if(plan.retry)previewTimer=setTimeout(previewCheck,plan.retry);
  let description=plan.notice;
  if(!description){
    const {isDnd,dndR,cocT,dflt,hit,c}=plan;
    const target=isDnd ? (plan.attack?'攻击检定':'DC '+(plan.dc||state.dndDC||10)) : '目标 ≤ '+Math.floor((cocT?cocT.sv:dflt.value)/(cocDifficulty==='hard'?2:cocDifficulty==='extreme'?5:1));
    description=$('#skipCheck').checked?'仅发文字，不掷骰':c.name+' · 发送时检定 '+(isDnd?dndR.label:hit.skill)+' · '+target+(plan.mod.reason?' · '+plan.mod.reason:'')+($('#secretRoll').checked?' · 暗骰':'');
  }
  box.querySelector('span').textContent=description;
}
function autoCheckText(text, secret,request){
  if(request&&(blockedAction()||repeatedInput('token:'+request.id)))return true;
  const plan=request?targetCheck(activeChar(),request):planCheck(text);
  if(!plan)return false;
  if(plan.trace){investigate('track');return true;}
  if(plan.notice){toast(plan.notice);return false;}
  const {actionKey,isDnd,dndR,cocT,dflt,hit}=plan;
  lastAutoAction={key:actionKey,at:now()};
  const author = currentAuthor();
  const gmRole = '';
  pushMessage({ type:'chat', author, self:true, role:gmRole, text });
  addLog('CHAT', `${author}：${text}`);
  lastCheck = plan.target?null:{ kind:'check', cmd:(isDnd?'/check ':'/cc ') + hit.skill, label:hit.skill, at:now() };

  if(isDnd){
    const dc = plan.dc || state.dndDC || 10;
    const dnd = dndCheck(dndR.mod, { dc, attack:plan.attack, adv:diceAdvMode==='adv', dis:diceAdvMode==='dis' });
    const data = { dnd, skill:dndR.label+(plan.target?' → '+plan.target:''), auto:{ word:hit.word } };
    pushMessage({ type:'rolldnd', author, self:true, role:gmRole, secret:!!secret, data });
    addLog('AUTO', `${author} 自动检定 ${dndR.label} DC${dc} → d20 ${dnd.d20} ${dnd.verdict}（识别：${hit.word}）`, 'roll');
    showDiceResult(data, !!secret);
    addDiceHistory({ noReroll:!!plan.target, cmd:(isDnd?'/check ':'/cc ')+hit.skill, label:dndR.label, total:dnd.total, verdict:dnd.verdict, secret:!!secret, auto:true });
    if(diceAdvMode){ diceAdvMode = null; syncDiceChips(); }
  } else {
    const sv = cocT ? cocT.sv : dflt.value;
    const label = cocT ? cocT.label : hit.skill + '（默认）';
    const mode=plan.mod.mode;
    const coc = mode ? cocCheckWithBonus(sv,mode,1) : cocCheck(sv);
    if(plan.mod.reason)coc.reason=plan.mod.reason;
    const rank={critical:0,extreme:1,hard:2,normal:3,failure:4,fumble:5};coc.difficulty=cocDifficulty;coc.meetsDifficulty=rank[coc.levelId]<=rank[cocDifficulty];
    if(!coc.meetsDifficulty && rank[coc.levelId]<4){coc.verdict+='（未达'+(cocDifficulty==='hard'?'困难':'极限')+'要求）';coc.cls='v-fail';}
    if(plan.target&&coc.meetsDifficulty){
     if(plan.attack)coc.reason='斗殴检定成功，等待防御对抗后判定命中';
     else if(hit.skill==='医学')coc.reason='医学恢复 1D3 = '+rnd(3)+' HP，待主持人确认治疗条件';
     else coc.reason='急救恢复 1 HP，待主持人确认伤情';
    }
    const data = { coc, skill:label+(plan.target?' → '+plan.target:''), auto:{ word:hit.word } };
    pushMessage({ type:'rollcc', author, self:true, role:gmRole, secret:!!secret, data });
    addLog('AUTO', `${author} 自动检定 ${label}（${sv}）→ ${coc.d} ${coc.verdict}（识别：${hit.word}）`, 'roll');
    showDiceResult(data, !!secret);
    addDiceHistory({ noReroll:!!plan.target, cmd:(isDnd?'/check ':'/cc ')+hit.skill, label, total:coc.d, verdict:coc.verdict, secret:!!secret, auto:true });
  }
  toast(`⚡ 「${hit.word}」→ 自动检定 ${hit.skill}`);
  save();
  return true;
}

function deathSaveCommand(secret){
  if(!state.isGM)return toast("请主持人进行数值结算");
  const c=activeChar();
  if(!c || c.system!=='dnd' || !canControlChar(c))return toast('请先选择自己的 DND 角色');
  if(c.hp>0)return toast('只有 HP 为 0 时才做死亡豁免');
  if(c.deathSaves?.stable || c.deathSaves?.dead)return toast(c.deathSaves.dead?'角色已死亡，由 GM 裁定后续':'角色已稳定，无需死亡豁免');
  const result=RulesEngine.deathSave(c.deathSaves,rnd(20));c.deathSaves=result;
  if(result.hp){c.hp=result.hp;const t=state.map.tokens.find(t=>t.cid===c.id);if(t)t.hp=c.hp;}
  const text=result.hp?'自然 20：恢复 1 HP':result.dead?'三次失败：死亡':result.stable?'三次成功：稳定':`成功 ${result.successes}/3 · 失败 ${result.failures}/3`;
  const data={characterId:c.id,death:result,skill:'死亡豁免'};
  pushMessage({type:'rolldnd',author:currentAuthor(),self:true,role:state.isGM?'gm':'',secret:!!secret,data});
  addLog('DEATH',c.name+' 死亡豁免 '+result.roll+'：'+text,'roll');
  showDiceResult(data,!!secret);addDiceHistory({label:'死亡豁免',total:result.roll,verdict:text,secret:!!secret,noReroll:true});
  lastCheck={kind:'death',at:now()};save();renderChars();renderMap(true);
}
function recalcCharacter(){
  if(!state.isGM)return toast('派生数值由主持人核定');
  const c=activeChar();if(!canControlChar(c))return toast('只能重算自己的角色');
  const d=c.system==='dnd'?dndDerived(c):cocDerived(c);
  c.hpMax=d.hpMax;c.hp=Math.min(c.hp,c.hpMax);
  if(c.system==='dnd'){c.ac=d.ac;c.profBonus=d.profBonus;}else{c.mp=Math.min(c.mp,d.mp);c.san=Math.min(c.san,cocSanMax(c));}
  save();renderChars();renderMap(true);toast('已按规则重算派生上限，当前数值只在超出上限时下调');
}
function cocSanMax(c){const mythos=(c.skills || []).find(s=>s.name==='克苏鲁神话');return Math.max(0,99-(Number(mythos?.value)||0));}
function handleCommand(raw, skipAuto=false){
  const text = raw.trim();
  if(!text) return;
  const secret = $('#secretRoll').checked;
  const author = currentAuthor();
  if(/^\/death$/i.test(text)){deathSaveCommand(secret);return;}

  // /roll 表达式
  let m = text.match(/^\/roll\s+(.+)$/i);
  if(m){
    rollExpression(m[1].trim(), secret); return;
  }
  // /cc 技能检定  支持 /cc 侦查 +1（奖励骰）/ -1（惩罚骰）/ +2（两颗）
  m = text.match(/^\/cc\s+(.+)$/i);
  if(m){
    let base = m[1].trim(), mode = null, extra = 1, modeFromPanel = false;
    const bm = base.match(/^(.*\S)\s*([+-])\s*(\d{1,2})$/);
    if(bm){
      const n = parseInt(bm[3]);
      if(n >= 1 && n <= 2){ base = bm[1].trim(); mode = bm[2]==='+' ? 'bonus' : 'penalty'; extra = n; }
    }
    let difficulty=cocDifficulty;
    const difficultyMatch=base.match(/\s+(normal|hard|extreme|普通|困难|极限)$/i);
    if(difficultyMatch){const d=difficultyMatch[1].toLowerCase();difficulty=['hard','困难'].includes(d)?'hard':['extreme','极限'].includes(d)?'extreme':'normal';base=base.slice(0,difficultyMatch.index).trim();}
    // 命令里没写 +N 时，用骰子面板上挂着的奖励/惩罚骰（一次检定后自动清掉）
    if(!mode && cocBonusMode){ mode = cocBonusMode; modeFromPanel = true; }
    const c = activeChar();
    const target = cocResolveTarget(c, base);
    if(target?.kind==='luck'){difficulty='normal';mode=null;modeFromPanel=false;}
    let sv = 50, label = base, byDefault = false;
    if(target){ sv = target.sv; label = target.label; }
    else if(/^\+?\d+$/.test(base)){ sv = parseInt(base); }
    else {
      const dflt = cocDefaultSkill(base);
      if(dflt){
        sv = dflt.value; byDefault = true;
        toast(c ? `角色卡没有「${base}」，按规则默认值 ${sv} 临时检定` : `未选择角色，按默认值 ${sv} 检定「${base}」`);
      } else {
        toast('未找到技能或默认值，请填入明确技能值，例如 /cc 45');return;
      }
    }
    const coc = mode ? cocCheckWithBonus(sv, mode, extra) : cocCheck(sv);
    coc.difficulty=difficulty;
    const rank={critical:0,extreme:1,hard:2,normal:3,failure:4,fumble:5};
    coc.meetsDifficulty=rank[coc.levelId]<=rank[difficulty];
    if(!coc.meetsDifficulty && rank[coc.levelId]<4){coc.verdict+='（未达'+(difficulty==='hard'?'困难':'极限')+'要求）';coc.cls='v-fail';}
    if(modeFromPanel){ cocBonusMode = null; syncDiceChips(); }
    lastCheck = { kind:'check', cmd:text, label, at:now() };
    const data = { coc, skill:label };
    if(pendingWeapon){ data.weapon = pendingWeapon; pendingWeapon = null; }
    pushMessage({ type:'rollcc', author, self:true, role:state.isGM?'gm':'', secret, data });
    addLog('CHECK', `${author} 检定 ${label}(${sv}${byDefault?' 默认':''})${coc.bonus?' '+(mode==='bonus'?'奖励骰':'惩罚骰')+'×'+extra:''} → ${coc.d} ${coc.verdict}`, 'roll');
    showDiceResult(data, secret);
    addDiceHistory({ cmd:text, label, total:coc.d, verdict:coc.verdict, secret });
    save(); return;
  }
  // /san 1/1D6  理智检定：d100 ≤ 当前 SAN 为成功，按左侧损失，否则右侧
  m = text.match(/^\/san(?:\s+(.+))?$/i);
  if(m){
    sanityCheckCommand((m[1]||'1/1D6').trim(), secret);
    return;
  }
  // /contest 侦查 vs 潜行  对抗检定
  m = text.match(/^\/contest\s+(.+)$/i);
  if(m){
    const pair = m[1].split(/\s+vs\.?\s+/i);
    if(pair.length !== 2){ toast('格式：/contest 侦查 vs 潜行'); return; }
    contestCommand(pair[0].trim(), pair[1].trim(), secret);
    return;
  }
  // DND: /check 技能或属性 [DC] [adv|dis]；/dcheck 同义
  m = text.match(/^\/(?:check|dcheck|rc)\s+(.+)$/i);
  if(m){
    const c = state.chars.find(x=>x.id===state.activeCharId);
    if(!c || c.system!=='dnd'){ toast('请先选择一名 DND 冒险者'); return; }
    let arg = m[1].trim();
    let dc = state.dndDC || 10, mode = null, modeFromPanel = false;
    // 抽取可选参数：数字=DC，adv/dis=优势劣势
    arg = arg.replace(/\b(adv|advantage|优势)\b/i, ()=>{ mode='adv'; return ' '; });
    arg = arg.replace(/\b(dis|disadvantage|劣势)\b/i, ()=>{ mode='dis'; return ' '; });
    arg = arg.replace(/\bdc\s*(\d+)\b/i, (_,n)=>{ dc=parseInt(n); return ' '; });
    const remain = arg.replace(/^(\d+)\s*/,(_,n)=>{ dc=parseInt(n); return ' '; }).trim();
    // 面板上选的优势/劣势作为默认值，命令行里写 adv/dis 可临时覆盖
    if(!mode && diceAdvMode){ mode = diceAdvMode; modeFromPanel = true; }
    const r = resolveDNDCheck(c, remain);
    if(!r){ toast('未找到该技能或属性：'+remain); return; }
    const dnd = dndCheck(r.mod, { dc, adv:mode==='adv', dis:mode==='dis', attack:!!pendingWeapon });
    if(modeFromPanel){ diceAdvMode = null; syncDiceChips(); }
    lastCheck = { kind:'check', cmd:text, label:r.label, at:now() };
    const data = { dnd, skill:r.label };
    if(pendingWeapon){ data.weapon = pendingWeapon; pendingWeapon = null; }
    pushMessage({ type:'rolldnd', author, self:true, role:state.isGM?'gm':'', secret, data });
    addLog('CHECK', `${author} DND检定 ${r.label}(${r.mod>=0?'+':''}${r.mod}) DC${dc}${mode?' ['+mode+']':''} → d20 ${dnd.d20} ${dnd.verdict}`, 'roll');
    showDiceResult(data, secret);
    addDiceHistory({ cmd:text, label:r.label, total:dnd.total, verdict:dnd.verdict, secret });
    save(); return;
  }
  // DND: /save 属性豁免
  m = text.match(/^\/save\s+(.+)$/i);
  if(m){
    const c = state.chars.find(x=>x.id===state.activeCharId);
    if(!c || c.system!=='dnd'){ toast('请先选择一名 DND 冒险者'); return; }
    let arg=m[1].trim(); let dc=10,saveMode=null;
    arg=arg.replace(/\b(adv|dis)\b/i,(_,v)=>{saveMode=v;return ' ';});
    arg = arg.replace(/\bdc\s*(\d+)\b/i, (_,n)=>{ dc=parseInt(n); return ' '; }).replace(/^(\d+)\s*/,(_,n)=>{ dc=parseInt(n); return ' '; }).trim();
    const attr = DND_RULES.attributes.find(a=>a.name===arg || a.abbr.toLowerCase()===arg.toLowerCase() || a.key===arg.toLowerCase());
    if(!attr){ toast('未知属性：'+arg); return; }
    const proficient = (c.saveProfs||[]).includes(attr.key);
    const mod = abilityMod(c[attr.key]) + (proficient?(c.profBonus||2):0);
    const dnd = dndCheck(mod, { dc,adv:(saveMode||diceAdvMode)==='adv',dis:(saveMode||diceAdvMode)==='dis' });
    if(diceAdvMode){diceAdvMode=null;syncDiceChips();}
    const data = { dnd, skill:attr.name+' 豁免', save:true };
    pushMessage({ type:'rolldnd', author, self:true, role:state.isGM?'gm':'', secret, data });
    addLog('CHECK', `${author} 豁免 ${attr.name}(${mod>=0?'+':''}${mod}) DC${dc} → d20 ${dnd.d20} ${dnd.verdict}`, 'roll');
    showDiceResult(data, secret);
    addDiceHistory({ cmd:text, label:attr.name+' 豁免', total:dnd.total, verdict:dnd.verdict, secret });
    save(); return;
  }
  // /move C4  把自己的棋子移到指定格（也支持 /move 3,4）
  m = text.match(/^\/move\s+(.+)$/i);
  if(m){
    if(blockedAction())return;
    const pos = parseCellRef(m[1]);
    if(!pos){ toast(`格式：/move C4 或 /move 3,4（网格 ${state.map.size}×${state.map.size}）`); return; }
    const c = activeChar();
    if(!c){ toast('请先选择一个角色，棋子要绑在角色上'); return; }
    if(!turnOK(state.map.tokens.find(t=>t.cid===c.id)?.id))return;
    if(!freeSquare(pos.x,pos.y,state.map.tokens.find(t=>t.cid===c.id)?.id))return toast('此格不可通行或已占用');
    afterStep(moveCharToken(c.id, pos.x, pos.y));
    save(); renderMap();
    addLog('MOVE', `${c.name} 移动到 ${cellCoordLabel(pos.x, pos.y)}`);
    toast(`${c.name} → ${cellCoordLabel(pos.x, pos.y)}`);
    return;
  }
  // /desc 旁白
  m = text.match(/^\/desc\s+(.+)$/i);
  if(m){
    pushMessage({ type:'chat', author:'旁白', self:false, role:'gm', text:'『'+m[1]+'』' });
    addLog('NARRATE', m[1], 'gm');
    save(); return;
  }
  // /hp 食尸鬼 -5 ｜ /hp 凯尔 +3 ｜ /hp 食尸鬼 12 ｜ /hp 食尸鬼（只看）｜ /hp（开名单）
  m = text.match(/^\/hp(?:\s+(.*))?$/i);
  if(m){
    hpCommand((m[1]||'').trim());
    return;
  }
  // /whisper 暗语
  m = text.match(/^\/whisper\s+(.+)$/i);
  if(m){
    pushMessage({ type:'whisper', author, self:true, text:m[1] });
    addLog('WHISPER', `${author} 低语：${m[1]}`);
    save(); return;
  }
  // 裸骰式兜底：聊天框直接打 2d6+3 / d20 / 1d100 就投（含少量前后文字也可识别）
  // 必须放在所有 /指令 之后：否则「/desc 你掷出 d20」「/whisper 我有 2d6 金币」会被当成投骰
  if(text.startsWith('/')){
    toast('未知指令：'+(text.split(/\s+/)[0]||''));
    return;
  }
  const bareExpr = DiceIntent.diceExpression(text, extractDiceExpr);
  if(bareExpr && isRollable(bareExpr)){
    rollExpression(bareExpr, secret); return;
  }
  // 自动检定：说了动作就顺手把对应技能投出来（面板上可关）
  if(state.hostMode!=='ai' && !isNarrative() && !skipAuto && state.autoCheck !== false && autoCheckText(text, secret)) return;
  // 普通发言
  pushMessage({ type:'chat', author, self:true, role:state.isGM?'gm':'', text });
  addLog('CHAT', `${author}：${text}`);
  save();
}

/* ===== 最近投骰（只存本机内存，不写存档、不同步：暗骰结果不该流到别人屏幕上） ===== */
const DICE_HISTORY_MAX = 30;
const diceHistory = [];
function addDiceHistory(entry){
  if(!entry) return;
  if(!entry.noReroll && !entry.cmd) return;
  diceHistory.unshift(Object.assign({ t: now() }, entry));
  if(diceHistory.length > DICE_HISTORY_MAX) diceHistory.length = DICE_HISTORY_MAX;
}
function openDiceHistory(){
  const rows = diceHistory.length ? diceHistory.map((h,i)=>`
      <div class="dh-row${h.secret?' secret':''}" data-dh="${i}">
        <span class="dh-time">${timeStr(new Date(h.t))}</span>
        <span class="dh-label">${h.auto?'⚡ ':''}${esc(h.label || '投掷')}${h.secret?' 🔒':''}</span>
        <span class="dh-total">${esc(String(h.total == null ? '—' : h.total))}</span>
        <span class="dh-verdict">${esc(h.verdict || '')}</span>
        <button class="btn btn-ghost dh-again" ${h.noReroll ? 'disabled' : ''} title="${h.noReroll?'理智检定会重复扣 SAN':'重投这一条'}">↻ 再投</button>
      </div>`).join('') : '<p class="muted dice-history-empty">还没有投过骰子。点技能、打骰式或说一句动作都算。</p>';
  openModal('最近投骰', `<div class="dice-history">${rows}</div>
      <p class="muted-sm">点任意一行重投同一条检定或骰式（优势/劣势、奖励骰、DC 会按当时的写法重来）。</p>`,
    '<button class="btn" data-close>关闭</button><button class="btn btn-ghost" id="btnClearDiceHistory">清空记录</button>');
  const box = document.querySelector('.dice-history');
  if(box) box.onclick = e=>{
    const row = e.target.closest('[data-dh]');
    if(!row) return;
    const h = diceHistory[+row.dataset.dh];
    if(!h || h.noReroll || !h.cmd) return;
    closeModal();
    handleCommand(h.cmd);
  };
  const clr = document.getElementById('btnClearDiceHistory');
  if(clr) clr.onclick = ()=>{ diceHistory.length = 0; openDiceHistory(); toast('记录已清空'); };
}

function playActionEffect(kind){
 if(document.body.classList.contains('stillDice')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const actor=activeChar();
 const token=$('#tab-map.active')&&actor&&Array.from(document.querySelectorAll('#mapGrid .token')).find(el=>el.dataset.cid===actor.id);
 const host=token||$('#diceResult');
 if(!host)return;
 host.querySelector('.actionFx')?.remove();
 const pulse=document.createElement('span');
 pulse.setAttribute('aria-hidden','true');pulse.className='actionFx '+kind;
 host.append(pulse);setTimeout(()=>pulse.remove(),300);
}
function showDiceResult(data, secret, expr){
  const box = document.getElementById('diceResult');
  box.innerHTML = rollCardHTML(data, secret) + diceApplyHTML(data);
  DiceMotion.play(box,data);
  if(!secret){
   const words=[data.auto?.word,data.weapon?.name,data.skill,data.fieldRoll?.skill].join(' ');
   const fx=/开枪|射击|手枪|步枪|开火|猎枪/.test(words)?'flash':/急救|医学|医药/.test(words)?'aid':/占卜术|旧印术|萎缩术|时空门|召唤拜亚基/.test(words)?'arcane':'';
   if(fx)playActionEffect(fx);
  }
  box.classList.remove('has-result');
  void box.offsetWidth;                 // 触发重排，让动画每次都重新播
  box.classList.add('has-result');
  const die = document.getElementById('dieMain');
  if(die){
    die.classList.remove('rolling');
    void die.offsetWidth;
    die.classList.add('rolling');
    setTimeout(()=>die.classList.remove('rolling'), 420);
  }
  if(expr) document.getElementById('diceHint').textContent = '上一次：'+expr;
  // 窄高屏幕下面板会内部滚动，投完把结果卡带进视野
  const sec = box.closest ? box.closest('.dice-section') : null;
  if(sec && sec.scrollHeight - sec.clientHeight > 8){
    try{ box.scrollIntoView({block:'nearest'}); }catch(e){ /* 老浏览器忽略 */ }
  }
}

/* 投完伤害顺手扣血：普通骰式（如武器 1d10）给一个「对当前目标扣 N」的按钮 */
function combatTargetToken(){
  const cb = state.map.combat;
  if(cb && cb.on && cb.cur){
    const t = state.map.tokens.find(x=>x.id===cb.cur);
    if(t) return t;
  }
  return state.map.tokens.find(t=>t.cid && t.cid===state.activeCharId) || null;
}
function diceApplyHTML(data){
  if(!data || typeof data !== 'object') return '';
  const isPlain = !data.coc && !data.dnd && !data.san && !data.contest;
  if(!isPlain) return '';
  const total = parseInt(data.total);
  if(!Number.isFinite(total) || total <= 0) return '';
  const t = combatTargetToken();
  if(!t) return '<div class="dice-apply muted">开场战斗或点一颗棋子，就能把伤害直接扣到目标身上</div>';
  if(!state.isGM) return '<div class="dice-apply muted">伤害由守密人 (GM) 结算</div>';
  const name = tokenName(t);
  return `<div class="dice-apply">
      <button type="button" class="btn btn-ghost" data-apply-dmg="${total}" title="把这一投当作伤害，扣 ${name} 的血">⚔ 对 ${esc(name)} 扣 ${total}</button>
      <button type="button" class="btn btn-ghost" data-apply-heal="${total}" title="把这一投当作治疗">＋ 回复 ${total}</button>
    </div>`;
}

/* ---------- 理智检定 / 对抗检定弹窗 ---------- */
function openSanModal(){
  const c = activeChar();
  if(!c || c.system !== 'coc'){ toast('请先选择一名 COC 调查员'); return; }
  const presets = COC_RULES.sanityCheck.presets;
  const body = `<div class="form-grid">
    <div class="section-label">损失组合（成功损失 / 失败损失）</div>
    <label class="full">理智损失<input id="f_sanSpec" value="1/1D6" placeholder="如 1/1D6" maxlength="24"></label>
    <div class="full san-presets">${presets.map(p=>`<button type="button" class="chip" data-spec="${p}">${p}</button>`).join('')}</div>
    <p class="full muted san-note">当前理智 <b>${c.san}</b>。d100 ≤ 当前理智为成功，按左值扣；否则按右值扣。损失会直接写入角色卡。</p>
  </div>`;
  openModal('理智检定', body, '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnDoSan">投骰</button>');
  $$('.san-presets .chip').forEach(b=>{
    b.onclick = ()=>{ document.getElementById('f_sanSpec').value = b.dataset.spec; };
  });
  document.getElementById('btnDoSan').onclick = ()=>{
    const spec = document.getElementById('f_sanSpec').value.trim() || '1/1D6';
    closeModal();
    sanityCheckCommand(spec, $('#secretRoll').checked);
  };
}

function openContestModal(){
  const c = activeChar();
  if(!c){ toast('请先选择一个角色'); return; }
  const isDnd = c.system==='dnd';
  const list = isDnd
    ? `<datalist id="contestSkills">${DND_RULES.skills.map(s=>`<option value="${esc(s.name)}">`).join('')}${DND_RULES.attributes.map(a=>`<option value="${esc(a.name)}">`).join('')}</datalist>`
    : `<datalist id="contestSkills">${(c.skills||[]).map(s=>`<option value="${esc(s.name)}">`).join('')}${COC_RULES.attributes.map(a=>`<option value="${esc(a.name)}">`).join('')}<option value="幸运"></datalist>`;
  const body = `<div class="form-grid">
      <label>我方<input id="f_cA" list="contestSkills" placeholder="${isDnd?'如 隐匿 / 力量 / +3':'如 侦查 / 力量 / 幸运'}"></label>
      <label>对方<input id="f_cB" list="contestSkills" placeholder="${isDnd?'如 察觉 / +1':'如 潜行'}"></label>
      ${list}
      <p class="full muted san-note">${isDnd
        ? '双方各掷 d20 + 修正，总点数高者胜；平局由守密人裁定。名词不在角色卡里时可直接填 +3 这样的修正值。'
        : '双方各掷 d100，比较成功等级（大成功 &gt; 极限 &gt; 困难 &gt; 普通 &gt; 失败 &gt; 大失败）。'}</p>
    </div>`;
  openModal('对抗检定', body, '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnDoContest">投骰</button>');
  document.getElementById('btnDoContest').onclick = ()=>{
    const a = document.getElementById('f_cA').value.trim();
    const b = document.getElementById('f_cB').value.trim();
    if(!a || !b){ toast('请填写双方技能'); return; }
    closeModal();
    contestCommand(a, b, $('#secretRoll').checked);
  };
  setTimeout(()=>document.getElementById('f_cA').focus(), 60);
}

/* ===== 角色卡编辑 ===== */
const COLORS = ['#3a2e3f','#2e3a3f','#3f3a2e','#3f2e34','#2e3f36','#332e4a'];

function clampInt(v, min, max, dflt){
  const n = parseInt(v);
  if(!Number.isFinite(n)) return dflt;
  return Math.max(min, Math.min(max, n));
}

/* ---------- COC 派生值 ---------- */
function cocAgeRow(age){
  const rows = (COC_RULES.charCreation && COC_RULES.charCreation.ageAdjust) || [];
  return rows.find(r=>age>=r.min && age<=r.max) || null;
}
// HP=(SIZ+CON)/10；MP=POW/5；SAN 起始=POW；MOV 比 DEX/STR 与 SIZ；DB/体格 查 STR+SIZ 表
function cocDerived(c){
  const g = k => parseInt(c[k])||0;
  const total = g('str') + g('siz');
  const table = COC_RULES.charCreation.buildTable;
  const last = table[table.length-1];
  let row = table.find(r=>total<=r.max) || last;
  let build = row.build, db = row.db;
  if(total > last.max){
    const extra = Math.ceil((total - last.max)/80);
    build = row.build + extra;
    db = '+'+ (4+extra) +'D6';
  }
  const movBase = (g('dex') < g('siz') && g('str') < g('siz')) ? 7
                : ((g('str') > g('siz') && g('dex') > g('siz')) ? 9 : 8);
  const ageRow = cocAgeRow(g('age'));
  return {
    hpMax: Math.max(1, Math.floor((g('siz') + g('con'))/10)),
    mp: Math.floor(g('pow')/5),
    san: Math.min(99, g('pow')),
    mov: Math.max(1, movBase - ((ageRow && ageRow.mov) || 0)),
    build, db
  };
}
// 按 COC 7th 掷一套属性：3D6×5 / (2D6+6)×5，再套年龄调整与教育增强
function rollCocAttributes(age){
  const cfg = COC_RULES.charCreation;
  const out = {};
  for(const a of cfg.attributeRolls){
    const d = parseDiceExpr(a.dice).parts[0];
    let sum = 0;
    for(let i=0;i<d.count;i++) sum += rnd(d.sides);
    out[a.key] = (sum + (a.plus||0)) * (a.mult||1);
  }
  const ageRow = cocAgeRow(age);
  Object.assign(out,RulesEngine.ageDeduction(out,ageRow));
  const luckDie = parseDiceExpr(cfg.luck.dice).parts[0];
  let luck = 0;
  const times = (ageRow && ageRow.luckRolls) || 1;
  for(let t=0;t<times;t++){
    let sum = 0;
    for(let i=0;i<luckDie.count;i++) sum += rnd(luckDie.sides);
    luck = Math.max(luck, sum * (cfg.luck.mult||5));
  }
  out.luck = luck;
  let checks = (ageRow && ageRow.eduChecks) || 0;
  while(checks-- > 0){
    if(rnd(100) > out.edu) out.edu = Math.min(99, out.edu + rnd(10));
  }
  return out;
}
function cocSkillBase(name){
  const s = COC_RULES.defaultSkills.find(x=>x.name===name);
  return s ? s.value : 0;
}
const pickOne = arr => arr[Math.floor(Math.random()*arr.length)] || '';
function randomCocName(){
  const n = COC_RULES.names || { surname:['林'], given:['默'] };
  return pickOne(n.surname) + pickOne(n.given);
}
function randomDndName(){
  const n = DND_RULES.names || { given:['凯尔'], title:[''] };
  return pickOne(n.given) + (Math.random() < 0.6 ? pickOne(n.title) : '');
}

/* ---------- DND 派生值 ---------- */
function dndClassOf(c){
  if(c.class) return c.class;
  const role = String(c.role||'');
  return Object.keys(DND_RULES.hitDice).find(k=>role.includes(k)) || '';
}
function dndDerived(c){
  const lvl = Math.max(1, Math.min(20, parseInt(c.level)||1));
  const hd = parseInt(c.hd) || DND_RULES.hitDice[dndClassOf(c)] || 8;
  const armor = DND_RULES.armor.find(a=>a.name===c.armor) || DND_RULES.armor[0];
  const dexMod = abilityMod(c.dex);
  const dexCap = armor.dex==='full' ? 99 : (armor.dex||0);
  const ac = armor.ac + RulesEngine.armorDex(dexMod,armor.dex)
           + (c.shield ? DND_RULES.shieldBonus : 0) + (parseInt(c.acBonus)||0);
  const conMod = abilityMod(c.con);
  const hpMax = Math.max(1, Math.max(1,hd+conMod) + (lvl-1)*Math.max(1,Math.floor(hd/2)+1+conMod));
  return { level:lvl, hd, profBonus:Math.floor((lvl-1)/4)+2, ac, hpMax, init:dexMod };
}

/* ---------- 武器行编辑器 ---------- */
function weaponRows(list, dfltSkill){
  const rows = (list && list.length) ? list : [{ name:'', skill: dfltSkill || '', dmg:'' }];
  return rows.slice(0,12).map(w=>`
    <div class="wp-row">
      <input class="wp-name" value="${esc(w.name||'')}" placeholder="武器 / 招式" maxlength="20">
      <input class="wp-skill" value="${esc(w.skill||'')}" placeholder="检定技能" maxlength="16" list="weaponSkillList">
      <input class="wp-dmg" value="${esc(w.dmg||'')}" placeholder="1d6+2" maxlength="20">
      <button type="button" class="sk-del" title="删除该武器">✕</button>
    </div>`).join('');
}
function readWeapons(){
  const out = [];
  $$('#weaponEditor .wp-row').forEach(row=>{
    const name = row.querySelector('.wp-name').value.trim().slice(0,20);
    if(!name) return;
    out.push({
      name,
      skill: row.querySelector('.wp-skill').value.trim().slice(0,16),
      dmg: row.querySelector('.wp-dmg').value.trim().slice(0,20)
    });
  });
  return out.slice(0,12);
}
function weaponListHTML(c){
  const list = (c.weapons||[]).filter(w=>w && w.name);
  if(!list.length) return '';
  return `<div class="weapons-title">武器 <span class="muted">（点攻击做检定，点伤害投骰）</span></div>
    <div class="weapon-list">${list.map(w=>`
      <div class="wp-card">
        <span class="wp-card-name">${esc(w.name)}</span>
        ${w.skill?`<button class="wp-chip" data-weapon-atk="${esc(w.skill)}" title="用「${esc(w.skill)}」做攻击检定">⚔ 攻击</button>`:''}
        ${w.dmg?`<button class="wp-chip wp-dmg" data-weapon-dmg="${esc(w.dmg)}" data-weapon-name="${esc(w.name)}" title="投 ${esc(w.name)} 的伤害 ${esc(w.dmg)}">🎲 ${esc(w.dmg)}</button>`:''}
      </div>`).join('')}</div>`;
}

function bindWeaponEditor(){
  const wrap = document.getElementById('weaponEditor');
  const add = document.getElementById('btnAddWeapon');
  if(add) add.onclick = ()=>{
    wrap.insertAdjacentHTML('beforeend', weaponRows([{ name:'', skill:'', dmg:'' }]));
    const rows = wrap.querySelectorAll('.wp-row');
    rows[rows.length-1].querySelector('.wp-name').focus();
  };
  if(wrap) wrap.addEventListener('click', e=>{
    const del = e.target.closest('.sk-del');
    if(del) del.closest('.wp-row').remove();
  });
}

/* ---------- 技能行编辑器（替代纯文本 textarea） ---------- */
function cocSkillRows(list){
  return (list||[]).map(s=>`
    <div class="sk-row">
      <input class="sk-name" list="cocSkillList" value="${esc(s.name||'')}" placeholder="技能名">
      <input class="sk-val" type="number" min="0" max="150" step="1" value="${parseInt(s.value)||0}">
      <button type="button" class="sk-del" title="删除该技能">✕</button>
    </div>`).join('');
}
function dndSkillRows(list){
  return (list||[]).map(s=>`
    <div class="sk-row dnd-sk-row">
      <input class="sk-name" list="dndSkillList" value="${esc(s.name||'')}" placeholder="技能名">
      <select class="sk-ab" title="关联属性">${DND_RULES.attributes.map(a=>
        `<option value="${a.key}" ${a.key===(s.ability||'str')?'selected':''}>${a.abbr}</option>`).join('')}</select>
      <label class="sk-prof" title="熟练：额外加熟练加值"><input type="checkbox" ${s.proficient?'checked':''}>熟</label>
      <button type="button" class="sk-del" title="删除该技能">✕</button>
    </div>`).join('');
}
function readCocSkills(){
  const out = [], seen = new Map();
  $$('#skillEditor .sk-row').forEach(row=>{
    const nameEl = row.querySelector('.sk-name');
    if(!nameEl) return;
    const name = nameEl.value.trim().slice(0,24);
    if(!name) return;
    const value = clampInt(row.querySelector('.sk-val').value, 0, 150, 0);
    const key = name.toLowerCase();
    if(seen.has(key)){                       // 同名技能合并，取较高值
      seen.get(key).value = Math.max(seen.get(key).value, value);
      return;
    }
    const item = { name, value };
    seen.set(key, item); out.push(item);
  });
  return out;
}
function readDndSkills(){
  const out = [], seen = new Set();
  $$('#skillEditor .sk-row').forEach(row=>{
    const nameEl = row.querySelector('.sk-name');
    if(!nameEl) return;
    const name = nameEl.value.trim().slice(0,24);
    if(!name || seen.has(name.toLowerCase())) return;
    seen.add(name.toLowerCase());
    const ab = row.querySelector('.sk-ab').value;
    const prof = row.querySelector('.sk-prof input').checked;
    out.push({ name, ability: DND_RULES.attributes.some(a=>a.key===ab)?ab:'str', proficient: prof });
  });
  return out;
}

/* ---------- 调查员编辑弹窗 ---------- */
function lockPlayerCharFields(isNew){if(state.isGM||isNew)return;const root=document.getElementById('modalBody');root.querySelectorAll('input[type="number"],select,#skillEditor input,#skillEditor button,#btnRollAttr,#btnStdArray,#btnLoadSkills,#btnAddSkill').forEach(el=>el.disabled=true);const note=document.createElement('p');note.className='muted-sm';note.textContent='角色数值已登记；生命、理智、魔法与属性技能由主持人核定。你仍可修改姓名、背景和备注。';root.prepend(note);}
function openCharModal(char){
  if(char&&!state.isGM)return;
  if(char && !canControlChar(char))return toast('只能编辑自己的角色');
  const isNew = !char;
  const c = char || defaultChar();
  if(c.system==='dnd') return openDNDCharModal(c, isNew);
  const d0 = cocDerived(c);
  const age = clampInt(c.age, 15, 99, 30);
  const body = `
    <div class="form-grid">
      <label>姓名
        <span class="name-row">
          <input id="f_name" value="${esc(c.name)}" maxlength="24" placeholder="输入姓名">
          <button type="button" class="btn btn-ghost btn-mini" id="btnRandName" title="随机取一个名字">🎲</button>
        </span>
      </label>
      <label>年龄<input type="number" id="f_age" value="${age}" min="15" max="99"></label>

      <label>职业<select id="f_occ">
        <option value="">（未选择 / 自定义）</option>
        ${COC_RULES.occupations.map(o=>`<option value="${esc(o.name)}" ${o.name===(c.occ||'')?'selected':''}>${esc(o.name)}（信用 ${esc(o.credit)}）</option>`).join('')}
      </select></label>
      <label>幸运<input type="number" id="f_luck" value="${clampInt(c.luck,0,99,50)}" min="0" max="99"></label>

      <label class="full">身份 / 称号<input id="f_role" value="${esc(c.role||'')}" placeholder="可留空，默认用职业名，如：落魄的私家侦探" maxlength="24"></label>
      <p class="occ-note full" id="occNote"></p>

      <div class="section-label">核心属性
        <button type="button" class="btn btn-ghost btn-mini" id="btnRollAttr">🎲 按 COC7 掷属性</button>
      </div>
      <div class="attr-inputs full">
        ${COC_RULES.attributes.map(a=>`
          <label class="attr-in"><span>${a.abbr}<em>${a.name}</em></span>
            <input type="number" id="f_${a.key}" value="${clampInt(c[a.key],1,99,50)}" min="1" max="99"></label>`).join('')}
      </div>

      <div class="section-label">派生数值 <span class="muted">随属性自动推算</span></div>
      <div class="derived-box full" id="derivedBox"></div>

      <details class="rules-pop full">
        <summary>📖 车卡规则速查（不会的规则看这里）</summary>
        <div class="rules-body">
          <p><b>属性</b>：STR / CON / DEX / APP / POW 各掷 <code>3D6 × 5</code>；SIZ / INT / EDU 掷 <code>(2D6+6) × 5</code>。年龄会调整：40 岁以上 STR/CON/DEX 按合计扣点分配，APP 与 MOV 另扣，教育有增强检定。</p>
          <p><b>派生</b>：HP = ⌊(SIZ+CON)/10⌋，MP = ⌊POW/5⌋，SAN 起始 = POW（上限 99），MOV 依 DEX/STR 与 SIZ 比较取 7–9（再减年龄），体格与伤害加成按 STR+SIZ 查表。</p>
          <p><b>技能点</b>：职业点 = EDU×4，兴趣点 = INT×2。本职技能列在选了职业后的提示里，信用评级需落在职业区间内。</p>
          <p><b>检定</b>：01 大成功；≤ 技能值/5 极限成功；≤ 技能值/2 困难成功；≤ 技能值 普通成功；100（技能值&lt;50 时 96–100）大失败。</p>
        </div>
      </details>

      <label>HP 上限<input type="number" id="f_hpMax" value="${clampInt(c.hpMax,1,999,d0.hpMax)}" min="1"></label>
      <label>当前 HP<input type="number" id="f_hp" value="${Math.max(0,parseInt(c.hp)||0)}" min="0"></label>
      <label>当前 SAN<input type="number" id="f_san" value="${Math.max(0,parseInt(c.san)||0)}" min="0" max="99"></label>
      <label>当前 MP<input type="number" id="f_mp" value="${Math.max(0,parseInt(c.mp)||0)}" min="0"></label>

      <div class="section-label">技能
        <span class="skill-points" id="skillPoints"></span>
        <button type="button" class="btn btn-ghost btn-mini" id="btnLoadSkills">📋 载入标准技能</button>
      </div>
      <div class="full skill-editor-wrap">
        <div class="sk-table" id="skillEditor">${cocSkillRows(c.skills)}</div>
        <button type="button" class="btn btn-ghost btn-mini" id="btnAddSkill">＋ 添加技能</button>
      </div>

      <div class="section-label">武器 <span class="muted">攻击检定 / 伤害骰</span></div>
      <div class="full weapon-editor" id="weaponEditor">${weaponRows(c.weapons, '斗殴')}</div>
      <button type="button" class="btn btn-ghost btn-mini full" id="btnAddWeapon">＋ 添加武器</button>

      <label class="full">背景 / 备注<textarea id="f_notes" placeholder="人物背景、重要线索…">${esc(c.notes||'')}</textarea></label>
    </div>
    <datalist id="cocSkillList">${COC_RULES.defaultSkills.map(s=>`<option value="${esc(s.name)}">`).join('')}</datalist>`;
  const foot = `<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnSaveChar">${isNew?'创建':'保存'}</button>`;
  openModal(isNew?'创建调查员':'编辑调查员', body, foot);

  const f = id => document.getElementById('f_'+id);
  const num = id => clampInt(f(id).value, -999, 999, 0);

  function updateDerived(sync){
    const d = cocDerived({ str:num('str'), siz:num('siz'), con:num('con'), pow:num('pow'),
                           dex:num('dex'), age:num('age') });
    document.getElementById('derivedBox').innerHTML = `
      <div><b>${d.hpMax}</b><span>HP 上限</span></div>
      <div><b>${d.mp}</b><span>MP 上限</span></div>
      <div><b>${d.san}</b><span>SAN 起始</span></div>
      <div><b>${d.mov}</b><span>MOV 移动</span></div>
      <div><b>${d.build>0?'+':''}${d.build}</b><span>体格</span></div>
      <div><b>${d.db}</b><span>伤害加成</span></div>`;
    if(sync && document.activeElement !== f('hpMax')) f('hpMax').value = d.hpMax;
    return d;
  }
  function updateSkillPoints(){
    let spent = 0;
    readCocSkills().forEach(s=>{ spent += Math.max(0, s.value - cocSkillBase(s.name)); });
    const budget = num('edu')*4 + num('int')*2;
    const el = document.getElementById('skillPoints');
    el.textContent = `已用 ${spent} / 可用 ${budget}`;
    el.classList.toggle('over', spent > budget);
  }

  COC_RULES.attributes.forEach(a=>{ f(a.key).addEventListener('input', ()=>{ updateDerived(true); updateSkillPoints(); }); });
  f('age').addEventListener('input', ()=>updateDerived(true));

  // 随机姓名
  document.getElementById('btnRandName').onclick = ()=>{
    f('name').value = randomCocName();
  };
  // 选职业 → 自动补本职技能、给信用评级下限、填身份提示
  function applyOcc(){
    const occ = COC_RULES.occupations.find(o=>o.name===f('occ').value);
    const note = document.getElementById('occNote');
    if(!occ){ note.textContent = ''; return; }
    note.textContent = `信用评级 ${occ.credit}　本职技能：${occ.skills.join('、')}　${occ.desc}`;
    if(!f('role').value.trim()) f('role').value = occ.name;
    const have = new Set(readCocSkills().map(s=>s.name));
    const add = occ.skills.filter(n=>!have.has(n)).map(n=>({ name:n, value:cocSkillBase(n) }));
    if(add.length){
      document.getElementById('skillEditor').insertAdjacentHTML('beforeend', cocSkillRows(add));
    }
    // 信用评级必须落在职业区间内（至少给到下限）
    const minCredit = parseInt(String(occ.credit).split(/[–-]/)[0]) || 0;
    let creditRow = Array.from(document.querySelectorAll('#skillEditor .sk-row'))
      .find(r=>r.querySelector('.sk-name').value.trim()==='信用评级');
    if(!creditRow){
      document.getElementById('skillEditor').insertAdjacentHTML('beforeend',
        cocSkillRows([{ name:'信用评级', value:minCredit }]));
    } else {
      const inp = creditRow.querySelector('.sk-val');
      if((parseInt(inp.value)||0) < minCredit) inp.value = minCredit;
    }
    updateSkillPoints();
  }
  f('occ').addEventListener('change', applyOcc);
  if(c.occ) applyOcc();

  document.getElementById('btnRollAttr').onclick = ()=>{
    const age = clampInt(f('age').value, 15, 99, 30);
    f('age').value = age;
    const rolled = rollCocAttributes(age);
    for(const k in rolled){ if(f(k)) f(k).value = rolled[k]; }
    const d = updateDerived(true);
    f('hp').value = d.hpMax;
    f('san').value = d.san;
    f('mp').value = d.mp;
    updateSkillPoints();
    const row = cocAgeRow(age);
    toast('已掷属性'+(row && row.note ? '：'+row.note : ''));
  };
  document.getElementById('btnLoadSkills').onclick = ()=>{
    const have = new Set(readCocSkills().map(s=>s.name));
    const add = COC_RULES.defaultSkills.filter(s=>!have.has(s.name));
    if(!add.length){ toast('标准技能已全部载入'); return; }
    document.getElementById('skillEditor').insertAdjacentHTML('beforeend',
      cocSkillRows(add.map(s=>({ name:s.name, value:s.value }))));
    updateSkillPoints();
    toast('已补入 '+add.length+' 项标准技能');
  };
  document.getElementById('btnAddSkill').onclick = ()=>{
    const wrap = document.getElementById('skillEditor');
    wrap.insertAdjacentHTML('beforeend', cocSkillRows([{ name:'', value:0 }]));
    const rows = wrap.querySelectorAll('.sk-row');
    rows[rows.length-1].querySelector('.sk-name').focus();
  };
  document.getElementById('skillEditor').addEventListener('click', e=>{
    const del = e.target.closest('.sk-del');
    if(!del) return;
    del.closest('.sk-row').remove();
    updateSkillPoints();
  });
  document.getElementById('skillEditor').addEventListener('input', updateSkillPoints);
  bindWeaponEditor();
  document.getElementById('btnSaveChar').onclick = ()=>saveChar(c, isNew);

  updateDerived(false);
  updateSkillPoints();
}

function saveChar(c, isNew){
  if(!isNew && !canControlChar(c))return toast('只能编辑自己的角色');
  if(isNew)c.ownerUid=UID;
  const f = id => document.getElementById('f_'+id);
  const read = (id, min, max, dflt) => clampInt(f(id).value, min, max, dflt);
  c.name = f('name').value.trim().slice(0,24) || '无名调查员';
  c.occ = f('occ').value;
  // 身份留空就用职业名，避免角色卡上只有一串属性
  c.role = f('role').value.trim().slice(0,32) || c.occ;
  c.age = read('age', 15, 99, 30);
  c.luck = read('luck', 0, 99, 50);
  COC_RULES.attributes.forEach(a=>{ c[a.key] = read(a.key, 1, 99, 50); });
  c.hpMax = read('hpMax', 1, 999, cocDerived(c).hpMax);
  // 0 是合法状态（濒死 / 疯狂）：以前写成「if(!hp) hp=hpMax」，一存档就把快死的角色治好了
  c.hp = Math.min(c.hpMax, read('hp', 0, 999, c.hpMax));
  c.san = read('san', 0, 99, Math.min(99, c.pow));
  c.mp = Math.min(Math.max(1, Math.floor(c.pow/5)), read('mp', 0, 999, Math.floor(c.pow/5)));
  c.skills = readCocSkills();
  c.san=Math.min(c.san,cocSanMax(c));
  c.weapons = readWeapons();
  c.notes = f('notes').value;
  c.system = 'coc';
  if(!c.color) c.color = COLORS[Math.floor(Math.random()*COLORS.length)];
  if(isNew){ state.chars.push(c); state.activeCharId = c.id; }
  save(); closeModal(); renderAll(); toast(isNew?'调查员已创建':'角色卡已保存');
}

/* ---------- 冒险者编辑弹窗 ---------- */
function openDNDCharModal(c, isNew){
  const d0 = dndDerived(c);
  const cls = dndClassOf(c);
  const classNames = Object.keys(DND_RULES.hitDice);
  const hitDiceFaces = DND_RULES.derived.hitDice.map(h=>parseInt(h.slice(1)));
  const body = `
    <div class="form-grid">
      <label>角色名
        <span class="name-row">
          <input id="f_name" value="${esc(c.name)}" maxlength="24" placeholder="输入姓名">
          <button type="button" class="btn btn-ghost btn-mini" id="btnRandName" title="随机取一个名字">🎲</button>
        </span>
      </label>
      <label>种族 / 称号<input id="f_role" value="${esc(c.role||'')}" placeholder="如：人类 老兵" maxlength="24"></label>
      <label>职业<select id="f_class">
        <option value="" ${cls?'':'selected'}>（未选择）</option>
        ${classNames.map(n=>`<option value="${esc(n)}" ${n===cls?'selected':''}>${esc(n)}</option>`).join('')}
      </select></label>
      <label>体型<select id="f_size"><option value="medium" ${c.size!=='small'?'selected':''}>中型（人类、精灵、矮人等）· 1格</option><option value="small" ${c.size==='small'?'selected':''}>小型（半身人、侏儒等）· 1格</option></select></label>
      <label>棋子造型<select id="f_gender"><option value="male" ${c.gender!=='female'?'selected':''}>男</option><option value="female" ${c.gender==='female'?'selected':''}>女</option></select></label>
      <div class="full dnd-character-preview"><img id="dndCharPreview" alt="职业棋子造型"><small>造型体现职业特色；护甲、武器与能力以角色卡实际配置为准。</small></div>
      <label>等级<input type="number" id="f_level" value="${clampInt(c.level,1,20,1)}" min="1" max="20"></label>
      <label>移动速度（尺，按种族与职业）<input id="f_speed" type="number" min="0" max="300" value="${c.speed??30}"></label><details class="full"><summary>感官范围 · 按种族与实际能力填写</summary><label>黑暗视觉（尺）<input id="f_darkvision" type="number" min="0" max="300" value="${c.darkvision||0}"></label><label>盲视（尺）<input id="f_blindsight" type="number" min="0" max="300" value="${c.blindsight||0}"></label><small>0表示未记录该能力；不根据职业造型授予感官能力。</small></details><label>生命骰<select id="f_hd">
        ${hitDiceFaces.map(n=>`<option value="${n}" ${n===d0.hd?'selected':''}>d${n}</option>`).join('')}
      </select></label>
      <label>护甲<select id="f_armor">
        ${DND_RULES.armor.map(a=>`<option value="${esc(a.name)}" ${a.name===(c.armor||'无甲')?'selected':''}>${esc(a.name)}（AC ${a.ac}）</option>`).join('')}
      </select></label>
      <label class="check-label"><input type="checkbox" id="f_shield" ${c.shield?'checked':''}> 持盾 <span class="muted">+2 AC</span></label>
      <label>额外 AC 加值<input type="number" id="f_acBonus" value="${clampInt(c.acBonus,0,20,0)}" min="0" max="20"></label>

      <div class="section-label">六大属性
        <button type="button" class="btn btn-ghost btn-mini" id="btnRollAttr">🎲 4D6 取高 3</button>
        <button type="button" class="btn btn-ghost btn-mini" id="btnStdArray">📋 标准数组</button>
      </div>
      <p class="muted-sm full">填写包含种族调整的最终属性；标准数组与掷骰只提供基础数值，种族特性和背景按规则书确认。</p>
      <div class="attr-inputs full six">
        ${DND_RULES.attributes.map(a=>`
          <label class="attr-in"><span>${a.abbr}<em>${a.name}</em></span>
            <input type="number" id="f_${a.key}" value="${clampInt(c[a.key],1,30,10)}" min="1" max="30"></label>`).join('')}
      </div>

      <div class="section-label">派生数值 <span class="muted">随等级 / 属性 / 护甲推算</span></div>
      <div class="derived-box full" id="derivedBox"></div>

      <label>HP 上限<input type="number" id="f_hpMax" value="${clampInt(c.hpMax,1,999,d0.hpMax)}" min="1"></label>
      <label>当前 HP<input type="number" id="f_hp" value="${Math.max(0,parseInt(c.hp)||0)}" min="0"></label>
      <label>熟练加值<input type="number" id="f_profBonus" value="${c.profBonus!=null?c.profBonus:d0.profBonus}" min="0" max="10"></label>

      <details class="rules-pop full">
        <summary>📖 车卡规则速查（不会的规则看这里）</summary>
        <div class="rules-body">
          <p><b>属性</b>：掷 <code>4D6 取高 3</code> 六次，或直接用标准数组 15/14/13/12/10/8 自行分配。属性修正 = ⌊(属性−10)/2⌋。</p>
          <p><b>生命</b>：1 级取生命骰最大值 + CON 修正，之后每级加 ⌊生命骰/2⌋+1+CON 修正。生命骰由职业决定（野蛮人 d12，战士 d10，法师 d6…）。</p>
          <p><b>AC</b>：护甲基础值 + 适用的DEX修正（中甲通常最多+2，重甲不加DEX）+ 盾牌 2 + 额外加值。</p>
          <p><b>熟练</b>：1–4 级 +2，5–8 级 +3，9–12 级 +4，13–16 级 +5，17–20 级 +6。检定 = d20 + 属性修正（熟练再加熟练加值）对比 DC。</p>
        </div>
      </details>

      <div class="full class-skill-picker" id="classSkillPicker"></div><div class="section-label">其他熟练／技能（背景、种族等按规则确认）
        <button type="button" class="btn btn-ghost btn-mini" id="btnLoadSkills">⚔ 载入标准技能</button>
      </div>
      <div class="full skill-editor-wrap">
        <div class="sk-table" id="skillEditor">${dndSkillRows(c.skills)}</div>
        <button type="button" class="btn btn-ghost btn-mini" id="btnAddSkill">＋ 添加技能</button>
      </div>

      <div class="section-label">武器 <span class="muted">攻击检定 / 伤害骰</span></div>
      <div class="full weapon-editor" id="weaponEditor">${weaponRows(c.weapons, '力量')}</div>
      <button type="button" class="btn btn-ghost btn-mini full" id="btnAddWeapon">＋ 添加武器</button>

      <section class="full" id="knownAbilities">已学法术与能力<input type="search" placeholder="按角色卡搜索并添加，例如火球术"><div class="cast-results"></div></section>
      <label class="full">背景 / 备注<textarea id="f_notes" placeholder="人物背景、羁绊…">${esc(c.notes||'')}</textarea></label>
    </div>
    <datalist id="dndSkillList">${DND_RULES.skills.map(s=>`<option value="${esc(s.name)}">`).join('')}</datalist>`;
  const foot = `<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnSaveChar">${isNew?'创建':'保存'}</button>`;
  openModal(isNew?'创建冒险者':'编辑冒险者', body, foot);
  AbilityPanel.editKnown(c);
  const paintClassSkills=()=>{const cls=document.getElementById('f_class').value,r=DndCharacterRules.classes[cls],picked=c.class===cls&&c.classSkillProfs?.length?c.classSkillProfs:r?.recommended||[];document.getElementById('classSkillPicker').innerHTML=r?'<strong>职业技能 · 选择'+r.count+'项（可调整推荐配置）</strong><div>'+r.skills.map(name=>'<label><input type="checkbox" data-class-skill="'+esc(name)+'" '+(picked.includes(name)?'checked':'')+'>'+esc(name)+'</label>').join('')+'</div><small>豁免熟练随职业自动记录。其他熟练项请与主持人确认。</small>':'<small>先选择职业，再确认职业技能。</small>';};document.getElementById('f_class').addEventListener('change',paintClassSkills);paintClassSkills();


  const f = id => document.getElementById('f_'+id);
  const num = id => clampInt(f(id).value, -999, 999, 0);

  let hpManuallyEdited=false;f('hp').addEventListener('input',()=>hpManuallyEdited=true);
  function deriveNow(sync){
    const attrs = {};
    DND_RULES.attributes.forEach(a=>attrs[a.key] = num(a.key));
    const probe = {
      level: num('level'), hd: parseInt(f('hd').value), con: attrs.con, dex: attrs.dex,
      armor: f('armor').value, shield: f('shield').checked, acBonus: num('acBonus'), class: f('class').value
    };
    const d = dndDerived(probe);
    document.getElementById('derivedBox').innerHTML = `
      <div><b>${d.hpMax}</b><span>HP 上限</span></div>
      <div><b>${d.ac}</b><span>AC 护甲</span></div>
      <div><b>+${d.profBonus}</b><span>熟练加值</span></div>
      <div><b>${d.init>=0?'+':''}${d.init}</b><span>先攻</span></div>
      <div><b>d${d.hd}</b><span>生命骰</span></div>`;
    if(sync){
      if(document.activeElement !== f('hpMax')) f('hpMax').value = d.hpMax;if(isNew&&!hpManuallyEdited)f('hp').value=d.hpMax;
      f('profBonus').value = d.profBonus;
    }
    return d;
  }

  DND_RULES.attributes.forEach(a=> f(a.key).addEventListener('input', ()=>deriveNow(true)));
  ['level','hd','armor','acBonus'].forEach(id=> f(id).addEventListener('input', ()=>deriveNow(true)));
  f('shield').addEventListener('change', ()=>deriveNow(true));
  // 换职业 → 生命骰跟着换
  f('class').addEventListener('change', ()=>{
    const hd = DND_RULES.hitDice[f('class').value];
    if(hd) f('hd').value = hd;
    deriveNow(true);
  });

  document.getElementById('btnRollAttr').onclick = ()=>{
    const plan = parseDiceExpr('4d6kh3');
    const scores = [];
    for(let i=0;i<6;i++) scores.push(execDice(plan).total);
    scores.sort((a,b)=>b-a);
    DND_RULES.attributes.forEach((a,i)=>{ f(a.key).value = scores[i]; });
    deriveNow(true);
    toast('已掷 6 组 4D6 取高 3：'+scores.join(' / '));
  };
  document.getElementById('btnStdArray').onclick = ()=>{
    DND_RULES.standardScores.forEach((v,i)=>{ f(DND_RULES.attributes[i].key).value = v; });
    deriveNow(true);
    toast('已填入标准数组 15/14/13/12/10/8');
  };
  document.getElementById('btnLoadSkills').onclick = ()=>{
    const have = new Set(readDndSkills().map(s=>s.name));
    const prof = Array.from(document.querySelectorAll('[data-class-skill]:checked')).map(e=>e.dataset.classSkill);
    const add = DND_RULES.skills.filter(s=>!have.has(s.name))
      .map(s=>({ name:s.name, ability:s.ability, proficient:prof.includes(s.name) }));
    if(!add.length){ toast('标准技能已全部载入'); return; }
    document.getElementById('skillEditor').insertAdjacentHTML('beforeend', dndSkillRows(add));
    toast('已补入 '+add.length+' 项标准技能'+(prof.length?'（按职业标记熟练）':''));
  };
  document.getElementById('btnAddSkill').onclick = ()=>{
    const wrap = document.getElementById('skillEditor');
    wrap.insertAdjacentHTML('beforeend', dndSkillRows([{ name:'', ability:'str', proficient:false }]));
    const rows = wrap.querySelectorAll('.sk-row');
    rows[rows.length-1].querySelector('.sk-name').focus();
  };
  document.getElementById('skillEditor').addEventListener('click', e=>{
    if(e.target.closest('.sk-del')) e.target.closest('.sk-row').remove();
  });
  bindWeaponEditor();
  document.getElementById('btnSaveChar').onclick = ()=>saveDNDChar(c, isNew);

  document.getElementById('btnRandName').onclick = ()=>{ f('name').value = randomDndName(); };

  const showAppearance=()=>{const classes={'野蛮人':'barbarian','吟游诗人':'bard','牧师':'cleric','德鲁伊':'druid','战士':'fighter','武僧':'monk','圣武士':'paladin','游侠':'ranger','盗贼':'rogue','术士':'sorcerer','邪术师':'warlock','法师':'wizard'},key='hero-'+(classes[f('class').value]||'fighter')+'-'+f('gender').value,art=window.DndPlayerCatalog?.[key];const img=document.getElementById('dndCharPreview');img.hidden=!art;if(art)img.src=art.still;};
  f('gender').onchange=showAppearance;f('class').addEventListener('change',showAppearance);showAppearance();
  deriveNow(false);
}

function saveDNDChar(c, isNew){
  const f = id => document.getElementById('f_'+id);
  const read = (id, min, max, dflt) => clampInt(f(id).value, min, max, dflt);
  if(isNew&&!f('class').value)return toast('请选择职业');const classRule=DndCharacterRules.classes[f('class').value],classChoices=Array.from(document.querySelectorAll('[data-class-skill]:checked')).map(e=>e.dataset.classSkill);if(isNew&&classRule&&classChoices.length!==classRule.count)return toast('该职业需选择'+classRule.count+'项职业技能');
  c.name = f('name').value.trim().slice(0,24) || '无名冒险者';
  c.role = f('role').value.trim().slice(0,32) || f('class').value;
  c.class = f('class').value;
  c.gender = f('gender')?.value==='female'?'female':'male';
  c.size = f('size')?.value==='small'?'small':'medium';
  c.level = read('level', 1, 20, 1);
  c.hd = parseInt(f('hd').value) || DND_RULES.hitDice[c.class] || 8;
  c.armor = f('armor').value;
  c.shield = f('shield').checked;
  c.acBonus = read('acBonus', 0, 20, 0);
  DND_RULES.attributes.forEach(a=>{ c[a.key] = read(a.key, 1, 30, 10); });
  const d = dndDerived(c);
  c.ac = d.ac;
  c.profBonus = read('profBonus', 0, 10, d.profBonus);
  c.hpMax = read('hpMax', 1, 999, d.hpMax);
  c.hp = Math.min(c.hpMax, read('hp', 0, 999, c.hpMax));
  c.init = d.init;
  c.speed = read('speed',0,300,30);c.darkvision=read('darkvision',0,300,0);c.blindsight=read('blindsight',0,300,0);
  c.abilityIds=JSON.parse($('#knownAbilities').dataset.ids);
  c.classSkillProfs=classChoices;const manual=readDndSkills();c.skills=DND_RULES.skills.map(s=>({...s,proficient:classChoices.includes(s.name)||manual.some(m=>m.name===s.name&&m.proficient)})).concat(manual.filter(m=>!DND_RULES.skills.some(s=>s.name===m.name)));c.saveProfs=DndCharacterRules.saves(c);
  c.weapons = readWeapons();
  c.notes = f('notes').value;
  c.system = 'dnd';
  if(!c.color) c.color = COLORS[Math.floor(Math.random()*COLORS.length)];
  if(isNew){ state.chars.push(c); state.activeCharId = c.id; }
  save(); closeModal(); renderAll(); if(!isNew)toast('角色卡已保存');
}

function defaultChar(){
  const base = { id:'c_'+now().toString(36)+Math.random().toString(36).slice(2,6),
    name:'', role:'', color:COLORS[Math.floor(Math.random()*COLORS.length)],
    system: state.system, notes:'' };
  if(state.system==='dnd'){
    // DEX14 / CON12 / d8 生命骰：AC 12，HP 9，可直接开打
    return Object.assign(base, {
      str:10, dex:14, con:12, int:10, wis:10, cha:10,
      level:1, hd:8, class:'', armor:'无甲', shield:false, acBonus:0,
      profBonus:2, ac:12, hp:9, hpMax:9, init:2, skills:[]
    });
  }
  // COC：HP=(SIZ+CON)/10，MP=POW/5，SAN=POW
  return Object.assign(base, {
    str:50, dex:50, siz:50, con:50, app:50, int:60, pow:50, edu:60,
    age:30, luck:50, hp:10, hpMax:10, san:50, mp:10, skills:[]
  });
}
/* ===== 地图交互 ===== */
let currentTool = 'move';
let dragTokenId = null;
let dragMoved = false;
let dragFrom = null;      // 拖动起点：用来提示“走了几格”
let npcDraft = null;          // 已选好要放的怪物：{name, glyph, color}

// 怪物棋子预设：只是给个名字和颜色，数值仍由守密人/DM 口头掌握
const MONSTER_SETS = MonsterLibrary;


function monsterFor(t){return [...MONSTER_SETS.coc,...MONSTER_SETS.dnd].find(m=>m.id===t.templateId)}
function dossier(m){
 if(!m.stats)return m.dex!=null?'<p>敏捷 '+m.dex+'</p>':'';
 return '<p>'+m.stats.map((v,i)=>['力量','体质','体型','敏捷','智力','意志'][i]+' '+(v??'—')).join('　')+'</p><p>移动 '+m.mov+'　体格 '+m.build+'　魔法 '+(m.mp??'—')+'　闪避 '+(m.dodge==null?'—':m.dodge+'%')+'　每轮攻击 '+m.actions+(m.san?'　理智 '+m.san:'')+'</p>';
}
function monsterRuling(t,m){
 const cb=state.map.combat;
 const types={scale:['physical','可抵消的常规伤害'],half:['projectile','投射'],minimum:['piercing','穿刺'],immune:['physical','物理武器']}[m.defense];
 const list=types?[types]:m.id==='dnd-skeleton'?[['blunt','钝击'],['poison','毒素']]:['dnd-ghoul','dnd-wight','dnd-zombie'].includes(m.id)?[['poison','毒素']]:[];
 const canRegen=m.id==='dnd-troll'&&cb?.on&&cb.cur===t.id;
 openModal('主持裁定 · '+m.name,monsterProfile(m,-1)+dossier(m)+'<p>'+esc(m.traits)+'</p><p>选择本次命中类型。未列出的特殊效果请按模组裁定。</p><label>类型 <select id="hitKind">'+[...list,['other','其他 / 已结算']].map(([id,label])=>'<option value="'+id+'">'+label+'</option>').join('')+'</select></label> <label>原始伤害 <input id="hitAmt" type="number" min="0" max="9999" value="1"></label>'+(m.defense==='minimum'?'<label>骰式最低值 <input id="hitMin" type="number" min="0" value="1"></label>':'')+'<p id="hitEstimate"></p>'+(canRegen?'<p>仅在回合开始且未受强酸或火焰抑制时确认再生。</p>':''),'<button class="btn" data-close>关闭</button>'+(canRegen?'<button id="regen" class="btn">确认再生</button>':'')+'<button class="btn" id="applyHit">结算伤害</button>');
 const value=()=>RulesEngine.resolveHit(m,$('#hitAmt').valueAsNumber,$('#hitKind').value,$('#hitMin')?.valueAsNumber);
 function update(){try{$('#hitEstimate').textContent='实际伤害 '+value()+' · 生命 '+t.hp+' → '+Math.max(0,t.hp-value())}catch(e){$('#hitEstimate').textContent=e.message}}
 $('#modalBody').querySelectorAll('input,select').forEach(el=>el.oninput=update);update();
 function commit(delta){
  if(!state.isGM||!state.map.tokens.includes(t))return toast('场景已更新，请重新选择棋子');
  markMap('怪物能力结算');setTokenHp(t,t.hp+delta);save();renderMap(true);closeModal();toast('已结算 '+m.name);
 }
 $('#applyHit').onclick=()=>{try{commit(-value())}catch(e){toast(e.message)}};
 if(canRegen)$('#regen').onclick=()=>{
   const key=t.id+'|'+cb.round;
   if(state.regenRound===key)return toast('本回合已经再生');
   state.regenRound=key;commit(10);
 };
}
function monsterProfile(m,i){
 const v=window.Bestiary[m.id];
 const movement=m.speed?Object.entries(m.speed).map(([kind,value])=>({walk:'步行',fly:'飞行',swim:'游泳',climb:'攀爬',burrow:'掘穴'}[kind]||kind)+' '+String(value).replace(' ft.',' 尺')).join(' / '):v.speed?'移动 '+v.speed+' 尺'+(m.id==='dnd-giant-spider'?' / 攀爬 30 尺':''):'';
 return `<div class="specimen"><img class="${v.artHi?'plate':''}" src="${v.artHi||v.art}" alt="${esc(m.name)}"><div><small>${esc(v.kind)} · ${esc(v.habitat)}${movement?' · '+esc(movement):''}</small><p>踪迹　${esc(v.sign)}<br>习性　${esc(v.habit)}</p>${i>=0?'<button class="btn" data-deploy="'+i+'">放置棋子</button>':''}</div></div>`;
}
function monsterSpecialActions(m,i){
 const abilities={str:'力量',dex:'敏捷',con:'体质',int:'智力',wis:'感知',cha:'魅力'};
 return (m.specialActions||[]).map((a,j)=>`<div class="monster-save-action"><strong>${esc(a.name)}</strong>${a.recharge?' · 充能 '+esc(a.recharge):''}<p>${esc(a.area)} · DC ${a.save.dc} ${esc(abilities[a.save.ability])}豁免${a.damage?' · '+esc(a.damage):''}</p><p class="muted-sm">${esc(a.note)}由目标进行豁免，主持人确认范围与结算。${a.damage?` <button class="btn" data-monster-save-damage="${i}:${j}">掷伤害</button>`:''}</p></div>`).join('');
}
function openMonsterBook(){
 if(!state.isGM)return toast('怪物能力由主持人查看');
 const list=MONSTER_SETS[state.system==='dnd'?'dnd':'coc'];
 openModal('怪物图录 · '+(state.system==='dnd'?'D&D 5e':'COC 七版'),`<p class="muted-sm">地点、踪迹与习性为暮港原创遭遇建议，实际出场以剧本为准。规则来源逐条标注。</p><label>查找怪物<input id="monsterSearch" placeholder="名称、地点、习性或能力"></label><label>攻击目标AC（DND）<input id="monsterTargetAC" type="number" min="1" max="40" value="10"></label><p class="muted-sm">攻击和伤害分开投掷；暴击时伤害骰翻倍。特殊能力、抗性、法术与COC对抗由主持人按来源执行。</p><div id="monsterBookRows">${list.map((m,i)=>`<section data-monster-entry="${esc(m.name+' '+m.traits+' '+Object.values(window.Bestiary[m.id]).join(' '))}" style="padding:12px 0;border-bottom:1px solid var(--line)"><h3>${esc(m.name)} · HP ${m.hp}${m.ac?' · AC '+m.ac:''}</h3>${monsterProfile(m,i)}${dossier(m)}<p class="muted-sm">${m.official?'已核对官方条目':'自定义预设'} · ${esc(m.source)}</p><p>${esc(m.traits)}</p>${m.attacks.map((attack,j)=>`<p>${esc(attack.name)} · ${attack.bonus!=null?'攻击+'+attack.bonus:'技能'+attack.skill+'%'} · ${esc(attack.damage)} <button class="btn" data-monster-attack="${i}:${j}">攻击检定</button> <button class="btn" data-monster-damage="${i}:${j}">伤害</button>${state.system==='dnd'?` <button class="btn" data-monster-critical="${i}:${j}">暴击伤害</button>`:''}</p>`).join('')}${monsterSpecialActions(m,i)}</section>`).join('')}</div>`,'<button class="btn" data-close>关闭</button>');
 document.getElementById('monsterSearch').oninput=e=>document.querySelectorAll('[data-monster-entry]').forEach(row=>row.hidden=!row.dataset.monsterEntry.includes(e.target.value.trim()));
 if(state.system==='coc'){document.getElementById('monsterTargetAC').closest('label').hidden=true;window.setupCodex(list);}
 document.getElementById('monsterBookRows').onclick=e=>{
 const specialButton=e.target.closest('[data-monster-save-damage]');
 if(specialButton){const [i,j]=specialButton.dataset.monsterSaveDamage.split(':').map(Number),m=list[i],action=m.specialActions[j];rollExpression(action.damage,document.getElementById('secretRoll').checked,m.name+' · '+action.name+'（按目标豁免结算）');return;}
 const deploy=e.target.closest('[data-deploy]');
 if(deploy){const m=list[Number(deploy.dataset.deploy)];npcDraft={name:m.name,glyph:m.glyph,color:m.color,hp:m.hp,templateId:m.id};closeModal();setToolTo('npc');toast('点击可通行格放置'+m.name);return;}
 const button=e.target.closest('[data-monster-attack],[data-monster-damage],[data-monster-critical]');if(!button)return;const key=button.dataset.monsterAttack||button.dataset.monsterDamage||button.dataset.monsterCritical;const [i,j]=key.split(':').map(Number),m=list[i],attack=m.attacks[j];const secret=document.getElementById('secretRoll').checked;
 if(button.dataset.monsterAttack){let data,type;if(state.system==='dnd'){const dc=Number(document.getElementById('monsterTargetAC').value);if(!Number.isInteger(dc)||dc<1||dc>40)return toast('请填写有效目标AC');data={dnd:dndCheck(attack.bonus,{dc,attack:true}),skill:m.name+' · '+attack.name};type='rolldnd';}else{data={coc:cocCheck(attack.skill),skill:m.name+' · '+attack.name};type='rollcc';}pushMessage({type,author:currentAuthor(),self:true,role:'gm',secret,data});showDiceResult(data,secret);addLog('MONSTER',m.name+' · '+attack.name+'攻击检定','gm');save();toast('攻击已投出；命中与特殊效果由主持人确认');}
 else{const expr=button.dataset.monsterCritical?RulesEngine.criticalDamage(attack.damage):attack.damage;rollExpression(expr,secret,m.name+' · '+attack.name+(button.dataset.monsterCritical?'暴击伤害':'伤害'));}
 };
}

function openMonsterPicker(){
  if(!state.isGM){ toast('只有守密人 (GM) 能放怪物'); return; }
  const list = MONSTER_SETS[state.system === 'dnd' ? 'dnd' : 'coc'];
  const body = `<div class="form-grid">
      <div class="section-label">选择要放置的怪物 · ${list.length} 种</div>
      <label class="full">查找怪物<input id="npcSearch" placeholder="名称、能力或出没地点"></label>
      <div class="full npc-picker">${list.map((m,i)=>
        `<button type="button" class="npc-chip" data-i="${i}" data-search="${esc(m.name+' '+m.traits+' '+window.Bestiary[m.id].habitat)}">
           <img width="44" height="48" src="${window.Bestiary[m.id].artHi||window.Bestiary[m.id].art}" alt=""><span>${esc(m.name)} · HP ${m.hp}${m.ac?' · AC '+m.ac:''}</span>
         </button>`).join('')}</div>
      <button class="btn full" id="btnMonsterBook">怪物图录与规则来源</button>
      <label class="full">或自己起名<input id="f_npcName" maxlength="10" placeholder="如 科尔比特 / 无面者"></label>
      <p class="full muted san-note">选好后点地图就能放，可以连着放多只；怪物棋子使用模板HP，不绑定调查员角色卡；技能与能力请查怪物库。右键或「擦除」都能删掉。</p>
    </div>`;
  openModal('放置怪物', body, '<button class="btn" data-close>取消</button>');
  $$('.npc-chip').forEach(b=>{
    b.onclick = ()=>{
      const m = list[+b.dataset.i];
      npcDraft = { name:m.name, glyph:m.glyph, color:m.color, hp:m.hp, templateId:m.id };
      setToolTo('npc'); closeModal(); toast(`点地图放「${m.name}」，可连续放`);
    };
  });
  document.getElementById('npcSearch').oninput=e=>document.querySelectorAll('.npc-chip').forEach(b=>b.hidden=!b.dataset.search.includes(e.target.value.trim()));
  document.getElementById('btnMonsterBook').onclick=openMonsterBook;
  document.getElementById('f_npcName').onkeydown = e=>{
    if(e.key !== 'Enter') return;
    const v = e.target.value.trim();
    if(!v){ toast('先写个名字'); return; }
    npcDraft = { name:v, glyph:v.slice(0,1), color:'#8c2f26', hp:10 };
    setToolTo('npc'); closeModal(); toast(`点地图放「${v}」`);
  };
}

// 工具栏的高亮与 currentTool 要一起变，弹窗选完怪物后也走这里
function setToolTo(name){
  const btn = document.querySelector(`.map-tools .tool[data-tool="${name}"]`);
  if(btn){
    document.querySelectorAll('.map-tools .tool').forEach(x=>x.classList.remove('active'));
    btn.classList.add('active');
  }
  currentTool = name;
}

function genTokenId(){
  return 't_' + now().toString(36) + '_' + Math.random().toString(36).slice(2,7);
}
function tokensAt(x, y){ return state.map.tokens.filter(t => t.x===x && t.y===y); }
function removeToken(id){
  markMap('删除棋子');
  const t = state.map.tokens.find(t => t.id === id);
  if(!t) return;
  state.map.tokens = state.map.tokens.filter(x => x.id !== id);
  state.map.rm[id] = now();            // 墓碑：让别人那边的同名棋子也一起消失
  state.map.at = now();
  const cb = state.map.combat;
  if(cb && cb.cur === id){ cb.cur = ''; cb.at = now(); }
}
function placeTokenAt(x, y){
  markMap('放置棋子');
  const c = state.chars.find(ch => ch.id === state.activeCharId);
  const cid = c ? c.id : '';
  // 同一角色已经有棋子时直接挪过去，避免一人堆出一串重复棋子
  const own = cid ? state.map.tokens.find(t => t.cid === cid) : null;
  if(own){
    own.x = x; own.y = y; own.t = now(); state.map.at = now();
    if(state.map.fog && state.map.fog.on) revealAround(x, y, 1);
    return own;
  }
  const t = {
    id: genTokenId(), x, y, kind:'pc',
    label: c ? c.name.slice(0,1) : '⬤',
    color: c ? (c.color || '#7a4a8a') : '#7a4a8a',
    cid, size:c?.size||'medium', hp: c ? (parseInt(c.hp)||0) : null, hpMax: c ? (parseInt(c.hpMax)||0) : null,
    init: null, t: now()
  };
  state.map.tokens.push(t);
  state.map.at = now();
  if(state.map.fog && state.map.fog.on) revealAround(x, y, 1);
  return t;
}

// 怪物 / NPC：每次点击都新建一个，同一类怪可以放好几只
function placeNpcAt(x, y){
  const geometry=sceneMeta();
  if(geometry && !geometry.walkable.includes(x+','+y)){toast('此处不是可用地图区域');return null;}
  if(tokensAt(x,y).length){toast('此格已有棋子');return null;}
  markMap('放置怪物');
  const d = npcDraft || { name:'怪物', glyph:'？', color:'#8c2f26', hp:10 };
  const hp = Math.max(1, parseInt(d.hp)||10);
  const t = {
    id: genTokenId(), x, y, kind:'npc',
    name: d.name, label: d.glyph, color: d.color, cid:'',
    hp, hpMax: hp, templateId:d.templateId || '', init: null, t: now()
  };
  if(state.system==='dnd'&&window.DndCombat&&DndCombat.model(t)){try{DndCombat.walkRoute({...state,map:{...state.map,tokens:[...state.map.tokens,t]}},t,t,state.dndCombat||DndCombat.base(),sceneMeta());}catch(error){toast(error.message);return null;}}
  state.map.tokens.push(t);
  state.map.at = now();
  return t;
}

// 把某个角色的棋子挪到指定格；还没有棋子就造一个
function moveCharToken(cid, x, y){
  markMap('棋子移动');
  let t = state.map.tokens.find(t => t.cid === cid);
  if(t){ t.x = x; t.y = y; t.t = now(); }
  else{
    const c = state.chars.find(ch => ch.id === cid);
    t = { id:genTokenId(), x, y, kind:'pc', label:(c&&c.name?c.name.slice(0,1):'⬤'),
          color:(c&&c.color)||'#7a4a8a', cid,
          hp: c?(parseInt(c.hp)||0):null, hpMax: c?(parseInt(c.hpMax)||0):null,
          init:null, t:now() };
    state.map.tokens.push(t);
  }
  state.map.at = now();
  if(state.map.fog && state.map.fog.on) revealAround(x, y, 1);
  return t;
}

// "C4" / "C 4" / "C,4" / "3,4" → {x,y}；列用字母，行从 1 开始
function parseCellRef(raw){
  const s = String(raw||'').trim().replace(/[，\s]+/g, ',');
  const size = state.map.size;
  let m = s.match(/^([A-Za-z]{1,2}),?(\d{1,3})$/);      // 字母列：C4 / C 4 / C,4
  if(m){
    let col = 0;
    for(const ch of m[1].toUpperCase()) col = col * 26 + (ch.charCodeAt(0) - 64);
    const x = col - 1, y = parseInt(m[2]) - 1;
    return (x>=0 && x<size && y>=0 && y<size) ? { x, y } : null;
  }
  m = s.match(/^(\d{1,3}),(\d{1,3})$/);                 // 数字坐标：3,4（1,1 是左上角）
  if(m){
    const x = parseInt(m[1]) - 1, y = parseInt(m[2]) - 1;
    return (x>=0 && x<size && y>=0 && y<size) ? { x, y } : null;
  }
  return null;
}

function showMapPing(ping){
  if(ping.x<0 || ping.y<0 || ping.x>=state.map.size || ping.y>=state.map.size)return;
  const grid=document.getElementById('mapGrid'),marker=document.createElement('div');marker.className='map-ping';
  marker.style.left=((ping.x+.5)/state.map.size*100)+'%';marker.style.top=((ping.y+.5)/state.map.size*100)+'%';
  const label=document.createElement('span');label.textContent=ping.nick || '指示';marker.appendChild(label);grid.appendChild(marker);setTimeout(()=>marker.remove(),4000);
}
function locateMyToken(){
  const token=state.map.tokens.find(t=>t.cid===state.activeCharId);
  if(!token)return toast('先在地图上放置自己的棋子');
  scrollTokenIntoView(token.id);showMapPing({x:token.x,y:token.y,nick:tokenName(token)});
}
function switchLocalScene(target){
 try{if(state.map.combat?.on)throw Error('战斗中不能切换地图');const maps=window.EXTRA_MAPS||[],source=maps.find(m=>m.src===state.map.bg?.src),meta=maps.find(m=>m.id===target);if(!meta||!TownAtlas.neighbors(source?.id).some(n=>n.id===target))throw Error('目的地没有与当前地图相连的出入口');state.sceneSnapshots||={};state.sceneSnapshots[source.id]=JSON.parse(JSON.stringify(state.map));const party=state.map.tokens.filter(t=>t.kind==='pc');const restored=state.sceneSnapshots[target]?JSON.parse(JSON.stringify(state.sceneSnapshots[target])):{size:meta.grid,tokens:[],cells:{},rm:{},bg:{src:meta.src,fit:'contain',dim:.06},fog:{on:state.map.fog?.on||false,cells:{}},combat:{on:false,round:1,acted:[]}};restored.tokens=restored.tokens.filter(t=>t.kind==='npc');const gate=meta.portals?.find(p=>p.target===source.id)||meta.entry,occupied=new Set(restored.tokens.map(t=>t.x+','+t.y));const tiles=meta.walkable.map(k=>k.split(',').map(Number)).sort((a,b)=>Math.abs(a[0]-gate.x)+Math.abs(a[1]-gate.y)-Math.abs(b[0]-gate.x)-Math.abs(b[1]-gate.y));for(const t of party){const tile=tiles.find(p=>!occupied.has(p.join(',')));if(!tile)throw Error('入口没有空闲格');occupied.add(tile.join(','));restored.tokens.push({...t,x:tile[0],y:tile[1],t:now()});}restored.size=meta.grid;restored.at=now();restored.fog=RulesEngine.exploration(restored.fog,restored.tokens,meta.grid,meta);state.map=restored;state.sceneName=meta.name;resetMapHistory();save();renderAll();toast('已通过出入口进入'+meta.name);}catch(err){toast(err.message);}
}
function openLocalSceneTravel(){const maps=window.EXTRA_MAPS||[],meta=maps.find(m=>m.src===state.map.bg?.src);if(!meta)return toast('请先选择小镇地图');openModal('地点与出入口',`<p>${esc(meta.name)} · 每格${meta.metersPerCell||1}米</p><p>点击地图金色入口，或把棋子移到入口即可切换；探索和敌人保留。</p>${TownAtlas.neighbors(meta.id).map(n=>`<button class="btn" data-local-travel="${n.id}">${esc(maps.find(m=>m.id===n.id)?.name||n.id)}</button>`).join('')}`,'<button class="btn" data-close>关闭</button>');document.querySelectorAll('[data-local-travel]').forEach(b=>b.onclick=()=>{closeModal();switchLocalScene(b.dataset.localTravel);});}
function useMapPortal(target){return runAction('gate:'+target,'正在切换地点',()=>submitPortal(target));}
async function submitPortal(target){if(!window.EW_NET?.enabled)return switchLocalScene(target);const geometry=(window.EXTRA_MAPS||[]).find(m=>m.src===state.map.bg?.src),portal=geometry?.portals?.find(p=>p.target===target);const token=state.map.tokens.find(t=>t.kind==='pc'&&t.x===portal?.x&&t.y===portal?.y&&canControlChar(state.chars.find(c=>c.id===t.cid)));try{const response=await fetch('api/scenes',{method:'POST',headers:roomHeaders(),body:JSON.stringify({action:'portal',target,tokenId:token?.id})});const out=await response.json();if(!response.ok)throw Error(out.error);resetMapHistory();applyRemoteState(out.state);toast('已通过出入口进入'+out.destination);}catch(e){toast(e.message);}}
let ignoreDragClick=false;
function mapClick(e){
 if(isNarrative())return;
  if(ignoreDragClick||e.detail>1)return;
  const door=e.target.closest('[data-door]');if(door)return quickDoor(door.dataset.door);
  if(e.target.closest('[data-resident]'))return state.isGM?talk():chooseDesk('npc','');
  const portal=e.target.closest('[data-portal]');if(portal){goGate(portal.dataset.portal);return;}
  const tok = e.target.closest('.token');
  const cell = e.target.closest('.cell');
  const x = cell ? +cell.dataset.x : (tok ? +tok.dataset.x : -1);
  const y = cell ? +cell.dataset.y : (tok ? +tok.dataset.y : -1);
  if(x < 0) return;
  if(!tok&&state.system==='dnd'&&window.DndTerrainUI?.click(x,y))return;
  if(state.system==='dnd'&&state.isGM&&window.DndMonsterUI&&currentTool==='move'){if(tok&&window.DndMonsterUI.targetAt(tok.dataset.token))return;if(tok&&tok.dataset.kind==='npc'){window.DndMonsterUI.select(tok.dataset.token);return;}if(!tok&&window.DndMonsterUI.aimAt({x,y}))return;}
  if(currentTool==='move'&&tok&&!state.isGM)return chooseDesk('token',tok.dataset.token);
  if(currentTool==='move'&&!tok){
    const m=sceneMeta(),o=m?.objects?.find(p=>p.x===x&&p.y===y);
    if(o&&(state.isGM||!state.map.fog?.on||state.map.fog.cells[x+','+y]))return inspectObject(m,o);
    if(m&&!state.isGM&&(!state.map.fog?.on||state.map.fog.cells[x+','+y])&&sceneLamps(m).some(p=>p.x===x&&p.y===y))return chooseDesk('lamp',x+','+y);
    if(m&&!state.isGM){deskTarget=null;return walkDesk({x,y});}
  }
  if(currentTool==='ping'){
    if(window.EW_NET && window.EW_NET.enabled){if(window.EW_NET.pingMap)window.EW_NET.pingMap(x,y);}else showMapPing({x,y,nick:currentAuthor()});
    return;
  }

  // 棋子优先：擦除工具点棋子 = 删掉这个棋子（以前棋子压住格子，擦除根本删不到）
  if(currentTool==='erase'&&state.map.combat?.on&&!state.isGM)return toast('战斗中不能移除棋子');
  if(tok && currentTool === 'erase'){
    removeToken(tok.dataset.token);
    save(); renderMap(); return;
  }
  if(currentTool === 'move') return;

  if(currentTool === 'mark'){
    setMapCell(x, y, !mapCellMarked(x, y));
    save(); renderMap(); return;
  }
  if(currentTool === 'erase'){
    const ts = tokensAt(x, y);
    if(ts.length){
      ts.forEach(t => removeToken(t.id));
    } else if(mapCellMarked(x, y)){
      setMapCell(x, y, false);
    }
    save(); renderMap(); return;
  }
  if(currentTool === 'token'){
    if(!turnOK(state.map.tokens.find(t=>t.cid===state.activeCharId)?.id))return;
    if(!freeSquare(x,y,state.map.tokens.find(t=>t.cid===state.activeCharId)?.id))return toast('此格不可通行或已占用');
    afterStep(placeTokenAt(x, y));
    save(); renderMap(); return;
  }
  if(currentTool === 'npc'){
    if(!npcDraft){ openMonsterPicker(); return; }
    placeNpcAt(x, y);
    save(); renderMap(); return;
  }
  if(currentTool === 'reveal'){
    if(!state.map.fog || !state.map.fog.on){ toast('先点「🌫 迷雾」把雾打开'); return; }
    markMap('揭示迷雾');
    if(revealAround(x, y, e.shiftKey ? 2 : 1, true)){ save(); renderMap(); }
  }
}

function tokenDown(e){
 if(isNarrative())return;
  if(pendingAction)return;
  if(currentTool !== 'move') return;
  if(e.button !== undefined && e.button !== 0) return;   // 只有左键能拖
  const tok = e.target.closest('.token');
  if(!tok) return;
  if(state.system==='dnd'&&state.isGM&&window.DndMonsterUI?.targetsToken(tok.dataset.token))return;
  if(!state.isGM&&tok.dataset.cid!==activeChar()?.id)return;
  if(!turnOK(tok.dataset.token))return;
  dragTokenId = tok.dataset.token;
  pendingDragSnap = cloneMap();
  const src = state.map.tokens.find(t => t.id === dragTokenId);
  if(!state.isGM&&(src?.kind!=='pc'||!canControlChar(state.chars.find(c=>c.id===src.cid)))){dragTokenId=null;return;}
  dragFrom = src ? { x: src.x, y: src.y } : null;
  dragMoved = false;
  try{ tok.setPointerCapture?.(e.pointerId); }catch(err){}
  e.preventDefault();
}
function mapMove(e){
  const grid = document.getElementById('mapGrid');
  if(!grid) return;
  const rect = grid.getBoundingClientRect();
  const cx = Math.floor((e.clientX - rect.left) / (rect.width / state.map.size));
  const cy = Math.floor((e.clientY - rect.top) / (rect.height / state.map.size));
  if(!dragTokenId){ updateMapHint(cx, cy); return; }
  const t = state.map.tokens.find(t => t.id === dragTokenId);
  if(t && cx>=0 && cy>=0 && cx<state.map.size && cy<state.map.size && (t.x!==cx || t.y!==cy)){
    t.x = cx; t.y = cy; dragMoved = true;
    moveTokenEl(t.id, cx, cy);
    // 切比雪夫距离：DND 斜走也算 1 格，COC 里就是斜向也算一格
    const meta=sceneMeta();let route;try{route=state.system==='dnd'&&t.kind==='npc'&&window.DndCombat?DndCombat.walkRoute(state,{...t,...dragFrom},{x:cx,y:cy},state.dndCombat||DndCombat.base(),meta):RulesEngine.route(meta,dragFrom,{x:cx,y:cy},state.map.tokens.filter(v=>v.id!==t.id));}catch(error){route=null;}
    grid.querySelectorAll('.route-step').forEach(el=>el.classList.remove('route-step'));
    grid.classList.toggle('invalid-drop',!!meta&&!route);
    if(meta&&!route){updateMapHint(cx,cy,'无法通行');return;}
    if(route)for(const p of route){
      if(!state.isGM&&state.map.fog?.on&&!state.map.fog.cells[p.x+','+p.y])continue;
      grid.querySelector('.cell[data-x="'+p.x+'"][data-y="'+p.y+'"]')?.classList.add('route-step');
    }
    const dist=route?route.length-1:Math.max(Math.abs(cx-dragFrom.x),Math.abs(cy-dragFrom.y));
    updateMapHint(cx, cy, dist ? state.system==='dnd'&&route?.cost!=null?`沿路 ${dist} 格 · 消耗 ${route.cost} 尺移动`:`沿路 ${dist} 格${meta?.metersPerCell?' · '+(dist*meta.metersPerCell)+' 米':''}` : '');
  }
}
function mapUp(e){
  $('#mapGrid').classList.remove('invalid-drop');
  document.querySelectorAll('.route-step').forEach(el=>el.classList.remove('route-step'));
  if(!dragTokenId) return;
  const t = state.map.tokens.find(x => x.id === dragTokenId);
  if(t&&dragFrom&&(e?.type==='pointercancel'||!(state.system==='dnd'&&state.isGM&&t.kind==='npc'&&window.DndMonsterUI)&&(!freeSquare(t.x,t.y,t.id)||sceneMeta()&&!RulesEngine.route(sceneMeta(),dragFrom,t,state.map.tokens.filter(v=>v.id!==t.id))))){Object.assign(t,dragFrom);dragMoved=false;renderMap(true);toast('此格不可通行或已占用');}
  const moved = !!t && dragMoved && (dragFrom.x!==t.x||dragFrom.y!==t.y);
  if(moved&&state.system==='dnd'&&state.isGM&&t.kind==='npc'&&window.DndMonsterUI){const end={x:t.x,y:t.y},from={...dragFrom};dragTokenId=null;dragFrom=null;dragMoved=false;pendingDragSnap=null;ignoreDragClick=true;setTimeout(()=>ignoreDragClick=false,0);window.DndMonsterUI.move(t.id,end.x,end.y,from);return;}
  if(moved){
    ignoreDragClick=true;setTimeout(()=>ignoreDragClick=false,0);
    t.t = now(); state.map.at = now();
    // 拖着走也算探索：落点周围揭开（怪物棋子不揭，不然等于暴露它）
    if(t.kind !== 'npc' && state.map.fog && state.map.fog.on) revealAround(t.x, t.y, 1);
  }
  dragTokenId = null;
  dragFrom = null;
  dragMoved = false;
  if(moved){
    pushMapSnapshot(pendingDragSnap, '棋子拖动');afterStep(t);renderField();   // 拖动前的快照，只有真挪了才进撤销栈
    save();                         // 只是点一下棋子不写盘、不广播
  }
  pendingDragSnap = null;
  updateMapHint();
}

/* ===== 地图底图 ===== */
const BUILTIN_MAPS = [
  { src:'assets/maps/corbitt-ground.svg',   name:'科尔比特宅 · 一层冷光平面图', tag:'COC', grid:20, dim:0.06 },
  { src:'assets/maps/corbitt-upper.svg',    name:'科尔比特宅 · 二层冷光平面图', tag:'COC', grid:20, dim:0.06 },
  { src:'assets/maps/corbitt-basement.svg', name:'科尔比特宅 · 地下室冷光平面图', tag:'COC', grid:20, dim:0.06 },
  { src:'assets/maps/dnd-dungeon.svg',      name:'地牢石室 · 冷光平面图',   tag:'DND', grid:20, dim:0.06 },
  { src:'assets/maps/corbitt-house-book.jpg', name:'科尔比特宅 · 规则书原图', tag:'规则书', dim:0.12 },
  { src:'assets/maps/dnd-dungeon.jpg',      name:'地牢石室 · 俯视图', tag:'DND', dim:0.2 },
  { src:'assets/maps/coc-street.jpg',       name:'雾镇街区',        tag:'COC', dim:0.18 },
  ...(window.EXTRA_MAPS || [])
];

function setMapBg(patch){
  if(!state.isGM){ toast('只有守密人 (GM) 能换底图'); return; }
  markMap('换底图');
  state.map.bg = Object.assign({ src:'', fit:'cover', dim:0 }, state.map.bg || {}, patch || {});
  state.map.at = now();
  save();
  renderMapBg(document.getElementById('mapGrid'));
}

function openMapBgModal(){
  const bg = state.map.bg || { src:'', fit:'cover', dim:0 };
  const cur = bg.src;
  const presets = BUILTIN_MAPS.map(m => `
    <button class="bg-preset${cur===m.src?' active':''}" data-bg="${m.src}" data-map-name="${esc(m.name)}" data-map-category="${esc(m.category || '原有')}" data-map-tag="${esc(m.tag)}">
      <img src="${m.src}" alt="${esc(m.name)}" loading="lazy">
      <span><b>${esc(m.name)}</b><em>${esc(m.tag)}</em></span>
    </button>`).join('');
  const body = `
    <div class="bg-section">
      <div class="section-label">内置地图 · ${BUILTIN_MAPS.length} 张</div>
      <div class="bg-library-filter"><input id="mapSearch" placeholder="搜索地图，如：图书馆、住宅、地牢" aria-label="搜索地图"><select id="mapCategory" aria-label="地图分类"><option value="">全部场景</option>${['住宅','调查','公共','地下','冒险','原有'].map(c=>`<option value="${c}">${c}</option>`).join('')}</select></div>
      <p class="muted-sm" id="mapMatchCount" role="status">显示全部地图</p>
      <div class="bg-presets">${presets}</div>
      <p class="muted-sm">新增 ${ (window.EXTRA_MAPS || []).length } 张原创通用场景，供自编剧情使用。内置地图采用暗青色俯视平面图：冷光墙线、房间标签、门扇开启弧与半透明家具。棋子和迷雾独立叠加，淡化滑块可调整底图亮度。规则书原图只供自己跑团用，别二次分发。</p>
    </div>
    <div class="bg-section">
      <div class="section-label">Gemini · 互动机关</div>
      <label class="field">当前地图的谜题主题<textarea id="aiMapPrompt" maxlength="2000" rows="3" placeholder="如：失踪魔术师留下的四件道具。完成后开启双向暗道。重新生成会替换本图上次生成的机关。"></textarea></label>
      <button class="btn btn-primary" id="aiMapGenerate" disabled>生成四步机关与暗道</button>
      <p class="muted-sm" id="aiMapStatus" role="status">正在检查 Gemini 绘图服务…</p>
    </div><div class="bg-section">
      <div class="section-label">上传自己的地图</div>
      <label class="bg-upload">
        <input type="file" id="bgFile" accept="image/png,image/jpeg,image/webp">
        <span>选择图片…</span>
      </label>
      <p class="muted-sm">JPG / PNG / WebP，会自动压到 1600px 以内。联机时同一房间共用这张底图（保存在服务器上）。</p>
      <p class="muted-sm">想用规则书里的图？把第 23 页的 Corbitt House 平面图截下来上传即可。</p>
    </div>
    <div class="bg-section">
      <div class="section-label">显示方式</div>
      <div class="bg-opt-row">
        <span>铺法</span>
        <select id="bgFit">
          <option value="cover"${bg.fit!=='contain'?' selected':''}>铺满（可能裁边）</option>
          <option value="contain"${bg.fit==='contain'?' selected':''}>完整显示（留黑边）</option>
        </select>
      </div>
      <div class="bg-opt-row">
        <span>淡化</span>
        <input type="range" id="bgDim" min="0" max="80" value="${Math.round((bg.dim||0)*100)}">
        <b id="bgDimVal">${Math.round((bg.dim||0)*100)}%</b>
      </div>
      <p class="muted-sm">棋盘如果铺在图上，把「网格」调成和图上格子数一致，棋子就能对上格。</p>
    </div>
    <details class="bg-sources">
      <summary>去哪找更多地图</summary>
      <div class="bg-sources-body">
        <p><b>官方</b>　<a href="https://www.chaosium.com/" target="_blank" rel="noopener noreferrer">Chaosium 官网</a>放出过阿卡姆、印斯茅斯等免费守秘人地图；买模组 PDF 通常也附关键场景图。你手上这本快速启动的第 23 页就有《Corbitt House》三层平面图（上面已裁好一张）。</p>
        <p><b>社区</b>　<a href="https://www.drivethrurpg.com/" target="_blank" rel="noopener noreferrer">Miskatonic Repository（DriveThruRPG）</a>、<a href="https://www.roll20.net/" target="_blank" rel="noopener noreferrer">Roll20</a> / <a href="https://foundryvtt.com/" target="_blank" rel="noopener noreferrer">Foundry VTT</a> 官方商城、<a href="https://cthulhumaps.com/" target="_blank" rel="noopener noreferrer">Cthulhumaps.com</a>、Lovemaps 的地图包、Patreon 上的订阅制作者。</p>
        <p><b>自制</b>　<a href="https://www.dungeondraft.net/" target="_blank" rel="noopener noreferrer">Dungeondraft</a>、<a href="https://dungeonalchemist.com/" target="_blank" rel="noopener noreferrer">Dungeon Alchemist</a> 画室内与地牢；CoCofolia 的翻页探索地图制作器适合洋馆、学校；易制地图、Mapbox + Canva 做城市图；实在不行 Excel 画格子也能用。</p>
        <p class="muted-sm">下载的图直接点上面「选择图片…」上传。自带的两张俯视图是 AI 生成的（非商业自用），三张线稿是按规则书布局自己画的，都可以随意用；规则书原图请只作私人跑团用途。</p>
      </div>
    </details>`;
  openModal('地图底图', body,
    `<button class="btn" data-close>关闭</button>
     <button class="btn btn-ghost" id="btnBgClear">移除底图</button>`);

  const modal = document.getElementById('modalBody');
  function filterMapLibrary(){
    const query=document.getElementById('mapSearch').value.trim().toLowerCase(),category=document.getElementById('mapCategory').value;let count=0;
    modal.querySelectorAll('.bg-preset').forEach(btn=>{const visible=(!category || btn.dataset.mapCategory===category) && (!query || (btn.dataset.mapName+' '+btn.dataset.mapTag+' '+btn.dataset.mapCategory).toLowerCase().includes(query));btn.hidden=!visible;if(visible)count++;});
    document.getElementById('mapMatchCount').textContent=count?'找到 '+count+' 张地图':'没有匹配地图，试试其他关键词或分类';
  }
  document.getElementById('mapSearch').oninput=filterMapLibrary;
  document.getElementById('mapCategory').onchange=filterMapLibrary;
  modal.querySelectorAll('.bg-preset').forEach(btn => {
    btn.onclick = () => {
      const meta = BUILTIN_MAPS.find(m => m.src === btn.dataset.bg) || {};
      // 空棋盘时顺手把网格调成这张图的设计尺寸
      if(meta.grid && state.map.size !== meta.grid && !Object.keys(state.map.cells).length && !state.map.tokens.length){
        state.map.size = meta.grid;
      }
      // 扫描页偏亮，默认压暗一点，网格和棋子才看得清
      setMapBg(meta.dim != null ? { src: btn.dataset.bg, dim: meta.dim, fit:meta.category?'contain':(state.map.bg?.fit || 'cover') } : { src: btn.dataset.bg });
      modal.querySelectorAll('.bg-preset').forEach(x => x.classList.toggle('active', x === btn));
      toast('已切换到「' + (meta.name || '底图') + '」');
    };
  });
  const aiBtn = document.getElementById('aiMapGenerate');
  const aiStatus = document.getElementById('aiMapStatus');
  fetch('api/map-generate').then(r=>r.json()).then(out=>{ aiStatus.textContent=out.message; aiBtn.disabled=!out.available; }).catch(()=>{aiStatus.textContent='无法连接绘图服务，请使用启动游戏脚本打开项目。';});
  aiBtn.onclick = async () => {
    if(!state.isGM) return toast('只有 GM 能绘制地图');
    const prompt=document.getElementById('aiMapPrompt').value.trim();
    if(!prompt) return toast('先填写场景布局');
    aiBtn.disabled=true; aiStatus.textContent='正在生成并校验机关…';
    try {
      const r=await fetch('api/map-generate',{method:'POST',headers:roomHeaders(),body:JSON.stringify({prompt,src:state.map.bg.src})});
      const out=await r.json(); if(!r.ok) throw new Error(out.error || '生成失败');
      const base=window.EXTRA_MAPS.find(m=>m.src===out.src);
      (state.mechanisms||={})[base.id]=out.plan;
      if(!window.EW_NET?.enabled)save();
      renderMap(true);aiStatus.textContent='机关已布置，起点为 '+out.plan.objects[0].name+' · '+cellCoordLabel(out.plan.objects[0].x,out.plan.objects[0].y);
    } catch(e){ aiStatus.textContent=e.message; }
    finally { aiBtn.disabled=false; }
  };
  const fit = document.getElementById('bgFit');
  fit.onchange = () => setMapBg({ fit: fit.value });
  const dim = document.getElementById('bgDim');
  dim.oninput = () => {
    document.getElementById('bgDimVal').textContent = dim.value + '%';
    setMapBg({ dim: Number(dim.value)/100 });
  };
  document.getElementById('btnBgClear').onclick = () => {
    setMapBg({ src:'' });
    modal.querySelectorAll('.bg-preset').forEach(x => x.classList.remove('active'));
    toast('底图已移除');
  };
  const file = document.getElementById('bgFile');
  file.onchange = async () => {
    const f = file.files && file.files[0];
    if(!f) return;
    if(f.size > 12 * 1024 * 1024){ toast('图片太大了（上限 12MB）'); return; }
    try{
      toast('正在处理图片…');
      const data = await shrinkImage(f, 1600);
      const res = await fetch('api/map-bg', {
        method:'POST', headers:roomHeaders(),
        body: JSON.stringify({ data })
      });
      if(!res.ok) throw new Error('HTTP ' + res.status);
      const out = await res.json();
      if(!out || !out.url) throw new Error('返回异常');
      setMapBg({ src: out.url });
      toast('底图已上传');
    }catch(err){
      toast('上传失败：' + (err && err.message ? err.message : '未知错误'));
    }
  };
}

// 上传前压一压：手机照片动辄 5MB，直接传会让房间存档和服务端都很吃力
function shrinkImage(file, maxSize){
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('图片读取失败'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsDataURL(file);
  });
}

/* ===== 主持助手（内容来自 rules-data.js，按规则体系切换） ===== */
function gmContent(){
  const r = state.system==='dnd' ? DND_RULES : COC_RULES;
  return { scenes:r.scenes, events:r.events, clues:r.clues };
}

function openKeeperPrep(){
  if(!state.isGM)return toast('主持准备仅供 GM 使用');
  const fields=[['地点','位置、光线、声音、气味与可交互物'],['事件','触发条件、规则书页码、已经发生的结果'],['线索','哪些信息可获得、发现条件、后续调查方向'],['NPC','名字、动机、语气与一句代表性台词'],['分支','玩家提前进入、撤退或求助时如何回应']];
  openModal('主持准备',`<p class="muted-sm">按规则书整理资料。以下提示来自实战经验，仅辅助组织叙事。</p><div class="form-grid">${fields.map(([name,hint],i)=>`<label class="full">${name}<textarea id="prep_${i}" rows="2" placeholder="${hint}"></textarea></label>`).join('')}</div><p class="muted-sm">提示：多感官描写；NPC 语气保持一致；玩家地图去掉秘密；尊重成功检定与玩家选择。</p><p class="muted-sm"><a href="https://www.reddit.com/r/callofcthulhu/comments/p910i6/advice_for_running_the_haunting/" target="_blank" rel="noopener">实战资料一（含模组剧透）</a> · <a href="https://www.reddit.com/r/callofcthulhu/comments/kf4tj9/tips_for_a_firsttime_keeper_preparing_to_run_the/" target="_blank" rel="noopener">实战资料二（含模组剧透）</a></p>`, '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnSavePrep">追加到 GM 笔记</button>');
  document.getElementById('btnSavePrep').onclick=()=>{
    const lines=fields.map(([name],i)=>{const value=document.getElementById('prep_'+i).value.trim();return value?name+'：'+value:'';}).filter(Boolean);
    if(!lines.length)return toast('先填写准备资料');
    const result=(state.gmNotes+'\n\n【主持准备】\n'+lines.join('\n')).trim();
    if(result.length>4000)return toast('笔记总长超过 4000 字，请精简后追加');
    state.gmNotes=result;document.getElementById('gmNotes').value=result;save();closeModal();toast('准备资料已追加到私密 GM 笔记');
  };
}
async function openSceneTravel(){
  if(!state.isGM)return toast('地点切换由 GM 操作');
  if(!(window.EW_NET && window.EW_NET.enabled))return openLocalSceneTravel();
  try{
    const response=await fetch('api/scenes',{headers:roomHeaders()}),data=await response.json();if(!response.ok)throw Error(data.error);
    let body=`<p>当前位置：<b>${esc(data.currentName)}</b></p><p class="muted-sm">按实际道路、门厅或楼梯切换；怪物和探索状态留在原地点，队伍从新地点入口进入。路线时间仅供主持节奏参考。</p><div class="bg-presets">${data.neighbors.map(n=>`<button class="bg-preset" data-travel="${esc(n.id)}"><span><b>${esc(n.name)}</b></span><p class="muted-sm">${esc(n.route)} · 约 ${n.minutes} 分钟</p></button>`).join('')}</div>`;
    body+=`<label><input type="checkbox" id="autoPortalToggle" ${data.autoPortals?'checked':''}> 玩家到达出入口时独立切图</label><p class="muted-sm">入口以金色箭头标记。建筑、楼层与街道通过对应门口连接，返回时回到原建筑门前。</p>`;
    body+='<h3>怪物案卷 · '+esc(data.caseTitle||'未选择')+'</h3><p class="muted-sm">选择案卷或首次预置非空遭遇后，本房间锁定该故事。未选择前 AI 不会放怪。手动放置由主持人裁定。</p>';
    for(const c of data.cases||[]){
     if(data.caseTitle&&data.caseTitle!==c.title)continue;
     const names=c.locations.map(id=>window.EXTRA_MAPS.find(m=>m.id===id)?.name).join(' · ');
     body+='<details><summary>'+esc(c.title)+'　'+esc(names)+'</summary><p>'+esc(c.reason)+'</p>'+(!data.caseTitle?'<button class="btn" data-case="'+esc(c.title)+'">本房间采用此案卷</button>':'')+'</details>';
    }
    const prep=data.preparation;if(prep){body+=`<hr><h3>按剧本准备幕后遭遇</h3><p class="muted-sm">${esc(prep.notice)}</p>${(prep.rooms||[]).map(name=>{const def=prep.defaults.find(d=>d.room===name);return `<div style="display:flex;gap:8px;align-items:center;margin:8px 0"><span style="min-width:110px">${esc(name)}</span><select data-encounter-room="${esc(name)}" ${prep.prepared?'disabled':''}>${[['none','无敌人'],['normal','普通'],['elite','精英'],['boss','首领']].map(([v,n])=>`<option value="${v}" ${(def?.tier||'none')===v?'selected':''}>${n}</option>`).join('')}</select><select data-encounter-template="${esc(name)}" ${prep.prepared?'disabled':''}>${prep.templates.map(n=>`<option ${n===def?.template?'selected':''}>${esc(n)}</option>`).join('')}</select></div>`}).join('')}<button class="btn" id="btnPrepareEncounter" ${!prep.available||prep.prepared?'disabled':''}>${prep.prepared?'此地图已准备，保留现有进度':'按此设定预置怪物'}</button><p class="muted-sm">所有地点均按剧本设定，可修改建议或保持无敌人。仅主持人可见清单；预置后启用迷雾，已探索区域保留。切换地图不刷新。</p>`;}
    openModal('小镇地点与路线',body,'<button class="btn" data-close>关闭</button>');
    $('#modalBody').querySelectorAll('[data-case]').forEach(b=>b.onclick=async()=>{
     try{const res=await fetch('api/scenes',{method:'POST',headers:roomHeaders(),body:JSON.stringify({action:'case',title:b.dataset.case})});if(!res.ok)throw Error((await res.json()).error);openSceneTravel()}catch(e){toast(e.message)}
    });
    document.getElementById('autoPortalToggle').onchange=async e=>{try{const response=await fetch('api/scenes',{method:'POST',headers:roomHeaders(),body:JSON.stringify({action:'portal-settings',enabled:e.target.checked})});if(!response.ok)throw Error('设置失败');toast(e.target.checked?'自动出入口切图开启':'自动出入口切图关闭');}catch(err){toast(err.message);}};
    const prepareButton=document.getElementById('btnPrepareEncounter');if(prepareButton)prepareButton.onclick=async()=>{prepareButton.disabled=true;try{const response=await fetch('api/scenes',{method:'POST',headers:roomHeaders(),body:JSON.stringify({action:'prepare',assignments:Array.from(document.querySelectorAll('[data-encounter-room]')).filter(el=>el.value!=='none').map(el=>[el.dataset.encounterRoom,el.value,Array.from(document.querySelectorAll('[data-encounter-template]')).find(t=>t.dataset.encounterTemplate===el.dataset.encounterRoom).value])})});const out=await response.json();if(!response.ok)throw Error(out.error);resetMapHistory();applyRemoteState(out.state);closeModal();toast('已预置 '+out.count+' 名敌人，探索时揭示');}catch(e){toast(e.message);prepareButton.disabled=false;}};
    document.querySelectorAll('[data-travel]').forEach(button=>button.onclick=async()=>{
      document.querySelectorAll('[data-travel]').forEach(b=>b.disabled=true);
      try{const response=await fetch('api/scenes',{method:'POST',headers:roomHeaders(),body:JSON.stringify({target:button.dataset.travel})});const out=await response.json();if(!response.ok)throw Error(out.error);resetMapHistory();applyRemoteState(out.state);closeModal();toast('已沿'+out.route+'进入'+out.destination);}catch(e){toast(e.message);document.querySelectorAll('[data-travel]').forEach(b=>b.disabled=false);}
    });
  }catch(e){toast(e.message);}
}
function roomHeaders(){
  const headers={'Content-Type':'application/json'};
  if(window.EW_NET && window.EW_NET.enabled){headers['x-room-id']=window.EW_NET.room;try{headers['x-room-token']=localStorage.getItem('ew_room_token_'+window.EW_NET.room) || '';}catch{}}
  return headers;
}

/* ===== 事件绑定 ===== */
function bind(){
  $('#openBestiary').onclick=openMonsterBook;
  // Tab 切换
  document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{
    if(t.dataset.tab==='table'&&!isNarrative()){toggleMapChat(true);$('[data-tab="map"]').click();$('#chatInput').focus();return;}
    document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
    if(t.dataset.tab==='gm'&&!state.isGM)return toast('幕后笔记仅主持人可见');
    document.querySelectorAll('.tab-content').forEach(x=>x.classList.remove('active'));
    t.classList.add('active');
    document.getElementById('tab-'+t.dataset.tab).classList.add('active');
    renderDesk();updateMapChatStatus();if(t.dataset.tab==='map')requestAnimationFrame(focusBoard);
  });

  // 顶部
  document.getElementById('sceneName').value = state.sceneName;
  document.getElementById('sceneName').readOnly = true;
  document.getElementById('btnGM').onclick = ()=>{
    if(window.EW_NET && window.EW_NET.enabled)return toast('联机身份由房间创建者确定；创建房间的人是 GM');
    state.isGM = !state.isGM; save(); renderAll();
    toast(state.isGM?'已切换为守密人 (GM)':'已切换为玩家');
  };
  document.getElementById('btnExport').onclick = openExportModal;
  document.getElementById('btnReset').onclick = ()=>{
    openModal('重置所有数据','<p style="line-height:1.8">这将清空所有调查员、聊天记录、地图与日志，且<strong>无法撤销</strong>。确定继续吗？</p>',
      '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnDoReset">确定重置</button>');
    document.getElementById('btnDoReset').onclick = ()=>{
      autoBackup('重置数据');
      state=defaultState();
      state.resetAt = Date.now();   // 告知服务器这是一次"清空"，不要再和旧数据做合并
      resetMapHistory();
      save(); renderAll(); closeModal(); toast('数据已重置');
    };
  };
  document.getElementById('btnHelp').onclick = showHelp;
  document.addEventListener('click',e=>{document.querySelectorAll('.ui-menu[open]').forEach(menu=>{if(!menu.contains(e.target)||e.target.closest('button,a'))menu.open=false;});});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.ui-menu[open]').forEach(menu=>menu.open=false);});
  $('#btnMapChat').onclick=()=>toggleMapChat();$('#btnMapChatClose').onclick=()=>toggleMapChat(false);$('#btnMapChatSearch').onclick=()=>setChatSearch(true);

 $('#btnRoster').onclick=openCharacterRoster;
  $('#btnPlayMode').onclick=openPlayMode;$('#narrativeScript').onclick=openScript;$('#narrativeGiveItem').onclick=()=>openHostItems('manage');$('#narrativeCheck').onclick=openNarrativeCheck;$('#narrativeAbilities').onclick=openNarrativeAbilities;$('#narrativeBag').onclick=openBag;$('#narrativeRecords').onclick=openInvestigationRecords;$('#narrativeTravel').onclick=()=>$('#btnSceneTravel').click();
  document.getElementById('btnHome').onclick = ()=>{ location.href='home.html'; };

  // 规则体系 / 画风切换
  document.getElementById('btnSystem').onclick = ()=>{
    if(window.EW_NET?.enabled)return toast('联机房间的规则体系固定；请从首页另建对应世界的房间');
    if(state.sessionBattle?.journal?.battle||state.narrativeScenario?.journal?.battle||NarrativeFlow.open(state.messages))return toast('请先完成当前检定或战斗再切换世界');
    flushSave();
    const next=state.system==='dnd'?'coc':'dnd',url=new URL(location.href);url.searchParams.set('system',next);location.href=url.pathname+url.search+url.hash;
  };

  // 角色
  document.getElementById('btnAddChar').onclick = ()=>openCharModal(null);
  document.getElementById('charList').onclick = e=>{
    const item = e.target.closest('.char-item');
    if(item){ state.activeCharId=item.dataset.char; save(); renderChars(); }
  };
  document.getElementById('charDetail').addEventListener('click', e=>{
    if(e.target.closest('#btnEditChar')){
      const c=state.chars.find(x=>x.id===state.activeCharId); if(c) openCharModal(c);
    }
    if(e.target.closest('#btnDelChar')){
      const c=state.chars.find(x=>x.id===state.activeCharId); if(!c) return;
      openModal('删除调查员',`<p>确定删除 <strong>${esc(c.name)}</strong> 吗？此操作无法撤销。</p>`,
        '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnDoDel">删除</button>');
      document.getElementById('btnDoDel').onclick=()=>{
        state.chars = state.chars.filter(x=>x.id!==c.id);
        // 只在该体系内选下一个，避免指到另一体系/已删空的角色
        const next = state.chars.find(x=>x.id!==c.id && (x.system||'coc')===state.system);
        state.activeCharId = next ? next.id : null;
        save(); renderChars(); closeModal(); toast('已删除');
      };
    }
    if(e.target.closest('#btnDeathSave')){deathSaveCommand($('#secretRoll').checked);return;}
    if(e.target.closest('#btnRecalcChar')){recalcCharacter();return;}
    if(e.target.closest('#btnSanCheck')){ openSanModal(); return; }
    if(e.target.closest('#btnContest')){ openContestModal(); return; }
    // HP / SAN / MP 快捷加减：点一下 ±1，Shift 点 ±5
    const vb = e.target.closest('[data-vital]');
    if(vb){
      const c = activeChar(); if(!canControlChar(c)) return;
      if(!state.isGM)return toast('生命、理智与魔法值由主持人管理');
      const key = vb.dataset.vital;
      const step = (parseInt(vb.dataset.d)||1) * (e.shiftKey ? 5 : 1);
      if(key==='hp'){
        c.hp = Math.max(0, Math.min(parseInt(c.hpMax)||0, (parseInt(c.hp)||0) + step));
        if(c.system==='dnd' && c.hp>0)c.deathSaves={successes:0,failures:0,stable:false,dead:false};
      } else if(key==='san'){
        c.san = Math.max(0, Math.min(cocSanMax(c), (parseInt(c.san)||0) + step));
      } else if(key==='mp'){
        const mx = Math.max(1, Math.floor((parseInt(c.pow)||0)/5));
        c.mp = Math.max(0, Math.min(mx, (parseInt(c.mp)||0) + step));
      }
      save(); renderChars(); renderMap(true);
      return;
    }
    // 点技能/属性/幸运 → 直接检定并出结果（无需再回输入框）
    const sk = e.target.closest('[data-skill]');
    if(sk){ handleCommand(`/cc ${sk.dataset.skill}`); return; }
    const dsk = e.target.closest('[data-dndskill]');
    if(dsk){ handleCommand(`/check ${dsk.dataset.dndskill}`); return; }
    const ab = e.target.closest('[data-ability]');
    if(ab){ handleCommand(`/check ${DND_RULES.attributes.find(x=>x.key===ab.dataset.ability).name}`); return; }
    const ca = e.target.closest('[data-cocattr]');
    if(ca){
      const attr = COC_RULES.attributes.find(x=>x.key===ca.dataset.cocattr);
      if(attr) handleCommand(`/cc ${attr.name}`);
      return;
    }
    if(e.target.closest('[data-luck]')){ handleCommand('/cc 幸运'); return; }
    // 武器：攻击检定 / 伤害骰
    const watk = e.target.closest('[data-weapon-atk]');
    if(watk){
      const c = activeChar(); if(!c) return;
      const sk = watk.dataset.weaponAtk;
      if(!sk){ toast('这把武器没写检定技能'); return; }
      // 从同一张武器卡上取伤害骰：命中后的检定卡会多一个「投伤害」按钮
      const card = watk.closest('.wp-card');
      const dmgBtn = card && card.querySelector('[data-weapon-dmg]');
      pendingWeapon = dmgBtn && isRollable(dmgBtn.dataset.weaponDmg)
        ? { name:dmgBtn.dataset.weaponName || c.name, dmg:dmgBtn.dataset.weaponDmg }
        : null;
      handleCommand(c.system==='dnd' ? `/check ${sk}` : `/cc ${sk}`);
      pendingWeapon = null;
      return;
    }
    const wdmg = e.target.closest('[data-weapon-dmg]');
    if(wdmg){
      const ex = wdmg.dataset.weaponDmg;
      if(!isRollable(ex)){ toast('伤害骰写法有误，例如 1d6+2、2d6'); return; }
      rollExpression(ex, !!$('#secretRoll').checked, wdmg.dataset.weaponName || '');
      return;
    }
  });

  // 聊天
  document.getElementById('btnSend').onclick = ()=>{
    if(window.EW_NET && window.EW_NET.enabled && !window.EW_NET.synced)return toast('等待房间连接完成后再发送');
    const inp=document.getElementById('chatInput');
    const raw = inp.value.trim();
    if(!raw) return;
    // 单机还没车卡：先让人把角色建出来，别再以"游客"身份说话
    const online = !!(window.EW_NET && window.EW_NET.enabled);
    const isCmd = raw.startsWith('/') || !!DiceIntent.diceExpression(raw, extractDiceExpr);
    if(!online && !activeChar() && !state.isGM && !isCmd){
      toast('先创建一名角色（车卡）再发言');
      openCharModal(null);
      return;
    }
    if(pendingAction&&!$('#skipCheck').checked&&(raw.startsWith('/')||planCheck(raw)))return toast('上一行动尚未确认，输入已保留');
    const narrate=state.isGM&&$('#publishNarration')?.checked&&!isCmd;handleCommand(narrate?'/desc '+raw:raw, true); inp.value=''; $('#skipCheck').checked=false; previewCheck();
  };
  $('#chatInput').addEventListener('input',previewCheck);
  $('#skipCheck').onchange=previewCheck;
  $('#secretRoll').addEventListener('change',previewCheck);
  document.getElementById('chatInput').onkeydown = e=>{
    if(e.key==='Enter' && !e.shiftKey && !e.isComposing && e.keyCode!==229){ e.preventDefault(); document.getElementById('btnSend').click(); }
  };
  // 聊天消息右键：复制原文 / 引用到输入框
  const chatAreaEl = document.getElementById('chatArea');
  if(chatAreaEl){
    chatAreaEl.addEventListener('contextmenu', e=>{
      const msgEl = e.target.closest('.msg');
      if(!msgEl || !msgEl.dataset.msgid) return;
      e.preventDefault();
      const m = state.messages.find(x => x.id === msgEl.dataset.msgid);
      const text = m ? (m.text || '') : '';
      showCtxMenu(e.clientX, e.clientY, [
        { icon:'📋', label:'复制', id:'copy', fn:()=>{
          const content = text || msgEl.textContent.trim();
          copyText(content);
          toast('已复制到剪贴板');
        }},
        { icon:'💬', label:'引用到输入框', id:'quote', fn:()=>{
          if(!text){ toast('这条消息没有可引用的文本'); return; }
          const inp = document.getElementById('chatInput');
          inp.value += (inp.value?' ':'') + '『' + text + '』';
          inp.focus();
          toast('已引用');
        }}
      ]);
    });
  }
  // 聊天搜索
  const csInput = document.getElementById('chatSearchInput');
  if(csInput){
    csInput.oninput = ()=>runChatSearch(csInput.value);
    csInput.onkeydown = e=>{
      if(e.key === 'Enter'){ e.preventDefault(); e.shiftKey ? gotoChatHit(chatHitIdx-1) : gotoChatHit(chatHitIdx+1); }
      if(e.key === 'Escape'){ e.preventDefault(); setChatSearch(false); }
    };
  }
  const csPrev = document.getElementById('chatSearchPrev');
  if(csPrev) csPrev.onclick = ()=>gotoChatHit(chatHitIdx-1);
  const csNext = document.getElementById('chatSearchNext');
  if(csNext) csNext.onclick = ()=>gotoChatHit(chatHitIdx+1);
  const csClose = document.getElementById('chatSearchClose');
  if(csClose) csClose.onclick = ()=>setChatSearch(false);
  // 日志筛选
  const lf = document.getElementById('logFilter');
  if(lf) lf.oninput = ()=>{ logFilterQ = lf.value.trim(); applyLogFilter(); };
  // 只有带 data-insert 的快捷标签才往输入框里塞文字
  $$('.chip[data-insert]').forEach(c=>c.onclick=()=>{
    const inp=document.getElementById('chatInput');
    inp.value += (inp.value?' ':'')+c.dataset.insert; previewCheck();
    inp.focus();
  });
  const clearChatBtn = document.getElementById('btnClearChat');
  if(clearChatBtn){
    clearChatBtn.onclick = ()=>{
      if(!state.messages.length){ toast('聊天记录已经是空的'); return; }
      openModal('清空聊天', `<p>将清空当前 <strong>${state.messages.length}</strong> 条聊天与投骰记录（日志保留）。确定吗？</p>`,
        '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnDoClearChat">清空</button>');
      document.getElementById('btnDoClearChat').onclick = ()=>{
        state.messages = []; save(); renderChat(); closeModal(); toast('聊天已清空');
      };
    };
  }
  // 幕数：点击 +1，Shift 点击 -1
  const roundTag = document.getElementById('roundTag');
  if(roundTag){
    roundTag.style.cursor = 'pointer';
    roundTag.title = '点击进入下一幕（Shift 点击回上一幕）';
    roundTag.onclick = e=>{
      if(!state.isGM)return toast('仅主持人可以推进幕数');
      state.round = Math.max(1, (parseInt(state.round)||1) + (e.shiftKey?-1:1));
      renderRound(); save();
    };
  }
  // 手机端：右栏（骰子 + 角色详情）收成抽屉，点右上 🎲 拉开
  const drawerBtn = document.getElementById('btnDrawer');
  const sidePanel = document.querySelector('.side-panel');
  const drawerBg = document.getElementById('drawerBackdrop');
  const setDrawer = open => {
    if(!sidePanel) return;
    sidePanel.classList.toggle('open', open);
    if(drawerBg) drawerBg.classList.toggle('show', open);
  };
  if(drawerBtn) drawerBtn.onclick = () => setDrawer(!sidePanel.classList.contains('open'));
  if(drawerBg) drawerBg.onclick = () => setDrawer(false);

  // Esc 关弹窗 / 关抽屉
  document.addEventListener('keydown', e=>{
    if(e.key === 'Escape'){
      if(!$('#modalBackdrop').classList.contains('show')&&deskTarget){deskTarget=null;renderDesk();}
      if($('#modalBackdrop').classList.contains('show')) closeModal();
      else if(document.getElementById('chatSearch') && document.getElementById('chatSearch').classList.contains('on')) setChatSearch(false);
      setDrawer(false);
    }
  });

  // Ctrl+Z / Ctrl+Shift+Z（或 Ctrl+Y）撤销重做地图；在输入框里打字时不拦截
  document.addEventListener('keydown', e=>{
    if(!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const el = document.activeElement;
    const tag = el ? el.tagName : '';
    if(/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (el && el.isContentEditable)) return;
    const k = String(e.key || '').toLowerCase();
    if(k === 'z'){ e.preventDefault(); e.shiftKey ? requestRedo() : requestUndo(); }
    else if(k === 'y'){ e.preventDefault(); requestRedo(); }
    else if(k === 'f'){ e.preventDefault(); setChatSearch(true); }
  });

  // 命中后「投伤害」：检定卡与聊天卡都可能带这个按钮，统一在文档上委托
  document.addEventListener('click', e=>{
    const b = e.target.closest('[data-roll-dmg]');
    if(!b) return;
    rollExpression(b.dataset.rollDmg, !!$('#secretRoll').checked, b.dataset.rollName || '伤害');
  });

  // 骰子：常用骰 + 一键主骰 + 再投 + 智能输入
  const rollSecret = ()=>!!$('#secretRoll').checked;
  document.getElementById('diceQuick').onclick = e=>{
    const die=e.target.closest('[data-expr]'); if(!die) return;
    rollExpression(die.dataset.expr, rollSecret());
  };
  document.getElementById('dieMain').onclick = e=>{
    rollExpression(e.currentTarget.dataset.expr, rollSecret());
  };
  document.getElementById('btnReroll').onclick = ()=>{
    // 技能检定也能「再投」：优先重放最近一次检定，其次才是最近一次骰式
    if(lastCheck && lastCheck.at > lastExprAt){
      if(lastCheck.kind === 'san'){ toast('理智检定会再扣一次 SAN，请点「🧠 理智」重新发起'); return; }
      toast('再投：'+lastCheck.label);
      handleCommand(lastCheck.cmd);
    } else if(state.lastRoll){
      rollExpression(state.lastRoll, rollSecret());
    } else if(lastCheck){
      handleCommand(lastCheck.cmd);
    } else {
      toast('还没有投过骰子');
    }
  };
  document.getElementById('btnRollExpr').onclick = ()=>{
    const expr=$('#diceExpr').value.trim(); if(!expr) return;
    handleCommand('/roll '+expr); $('#diceExpr').value='';
  };
  const histBtn = document.getElementById('btnDiceHistory');
  if(histBtn) histBtn.onclick = openDiceHistory;
  // 伤害一键扣血：骰子结果卡上的「扣 N / 回复 N」
  const resultBox = document.getElementById('diceResult');
  if(resultBox){
    resultBox.addEventListener('click', e=>{
      const dmg = e.target.closest('[data-apply-dmg]');
      const heal = e.target.closest('[data-apply-heal]');
      if(!dmg && !heal) return;
      if(!state.isGM){ toast('只有守密人 (GM) 能结算伤害'); return; }
      const t = combatTargetToken();
      if(!t){ toast('先开始战斗，或放一颗自己的棋子'); return; }
      const n = parseInt((dmg||heal).dataset[dmg ? 'applyDmg' : 'applyHeal']);
      if(!Number.isFinite(n)) return;
      const before = tokenHp(t);
      const after = setTokenHp(t, before + (dmg ? -n : n));
      save(); renderChars(); renderMap(true); renderInitBar();
      addLog('COMBAT', `${tokenName(t)} 血量 ${before} → ${after}（${dmg?'伤害':'回复'} ${n}）`, 'gm');
      toast(`${tokenName(t)} ${dmg?'受到':'回复'} ${Math.abs(after-before)} 点 · 剩 ${after}`);
      // 结算过就把按钮换成一行结果，避免手抖连点重复扣血
      const row = resultBox.querySelector('.dice-apply');
      if(row) row.outerHTML = `<div class="dice-apply muted">已结算：${esc(tokenName(t))} ${dmg?'−':'＋'}${n} → ${after}${tokenHpMax(t)?'/'+tokenHpMax(t):''}</div>`;
    });
  }
  $('#diceExpr').onkeydown = e=>{ if(e.key==='Enter') $('#btnRollExpr').click(); };
  $('#secretRoll').onchange = e=>{ $('#diceModeLabel').textContent = e.target.checked?'暗骰':'公开'; };

  // 骰子面板上的检定模式：DND 优势/劣势、COC 奖励/惩罚骰，都是「下一次检定」的一次性开关
  const advRow = document.getElementById('diceAdvRow');
  if(advRow){
    advRow.onclick = e=>{
      const b = e.target.closest('[data-act]'); if(!b) return;
      const act = b.dataset.act;
      if(act==='san'){ openSanModal(); return; }
      if(act==='contest'){ openContestModal(); return; }
      if(act==='adv' || act==='dis'){
        diceAdvMode = diceAdvMode === act ? null : act;
        toast(diceAdvMode ? '下一次 DND 检定：'+(act==='adv'?'优势（2d20 取高）':'劣势（2d20 取低）') : '已取消优势/劣势');
      } else {
        cocBonusMode = cocBonusMode === act ? null : act;
        toast(cocBonusMode ? '下一次手动 COC 检定：'+(act==='bonus'?'奖励骰（十位取低）':'惩罚骰（十位取高）') : '已取消奖励/惩罚骰');
      }
      syncDiceChips();
    };
  }
  // DND 难度：点技能/属性时直接用这个 DC
  const dcRow = document.getElementById('diceDcRow');
  if(dcRow){
    dcRow.onclick = e=>{
      const b = e.target.closest('[data-dc]'); if(!b) return;
      state.dndDC = parseInt(b.dataset.dc) || 10;
      const inp = document.getElementById('dndDcInput');
      if(inp) inp.value = state.dndDC;
      save(); syncDiceChips();
      toast('DND 检定难度 DC '+state.dndDC);
    };
  }
  // 自动检定开关（状态存进存档，联机时跟随房间）
  const autoBox = document.getElementById('autoCheck');
  if(autoBox){
    autoBox.checked = state.autoCheck !== false;
    autoBox.onchange = ()=>{
      state.autoCheck = autoBox.checked; previewCheck();
      save();
      toast(autoBox.checked ? '已开启智能检定：明确行动自动投，讨论与旁白不投' : '已关闭自动检定');
    };
  }

  // 地图
  const grid=document.getElementById('mapGrid');
  const wrap=grid.closest('.map-wrap');
  let pan=null,suppress=false;
  wrap.addEventListener('pointerdown',e=>{
    suppress=false;
    if(e.button!==1&&(e.button!==0||currentTool!=='move'||e.target.closest('.token,button')))return;
    pan={id:e.pointerId,x:e.clientX,y:e.clientY,left:wrap.scrollLeft,top:wrap.scrollTop};
    if(e.button===1)e.preventDefault();
  },true);
  wrap.addEventListener('pointermove',e=>{
    if(!pan||pan.id!==e.pointerId)return;
    const dx=e.clientX-pan.x,dy=e.clientY-pan.y;
    if(!suppress&&Math.hypot(dx,dy)<5)return;
    if(!suppress){wrap.setPointerCapture(e.pointerId);wrap.classList.add('panning');suppress=true;}
    wrap.scrollLeft=pan.left-dx;wrap.scrollTop=pan.top-dy;
  });
  const release=e=>{if(pan?.id===e.pointerId){pan=null;wrap.classList.remove('panning');}};
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  grid.addEventListener('click',e=>{if(!suppress)mapClick(e)});
  grid.addEventListener('pointerdown', tokenDown);
  grid.addEventListener('pointermove', mapMove);
  grid.addEventListener('pointerup', mapUp);
  grid.addEventListener('pointercancel', mapUp);
  grid.addEventListener('pointerleave', ()=>{ if(!dragTokenId) updateMapHint(); });
  // 右键：棋子弹菜单（改名/改血/改色/设当前/删除），空格子取消标记，不用切工具
  grid.addEventListener('contextmenu', e=>{
    if(isNarrative()){e.preventDefault();return;}
    const tok = e.target.closest('.token');
    const cell = e.target.closest('.cell');
    if(tok){
      e.preventDefault();
      const t = state.map.tokens.find(x => x.id === tok.dataset.token);
      if(t) openTokenMenu(t, e.clientX, e.clientY);
      return;
    }
    if(cell && mapCellMarked(+cell.dataset.x, +cell.dataset.y)){
      e.preventDefault(); setMapCell(+cell.dataset.x, +cell.dataset.y, false); save(); renderMap();
    }
  });
  document.querySelector('.map-tools').onclick=e=>{
    const t=e.target.closest('.tool');
    if(!t || !t.dataset.tool) return;                 // 底图按钮没有 data-tool，别把工具状态清空
    if(t.dataset.tool === 'npc'){ openMonsterPicker(); return; }
    setToolTo(t.dataset.tool);
  };
  const cbtBtn = document.getElementById('btnCombat');
  if(cbtBtn) cbtBtn.onclick = openCombatPanel;
  document.getElementById('btnLocateToken').onclick=locateMyToken;
  document.getElementById('btnSceneTravel').onclick=openSceneTravel;
  const initBar = document.getElementById('initBar');
  if(initBar){
    initBar.onclick = e=>{
      const chip = e.target.closest('[data-itoken]');
      if(chip){
        if(!state.isGM){ toast('只有守密人 (GM) 能切换行动者'); return; }
        const t = state.map.tokens.find(x=>x.id===chip.dataset.itoken);
        if(t){
          state.map.combat.on = true;
          state.map.combat.cur = t.id;
          state.map.combat.at = now();
          save(); renderMap(true); renderInitBar();
          scrollTokenIntoView(t.id);
          toast('由 '+tokenName(t)+' 行动');
        }
        return;
      }
      if(e.target.closest('#btnInitNext')) combatNext();
      else if(e.target.closest('#btnInitSkip')) combatSkip();
      else if(e.target.closest('#btnInitDelay')) combatDelay();
      else if(e.target.closest('#btnInitRoll')) rollInitiative();
      else if(e.target.closest('#btnInitEnd')) endCombat();
      else if(e.target.closest('#btnInitPanel')) openCombatPanel();
    };
  }
  document.getElementById('gridSize').onchange=e=>{
    if(!state.isGM){ toast('只有守密人 (GM) 能改网格'); e.target.value = state.map.size; return; }
    const v=Math.max(8,Math.min(60,parseInt(e.target.value)||20));
    markMap('改网格');
    state.map.size=v;
    // 缩小时把越界的棋子拉回棋盘内，否则它们会飘在网格外面
    state.map.tokens.forEach(t=>{
      t.x=Math.min(v-1,Math.max(0,t.x)); t.y=Math.min(v-1,Math.max(0,t.y));
    });
    // 越界的标记与墓碑一起裁掉（墓碑留着没意义，还会让存档越来越大）
    for(const k of Object.keys(state.map.cells)){
      const [x,y]=k.split(',').map(Number);
      if(x>=v || y>=v) delete state.map.cells[k];
    }
    if(state.map.fog && state.map.fog.cells){
      for(const k of Object.keys(state.map.fog.cells)){
        const [x,y]=k.split(',').map(Number);
        if(x>=v || y>=v) delete state.map.fog.cells[k];
      }
    }
    state.map.at = now();
    save(); renderMap();
  };
  const bgBtn = document.getElementById('btnMapBg');
  if(bgBtn) bgBtn.onclick = openMapBgModal;
  const fogBtn = document.getElementById('btnFog');
  if(fogBtn) fogBtn.onclick = ()=> setFogOn(!(state.map.fog && state.map.fog.on));
  const revealAllBtn = document.getElementById('btnRevealAll');
  if(revealAllBtn) revealAllBtn.onclick = ()=>{ allRevealed() ? coverAll() : revealAll(); };
  const zoomOut = document.getElementById('btnZoomOut');  if(zoomOut) zoomOut.onclick = ()=>{
    const i = ZOOM_STEPS.indexOf(mapZoom);
    setMapZoom(ZOOM_STEPS[Math.max(0, i-1)]);
  };
  const zoomIn = document.getElementById('btnZoomIn');
  if(zoomIn) zoomIn.onclick = ()=>{
    const i = ZOOM_STEPS.indexOf(mapZoom);
    const next = ZOOM_STEPS[Math.min(ZOOM_STEPS.length-1, (i<0?3:i)+1)];
    setMapZoom(next);
  };
  const zoomFit = document.getElementById('btnZoomFit');
  if(zoomFit) zoomFit.onclick = ()=>{ fitMapZoom(); };
  const zoomLab = document.getElementById('zoomLabel');
  if(zoomLab) zoomLab.textContent = Math.round(mapZoom*100)+'%';
  // Ctrl + 滚轮缩放，不按住 Ctrl 就是普通滚动
  document.querySelector('.map-wrap').addEventListener('wheel', e=>{
    if(dragTokenId)return;
    e.preventDefault();
    const i = ZOOM_STEPS.indexOf(mapZoom);
    setMapZoom(ZOOM_STEPS[e.deltaY>0 ? Math.max(0,i-1) : Math.min(ZOOM_STEPS.length-1,(i<0?3:i)+1)],e);
  }, { passive:false });
  // 撤销 / 重做
  const undoBtn = document.getElementById('btnUndo');
  if(undoBtn) undoBtn.onclick = requestUndo;
  const redoBtn = document.getElementById('btnRedo');
  if(redoBtn) redoBtn.onclick = requestRedo;
  updateUndoButtons();
  document.getElementById('btnClearMap').onclick=()=>{
    if(!state.isGM){ toast('只有守密人 (GM) 能清空地图'); return; }
    openModal('清空地图','<p>清空所有标记与棋子？底图保留，迷雾会重新罩住整张图。</p>',
      '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnDoClear">清空</button>');
    document.getElementById('btnDoClear').onclick=()=>{
      markMap('清空地图');
      const ts = now();
      // bg 与 fog 的开关要留下：以前这里整体替换 state.map，清一次地图底图就没了
      state.map = { size:state.map.size, cells:{}, tokens:[], rm:{}, at:ts,
        bg: state.map.bg || { src:'', fit:'cover', dim:0 },
        fog: { on: !!(state.map.fog && state.map.fog.on), cells:{}, resetAt: ts },
        combat: { on:false, round:1, cur:'', at:ts } };
      save(); renderMap(); closeModal();
    };
  };

  // 日志
  document.getElementById('btnCopyLog').onclick = ()=>{
    const txt=state.logs.map(l=>`[${l.time}] ${l.tag} ${l.text}`).join('\n');
    navigator.clipboard.writeText(txt).then(()=>toast('已复制到剪贴板')).catch(()=>toast('复制失败'));
  };
  document.getElementById('btnDownloadLog').onclick = downloadLog;

  // 主持助手



  document.getElementById('btnGMPrep').onclick=openKeeperPrep;


  document.getElementById('gmNotes').value=state.gmNotes;



  document.getElementById('gmNotes').oninput=e=>{state.gmNotes=e.target.value;save();};

  // 弹窗关闭
  $('#modalBackdrop').onclick=e=>{ if(e.target.id==='modalBackdrop'||e.target.closest('[data-close]')) closeModal(); };
  $('#modalClose').onclick=closeModal;
}

let narrativeRollContext=null,lastProposal=null;
function openActionCheck(proposal){
 if(state.isGM)return openNarrativeCheck({cid:state.activeCharId,reason:$('#chatInput').value.trim()});
 if(pendingAction)return toast('请先等待当前行动确认');
 if(window.EW_NET?.enabled&&!EW_NET.synced)return toast('等待房间同步');
 const chars=state.chars.filter(c=>(c.system||'coc')===state.system&&canControlChar(c));if(!chars.length)return toast('先创建或选择自己的角色');
 const src=state.map.bg?.src,draft=typeof proposal==='string'?proposal:$('#chatInput').value.trim();
 openModal('申请行动检定','<label>行动角色<select id="proposalChar">'+chars.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select></label><label>你要做什么、怎样做、目标是什么<textarea id="proposalReason" maxlength="300" placeholder="例如：我借助绳索攀上石墙，查看墙后是否有守卫。"></textarea></label><p>玩家提出行动，主持人决定是否需要检定及难度。申请不会立即投骰，也不会消耗动作。</p>','<button class="btn" data-close>取消</button><button class="btn btn-primary" id="sendActionProposal">发送申请</button>');
 if(chars.some(c=>c.id===state.activeCharId))$('#proposalChar').value=state.activeCharId;$('#proposalReason').value=draft;
 $('#sendActionProposal').onclick=()=>sendProposal($('#proposalChar').value,$('#proposalReason').value.trim(),src,typeof proposal==='string'?null:draft);
}
function sendProposal(cid,reason,src,draft=null,cast=null){
 if(state.isGM||pendingAction)return toast('请先等待当前行动确认');
 if(window.EW_NET?.enabled&&!EW_NET.synced)return toast('等待房间同步');
 if(!reason)return toast('请说明行动意图');if(src!==state.map.bg?.src)return toast('场景已变化，请重新申请');const c=state.chars.find(c=>c.id===cid);if(!canControlChar(c)||(c.system||'coc')!==state.system)return toast('角色归属已变化');const key=[cid,src,reason].join('|');if(lastProposal?.key===key&&now()-lastProposal.at<8000)return toast('相同行动刚申请过，请等待主持人回应');lastProposal={key,at:now()};pushMessage({type:'chat',author:c.name,self:true,text:'申请行动检定 · '+reason,data:{narrative:{kind:'proposal',cid,reason,src,...(cast?{cast}:{})}}});addLog('ACTION',c.name+' 申请行动检定：'+reason);if(draft!==null&&$('#chatInput').value.trim()===draft)$('#chatInput').value='';closeModal();save();return true;
}
function narrativeRequestCard(m){
 const r=NarrativeFlow.meta(m),c=state.chars.find(c=>c.id===r.cid),status=NarrativeFlow.state(state.messages,m.id);
 const labels={pending:'等待指定角色检定',rolled:'已投骰 · 等待主持人记录结果',resolved:'已记录结果',cancelled:'已撤回'};
 const current=r.src===state.map.bg?.src;
 const canRoll=status==='pending'&&current&&c&&canControlChar(c)&&!NarrativeFlow.weatherEffect(r,state).blocked;
 const action=canRoll?'<button class="btn btn-primary" data-narrative-roll="'+esc(m.id)+'">掷骰 · '+esc(c.name)+'</button>':'';
 const push=state.isGM&&c?.system!=='dnd'&&NarrativeFlow.canPush(state.messages,m)?'<button class="btn" data-narrative-push="'+esc(m.id)+'">批准孤注一掷</button>':'';
 const gm=state.isGM?(status==='rolled'?'<button class="btn" data-narrative-result="'+esc(m.id)+'">记录结果</button>':'')+(['pending','rolled'].includes(status)?'<button class="btn" data-narrative-cancel="'+esc(m.id)+'">撤回请求</button>':''):'';
 const weather=NarrativeFlow.weatherEffect(r,state);
 return '<section class="narrative-request"><strong>检定请求 · '+esc(c?.name||'角色已移除')+'</strong><p>'+esc(NarrativeFlow.label(c||{system:'coc'},r)+' · '+(c?.system==='dnd'?(r.checkType==='attack'?'AC ':'DC ')+r.dc:{normal:'普通',hard:'困难',extreme:'极限'}[r.difficulty]))+'</p><p>'+esc(r.reason)+'</p>'+(weather.reasons.length?'<p class="request-weather">'+esc(weather.reasons.join('；'))+'</p>':'')+(weather.modifier?'<p>'+esc(c?.system==='dnd'?(weather.modifier>0?'优势':'劣势'):(weather.modifier>0?'奖励':'惩罚')+'骰 · '+Math.abs(weather.modifier))+'</p>':'')+(r.pushOf?'<p>'+esc('孤注一掷 · '+r.method+'；失败后果：'+r.consequence)+'</p>':'')+'<small>'+esc(!current&&status==='pending'?'场景已变化，请主持人重新提出检定':labels[status])+'</small><div>'+action+gm+push+'</div></section>';
}
function openNarrativeCheck(prefill={}){
 if(!state.isGM)return;
 if(pendingAction)return toast('请先等待当前行动确认');
 const chars=state.chars.filter(c=>(c.system||'coc')===state.system);
 if(!chars.length)return toast('请先创建或邀请玩家创建角色，再提出检定');
 openModal('提出检定','<label>指定角色<select id="requestChar">'+chars.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select></label><label>检定类型<select id="requestType"><option value="check">技能 / 属性检定</option>'+(state.system==='dnd'?'<option value="save">属性豁免</option><option value="attack">攻击检定 · 对比目标 AC</option>':'')+'</select></label><label>技能或属性<select id="requestSkill"></select></label><label>难度<select id="requestDifficulty">'+(state.system==='dnd'?[5,10,15,20,25,30].map(v=>'<option value="'+v+'">DC '+v+'</option>').join(''):'<option value="normal">普通</option><option value="hard">困难</option><option value="extreme">极限</option>')+'</select></label><label id="requestDCLabel" hidden>指定 DC / 目标 AC<input type="number" id="requestDC" min="1" max="40" value="15"></label><label id="attackProfLabel" hidden><input type="checkbox" id="attackProficient">该攻击具备熟练 · 加角色熟练加值</label><label>检定情境<select id="requestActivity"><option value="general">一般行动</option><option value="combat">战斗 · 不允许孤注一掷</option><option value="luck">幸运 · 普通难度且不推骰</option></select></label><label>情境修正<select id="requestModifier"><option value="0">无修正 / 奖惩抵消</option><option value="1">奖励骰 ×1 / 优势</option><option value="-1">惩罚骰 ×1 / 劣势</option><option value="2">奖励骰 ×2（COC）</option><option value="-2">惩罚骰 ×2（COC）</option></select></label><label>原因与失败风险<textarea id="requestReason" maxlength="300" placeholder="例如：辨认雨水冲淡的脚印。失败可能失去追踪方向。"></textarea></label><p>只向指定角色提出公开检定，不自动掷骰，也不改变角色数值。</p>','<button class="btn" data-close>取消</button><button class="btn btn-primary" id="sendNarrativeCheck">发布请求</button>');
 const skills=()=>{const c=chars.find(c=>c.id===$('#requestChar').value);const specialized=state.system==='dnd'&&$('#requestType').value!=='check';const names=specialized?DND_RULES.attributes.map(v=>v.name):[...new Set([...(c.skills||[]).map(v=>v.name),...(c.system==='dnd'?DND_RULES.skills:COC_RULES.defaultSkills).map(v=>v.name),...(c.system==='dnd'?['力量','敏捷','体质','智力','感知','魅力']:[...COC_RULES.attributes.map(v=>v.name),'幸运'])])];$('#requestSkill').innerHTML=names.map(v=>'<option>'+esc(v)+'</option>').join('');};
 $('#requestChar').onchange=skills;$('#requestType').onchange=()=>{skills();$('#attackProfLabel').hidden=$('#requestType').value!=='attack';};skills();if(state.system==='dnd'){$('#requestDifficulty').value='15';$('#requestDCLabel').hidden=false;$('#requestDifficulty').onchange=()=>{$('#requestDC').value=$('#requestDifficulty').value;};$('#requestActivity option[value="luck"]').remove();$('#requestModifier option[value="2"]').remove();$('#requestModifier option[value="-2"]').remove();$('#requestModifier option[value="0"]').textContent='普通 / 优势劣势抵消';$('#requestModifier option[value="1"]').textContent='优势';$('#requestModifier option[value="-1"]').textContent='劣势';$('#requestActivity option[value="combat"]').textContent='战斗行动';}else{$('#requestModifier option[value="1"]').textContent='奖励骰 ×1';$('#requestModifier option[value="-1"]').textContent='惩罚骰 ×1';}
 if(typeof prefill.cid==='string'&&chars.some(c=>c.id===prefill.cid)){$('#requestChar').value=prefill.cid;skills();}if(typeof prefill.reason==='string')$('#requestReason').value=prefill.reason;if(typeof prefill.skill==='string'&&[...$('#requestSkill').options].some(o=>o.value===prefill.skill))$('#requestSkill').value=prefill.skill;if(Number.isInteger(prefill.dc))$('#requestDC').value=prefill.dc;
 const advanced=document.createElement('details');advanced.className='request-advanced';advanced.innerHTML='<summary>优势、劣势与特殊情况</summary>';for(const node of [$('#requestActivity').closest('label'),$('#requestModifier').closest('label'),$('#attackProfLabel')])advanced.append(node);$('#requestReason').closest('label').before(advanced);if(state.system==='dnd')$('#requestDifficulty').closest('label').hidden=true;if(state.map.combat?.on)$('#requestActivity').value='combat';
 if(state.system==='dnd'){const vision=document.createElement('div');vision.className='request-vision';const targets=(state.narrativeStage?.elements||[]).filter(e=>e.visible&&e.modelKey);vision.innerHTML='<label><input id="requestVisual" type="checkbox">本次察觉依赖视觉（听觉不勾选）</label><label>目标棋子／观察目标<select id="requestTarget"><option value="">未指定目标</option>'+targets.map(e=>'<option value="'+esc(e.id)+'">'+esc(e.label)+'</option>').join('')+'</select></label><label><input id="requestRangedWeapon" type="checkbox">这是远程武器攻击（不含法术攻击）</label><p id="requestWeatherHint"></p>';$('#requestReason').closest('label').before(vision);const update=()=>{const check=$('#requestType').value==='check',perception=['察觉','Perception'].includes($('#requestSkill').value);$('#requestVisual').closest('label').hidden=!check||!perception;$('#requestTarget').closest('label').hidden=$('#requestType').value!=='attack'&&(!perception||!$('#requestVisual').checked);$('#requestRangedWeapon').closest('label').hidden=$('#requestType').value!=='attack';const w=NarrativeFlow.weatherEffect({rangedWeapon:$('#requestRangedWeapon').checked,otherAdv:!!$('#requestOtherAdv')?.checked,otherDis:!!$('#requestOtherDis')?.checked,cid:$('#requestChar').value,skill:$('#requestSkill').value,checkType:$('#requestType').value,visual:check&&perception&&$('#requestVisual').checked,targetId:$('#requestTarget').value,modifier:Number($('#requestModifier').value)},state);$('#requestWeatherHint').textContent=w.reasons.join('；');};const modes=document.createElement('div');modes.className='request-other-modes';modes.innerHTML='<label><input id="requestOtherAdv" type="checkbox">其他原因有优势</label><label><input id="requestOtherDis" type="checkbox">其他原因有劣势</label>';advanced.append(modes);$('#requestModifier').closest('label').hidden=true;for(const id of ['requestChar','requestType','requestSkill','requestVisual','requestTarget','requestModifier','requestOtherAdv','requestOtherDis','requestRangedWeapon'])$('#'+id).addEventListener('change',update);update();}
 const requestScene=state.map.bg?.src;
 $('#sendNarrativeCheck').onclick=()=>{const cid=$('#requestChar').value,skill=$('#requestSkill').value,reason=$('#requestReason').value.trim(),value=$('#requestDifficulty').value;
  if(requestScene!==state.map.bg?.src)return toast('场景已变化，请重新提出检定');
  if(!reason)return toast('请说明检定原因与失败风险');
  if(state.system==='dnd'&&(!Number.isInteger(Number($('#requestDC').value))||Number($('#requestDC').value)<1||Number($('#requestDC').value)>40))return toast('请填写 1–40 的 DC 或 AC');
  if(!state.chars.some(c=>c.id===cid))return toast('角色已变化，请重新选择');
  const luck=skill==='幸运';const activity=luck?'luck':$('#requestActivity').value;if(activity==='luck'&&!luck)return toast('幸运检定请选择幸运，不能代替适用的技能');
  const data={narrative:{kind:'request',cid,skill,reason,activity,checkType:$('#requestType').value,visual:state.system==='dnd'&&$('#requestType').value==='check'&&['察觉','Perception'].includes(skill)&&!!$('#requestVisual')?.checked,targetId:$('#requestTarget')?.value||'',rangedWeapon:state.system==='dnd'&&$('#requestType').value==='attack'&&!!$('#requestRangedWeapon')?.checked,otherAdv:state.system==='dnd'&&!!$('#requestOtherAdv')?.checked,otherDis:state.system==='dnd'&&!!$('#requestOtherDis')?.checked,proficient:$('#attackProficient').checked,modifier:luck?0:Number($('#requestModifier').value),src:state.map.bg.src,difficulty:state.system==='dnd'||luck?'normal':value,dc:state.system==='dnd'?Number($('#requestDC').value):10}};
  pushMessage({type:'chat',author:currentAuthor(),role:'gm',text:'检定请求 · '+skill+' · '+reason,data});closeModal();
 };
}
function rollNarrativeRequest(id){
 const m=state.messages.find(m=>m.id===id),original=NarrativeFlow.meta(m),c=state.chars.find(c=>c.id===original?.cid),weather=NarrativeFlow.weatherEffect(original||{},state),r={...original,modifier:weather.modifier};
 if(!c||!canControlChar(c)||r.src!==state.map.bg.src||NarrativeFlow.state(state.messages,id)!=='pending')return toast('请求已变化，请查看最新状态');
 if(window.EW_NET?.enabled&&!window.EW_NET.synced)return toast('连接恢复后再检定');
 if(weather.blocked)return toast(weather.reasons.join('；'));if(weather.reasons.length)toast(weather.reasons.join('；'));
 const previous=state.activeCharId,secret=$('#secretRoll').checked,savedBonus=cocBonusMode,savedAdv=diceAdvMode;
 cocBonusMode=null;diceAdvMode=null;
 state.activeCharId=c.id;$('#secretRoll').checked=false;narrativeRollContext={kind:'roll',requestId:id,cid:c.id,weatherReasons:weather.reasons};
 try{if(c.system==='dnd'&&r.checkType==='attack'){const attr=DND_RULES.attributes.find(a=>a.name===r.skill),mod=abilityMod(c[attr.key])+(r.proficient?(c.profBonus||2):0),dnd=dndCheck(mod,{dc:r.dc,adv:r.modifier>0,dis:r.modifier<0,attack:true});const data={dnd,skill:NarrativeFlow.label(c,r)};pushMessage({type:'rolldnd',author:currentAuthor(),role:state.isGM?'gm':'',secret:false,data});showDiceResult(data,false);lastCheck={kind:'check',label:data.skill,at:now()};}else handleCommand(NarrativeFlow.command(r,c.system),true);}finally{narrativeRollContext=null;cocBonusMode=savedBonus;diceAdvMode=savedAdv;syncDiceChips();$('#secretRoll').checked=secret;state.activeCharId=previous;renderChars();renderChat();}
}
function openNarrativeAbilities(){
 if(!state.isGM||!isNarrative())return;
 const chars=state.chars.filter(c=>(c.system||'coc')===state.system);
 if(!chars.length)return toast('请先选择或创建角色');
 openModal('规则能力 · '+(state.system==='dnd'?'DND 5e':'COC 7版'),'<label>角色<select id="abilityChar">'+chars.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select></label><p>技能与属性使用角色卡及规则基础值，由主持人判断是否需要检定。成功等级按任务决定，不由剧情压力统一提高。</p><button class="btn" data-rule-ability="check">'+(state.system==='coc'?'技能 / 属性 / 幸运请求':'技能 / 豁免 / 攻击请求')+'</button>'+(state.system==='coc'?'<button class="btn" data-rule-ability="san">理智检定</button>':'<button class="btn" data-rule-ability="death">死亡豁免</button>')+'<button class="btn" data-rule-ability="opposed">对抗检定</button>'+ (state.system==='dnd'?'<p>DND：D20 加属性修正与适用熟练。技能、普通豁免按 DC 判断；攻击按目标 AC 判断，自然 20 命中并暴击、自然 1 失手。优势劣势相抵。死亡豁免不加普通属性修正。职业与法术特殊效果需要核对具体条目。</p>':'<p>COC：奖励与惩罚抵消，额外掷十位骰并共享个位。幸运按当前幸运值，团体幸运由在场者中幸运最低者检定。理智按事件规定的损失组合结算。对抗比较成功等级及技能值。</p><p>孤注一掷：允许重试的失败技能或属性检定，由玩家说明新方法，主持人批准并预告严重后果，每次最多一次；战斗、理智、幸运与对抗不可推骰。职业、法术与特殊能力须核对具体条目。</p>'),'<button class="btn" data-close>关闭</button>');
 $('#abilityChar').value=state.activeCharId&&chars.some(c=>c.id===state.activeCharId)?state.activeCharId:chars[0].id;
 $('#modalBody').querySelectorAll('[data-rule-ability]').forEach(b=>b.onclick=()=>{state.activeCharId=$('#abilityChar').value;const action=b.dataset.ruleAbility;closeModal();renderChars();if(action==='san')openSanModal();else if(action==='opposed')openContestModal();else if(action==='death')deathSaveCommand($('#secretRoll').checked);else openNarrativeCheck();});
}
function approveNarrativePush(id){
 const parent=state.messages.find(m=>m.id===id);if(!state.isGM||!parent||!NarrativeFlow.canPush(state.messages,parent))return toast('这次检定不允许孤注一掷');
 const r=NarrativeFlow.meta(parent);
 openModal('批准孤注一掷','<label>玩家提出的新方法<textarea id="pushMethod" maxlength="300"></textarea></label><label>再次失败的严重后果<textarea id="pushConsequence" maxlength="300"></textarea></label><p>仅限允许再次尝试的失败技能或属性检定。战斗、幸运、理智与对抗检定不能推骰；每次最多一次。</p>','<button class="btn" data-close>取消</button><button class="btn btn-primary" id="publishPush">说明风险并发布</button>');
 $('#publishPush').onclick=()=>{const method=$('#pushMethod').value.trim(),consequence=$('#pushConsequence').value.trim();if(method.length<5||consequence.length<5)return toast('请完整说明新方法与严重后果');if(!NarrativeFlow.canPush(state.messages,parent))return toast('请求已变化');const data={narrative:{...r,kind:'request',pushOf:id,method,consequence}};pushMessage({type:'chat',role:'gm',author:currentAuthor(),text:'批准孤注一掷 · '+method+'；失败后果：'+consequence,data});closeModal();};
}
function resolveNarrativeRequest(id,cancel=false){
 if(!state.isGM)return;
 const status=NarrativeFlow.state(state.messages,id);if(cancel?!['pending','rolled'].includes(status):status!=='rolled')return toast('请求已变化');
 openModal(cancel?'撤回检定请求':'记录行动结果','<label>'+ (cancel?'撤回原因':'旁白与后续结果')+'<textarea id="narrativeOutcome" maxlength="1200" placeholder="描述实际发生了什么以及接下来可以做什么"></textarea></label><p>发布到聊天并关闭该请求。物品、属性和世界时间由主持人另行确认。</p>','<button class="btn" data-close>取消</button><button class="btn btn-primary" id="publishNarrativeOutcome">发布</button>');
 $('#publishNarrativeOutcome').onclick=()=>{const text=$('#narrativeOutcome').value.trim();if(!text)return toast('请填写原因或结果');const current=NarrativeFlow.state(state.messages,id);if(cancel?!['pending','rolled'].includes(current):current!=='rolled')return toast('请求已变化');pushMessage({type:'chat',author:currentAuthor(),role:'gm',text:(cancel?'撤回检定 · ':'行动结果 · ')+text,data:{narrative:{kind:cancel?'cancel':'result',requestId:id}}});closeModal();};
}
function renderNarrativeEncounters(){
 const box=$('#narrativeEncounters');if(!box)return;
 const monsters=PlayMode.narrativeTokens(state.map.tokens,state.isGM?'gm':'player').filter(t=>t.kind==='npc');
 box.hidden=!isNarrative()||!monsters.length;
 box.innerHTML=monsters.map(t=>'<article class="narrative-monster"><div class="encounter-art">'+monsterMiniature(t)+'</div><strong>'+esc(tokenName(t))+'</strong>'+(state.isGM?'<small>'+(t.presented?'已公开':'仅主持人可见')+'</small><button class="btn" data-present-monster="'+esc(t.id)+'">'+(t.presented?'收起展示':'展示给玩家')+'</button>':'')+'</article>').join('');
 box.querySelectorAll('[data-present-monster]').forEach(b=>b.onclick=()=>{if(!state.isGM)return;const t=state.map.tokens.find(t=>t.id===b.dataset.presentMonster&&t.kind==='npc');if(!t)return;t.presented=!t.presented;t.t=now();state.map.at=now();save();renderNarrativeEncounters();});
}
function slotButton(c){
 const p=DndSlots.read(state.slotBook,c);
 if(!p)return '';
 const count=arr=>arr.reduce((a,b)=>a+b,0);
 return '<button type="button" class="btn btn-ghost" data-dnd-slots="'+esc(c.id)+'">'+(p.pact?'契约法术位':'法术位')+' '+count(p.remaining)+' / '+count(p.limits)+'</button>';
}
document.addEventListener('click',event=>{
 const el=event.target.closest('[data-dnd-slots]');
 if(el)openSlots(el.dataset.dndSlots,el.dataset.quickSlot==='1');
});
function openSlots(cid,quick=false){
 const c=state.chars.find(v=>v.id===cid),p=DndSlots.read(state.slotBook,c);
 if(!p||!canControlChar(c))return toast('当前角色不可用');
 const online=!!window.EW_NET?.enabled,gm=!online||state.isGM;
 const resetAt=state.resetAt||0;
 const rows=p.limits.map((max,i)=>{
  if(!max)return '';
  const n=p.remaining[i];
  return '<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--line-soft)"><b>'+ (i+1)+' 环</b><span style="flex:1;color:var(--gold)">'+ '◆'.repeat(n)+'◇'.repeat(max-n)+'　'+n+' / '+max+'</span><button class="btn" data-use="spend" data-rank="'+(i+1)+'" '+(!n?'disabled':'')+'>消耗 1</button>'+(gm?'<button class="btn btn-ghost" data-use="restore" data-rank="'+(i+1)+'" '+(n===max?'disabled':'')+'>补回 1</button>':'')+'</div>';
 }).join('');
 const rest=gm&&p.remaining.some((n,i)=>n<p.limits[i])?'<div style="display:flex;gap:8px;margin-top:14px">'+(p.pact?'<button class="btn" data-use="short">短休恢复法术位</button>':'')+'<button class="btn" data-use="long">长休恢复法术位</button></div>':'';
 const focus=p.focus,check=focus?.checks[0];
 const checkUI=check?`<div class="focus-check"><b>待处理 ${focus.checks.length} 次 · 体质豁免 DC ${check.dc}</b>
  <p>本次伤害 ${check.damage} 点 · 每个来源单独处理</p>
  ${gm?'<div><input type="number" step="1" id="focusTotal" aria-label="体质豁免总值" placeholder="豁免总值"><button class="btn" data-use="resolve">确认总值</button></div>':'请报告体质豁免总值，等待主持人确认。'}</div>`:'';
 const focusUI=`<section class="focus-card">
  <div><strong>${focus?'正在专注 · '+esc(focus.name):'专注'}</strong>${focus?'<button class="btn" data-use="release">结束专注</button>':''}</div>
  ${checkUI}
  <div><input id="focusSpell" maxlength="60" aria-label="专注法术名" placeholder="专注法术名（可选）"><button class="btn" data-use="focus">仅记录专注</button></div>
  <small>填入名称后点击上方「消耗 1」可同步开始专注。无需扣位时选「仅记录专注」。</small>
  ${gm&&focus?'<details><summary>补记未自动记录的伤害</summary><div><input id="focusDamage" type="number" min="1" max="9999" aria-label="单次伤害" placeholder="单次实际伤害"><button class="btn" data-use="remind">添加豁免</button></div></details>':''}
  <small>同时只能维持一个专注法术。失能或死亡时结束。</small>
 </section>`;
 openModal(c.name+' · '+(p.pact?'契约魔法':'法术位'),'<section id="slotPanel"><p>'+esc(c.class)+' '+Number(c.level||1)+' 级</p>'+rows+focusUI+rest+'<p role="status">'+esc(p.last||'')+'</p><p class="muted">仅记录单职业法术位。施法获准后按实际消耗环阶扣除，升环选高环。戏法和特效预览无需扣除。法术效果、特殊恢复及休息条件由主持人核对。</p></section>');
 const panel=$('#slotPanel');
 panel.dataset.cid=cid;panel.dataset.revision=p.revision;panel.dataset.quick=quick?'1':'0';
 if(check&&gm){
  const total=panel.querySelector('#focusTotal');
  total.focus();
  total.onkeydown=e=>{
   if(e.key==='Enter'&&!e.isComposing&&!e.repeat){e.preventDefault();panel.querySelector('[data-use=resolve]').click();}
  };
 }
 panel.onclick=async event=>{
  const btn=event.target.closest('[data-use]');if(!btn||btn.disabled||panel.dataset.busy)return;
  const action=btn.dataset.use,resting=['short','long'].includes(action);
  if(resting&&!confirm('请确认该角色已完成有效'+(action==='short'?'短休':'长休')+'。本次只恢复法术位，其他资源不变。'))return;
  const body={action,cid,rank:Number(btn.dataset.rank||0),key:p.key,revision:p.revision,resetAt,confirmed:resting,operationId:StateSync.operationId()};
  const name=panel.querySelector('#focusSpell').value.trim();
  if(action==='focus'||action==='spend'&&name){
   if(!name){panel.querySelector('[role=status]').textContent='请填写专注法术名';return;}
   body.spell=name;
   if(focus){
    if(!confirm('开始专注「'+name+'」将结束「'+focus.name+'」并清除原法术待处理的豁免，是否继续？'))return;
    body.replace=true;
   }
  }
  if(action==='release'&&check&&!confirm('结束专注后将清除尚未处理的豁免，是否继续？'))return;
  if(action==='resolve'){
   body.total=panel.querySelector('#focusTotal').valueAsNumber;
   if(!Number.isInteger(body.total)){panel.querySelector('[role=status]').textContent='请填写体质豁免总值';return;}
  }
  if(action==='remind')body.damage=panel.querySelector('#focusDamage').valueAsNumber;
  panel.dataset.busy='1';
  try{
   if(online){
    const r=await fetch('api/dnd-slots',{method:'POST',headers:roomHeaders(),body:JSON.stringify(body)});
    const out=await r.json();if(!r.ok)throw Error(out.error||'法术位未更新');
    if(out.rev>=(state.roomRevision||0)&&(state.resetAt||0)===resetAt)state.slotBook=out.slotBook;
   }else{
    DndSlots.change(state.slotBook||=[],state,body,{role:'gm'},state.sessionBattle?.journal?.battle||state.narrativeScenario?.journal?.battle||NarrativeFlow.open(state.messages));
    save();
    renderNarrativeScenario();
   }
   renderCharDetail();window.SessionDesktop?.renderStatus(state);
   if(panel.isConnected&&$('#modalBackdrop').classList.contains('show')){
    const updated=DndSlots.read(state.slotBook,state.chars.find(v=>v.id===cid));
    if(quick&&updated&&!updated.focus?.checks.length&&['resolve','spend','focus','release'].includes(action)){
     closeModal();toast(updated.last);
    }else openSlots(cid,quick);
   }
  }catch(e){panel.querySelector('[role=status]').textContent=e.message;delete panel.dataset.busy;}
 };
}
function openCharacterRoster(){
 const chars=state.chars.filter(c=>(c.system||'coc')===state.system&&canControlChar(c));
 if(!state.isGM&&needsCharacterSetup()){ensureCharacterSetup();return;}
 openModal(state.system==='dnd'?'选择冒险者':'选择调查员',chars.map(c=>'<button class="btn roster-option" data-roster-char="'+esc(c.id)+'">'+esc(c.name)+(c.id===state.activeCharId?' · 当前':'')+'</button>'+slotButton(c)).join('')||'<p>暂无角色。玩家进入世界时先建立角色；主持人可从素材库布置NPC。</p>','<button class="btn" data-close>关闭</button>');
 $('#modalBody').querySelectorAll('[data-roster-char]').forEach(b=>b.onclick=()=>{const c=state.chars.find(c=>c.id===b.dataset.rosterChar);if(!canControlChar(c))return;state.activeCharId=c.id;save();closeModal();renderAll();});
 if($('#newRosterChar'))$('#newRosterChar').onclick=()=>{closeModal();openCharModal(null);};
}

let mapChatOpen=window.innerWidth>=760,mapChatUnread=0,mapChatKnown=null,mapChatRoom='';
function updateMapChatStatus(){
 const key=[state.roomKey||'',state.resetAt||0].join('|'),ids=new Set(state.messages.map(m=>m.id));
 if(mapChatRoom!==key||!mapChatKnown){mapChatRoom=key;mapChatKnown=ids;mapChatUnread=0;}
 else{const visible=!isNarrative()&&mapChatOpen&&$('#tab-map').classList.contains('active');if(visible)mapChatUnread=0;else for(const m of state.messages){if(!mapChatKnown.has(m.id)&&m.uid!==UID&&m.type!=='sys')mapChatUnread++;}mapChatKnown=ids;}
 const badge=$('#mapChatUnread');badge.hidden=!mapChatUnread;badge.textContent=mapChatUnread>99?'99+':String(mapChatUnread);
 $('#btnMapChat').setAttribute('aria-expanded',String(mapChatOpen));$('#tab-map').dataset.chatOpen=String(mapChatOpen);document.body.dataset.mapChatOpen=String(mapChatOpen);
}
function syncChatSurface(){
 const target=window.SessionDesktop?$('#mapChatContent'):isNarrative()?$('#tab-table'):$('#mapChatContent'),nodes=[$('#chatSearch'),$('#chatArea'),$('#chatInput').closest('.compose')];
 for(const node of nodes)if(node.parentElement!==target)target.append(node);
 updateMapChatStatus();
}
function toggleMapChat(open){
 if(isNarrative()&&!window.SessionDesktop)return;$('.side-panel').classList.remove('open');$('#drawerBackdrop').classList.remove('show');mapChatOpen=typeof open==='boolean'?open:!mapChatOpen;
 if(mapChatOpen){mapChatUnread=0;$('#chatArea').dataset.stick='1';requestAnimationFrame(()=>{$('#chatArea').scrollTop=$('#chatArea').scrollHeight;});}
 updateMapChatStatus();
}
function isNarrative(){return PlayMode.get(state)==='narrative';}
let displayedPlayMode;
function updatePlayMode(){
 const mode=PlayMode.get(state),narrative=mode==='narrative';syncChatSurface();
 if(!window.EW_NET?.enabled)state.hostMode='human';
 document.body.dataset.playMode=mode;
 state.hostMode='human';document.body.dataset.hostMode='human';
 $('#btnPlayMode').textContent=PlayMode.modes[mode].label+(briefWorld()?' · 已锁定':'');
 $('#narrativePanel').hidden=!narrative;renderNarrativeEncounters();
 $('#narrativeHint').textContent=state.isGM?'回应玩家行动；需要检定时指定角色、技能、难度与失败风险。':'描述意图、方法与目标；收到检定请求后再点击公开检定。';
 $('#narrativeScene').textContent=state.sceneName;
 const c=activeChar(),own=c&&canControlChar(c);$('#narrativeBag').disabled=!own;$('#narrativeRecords').disabled=!own&&!state.narrativeScenario;$('#narrativeBag').textContent='背包'+(own?' · '+inventory(c).length:'');
 $('#narrativeTravel').hidden=!!state.narrativeScenario;$('#narrativeScript').textContent=state.narrativeScenario?'剧本概览':state.isGM?(briefWorld()?'剧本与世界时间':'创建剧本'):'调查委托';
 $('#chatInput').placeholder=narrative?(state.isGM?'描述场景、回应玩家行动或提出检定要求':'描述你要做什么、怎样做，以及目标；不需要放置棋子'):'发言或补充行动细节';
 $('.section-eyebrow').textContent='当前场景';



 $('.tab[data-tab="table"]').textContent=narrative?'跑团桌面':'💬 队伍交流';
 if(displayedPlayMode!==mode){if(narrative&&!lastCheck&&!lastExprAt)$('#diceResult').innerHTML='<div class="dice-empty">主持人提出检定要求后，使用手动掷骰或角色技能</div>';if(!narrative&&!lastCheck&&!lastExprAt)$('#diceResult').innerHTML='<div class="dice-empty">点击地图目标选择行动<br>需要检定时自动掷骰</div>';displayedPlayMode=mode;$('.tab[data-tab="'+PlayMode.modes[mode].home+'"]').click();}
}
function openPlayMode(){
 return toast('当前只保留文字叙述与主持人布置场景');
 if(!state.isGM)return toast('游玩模式由主持人在创建剧本前确定');
 if(pendingAction||state.map.combat?.on||NarrativeFlow.open(state.messages))return toast('请先完成当前行动、检定请求或战斗再选择模式');
 if(briefWorld())return toast('本剧本模式已锁定，新剧本可选择另一模式');
 openModal('选择游玩模式','<label class="mode-choice"><input type="radio" name="playMode" value="exploration" '+(!isNarrative()?'checked':'')+'>跑团桌面<p>移动棋子，点击人物与物件。程序检查距离与落点。</p></label><label class="mode-choice"><input type="radio" name="playMode" value="narrative" '+(isNarrative()?'checked':'')+'>地图叙事<p>地图作为共享参考，用文字描述行动，由主持人裁定。无需棋子。</p></label>','<button class="btn" data-close>取消</button><button class="btn btn-primary" id="confirmMode">使用此模式</button>');
 $('#confirmMode').onclick=()=>{if(pendingAction||state.map.combat?.on||briefWorld()||NarrativeFlow.open(state.messages))return toast('当前状态已变化，请重新确认模式');state.playMode=$('input[name="playMode"]:checked').value;save();closeModal();renderAll();};
}
function updateGM(){
  if(!state.isGM&&$('#tab-gm').classList.contains('active'))$('.tab[data-tab="'+PlayMode.modes[PlayMode.get(state)].home+'"]').click();
  document.body.dataset.role=state.isGM?'gm':'player';
  document.getElementById('gmLabel').textContent = state.isGM?(state.hostMode==='ai'?'房主':'主持人'):'玩家';
  const roomRole=!!(window.EW_NET && window.EW_NET.enabled);
  document.getElementById('btnGM').disabled=roomRole;
  document.getElementById('btnGM').title = state.isGM?'当前：守密人，点击切回玩家':'当前：玩家，点击切换为守密人';
  if(roomRole)document.getElementById('btnGM').title='联机身份固定：房间创建者为 GM，其余成员为玩家';
  updateGMTools();updatePlayMode();
}
// GM 专属地图控件：放怪物 / 战斗 / 底图 / 迷雾 / 全揭 / 网格 / 撤销重做 / 清空，玩家身份一律隐藏
function updateGMTools(){
  const gm = !!state.isGM;
  $$('[data-gm]').forEach(el=>{ el.style.display = gm ? '' : 'none'; });
  // 玩家身份下，若当前工具是 GM 专属工具，退回「移动」避免误操作
  if(!gm && ['npc','reveal','mark','erase'].indexOf(currentTool) >= 0){ setToolTo('move'); }
}

/* ===== 双世界：规则体系 / 画风切换 ===== */
const SYSTEM_META = {
  coc: {
    name:'COC 7th', label:'✦ COC 7th ▾', sigil:'✦', title:'克苏鲁的呼唤',
    sub:'OUTSIDER · COC 7th', scene:'雾镇迷踪', gmTheme:'浓雾笼罩的废弃小镇',
    tip:'已切换至「克苏鲁的呼唤」· COC 7th — 调查未知与不可名状'
  },
  dnd: {
    name:'DND 5e', label:'⚔ DND 5e ▾', sigil:'⚔', title:'龙与地下城',
    sub:'DUNGEONS & DRAGONS · 5e SRD', scene:'灰烬要塞', gmTheme:'巨龙盘踞的古老要塞',
    tip:'已切换至「龙与地下城」· DND 5e — 勇气、荣耀与冒险'
  }
};
function applySystem(notify){
  const meta = SYSTEM_META[state.system] || SYSTEM_META.coc;
  // 切体系时把上一边挂着的「下一次检定」模式清掉，免得带到新规则里
  diceAdvMode = null; cocBonusMode = null;
  document.body.classList.toggle('theme-dnd', state.system==='dnd');
  document.body.classList.toggle('theme-coc', state.system!=='dnd');
  
  $('#brandTitle').textContent = '界外';
  $('#brandSub').textContent = 'OUTSIDER · '+meta.name;
  $('#btnSystem').textContent = meta.label;
  $('#charListTitle').textContent=state.system==='dnd'?'冒险者':'调查员';
  $$('.compose-tools [data-insert]').forEach(b=>{if(/^\/(cc|check) /.test(b.dataset.insert))b.dataset.insert=state.system==='dnd'?'/check ':'/cc ';if(/^\/(san|death)/.test(b.dataset.insert)){b.dataset.insert=state.system==='dnd'?'/death':'/san 1/1D6';b.textContent=state.system==='dnd'?'死亡豁免':'理智检定';}});
  document.title = '界外 / Outsider · '+meta.name;
  // 首次进入某体系时，套用该世界的默认场景与氛围
  if(state.system==='dnd' && state.sceneName===SYSTEM_META.coc.scene){
    state.sceneName = meta.scene; state.gmTheme = meta.gmTheme;
  } else if(state.system==='coc' && state.sceneName===SYSTEM_META.dnd.scene){
    state.sceneName = meta.scene; state.gmTheme = meta.gmTheme;
  }
  syncSceneInput();
  if(notify) toast(meta.tip);
}

function showHelp(){
  const isDnd = state.system==='dnd';
  const ruleBlock = isDnd ? `
      <h4>DND 5e 检定规则</h4>
      <p>检定 = d20 + 属性修正（熟练时 +熟练加值）对比 DC。<br>
      技能/属性检定与普通豁免按总点数对比 DC；只有攻击检定的自然 20/1 自动命中/失手。<br>
      属性修正 = (属性−10)/2 向下取整；优势掷 2d20 取高，劣势取低。<br>
      常用 DC：简单 10 / 中等 13 / 困难 15 / 很难 18 / 极难 20。</p>`
    : `
      <h4>COC 检定规则</h4>
      <p>01 大成功；100 必定大失败（技能&lt;50 时 96–100 也大失败）；≤ 技能值/5 极限成功；≤ 技能值/2 困难成功；≤ 技能值 普通成功。规则详情见 rules-data.js。</p>`;
  const cmdBlock = isDnd ? `
      <p><code>/check 察觉</code> 技能检定（默认用骰子面板上的 DC）<br>
      <code>/check 隐匿 dc15</code> 指定难度<br>
      <code>/check 力量 adv</code> 优势检定（dis 为劣势，也可点右侧「优势/劣势」）<br>
      <code>/save 体质 dc13</code> 豁免检定<br>
      <code>/contest 隐匿 vs 察觉</code> 对抗检定<br>
      <code>/roll 2d6+3</code> 投掷骰子表达式</p>`
    : `
      <p><code>/cc 侦查</code> 按角色技能值做 COC 检定（也可写属性名，如 <code>/cc 力量</code>、<code>/cc 幸运</code>）<br>
      <code>/cc 侦查 +1</code> 奖励骰（取较优十位数）<br>
      <code>/cc 侦查 -1</code> 惩罚骰（取较劣十位数）<br>
      <code>/san 1/1D6</code> 理智检定，按成功/失败自动扣 SAN<br>
      <code>/contest 侦查 vs 潜行</code> 对抗检定<br>
      <code>/roll 2d6+3</code> 投掷骰子表达式</p>`;
  openModal('使用手册',`
    <div class="help-list">
      <h4>两个世界</h4>
      <p>顶栏的 <code>规则切换</code> 按钮可在 <strong>COC 7th（克苏鲁的呼唤）</strong> 与 <strong>DND 5e（龙与地下城）</strong> 之间切换。规则、画风、角色卡与主持助手内容都会随之改变；两边的角色数据各自独立保存。</p>
      <h4>守密人 / 玩家分工</h4>
      <p>顶栏的 <code>GM / 玩家</code> 按钮切换当前身份（默认玩家）。<strong>地图与战斗的「导演类」操作只有守密人（GM）能做</strong>：放怪物/NPC、开战斗名单与改血、投先攻、推回合、换底图、开关迷雾与全图揭示、改网格、撤销/重做、清空地图。<br>
      · <strong>玩家</strong>可以：移动自己的棋子、放自己的棋子、揭示迷雾、标记/擦除格子、投骰、发言。<br>
      · <strong>守密人（GM）</strong>额外可以：上述所有导演操作，且发言会带上「守密人 (GM)」的署名与金色标识，方便玩家区分旁白与同伴。<br>
      · 切换身份只影响当前这个设备上的界面与署名；联机时各端各自切换，通常由主持人一台设备开 GM，其余玩家保持玩家身份。<br>
      · <strong>召唤物 / 宠物</strong>这类由玩家控制的单位，由守密人代放到棋盘上（或把棋子 <code>c-id</code> 挂到对应角色名下）即可；玩家始终可以用 <code>⬤ 棋子</code> 放自己的主角色。</p>
      <h4>建卡（车卡）</h4>
      <p>单机第一次进入会自动打开建卡弹窗——先把角色建出来，再开始跑团。<br>
      · <strong>选名字</strong>：姓名栏右侧的 🎲 可以随机取一个名字，也可以自己输入。<br>
      · <strong>选职业</strong>：下拉选职业后，会自动补上该职业的本职技能、把「信用评级」抬到职业区间下限，并显示这个职业的说明。<br>
      · <strong>查规则</strong>：建卡弹窗里的「📖 车卡规则速查」写清了属性掷法、派生公式、技能点与检定等级，不用另外翻手册。<br>
      · <strong>COC</strong>：点「🎲 按 COC7 掷属性」按 3D6×5 / (2D6+6)×5 掷出八项属性与幸运，并按年龄调整（40 岁以上会掉 STR/CON/DEX/APP 与 MOV，EDU 有增强检定）。HP/MP/SAN/MOV/体格/伤害加成自动推算。<br>
      · <strong>DND</strong>：可「4D6 取高 3」或直接用标准数组 15/14/13/12/10/8；选职业自动带出生命骰，护甲与持盾计入 AC，等级自动更新熟练加值。<br>
      · 技能逐行编辑：填名字（带候选提示）、填数值/属性、勾熟练，并统计技能点（COC：职业点 = EDU×4，兴趣点 = INT×2）。<br>
      · <strong>武器栏</strong>：填武器名、检定技能（COC 如 手枪 / 斗殴，DND 如 力量 / 敏捷）与伤害骰（如 <code>1d10</code>、<code>1d6+2</code>）。角色卡上点「⚔ 攻击」就按该技能做检定，点「🎲」直接投伤害，伤害卡标题会带上武器名。攻击检定<strong>命中后，结果卡会多一个「🎲 命中 · 投伤害」按钮</strong>，点一下就按这把武器的伤害骰投，再点「扣 N」把伤害记到当前行动者身上——攻击、伤害、扣血三步连成一条线；没命中则显示「不结算伤害」。</p>
      <h4>智能骰子 · 自动判定</h4>
      <p>· <strong>说动作就投</strong>：在聊天框说「我搜查书桌」「悄悄摸过去」「我听听门后」，会自动识别成对应的技能（侦查 / 潜行 / 听觉）并出检定卡，原话仍留在聊天记录里。右栏的 <code>⚡ 自动检定</code> 可以关掉这个行为；疑问、否定、计划、引用和 GM 旁白不会自动投；多个动作请拆开或指定技能，同一行动 8 秒内不会重复检定。<br>
      · <strong>点一下就投</strong>：右侧 <code>一键主骰</code> 按当前世界自动设为 COC 的 d100 / DND 的 d20，常用骰点击即投。<br>
      · <strong>聊天框直接打骰式</strong>：输入 <code>2d6+3</code>、<code>d20</code>、<code>4d6kh3</code>（取高3）、<code>2d6+1d4+2</code> 回车即投，无需 <code>/roll</code> 前缀。<br>
      · <strong>点技能即判定</strong>：角色详情里点技能名、属性格、幸运值，立即检定并出结果；角色卡没练过的技能按规则默认值算（如侦查 25），不再一律按 50。<br>
      · <strong>奖励/惩罚骰 · 优势/劣势</strong>：面板上的 <code>＋奖励骰</code> / <code>−惩罚骰</code>（COC）与 <code>▲优势</code> / <code>▼劣势</code>（DND）只作用于下一次检定，用掉自动关闭。<br>
      · <strong>DND 难度</strong>：面板 <code>DC</code> 一栏可选 5 / 10 / 15 / 20 / 25 / 30 或填任意值，之后点技能就按这个 DC 判定，不必每次写 <code>dc15</code>。<br>
      · <strong>理智 / 对抗</strong>：右栏「🧠 理智」「⚔ 对抗」可直接开投；理智检定会按成功/失败自动掷损失并写回角色卡。HP/SAN/MP 条上的 <code>−</code> <code>＋</code> 点一次 ±1，按住 Shift 点 ±5。<br>
      · <strong>再投一次</strong>：点 <code>↻ 再投</code> 重放最近一次检定或骰式。勾「暗骰」可让结果仅自己可见。</p>
      <h4>作战地图</h4>
      <p>· <strong>铺底图</strong>：点工具栏 <code>🗺 底图</code>（<strong>仅 GM</strong>）可以选内置地图（《科尔比特宅》的一层 / 二层 / 地下室冷光平面图、规则书原图、雾镇街区、地牢石室的手绘版与俯视版），或上传自己的图——从官方模组、DriveThruRPG、Cthulhumaps 这些地方下载的图都能直接用。弹窗里还写了更详细的找图渠道。<br>
      · <strong>四个工具</strong>：<code>✥ 移动</code> 拖棋子、<code>⬤ 棋子</code> 放自己的棋子（同一角色已有棋子时会直接挪过去，不会越放越多）、<code>👹 怪物</code> 放怪物/NPC 棋子（先选种类再点格子，可以连着放多只，<strong>仅 GM</strong>）、<code>✖ 标记</code> 点格子打叉、<code>⌫ 擦除</code> 点标记或棋子即清除。<br>
      · <strong>走动</strong>：切到 <code>✥ 移动</code> 后用鼠标把棋子拖到目标格；也可以在聊天框打 <code>/move C4</code>（或 <code>/move 3,4</code>），自己的棋子会直接走过去，适合报完坐标就落位。<br>
      · <strong>探索迷雾</strong>：点 <code>🌫 迷雾</code>（<strong>仅 GM</strong>）打开后，没去过的地方是黑的，棋子走到哪就揭开周围一圈——玩家不用事先看完整张图。<code>🕯 揭示</code> 可手动点开（按住 Shift 范围更大），<code>👁 全揭</code>（<strong>仅 GM</strong>）一次全亮。迷雾和底图一样会同步给同房间的人。<br>
      · <strong>战斗</strong>：工具栏 <code>⚔ 战斗</code>（<strong>仅 GM</strong>）打开名单，顶部「快速加怪」点一下放一只、点 <code>+3</code> 一次放三只（自动编号成 食尸鬼 A/B/C，自动在棋盘上找空位）。给每只棋子改血（−5 / −1 / +1 / +5，玩家掉血会同步写回角色卡，怪物另有自己的血量），点 <code>✓</code> 手动标记「本轮已行动」，<code>↻</code> 单独重掷某位的先攻，点 <code>⚔ 投先攻</code> 按 DEX（DND 掷 d20 + 敏捷修正）给全场排序。<br>
      · <strong>先攻条</strong>（<strong>仅 GM</strong> 操作，玩家只读）：地图上方常驻，<code>下一回合 ▶</code> 逐位推进并把当前那位记为已行动（芯片显示对勾与删除线，进度如 2/4 一眼看出还剩谁）；<code>⏭ 跳过</code> 让当前这位放弃这回合，<code>⏳ 延迟</code> 让他让过并排到本轮最后；一圈走完自动进下一轮并清空对勾。当前行动的棋子会高亮并自动滚进视野，血条与先攻数字直接画在棋盘上，联机时一起同步。<br>
      · <strong>扣血</strong>：名单里点 ± 改血，或在聊天框打 <code>/hp 食尸鬼 -5</code>（<strong>仅 GM</strong>，同名多只会精确名优先，也可用 <code>/hp 食尸鬼2 -5</code> 指定第 2 只），<code>/hp 凯尔 +3</code> 回血、<code>/hp 食尸鬼 12</code> 直接设为 12、<code>/hp 食尸鬼</code> 只看不改。此外投完伤害骰后，骰子结果卡上会直接出现「对 某目标 扣 N」，点一下即结算，避免手算抄错。<br>
      · <strong>撤销</strong>（<strong>仅 GM</strong>）：<code>Ctrl+Z</code> 退掉上一步地图操作（标记、放/删/拖棋子、揭示迷雾、换底图、改网格、清空），<code>Ctrl+Shift+Z</code> 或 <code>Ctrl+Y</code> 重做，也能点工具栏的 <code>↶ 撤销</code>。联机时撤销会整块回退地图，会先弹窗确认。<br>
      · <strong>右键</strong>棋子会弹出菜单：改名字、直接设血量、换颜色、设为当前行动者、删除（多为<strong>仅 GM</strong>；玩家只能移除自己放的那颗棋子）。右键格子上的标记可以直接删掉。<br>
      · <strong>坐标</strong>：放大到 100% 以上时，顶行标列字母、首列标行号；鼠标停在棋盘上，右下角会显示「坐标 D7」，方便喊位置。<br>
      · <strong>缩放</strong>：工具栏 <code>−</code> <code>＋</code> 调格子大小，<code>适应</code> 一键把整块棋盘塞进视野，也可以按住 Ctrl 滚轮缩放。大棋盘（40×40）现在左右两侧都能滚到。<br>
      · 联机时地图按「每一格 / 每一个棋子」各自记录改动时间，两个人同时画地图不会互相覆盖；底图也会同步给同房间的人。</p>
      <h4>快速上手</h4>
      <p>① 玩家进入世界前建立角色；进入后查看角色状态、编辑已有角色并放置自己的棋子。<br>
      ② 在底部输入框发言或输入指令，也可点右侧骰子面板投掷。<br>
      ③ 点技能/属性名可直接发起检定；点「作战地图」放置棋子；顶部「第 N 幕」可点击推进。</p>
      <h4>指令</h4>
      ${cmdBlock}
      <p><code>/move C4</code> 把自己的棋子走到 C4　<code>/desc 你推开门</code> 旁白　<code>/whisper 悄悄接近</code> 暗语　<code>/hp 食尸鬼 -5</code> 改棋子血量</p>
      ${ruleBlock}
      <h4>多人联机</h4>
      <p>在首页填写<strong>房间号</strong>与<strong>昵称</strong>即可进入同一个房间，相同房间号就是同一个世界；
      右上角的 <code>复制邀请</code> 按钮会把当前房间链接发给你同伴。<br>
      房间进度保存在服务器上，消息按「只增不减」合并，几个人同时行动也不会互相覆盖；暗骰只有投掷者本人可见。<br>
      空房间（无人连接满 6 小时）会被自动回收，重要团请用「导出 → 导出存档」留档。</p>
      <h4>数据存储</h4>
      <p>单机时所有数据保存在浏览器本地存储，清理浏览器数据会丢失记录；联机时以服务器上的房间状态为准。<br>
      · <strong>三个本地存档位</strong>：在「导出 / 导入」里可以把当前进度存到存档位 1–3，随时读取回滚，不占导出文件。<br>
      · <strong>自动备份</strong>：导入存档或重置数据前，会自动把当前进度存一份，之后可在同一面板「恢复」。<br>
      · 换设备或换浏览器请用「导出存档 .json」，角色卡、地图、迷雾、聊天与日志都在里面。</p>
    </div>`,'<button class="btn btn-primary" data-close>明白了</button>');
}

function downloadLog(){
  const txt=state.logs.map(l=>`[${l.time}] ${l.tag} ${l.text}`).join('\n')||'（暂无记录）';
  const blob=new Blob([txt],{type:'text/plain;charset=utf-8'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=`跑团日志_${state.sceneName}_${new Date().toISOString().slice(0,10)}.txt`;
  a.click(); URL.revokeObjectURL(a.href);
  toast('日志已下载');
}
function exportLog(){ downloadLog(); }

/* ---- 存档导出/导入：换设备、换浏览器、误清缓存时的唯一退路 ---- */
function downloadSave(){
  const blob = new Blob([JSON.stringify(state)], {type:'application/json;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `界外_Outsider_${state.sceneName || '未命名'}_${new Date().toISOString().slice(0,10)}.json`;
  a.click(); URL.revokeObjectURL(a.href);
  toast('存档已下载（含角色卡 / 地图 / 聊天）');
}
function importSaveFile(){
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => {
    const f = inp.files && inp.files[0];
    if(!f) return;
    if(f.size > 8 * 1024 * 1024){ toast('文件太大，不像是存档'); return; }
    const rd = new FileReader();
    rd.onload = () => {
      let raw;
      try{
        raw = JSON.parse(String(rd.result));
        if(!raw || typeof raw !== 'object' || !raw.map) throw new Error('bad');
      }catch(e){ toast('不是有效的存档文件'); return; }
      const chars = Array.isArray(raw.chars) ? raw.chars.length : 0;
      const msgs = Array.isArray(raw.messages) ? raw.messages.length : 0;
      openModal('导入存档',
        `<p>将用这份存档覆盖当前数据：角色 ${chars} 名 · 聊天 ${msgs} 条 · 地图 ${raw.map.size || 20}×${raw.map.size || 20}。</p>
         <p class="muted-sm">导入前建议先「导出存档」留一份现状；联机时会同步给同房间的人。</p>`,
        `<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnDoImport">覆盖导入</button>`);
      document.getElementById('btnDoImport').onclick = () => {
        autoBackup('导入存档');
        state = normalizeState(raw);
        state.resetAt = now();          // 联机时让同房间的人整体接受这份存档，而不是做并集
        resetMapHistory();
        save(); renderAll(); closeModal();
        toast('存档已导入');
      };
    };
    rd.readAsText(f);
  };
  inp.click();
}
/* ===== 本地存档位：3 个快照 + 1 份自动备份，防止误操作/误导入丢进度 ===== */
const SLOT_KEYS = ['ew_slot_1','ew_slot_2','ew_slot_3'];
const AUTO_KEY = 'ew_auto_backup';
function readSlot(i){
  try{
    const raw = localStorage.getItem(SLOT_KEYS[i]);
    if(!raw) return null;
    const o = JSON.parse(raw);
    return (o && o.state) ? o : null;
  }catch(e){ return null; }
}
function readAutoBackup(){
  try{
    const raw = localStorage.getItem(AUTO_KEY);
    if(!raw) return null;
    const o = JSON.parse(raw);
    return (o && o.state) ? o : null;
  }catch(e){ return null; }
}
function autoBackup(reason){
  try{ localStorage.setItem(AUTO_KEY, JSON.stringify({ at: now(), reason: reason||'', state })); }catch(e){}
}
function writeSlot(i){
  try{
    localStorage.setItem(SLOT_KEYS[i], JSON.stringify({
      at: now(), name: state.sceneName || '未命名',
      chars: state.chars.length, msgs: state.messages.length, state
    }));
    toast('已保存到存档位 ' + (i+1));
    openExportModal();
  }catch(e){ toast('保存失败：浏览器存储空间可能不够'); }
}
function loadSlot(i){
  const s = readSlot(i);
  if(!s){ toast('这个存档位是空的'); return; }
  openModal('读取存档位 ' + (i+1),
    `<p>将用 <b>${timeStr(new Date(s.at))}</b> 的进度覆盖当前数据：角色 ${s.chars} 名 · 聊天 ${s.msgs} 条 · 场景「${esc(s.name)}」。</p>
     <p class="muted-sm">覆盖前建议先把当前进度存到另一个存档位。</p>`,
    '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnDoLoadSlot">覆盖读取</button>');
  document.getElementById('btnDoLoadSlot').onclick = ()=>{
    state = normalizeState(s.state);
    state.resetAt = now();
    resetMapHistory(); save(); renderAll(); closeModal();
    toast('已读取存档位 ' + (i+1));
  };
}
function clearSlot(i){
  try{ localStorage.removeItem(SLOT_KEYS[i]); }catch(e){}
  openExportModal(); toast('已删除存档位 ' + (i+1));
}
function restoreAutoBackup(){
  const s = readAutoBackup();
  if(!s){ toast('还没有自动备份'); return; }
  openModal('恢复自动备份',
    `<p>备份时间 <b>${timeStr(new Date(s.at))}</b>${s.reason?'（'+esc(s.reason)+' 前）':''}，包含角色 ${s.state.chars? s.state.chars.length:0} 名。</p>
     <p class="muted-sm">恢复会覆盖当前数据，联机时同房间的人也会一起回退。</p>`,
    '<button class="btn" data-close>取消</button><button class="btn btn-primary" id="btnDoRestoreAuto">恢复</button>');
  document.getElementById('btnDoRestoreAuto').onclick = ()=>{
    state = normalizeState(s.state);
    state.resetAt = now();
    resetMapHistory(); save(); renderAll(); closeModal();
    toast('已恢复自动备份');
  };
}

function openExportModal(){
  const auto = readAutoBackup();
  const slots = [0,1,2].map(i=>{
    const s = readSlot(i);
    return `<div class="slot-row">
      <span class="slot-name">存档位 ${i+1}</span>
      <span class="slot-meta">${s ? timeStr(new Date(s.at))+' · 角色 '+s.chars+' · 聊天 '+s.msgs+' 条' : '空'}</span>
      <button class="btn btn-ghost btn-mini" data-slot-save="${i}">保存到此处</button>
      <button class="btn btn-ghost btn-mini" data-slot-load="${i}" ${s?'':'disabled'}>读取</button>
      <button class="btn btn-ghost btn-mini" data-slot-del="${i}" ${s?'':'disabled'}>删除</button>
    </div>`;
  }).join('');
  openModal('导出 / 导入',
    `<p class="muted-sm">「存档」包含角色卡、地图、迷雾、聊天与日志，换设备或换浏览器时用它搬过去；
       「日志」是纯文本战报，方便贴到群里。</p>
     <div class="slot-section">
       <div class="section-label">本地存档位 <span class="muted">存在这台浏览器里，不占导出文件</span></div>
       ${slots}
       <div class="slot-row auto">
         <span class="slot-name">自动备份</span>
         <span class="slot-meta">${auto ? timeStr(new Date(auto.at))+' · '+(auto.reason?esc(auto.reason)+' 前':'自动') : '暂无（导入 / 重置前会自动生成）'}</span>
         <button class="btn btn-ghost btn-mini" id="btnRestoreAuto" ${auto?'':'disabled'}>恢复</button>
       </div>
     </div>`,
    `<button class="btn" data-close>取消</button>
     <button class="btn" id="btnExpLog">导出日志 .txt</button>
     <button class="btn" id="btnExpSave">导出存档 .json</button>
     <button class="btn btn-primary" id="btnImpSave">导入存档</button>`);
  document.getElementById('btnExpLog').onclick = downloadLog;
  document.getElementById('btnExpSave').onclick = downloadSave;
  document.getElementById('btnImpSave').onclick = importSaveFile;
  const body = document.getElementById('modalBody');
  body.onclick = e=>{
    const sv = e.target.closest('[data-slot-save]');
    const ld = e.target.closest('[data-slot-load]');
    const dl = e.target.closest('[data-slot-del]');
    if(sv){ writeSlot(+sv.dataset.slotSave); return; }
    if(ld){ loadSlot(+ld.dataset.slotLoad); return; }
    if(dl){ clearSlot(+dl.dataset.slotDel); return; }
    if(e.target.closest('#btnRestoreAuto')) restoreAutoBackup();
  };
}

function renderRound(){
  const el = document.getElementById('roundTag');
  // COC 按“幕”推进剧情，DND 按“轮”算计先攻回合
  const unit = state.system === 'dnd' ? '轮' : '幕';
  if(el) el.textContent = `第 ${Math.max(1, parseInt(state.round)||1)} ${unit}`;
}
function shortScenarioAction(action,target,routeState,eventPhase){
 const n=state.narrativeNotes;if(!n)return;
 let form='';
 if(action==='item')form='<label>物品保管人<select id="shortOwner">'+state.chars.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select></label><p>发到所选角色背包，并记录在队伍日志；不自动改变HP/SAN。</p>';
 if(action==='record')form='<label>记录机关、阵营或交涉变化<textarea id="shortRecord" maxlength="800" rows="4" placeholder="例如：实际经过的房间编号、棋盘位移、巨人的态度、记忆交换约定"></textarea></label><label>可见性<select id="shortVisibility"><option value="gm">主持人专用</option><option value="public">公开给队伍</option></select></label>';
 if(action==='time')form='<label>确认用时<select id="shortMinutes"><option value="1">1分钟</option><option value="5">5分钟</option><option value="15">15分钟</option><option value="30">30分钟</option><option value="60">1小时</option><option value="180">3小时</option><option value="360">6小时</option></select></label><p>按已发生的调查或赶路确认；不会自动扣血、移动人物或销毁物证。</p>';
 if(action==='finish')form='<label>结局<select id="shortEnding">'+(n.outcomes||[]).map(e=>'<option value="'+e.id+'">'+esc(e.name)+'</option>').join('')+'</select></label><label>队伍选择与未解决事项<textarea id="shortNote" maxlength="600" rows="4"></textarea></label><p>确认后锁定本团调查记录与场景。请先与队伍确认选择。</p>';
 if(action==='transitionReveal'){const t=(n.scenes[n.current].transitions||[]).find(v=>v.id===target);form='<p>'+esc(t?.condition||'主持人确认秘密入口已经发现并开启。')+'</p>'; }
 if(action==='sourceEvent'){const def=n.scenes[n.current].sourceEvents?.find(d=>d.id===target),phase=def?.phases?.find(p=>p.id===eventPhase);form='<p>'+esc(phase?.condition)+'</p>';if(['manifest','appease'].includes(eventPhase)){const list=state.narrativeStage?.elements.filter(e=>e.modelKey&&e.visible&&(eventPhase==='appease'||e.kind==='investigator'))||[];form+='<label>'+(eventPhase==='appease'?'确认实际死亡的生物':'登上平台的角色')+'<select id="sourceEventActor">'+list.map(e=>'<option value="'+esc(e.id)+'">'+esc(e.label)+'</option>').join('')+'</select></label>';}}
 if(action==='sourcePursuit'){form='<p>确认同一只蔓生怪已经沿原地牢通路抵达楼梯入口5尺内，并继续追击；保留伤势，不生成新实例。</p>';}
 if(action==='transitionState'){form='<p>主持人确认'+(routeState==='open'?'开启':'关闭')+'这处活板门；两端共享同一状态。</p>';}
 if(action==='encounterReveal'){const encounter=n.scenes[n.current].encounters?.find(v=>v.id===target);form='<h3>'+esc(encounter?.name)+'</h3><p>'+esc(encounter?.condition)+'</p>'; }
 if(action==='npcReveal'){const npc=(n.npcs||[]).find(v=>v.id===target);form='<h3>'+esc(npc?.name)+'</h3><p>将公开：'+esc(npc?.appearance)+'</p>'; }
 const clue=(n.clues||[]).find(c=>c.id===target);if(clue)form='<h3>'+esc(clue.title)+'</h3><p>'+esc(clue.method)+'</p><p>失败后续：'+esc(clue.failure)+'</p><p>将公开：'+esc(clue.text)+'</p>';
 openModal({encounterReveal:'确认遭遇',sourcePursuit:'确认追击',sourceEvent:'确认原书事件',transitionReveal:'公开通路',transitionState:'确认活板门状态',npcReveal:'介绍人物',record:'记录场景变化',reveal:'确认公开线索',item:'记录队伍物品',time:'确认调查用时',finish:'确认结团'}[action],form+'<p id="shortActionError" role="alert"></p>','<button class="btn" data-close>取消</button><button class="btn btn-primary" id="shortConfirm">确认</button>');
 const operationId=window.StateSync.operationId(),revision=state.roomRevision,expectedScene=n.current,sceneEpoch=state.narrativeStage?.epoch,route=(n.scenes[n.current].transitions||[]).find(t=>t.id===target),expectedRouteState=route&&n.journal?.gmSourceRoutes?.[route.linkId]?.state;
 $('#shortConfirm').onclick=async e=>{const button=e.currentTarget;button.disabled=true;try{const body={action,target,operationId,revision};if(['encounterReveal','sourcePursuit','sourceEvent'].includes(action)){body.confirmed=true;body.expectedScene=expectedScene;body.sceneEpoch=sceneEpoch;}if(action==='sourceEvent'){body.phase=eventPhase;if(eventPhase==='manifest')body.actorId=$('#sourceEventActor').value;if(eventPhase==='appease'){body.subjectId=$('#sourceEventActor').value;body.deathConfirmed=true;}}if(['transitionReveal','transitionState'].includes(action)){body.confirmed=true;body.expectedScene=expectedScene;body.sceneEpoch=sceneEpoch;}if(action==='transitionState'){body.state=routeState;body.expectedState=expectedRouteState;}if(action==='item')body.cid=$('#shortOwner').value;if(action==='time')body.minutes=Number($('#shortMinutes').value);if(action==='record'){body.note=$('#shortRecord').value;body.visibility=$('#shortVisibility').value;}if(action==='finish'){body.target=$('#shortEnding').value;body.note=$('#shortNote').value;}const r=await fetch('api/narrative-action',{method:'POST',headers:roomHeaders(),body:JSON.stringify(body)});const out=await r.json();if(!r.ok)throw Error(out.error);closeModal();}catch(err){if($('#shortActionError'))$('#shortActionError').textContent=err.message;button.disabled=false;}};
}
let travelPending=false;
async function travelToScene(button,scenario){
 if(travelPending?.id===scenario.id&&travelPending.index===scenario.current)return;
 const index=Number(button.dataset.shortScene),target=scenario.scenes[index];
 const previous=state.narrativeStage?.epoch,expectedScene=scenario.current;
 const label=button.textContent;
 const trip={id:scenario.id,index:expectedScene};travelPending=trip;button.disabled=true;button.textContent='正在前往 '+target.name+'…';
 try{
  const r=await fetch('api/narrative-scene',{method:'POST',headers:roomHeaders(),body:JSON.stringify({index,revision:state.roomRevision,operationId:window.StateSync.operationId(),expectedScene,sceneEpoch:previous})});
  const out=await r.json();if(!r.ok)throw Error(out.error||'未能切换场景');
  // The HTTP acknowledgement and room broadcast can arrive in either order.
  for(let n=0;n<40&&state.narrativeScenario?.current===expectedScene;n++)await new Promise(resolve=>setTimeout(resolve,75));
  if(travelPending!==trip||state.narrativeScenario?.id!==scenario.id)return;
  if(state.narrativeScenario.current!==index)throw Error('队伍尚未抵达，请稍后再试');
  const board=window.NarrativeStage?.builderContext().stage();
  if(/^short-[5-8]$/.test(scenario.id)&&board?.src!==target.src&&board?.sceneKey!=='scene:'+target.id)
   throw Error('队伍尚未抵达，请稍后再试');
  toast('已抵达 '+target.name);
 }catch(e){toast(e.message);}
 finally{if(travelPending===trip)travelPending=false;button.disabled=false;button.textContent=label;}
}
function arrangeStoryPanel(){
 const box=$('#shortScenario'),panel=$('#narrativePanel'),tabs=document.querySelector('[data-tab="map"]')?.parentElement;
 if(!box||!panel||!tabs)return;
 const wide=matchMedia('(min-width:1000px)').matches;
 const rail=$('#mapChatDock'),body=box.querySelector('.story-body')||rail?.querySelector('.story-body');
 const active=wide&&!box.hidden&&document.querySelector('#tab-table.active')&&rail;
 if(body){
  if(active&&!body.hidden){
   if(body.parentElement!==rail)rail.insertBefore(body,$('#mapChatContent'));
  }else if(body.parentElement===rail)box.append(body);
 }
 const nav=$('#storyTools');
 if(active){
  if(!nav){
   const tools=document.createElement('div');tools.id='storyTools';
   tools.append(panel.querySelector('.narrative-heading'),panel.querySelector('.narrative-utilities'));
   tabs.append(tools);
  }
 }else if(nav){
  panel.prepend(...nav.children);nav.remove();
 }
}
window.addEventListener('resize',arrangeStoryPanel);
document.addEventListener('click',event=>{if(event.target.closest('[data-tab]'))requestAnimationFrame(arrangeStoryPanel);});
function renderNarrativeScenario(){
 const parent=document.getElementById('narrativeHint');let box=document.getElementById('shortScenario');const scenario=state.narrativeScenario;
 if(!box){box=document.createElement('section');box.id='shortScenario';parent.after(box)}
 const oldBody=document.querySelector('#mapChatDock>.story-body');if(oldBody)box.append(oldBody);
 box.hidden=!scenario||!isNarrative();if(box.hidden){arrangeStoryPanel();return;}
 const current=scenario.scenes[scenario.current],notes=state.isGM?state.narrativeNotes:null,j=scenario.journal||{clues:[],items:[],minutes:0,status:'open'},finished=j.status==='finished';
 const records=(j.clues.length||j.items.length||j.events?.length);
 let html='<small>'+esc(scenario.title)+' · '+j.minutes+' 分钟'+(finished?' · 已结团':'')+'</small>';
 if(current.description&&current.description!==current.name)html+='<p>'+esc(current.description)+'</p>';
 if(current.objective&&state.isGM)html+='<p class="act-goal">本幕目标 · '+esc(current.objective)+'</p>';
 html+=(scenario.npcs||[]).map(n=>'<p>'+esc(n.name)+'：'+esc(n.appearance)+'</p>').join('');
 if(records)html+='<details class="story-records"><summary>队伍记录 · '+j.clues.length+'条线索 · '+j.items.length+'件物品</summary>'+j.clues.map(c=>'<p><strong>'+esc(c.title)+'</strong>：'+esc(c.text)+'</p>').join('')+j.items.map(i=>'<p>'+esc(i.name+' · 保管：'+i.owner)+'</p>').join('')+(j.events||[]).map(e=>'<p>'+esc(e.text)+'</p>').join('')+'</details>';
 if(notes&&!finished){for(const def of notes.scenes[scenario.current].sourceEvents||[]){const status=notes.journal.gmSourceEvents?.[def.id]?.status;for(const phase of def.phases||[]){const show=phase.id==='manifest'&&!status||['appease','deny'].includes(phase.id)&&status==='manifested'||phase.id==='defeated'&&!['appeased','defeated'].includes(status)&&[...(state.narrativeStage?.elements||[]),...Object.values(notes.stageSnapshots||{}).flatMap(s=>s.elements||[])].some(e=>e.sourceInstance===def.moundInstance&&e.hp===0);if(show)html+='<button class="btn" data-short-action="sourceEvent" data-target="'+esc(def.id)+'" data-event-phase="'+esc(phase.id)+'">'+esc(phase.name)+'</button>';}}const pursuit=notes.scenes[scenario.current].sourcePassages;if(pursuit&&notes.journal.gmSourceEncounters?.[pursuit.instance]&&notes.journal.gmSourceEncounters[pursuit.instance].scene!==scenario.current)html+='<button class="btn" data-short-action="sourcePursuit" data-target="'+esc(pursuit.instance)+'">确认蔓生怪沿原楼梯追击</button>';html+=(notes.scenes[scenario.current].encounters||[]).map(e=>'<button class="btn" data-short-action="encounterReveal" data-target="'+esc(e.id)+'">确认 '+esc(e.name)+' 遭遇</button>').join('');html+='<details><summary>机关、阵营与游戏时钟</summary>'+(notes.journal.gmTimers||[]).map(t=>'<p>'+esc(t.id)+' · '+(t.fired?'已到时':Math.max(0,t.end-j.minutes)+'分钟后到时')+' · '+esc(t.gmText)+'</p>').join('')+(notes.journal.gmRecords||[]).map(r=>'<p>'+esc(r.scene)+' · '+r.minutes+'分钟：'+esc(r.text)+'</p>').join('')+'<button class="btn" data-short-action="record">记录场景变化</button></details>';html+='<details><summary>主持专用 · 人物、线索与失败后续</summary><p>'+esc(notes.secret)+'</p><p>'+esc(notes.guidance)+'</p>'+(notes.npcs||[]).filter(n=>n.scene===scenario.current).map(n=>(!(j.introducedNPCs||[]).includes(n.id)?'<button class="btn" data-short-action="npcReveal" data-target="'+n.id+'">向队伍介绍 '+esc(n.name)+'</button>':'<p>已向队伍介绍</p>')+'<h4>'+esc(n.name)+'</h4><p>动机：'+esc(n.motive)+'</p><p>知情：'+esc(n.knows)+'</p><p>交谈：'+esc(n.approach)+'</p>').join('')+(notes.clues||[]).filter(c=>c.scene===scenario.current).map(c=>'<p><strong>'+esc(c.title)+'</strong> · '+esc(c.method)+'</p><p>失败后续：'+esc(c.failure)+'</p>'+(!j.clues.some(v=>v.id===c.id)?'<button class="btn" data-short-action="reveal" data-target="'+c.id+'">确认发现并公开</button>':'<p>已记录</p>')).join('')+'<p>'+esc(notes.ending)+'</p>'+((notes.evidenceGuide||[]).map(r=>'<h4>关键结论：'+esc(r.conclusion)+'</h4><p>'+esc(r.clues.map(id=>(notes.clues||[]).find(c=>c.id===id)?.title||id).join(' / '))+'</p><p>'+esc(r.fallback)+'</p>').join(''))+'<p>'+esc(notes.knowledgeLimits||'')+'</p><p>'+esc(notes.violencePlan||'')+'</p><p>'+esc(notes.safety||'')+'</p></details><div class="short-scene-actions">'+(notes.scenes[scenario.current].transitions||[]).filter(t=>t.secret&&!(j.revealedTransitions||[]).includes(t.id)&&(!t.discoverFrom||t.discoverFrom===notes.scenes[scenario.current].id)).map(t=>'<button class="btn" data-short-action="transitionReveal" data-target="'+t.id+'">公开通往 '+esc(notes.scenes[t.to].name)+' 的通路</button>').join('')+(notes.scenes[scenario.current].transitions||[]).filter(t=>t.linkId&&notes.journal?.gmSourceRoutes?.[t.linkId]).map(t=>{const open=notes.journal.gmSourceRoutes[t.linkId].state==='open';return '<button class="btn" data-short-action="transitionState" data-target="'+esc(t.id)+'" data-route-state="'+(open?'closed':'open')+'">'+(open?'关闭':'开启')+'活板门</button>';}).join('')+current.connections.map(i=>'<button class="btn" data-short-scene="'+i+'">带队前往 '+esc(scenario.scenes[i].name)+'</button>').join('')+(notes.items||[]).filter(i=>i.scene===scenario.current&&!j.items.some(v=>v.id===i.id)).map(i=>'<button class="btn" data-short-action="item" data-target="'+i.id+'">记录 '+esc(i.name)+'</button>').join('')+(notes.outcomes?'<button class="btn" data-short-action="time">确认用时</button><button class="btn" data-short-action="finish">结团</button>':'')+'</div>';}
 if(j.summary)html+='<details open><summary>结团总结 · '+esc(j.summary.outcome)+'</summary><p>'+esc(j.summary.text)+'</p><p>'+esc(j.summary.note)+'</p><button class="btn" id="shortExport">下载结团记录</button></details>';
 const sceneIdentity=JSON.stringify([state.roomKey,state.resetAt,scenario.id,scenario.current]);
 const entered=box.dataset.storyScene!==sceneIdentity;
 const expanded=finished||(state.isGM?!!box.querySelector('.story-fold')?.open:entered?(!j.battle&&!!current.description&&current.description!==current.name):box.querySelector('.story-fold')?.open);
 const recordsOpen=records&&!entered&&box.querySelector('.story-records')?.open;
 box.dataset.storyScene=sceneIdentity;
 box.innerHTML='<details class="story-fold" '+(expanded?'open':'')+'><summary>'+esc(current.name)+(j.clues.length?' · '+j.clues.length+' 条线索':'')+'</summary><div class="story-body">'+html+'</div></details>';
 if(recordsOpen)box.querySelector('.story-records').open=true;
 const quick=document.createElement('div');quick.className='story-quick';
 if(!j.battle){
  const routes=[...box.querySelectorAll('[data-short-scene]')];
  if(routes.length>2){
   const menu=document.createElement('select');
   menu.className='btn';menu.setAttribute('aria-label','带队前往');
   menu.add(new Option('带队前往…',''));
   for(const button of routes){
    const index=button.dataset.shortScene;
    menu.add(new Option(scenario.scenes[index].name,index));
    button.remove();
   }
   menu.onchange=async()=>{
    const button=routes[menu.selectedIndex-1];
    if(!button)return;
    menu.disabled=true;
    try{await travelToScene(button,scenario);}
    finally{menu.selectedIndex=0;menu.disabled=false;}
   };
   quick.append(menu);
  }else quick.append(...routes);
 }
 if(!state.isGM)StoryActions.render(quick,scenario,()=>state,()=>toggleMapChat(true),toast);
 box.append(quick);
 // Keep the scene title and travel row above the variable-height notes.
 const fold=box.querySelector('.story-fold');
 if(!finished){
  const body=fold.querySelector('.story-body');
  body.hidden=!fold.open;
  fold.ontoggle=()=>{if(!fold.isConnected)return;body.hidden=!fold.open;arrangeStoryPanel();};
  box.append(body);
  if(state.isGM&&quick.querySelector('[data-short-scene],select'))quick.classList.add('story-travel');
 }
 renderStoryBattle(box,j,finished,{state,esc,openModal,closeModal,roomHeaders,toast});
 box.querySelectorAll('[data-short-action]').forEach(button=>button.onclick=()=>shortScenarioAction(button.dataset.shortAction,button.dataset.target,button.dataset.routeState,button.dataset.eventPhase));
 box.querySelectorAll('[data-short-scene]').forEach(button=>button.onclick=()=>travelToScene(button,scenario));
 const download=box.querySelector('#shortExport');arrangeStoryPanel();if(download)download.onclick=()=>{const content=JSON.stringify({title:scenario.title,journal:j},null,2),url=URL.createObjectURL(new Blob([content],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=scenario.title+'-结团记录.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
}

let characterSetupOpen=false;
const placedOnEntry=new Set();
function placeOnEntry(){
 if(!personalTable()||!window.NarrativeStage||!isNarrative()||!state.narrativeStage||window.EW_NET?.enabled&&!EW_NET.synced)return;
 const c=state.chars.find(c=>(c.system||'coc')===state.system&&canControlChar(c));
 if(!c||placedOnEntry.has(c.id))return;
 placedOnEntry.add(c.id);
 if(!state.narrativeStage.elements.some(e=>e.cid===c.id&&e.visible)){
  state.activeCharId=c.id;NarrativeStage.placeOwn();
 }
}
function personalTable(){
 const q=new URLSearchParams(location.search);
 return !q.has('prepare')&&(!state.isGM||state.singleSession||(!q.has('room')&&state.playMode==='narrative'));
}
function needsCharacterSetup(){if(!personalTable())return false;if(new URLSearchParams(location.search).get('room')&&(!window.EW_NET?.enabled||!window.EW_NET.synced))return false;return !state.chars.some(c=>(c.system||'coc')===state.system&&canControlChar(c));}
function ensureCharacterSetup(){if(document.readyState==='loading'&&!window.NarrativeStage)return;const needed=needsCharacterSetup();document.body.classList.toggle('character-setup',needed);if(!needed){if(characterSetupOpen){characterSetupOpen=false;document.getElementById('modalClose').onclick=closeModal;}placeOnEntry();return;}if(characterSetupOpen)return;characterSetupOpen=true;openCharModal(null);document.getElementById('modalTitle').textContent=state.system==='dnd'?'第一步 · 创建冒险者':'第一步 · 创建调查员';const cancel=document.querySelector('#modalFoot [data-close]');if(cancel){cancel.removeAttribute('data-close');cancel.textContent='返回首页';cancel.onclick=()=>{location.href='home.html';};}document.getElementById('modalClose').onclick=()=>{if(needsCharacterSetup())location.href='home.html';else closeModal();};}
function renderAll(){
  const slotPanel=document.querySelector('#modalBackdrop.show #slotPanel');
  if(slotPanel&&!slotPanel.dataset.busy){
   const actor=state.chars.find(c=>c.id===slotPanel.dataset.cid);
   const latest=DndSlots.read(state.slotBook,actor);
   if(!latest||!canControlChar(actor))closeModal();
   else if(latest.revision!==Number(slotPanel.dataset.revision))openSlots(actor.id,slotPanel.dataset.quick==='1');
  }
  renderNarrativeScenario();
  syncSceneInput();
  renderRound();
  applySystem(false); updateGM(); renderDicePanel(); renderChars(); renderChat(); renderLog(); renderMap(); renderInitBar(); updatePlayMode();window.NarrativeStage?.render(state);window.SessionDesktop?.render(state);window.SessionBattleUI?.render(state);ensureCharacterSetup();
}
// 场景名输入框：正在输入时不回写，否则联机同步会把光标顶到末尾
function syncSceneInput(){
  const el = $('#sceneName');
  if(!el || document.activeElement===el) return;
  if(el.value !== state.sceneName) el.value = state.sceneName;
}

/* ---------- 对外接口（供 online.js 联机层使用） ---------- */
window.EW = {
  createSoloHero:()=>{if(state.isGM&&state.system==='dnd'&&(state.singleSession||!window.EW_NET?.enabled)&&!state.chars.some(c=>c.system==='dnd'))openCharModal(null);},
  openMapClue:target=>shortScenarioAction('reveal',target),openModal,closeModal,save,roomHeaders,sceneMeta,cellPx,backup:()=>autoBackup('创建游戏地形'),ensureCharacterSetup,openActionCheck,sendProposal,openNarrativeCheck,openCharacterRoster,askFromConversation,openConversation:()=>toggleMapChat(true),

  applyRemoteState,
  showMapPing,
  setSession:(session)=>{UID=session.uid;window.EW_UID=UID;state.isGM=session.role==='gm';updateGM();},
  getState: ()=>state,
  getSyncState:()=>StateSync.pack(state),
  renderAll,
  toast,
  // 进入一个还没有任何进度的新房间：保留本地角色卡/笔记/地图，清掉别的房间的聊天与日志
  beginFreshRoom:()=>{
    if(window.EW_NET && window.EW_NET.role!=='gm'){state.chars=[];state.activeCharId=null;}
    state.messages = [];
    state.logs = [];
    state.gmOutput = '';
    state.resetAt = 0;
    resetMapHistory();
    save(); renderAll();
  },
  hint: (text)=>{
    pushMessage({ type:'sys', text, self:false });
  }
};

/* ---------- 启动 ---------- */
// 首页选择的世界（?system=coc|dnd）决定本次进入的体系；联机房间状态随后会覆盖它
(function applyEntrySystem(){
  try{
    const entry=new URLSearchParams(location.search);
    if(!entry.get('room')&&entry.get('setup')==='1'){
     if(state.chars.length||state.messages.length||state.scriptWorld)autoBackup('开始新的单机会话');
     state=defaultState();state.system=entry.get('system')==='dnd'?'dnd':'coc';state.playMode='narrative';state.sessionDifficulty='normal';state.hostMode='human';state.isGM=true;
     const url=new URL(location.href);for(const key of ['setup','playMode','difficulty','players'])url.searchParams.delete(key);history.replaceState(null,'',url.pathname+url.search);
    }
    if(new URLSearchParams(location.search).get("room"))state.isGM=false;else if(entry.get("prepare")==="1"){state.isGM=true;state.hostMode="human";state.autoCheck=false;}
    if(!state.map.bg?.src&&!state.map.tokens.length&&!Object.keys(state.map.cells).length&&!state.map.at){state.map.bg={src:'assets/maps/stage/blank.svg',fit:'contain',dim:0};state.sceneName='跑团桌面';}
    const sys = new URLSearchParams(location.search).get('system');
    if(sys==='coc' || sys==='dnd'){
      state.system = sys;
      const first = state.chars.find(c=>c.system===sys);
      state.activeCharId = first ? first.id : null;
    }
  }catch(e){}
})();
bind();
renderAll();
save();
toast((state.system==='dnd'?'龙与地下城':'克苏鲁的呼唤')+' · 跑团桌面已就绪');

// 玩家在进入桌面前完成角色创建，联机同步后由renderAll执行同一入口。
window.addEventListener('DOMContentLoaded',ensureCharacterSetup,{once:true});
})();

