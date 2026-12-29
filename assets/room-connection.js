'use strict';
// One active game socket. Timers and callbacks belong to that socket alone.
window.createRoomConnection = function ({
  room, capabilities, isAdmin, inRoom, onJoin, onMessage, onDisconnect, onRetry, onEnd,
}) {
  let deadline, heartbeat, probeTimer, resume, retryTimer, tries = 0, ready = false;
  let videoDeadline = null;
  const clock = window.RoomClock;

  // Per-page cooldown only for transport failures. A deliberate room refusal
  // stays authoritative and says nothing about the health of this route.
  const directCooldownMs = 5 * 60 * 1000;
  let directRetryAt = 0;

  function directEndpoint() {
    if (location.protocol !== 'https:' || isAdmin() || performance.now() < directRetryAt) return null;
    const value = document.querySelector('meta[name="mygo-direct-wss"]')?.content;
    if (!value) return null;
    try {
      const url = new URL(value);
      if (url.protocol === 'wss:' && !url.username && !url.password && !url.hash) return url;
    } catch {}
    return null;
  }

  function clearVideoDeadline() {
    clearTimeout(videoDeadline);
    videoDeadline = null;
  }

  function close(leave = false) {
    clearTimeout(deadline);
    clearVideoDeadline();
    clearTimeout(retryTimer);
    clearInterval(heartbeat);
    clearTimeout(probeTimer);
    if (resume) document.removeEventListener('visibilitychange', resume);
    resume = null;
    if (leave) clock.reset();
    const ws = room.ws;
    room.ws = null;
    room.joined = ready = false;
    onDisconnect(leave);
    if (!ws) return;
    if (leave && ws.readyState === WebSocket.OPEN && room.topic) {
      try {
        ws.send(JSON.stringify({topic: room.topic, event: 'phx_leave', payload: {}, ref: String(++room.refN)}));
      } catch {}
    }
    ws.close();
  }

  function retry(staleJoin = false) {
    close();
    if ((!inRoom() && !staleJoin) || tries >= 5) {
      onEnd(inRoom() ? 'disconnected' : 'unavailable');
      return;
    }
    onRetry();
    retryTimer = setTimeout(() => open(null, staleJoin), 1500 * ++tries);
  }

  function open(preferred = null, staleJoin = false) {
    const start = performance.now();
    const same = new URL('/realtime', location.origin);
    same.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const direct = preferred && start >= directRetryAt && !isAdmin() && preferred.href !== same.href;
    const times = {route: direct ? 'direct' : 'same-origin'};
    const elapsed = () => Math.round(performance.now() - start);
    function report(result) {
      // Local diagnostics only. No room, player, or endpoint identifiers.
      window.dispatchEvent(new CustomEvent('roomconnectiontiming', {
        detail: {...times, result, elapsed: elapsed()},
      }));
    }

    let ws, joinRef, sentAt, needsMedia;
    const probes = new Map();
    function ping(timed) {
      if (room.ws !== ws || ws.readyState !== WebSocket.OPEN) return;
      const ref = String(++room.refN);
      const media = window.RoomMedia?.state;
      const payload = {};
      if (ready && media?.ready && media.video && Number.isSafeInteger(media.revision)) {
        payload.media_revision = media.revision;
        // A stream can outlive a half-open room socket. Bound that window
        // without timing out throttled background tabs or legacy relays.
        if (timed && videoDeadline === null && !document.hidden) {
          videoDeadline = setTimeout(() => {
            videoDeadline = null;
            if (!document.hidden && window.RoomMedia?.state.video) lost('video-heartbeat-timeout');
          }, 8000);
        }
      }
      if (timed) {
        const t = performance.now();
        for (const [id, sent] of probes) if (t - sent > 3000) probes.delete(id);
        probes.set(ref, t);
      }
      try {
        ws.send(JSON.stringify({topic: 'phoenix', event: 'heartbeat', payload, ref}));
      } catch { lost('heartbeat-error'); }
    }
    function burst(count) {
      if (room.ws !== ws) return;
      if (count > 1) probeTimer = setTimeout(() => burst(count - 1), 180);
      ping(true);
    }
    function startHeartbeat(timed) {
      if (!timed) {
        heartbeat = setInterval(() => ping(false), 25000);
        return;
      }
      let tick = 0;
      heartbeat = setInterval(() => {
        if (++tick % 3 === 0 || window.RoomMedia?.state.video) ping(true);
      }, 5000);
      // Join itself is the first sample. Never hold the roster or media on calibration.
      probeTimer = setTimeout(() => burst(7), 180);
      resume = () => {
        clearVideoDeadline();
        if (document.hidden || room.ws !== ws) return;
        clearTimeout(probeTimer);
        probes.clear();
        clock.refresh();
        burst(4);
      };
      document.addEventListener('visibilitychange', resume);
    }
    function lost(reason) {
      if (room.ws !== ws) return;
      report(reason);
      if (direct) {
        directRetryAt = performance.now() + directCooldownMs;
        close();
        open(null, sentAt != null);
      } else retry();
    }
    function expect(phase, timeout) {
      clearTimeout(deadline);
      deadline = setTimeout(() => lost(phase + '-timeout'), timeout);
    }

    try {
      ws = new WebSocket(direct ? preferred : same);
    } catch {
      report('constructor-error');
      if (direct) {
        directRetryAt = performance.now() + directCooldownMs;
        open();
      } else retry();
      return;
    }
    room.ws = ws;
    expect('handshake', direct ? 1800 : 8000);

    ws.onopen = () => {
      if (room.ws !== ws) return;
      times.open = elapsed();
      expect('join', 5000);
      sentAt = performance.now();
      joinRef = String(++room.refN);
      try {
        ws.send(JSON.stringify({
          topic: room.topic, event: 'phx_join', ref: joinRef,
          payload: {config: {presence: {key: room.myPid}}, capabilities,
            ...(room.joinExisting ? {join_existing: true} : {})},
        }));
      } catch {
        lost('join-send-error');
        return;
      }
    };

    ws.onmessage = ({data}) => {
      if (room.ws !== ws || typeof data !== 'string') return;
      const received = performance.now();
      let message;
      try { message = JSON.parse(data); } catch { return; }
      if (message?.topic === 'phoenix' && message.event === 'phx_reply') {
        const t1 = probes.get(message.ref);
        if (t1 !== undefined) {
          probes.delete(message.ref);
          if (message.payload?.status === 'ok') {
            clearVideoDeadline();
            clock.sample(t1, message.payload.response?.clock, received);
          }
        }
        return;
      }
      if (!message || message.topic !== room.topic) return;
      const {event, payload, ref} = message;
      if (!room.joined) {
        if (event !== 'phx_reply' || ref !== joinRef || !joinRef) return;
        if (payload?.status !== 'ok') {
          const reason = payload?.response?.reason;
          report('rejected');
          // A fallback can race the previous socket closing on the server.
          if (reason === 'player_in_use' && (inRoom() || staleJoin)) retry(staleJoin);
          else onEnd(reason || 'unavailable');
          return;
        }
        times.join = elapsed();
        room.joined = true;
        const response = payload.response || {};
        needsMedia = response.capabilities?.includes('room_media');
        expect('snapshot', 5000);
        const timed = response.capabilities?.includes('room_clock') === true;
        clock.join(sentAt, timed ? response.clock : null, received);
        startHeartbeat(timed);
        onJoin(response);
        return;
      }
      if (!ready) {
        if (event === 'presence_state' && payload?.[room.myPid]?.metas?.length) times.roster ??= elapsed();
        if (event === 'room_media_state' && payload) times.media ??= elapsed();
        if (times.roster != null && (!needsMedia || times.media != null)) {
          clearTimeout(deadline);
          ready = true;
          tries = 0;
          report('ready');
        }
      }
      onMessage(message);
      if (event === 'room_media_state' && !window.RoomMedia?.state.video) clearVideoDeadline();
    };
    // A post-handshake close can carry a terminal moderation code.
    ws.onerror = () => { if (times.open == null) lost('handshake-error'); };
    ws.onclose = ({code}) => {
      if (room.ws !== ws) return;
      if (code === 4003) onEnd('room_kicked');
      else if (code === 4410) onEnd('room_closed');
      else if (code === 4411) onEnd('admin_session_ended');
      else lost('closed');
    };
  }

  return {
    directEndpoint, close,
    start(endpoint) { tries = 0; open(endpoint); },
    get ready() { return ready && room.ws?.readyState === WebSocket.OPEN; },
  };
};
