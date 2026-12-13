/* ============ 界外 / Outsider · 联机适配层 v2 ============
 * 本地打开（无 ?room 参数）：完全不介入，保持单机版行为。
 * 联机模式（URL 带 ?room=xxx&nick=yyy）：连接 WebSocket，全量状态同步。
 * 依赖：app.js 暴露的 window.EW / window.EW_UID。
 *
 * v2 关键修正：
 *  1) 连接后必须等 init 到齐（synced）才允许广播 —— v1 在 onopen 里就 pushMessage 建了一条系统消息，
 *     立刻把本地（可能为空/属于别的房间的）状态全量推给服务器，等于"谁最后进入房间，谁就抹掉全房间进度"。
 *  2) 进房/离开的系统提示不再写进聊天记录（v1 每个客户端各写一条并广播，导致 N 份重复），
 *     改为状态栏 + toast。
 *  3) 带上 uid，暗骰才能按人过滤；同时用于判断消息是否"自己发的"。
 *  4) 断线重连指数退避；重连后主动 sync，避免长时间离线后状态分叉。
 *  5) 广播做 120ms 合并，避免边打字边把整份状态刷到服务器。
 */
(function () {
  'use strict';

  const params = new URLSearchParams(location.search);
  const room = (params.get('room') || '').trim();
  if (!room) {                       // 单机模式：不加载联机层
    window.EW_NET = { enabled: false, synced: false, applying: false, broadcast: function () {} };
    return;
  }

  const nick = (params.get('nick') || '调查员').trim().slice(0, 20);
  const uid = window.EW_UID || params.get('uid') || 'u_anon';
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  // WebSocket 路径跟随当前页面目录：/rpg/ 下连 /rpg/ws，根路径连 /ws（兼容端口直连）
  let baseDir = location.pathname;
  if (!baseDir.endsWith('/')) baseDir = (baseDir.slice(0, baseDir.lastIndexOf('/') + 1) || '/');
  const wsUrl = `${proto}//${location.host}${baseDir}ws?room=${encodeURIComponent(room)}` +
    `&nick=${encodeURIComponent(nick)}&uid=${encodeURIComponent(uid)}`;

  let ws = null, reconnectTimer = null, tries = 0, lastRev = 0;
  let sendTimer = null, pending = false, closing = false;

  window.EW_NET = {
    enabled: true,
    synced: false,          // init 之前一律不广播
    applying: false,
    room: room,
    nick: nick,
    uid: uid,
    sessionStart: Date.now(),   // 本次页面会话起点：只允许并回这之后自己发的消息
    broadcast: function () {
      if (!window.EW_NET.synced) return;
      pending = true;
      clearTimeout(sendTimer);
      sendTimer = setTimeout(flushSend, 120);      // 合并高频写入（打字 / 拖棋子）
    }
  };

  function flushSend() {
    clearTimeout(sendTimer);
    if (!pending) return;
    pending = false;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        // 发送时刻取最新状态，而不是入队时的快照（期间可能已合并了别人的更新）
        ws.send(JSON.stringify({ type: 'state', state: window.EW.getState(), rev: lastRev }));
      } catch (e) { /* 下一轮重连会补 */ }
    }
  }

  function setStatus(text) {
    const el = document.getElementById('netStatus');
    if (el) el.textContent = text;
  }
  function injectBar() {
    if (document.getElementById('netBar')) return;
    const bar = document.createElement('div');
    bar.id = 'netBar';
    bar.style.cssText = 'position:fixed;top:70px;right:12px;z-index:40;display:flex;gap:6px;align-items:center;' +
      'background:#1b171f;border:1px solid #4a3b28;border-radius:20px;padding:5px 12px;font-size:11px;color:#c8a45c;' +
      'box-shadow:0 4px 16px rgba(0,0,0,.5)';
    bar.innerHTML = `<span style="color:#8a7040">房间</span><strong id="netRoom"></strong>` +
      `<span style="color:#8a7040">·</span><span id="netStatus">连接中…</span>` +
      `<button id="netCopy" title="复制邀请链接" style="background:#2a242e;border:1px solid #4a3b28;color:#c8a45c;` +
      `border-radius:12px;padding:2px 9px;cursor:pointer;font-size:11px">复制邀请</button>`;
    document.body.appendChild(bar);
    document.getElementById('netRoom').textContent = room;   // 用 textContent，避免房间名被当成 HTML
    document.getElementById('netCopy').onclick = function () {
      const link = location.href;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(link)
          .then(function () { window.EW.toast('邀请链接已复制'); })
          .catch(function () { window.EW.toast('复制失败，请手动复制地址栏'); });
      } else { window.EW.toast('请手动复制地址栏链接'); }
    };
  }

  function connect() {
    injectBar();
    setStatus(tries ? `重连中（第 ${tries} 次）…` : '连接中…');
    try { ws = new WebSocket(wsUrl); }
    catch (e) { setStatus('连接失败'); scheduleReconnect(); return; }

    ws.onopen = function () {
      tries = 0;
      setStatus('已连接，同步中…');
    };

    ws.onmessage = function (ev) {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }

      if (msg.type === 'init') {
        lastRev = msg.rev || 0;
        if (msg.state) {
          window.EW.applyRemoteState(msg.state);   // 房间已有进度：以服务器为准
        } else {
          window.EW.beginFreshRoom();              // 新房间：用本地角色/笔记播种，但清掉旧聊天
        }
        window.EW_NET.synced = true;
        setStatus('已连接 · ' + ((msg.peers && msg.peers.length) || 1) + ' 人在线');
        window.EW.toast('已进入房间「' + room + '」');
      } else if (msg.type === 'state') {
        lastRev = msg.rev || lastRev;
        // 自己推上去的状态被服务器原样回传，不需要再套一遍（否则打字时输入框光标会跳）
        if (msg.fromUid === uid) { setStatus('已连接 · ' + ((msg.peers && msg.peers.length) || 1) + ' 人在线'); return; }
        window.EW.applyRemoteState(msg.state);
        setStatus('已连接 · ' + ((msg.peers && msg.peers.length) || 1) + ' 人在线');
      } else if (msg.type === 'peer') {
        setStatus('已连接 · ' + ((msg.peers && msg.peers.length) || 1) + ' 人在线');
        if (msg.note) window.EW.toast(msg.note);   // 只做提示，不写进聊天记录
      } else if (msg.type === 'error') {
        setStatus('服务器：' + (msg.message || '未知错误'));
      } else if (msg.type === 'pong') { /* 心跳 */ }
    };

    ws.onclose = function () {
      window.EW_NET.synced = false;   // 断线后停止广播，避免用旧状态覆盖房间
      setStatus('连接已断开');
      if (!closing) scheduleReconnect();
    };
    ws.onerror = function () { setStatus('连接异常'); };
  }

  function scheduleReconnect() {
    clearTimeout(reconnectTimer);
    tries ++;
    const delay = Math.min(15000, 1000 * Math.pow(1.6, Math.min(tries, 6)));
    reconnectTimer = setTimeout(connect, delay);
  }

  // 心跳保活
  setInterval(function () {
    if (ws && ws.readyState === WebSocket.OPEN) {
      try { ws.send(JSON.stringify({ type: 'ping' })); } catch (e) {}
    }
  }, 25000);

  window.addEventListener('beforeunload', function () {
    closing = true;
    flushSend();      // 关页面前把最后一次改动推出去
    if (ws) { try { ws.close(); } catch (e) {} }
  });

  // app.js 已先加载并完成初始化，这里直接连接
  connect();
})();
