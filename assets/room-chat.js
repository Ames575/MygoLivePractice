'use strict';

window.__I18N?.register?.({
  '太顶了！！': 'うおおお！',
  '跳起来！': '跳べー！',
  '你已被禁言': 'チャットの送信が制限されています',
  '连接恢复后再发送': '再接続してから送信してください',
  '消息未发送，请重试': '送信できませんでした。もう一度お試しください',
  '消息未确认，请核对后再发送': '送信を確認できません。履歴を確認してから再送してください',
  '聊天暂时无法保存，消息未发送': 'チャットを保存できなかったため、送信されませんでした',
});

// The room relay owns chat history. Only confirmed messages enter the local log
// when the peer negotiated chat_ack.
window.createRoomChat = function ({sender, inRoom, connected, submit, tell, queueViewportResize}) {
  const byId = id => document.getElementById(id);
  const log = byId('chatLog');
  const box = byId('chatBox');
  const toggle = byId('chatBtn');
  const input = byId('chatIn');
  const bubble = byId('myBubTxt');
  const badge = byId('chatBadge');
  let unread = 0, bubbleTimer, lastBubble = null;

  function refreshBadge() {
    badge.hidden = unread <= 0;
    badge.textContent = unread > 99 ? '99+' : String(unread);
  }

  function append(line, scrollToEnd = false) {
    const nearEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 48;
    log.appendChild(line);
    while (log.childNodes.length > 80) log.firstChild.remove();
    if (scrollToEnd || nearEnd) log.scrollTop = log.scrollHeight;
  }

  // Only redraw system labels that opt in. Keep chat text, names and drafts intact.
  const systemLabels = new WeakMap();
  function system(text) {
    const line = document.createElement('div');
    line.className = 'cm sys';
    if (typeof text === 'function') {
      systemLabels.set(line, text);
      line.textContent = text();
    } else line.textContent = text;
    append(line);
  }

  const replies = Array.from(byId('chatQuick').querySelectorAll('button[data-q]'),
    button => [button, button.dataset.q]);
  function syncLanguage() {
    for (const [button, original] of replies) {
      button.dataset.q = button.textContent = __T(original);
    }
    for (const line of log.children) {
      const label = systemLabels.get(line);
      if (label) line.textContent = label();
    }
  }
  window.addEventListener('langchange', syncLanguage);
  syncLanguage();

  function add(name, color, text, isSelf) {
    const line = document.createElement('div');
    line.className = 'cm';
    const dot = document.createElement('i');
    dot.className = 'cd';
    dot.style.background = /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#77bbdd';
    const now = new Date();
    const time = [now.getHours(), now.getMinutes()].map(n => String(n).padStart(2, '0')).join(':');
    line.append(dot);
    for (const [key, value] of [
      ['cn', String(name || __T("ゲスト")).slice(0, 12)],
      ['ct', time],
      ['cx', String(text || '').slice(0, 100)],
    ]) {
      const span = document.createElement('span');
      span.className = key;
      span.textContent = value;
      line.append(span);
    }
    append(line, isSelf);
    if (!isSelf && !box.classList.contains('open')) {
      unread++;
      refreshBadge();
    }
    return line;
  }

  function showPeer(peer, text) {
    if (!peer?.bubEl) return;
    peer.bubEl.textContent = String(text || '').slice(0, 36);
    peer.bubEl.classList.add('show');
    clearTimeout(peer.bubT);
    peer.bubT = setTimeout(() => peer.bubEl?.classList.remove('show'), 4500);
  }

  function openChat(on) {
    box.classList.toggle('open', on);
    document.documentElement.classList.toggle('chat-open', on);
    toggle.classList.toggle('on', on);
    toggle.setAttribute('aria-expanded', String(on));
    if (on) {
      unread = 0;
      refreshBadge();
      log.scrollTop = log.scrollHeight;
    }
  }

  function clearBubble() {
    clearTimeout(bubbleTimer);
    lastBubble = null;
    bubble.classList.remove('show');
  }

  function reset() {
    log.textContent = '';
    unread = 0;
    refreshBadge();
    openChat(false);
    byId('myBub').style.display = 'none';
    clearBubble();
  }

  const pending = new Map();
  let acknowledgements = false;
  let lastSend = -Infinity;

  function display(item) {
    item.line = add(item.n, item.c, item.m, true);
    lastBubble = item;
    bubble.textContent = item.m.slice(0, 36);
    bubble.classList.add('show');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(clearBubble, 4500);
  }

  function settle(ref, failure) {
    const item = pending.get(ref);
    if (!item) return false;
    clearTimeout(item.timer);
    pending.delete(ref);
    if (!failure) {
      if (!item.line) display(item);
    } else {
      item.line?.remove();
      if (item === lastBubble) clearBubble();
      if (item.draft && !input.value) {
        input.value = item.draft;
        tell(__T(failure));
      } else {
        // A delayed reply must not overwrite another draft.
        const text = item.m;
        system(() => __T(failure) + ' · ' + text);
      }
    }
    return true;
  }

  function send(raw, typed) {
    const text = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 100);
    if (!text) return;
    if (!inRoom()) return tell(__T("ルームに入るとチャットできます"));
    if (window.RoomVoice?.textMuted) return tell(__T('你已被禁言'));
    if (!connected()) return tell(__T('连接恢复后再发送'));
    const now = performance.now();
    if (now - lastSend < 500) return tell(__T("送信が早すぎます（0.5秒ほど待ってね）"));
    const payload = {n: sender.name || __T("ゲスト"), c: sender.color, m: text};
    const ref = submit(payload);
    if (!ref) return tell(__T('消息未发送，请重试'));
    lastSend = now;
    const item = {...payload, draft: typed ? raw : ''};
    pending.set(ref, item);
    if (typed) {
      input.value = '';
      input.blur();
    }
    // Older relays send only negative replies. Keep the line reversible.
    if (!acknowledgements) display(item);
    item.timer = setTimeout(() => {
      settle(ref, item.line ? null : '消息未确认，请核对后再发送');
    }, 10000);
  }

  function reply(message) {
    if (message.event !== 'phx_reply' || !pending.has(message.ref)) return false;
    const {status, response} = message.payload || {};
    const reason = response?.reason;
    const failure = reason === 'chat_muted' ? '你已被禁言' :
      reason === 'chat_storage_unavailable' ? '聊天暂时无法保存，消息未发送' : '消息未发送，请重试';
    return settle(message.ref, status === 'ok' ? null : failure);
  }

  function disconnect(leave) {
    for (const [ref, item] of pending) {
      settle(ref, item.line ? null : '消息未确认，请核对后再发送');
    }
    acknowledgements = false;
    if (leave) {
      lastSend = -Infinity;
      clearBubble();
    }
  }

  if (window.ResizeObserver) new ResizeObserver(queueViewportResize).observe(byId('view'));
  const viewport = window.visualViewport;
  if (viewport) {
    const updateKeyboardInset = () => {
      const inset = document.activeElement === input
        ? Math.max(0, innerHeight - viewport.height - viewport.offsetTop) : 0;
      document.documentElement.style.setProperty('--chat-keyboard-inset', inset + 'px');
    };
    viewport.addEventListener('resize', updateKeyboardInset);
    viewport.addEventListener('scroll', updateKeyboardInset);
    input.addEventListener('blur', updateKeyboardInset);
  }
  toggle.addEventListener('click', () => openChat(!box.classList.contains('open')));
  byId('chatMin').addEventListener('click', () => openChat(false));
  byId('chatSend').addEventListener('click', () => send(input.value, true));
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      send(input.value, true);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      input.blur();
    }
  });
  byId('chatQuick').addEventListener('click', event => {
    const button = event.target.closest('button[data-q]');
    if (!button) return;
    send(button.dataset.q, false);
    button.blur();
  });

  return {
    add, system, showPeer, open: openChat, reset, reply, disconnect,
    join(capabilities) { acknowledgements = capabilities?.includes('chat_ack') === true; },
    get myBubOn() { return !!lastBubble; },
  };
};
