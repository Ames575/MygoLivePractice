(() => {
  "use strict";

  const RATE = 16000;
  const SAMPLES = 640;
  const BLOCK_BYTES = 324;
  const INDEX_ADJUST = [-1, -1, -1, -1, 2, 4, 6, 8];
  const STEPS = [
    7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31,
    34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143,
    157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544,
    598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878,
    2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894,
    6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818,
    18500, 20350, 22385, 24623, 27086, 29794, 32767
  ];

  const clampSample = sample => Math.max(-32768, Math.min(32767, sample));
  const advanceIndex = (index, magnitude) =>
    Math.max(0, Math.min(STEPS.length - 1, index + INDEX_ADJUST[magnitude]));

  function deltaFor(step, magnitude) {
    let delta = step >> 3;
    if (magnitude & 4) delta += step;
    if (magnitude & 2) delta += step >> 1;
    if (magnitude & 1) delta += step >> 2;
    return delta;
  }

  if (typeof AudioWorkletProcessor === "function") {
    class RoomMic extends AudioWorkletProcessor {
      constructor() {
        super();
        this.phase = 0;
        this.sum = 0;
        this.energy = 0;
        this.position = 0;
        this.samples = new Int16Array(SAMPLES);
        this.index = 0;
        this.hangover = 0;
      }

      encode() {
        const result = new Uint8Array(BLOCK_BYTES);
        let predictor = this.samples[0];
        let index = this.index;
        new DataView(result.buffer).setInt16(0, predictor, true);
        result[2] = index;
        for (let i = 1; i < SAMPLES; i++) {
          const step = STEPS[index];
          const diff = this.samples[i] - predictor;
          const sign = diff < 0 ? 8 : 0;
          let remaining = Math.abs(diff);
          let magnitude = 0;
          if (remaining >= step) {
            remaining -= step;
            magnitude |= 4;
          }
          if (remaining >= (step >> 1)) {
            remaining -= step >> 1;
            magnitude |= 2;
          }
          if (remaining >= (step >> 2)) magnitude |= 1;
          const delta = deltaFor(step, magnitude);
          predictor = clampSample(predictor + (sign ? -delta : delta));
          index = advanceIndex(index, magnitude);
          result[4 + ((i - 1) >> 1)] |= (sign | magnitude) << (((i - 1) & 1) * 4);
        }
        this.index = index;
        this.port.postMessage(result.buffer, [result.buffer]);
      }

      process(inputs) {
        const channel = inputs[0]?.[0];
        if (!channel) return true;

        // Average input samples over each output interval, including at 44.1 kHz.
        for (const value of channel) {
          let remaining = RATE;
          while (remaining > 0) {
            const weight = Math.min(remaining, sampleRate - this.phase);
            this.sum += value * weight;
            this.phase += weight;
            remaining -= weight;
            if (this.phase !== sampleRate) continue;

            const sample = this.sum / sampleRate;
            this.samples[this.position++] = clampSample(Math.round(sample * 32768));
            this.energy += sample * sample;
            this.phase = 0;
            this.sum = 0;
            if (this.position !== SAMPLES) continue;

            if (this.energy / SAMPLES >= 0.000004) this.hangover = 5;
            if (this.hangover > 0) {
              this.encode();
              this.hangover--;
            } else {
              this.index = 0;
            }
            this.position = 0;
            this.energy = 0;
          }
        }
        return true;
      }
    }

    registerProcessor("mygo-room-microphone", RoomMic);
    return;
  }

  const workletUrl = document.currentScript.src;
  const COPY = {
    zh: {
      mic: "麦克风", sound: "语音接收", on: "开", off: "关", people: "成员", manage: "管理", manageTitle: "房主管理",
      micLocked: "房主已关闭你的麦克风", chatMuted: "房主已禁言",
      micDenied: "请允许浏览器使用麦克风", micUnavailable: "无法使用麦克风",
      audioUnavailable: "无法播放语音", connecting: "正在连接语音…",
      voiceFailed: "语音连接失败，点击重试", disconnected: "语音已断开，点击重连",
      voiceBusy: "当前发言人数已满，稍后再试",
      kicked: "房主已将你移出房间", openMic: "允许开麦", closeMic: "强制关麦",
      mute: "禁言", unmute: "解除禁言", kick: "踢出", confirm: "确认踢出",
      cancel: "取消", close: "关闭", empty: "当前只有你在房间",
      guest: "访客", host: "房主", hear: "收听", failed: "操作失败，请重试"
    },
    ja: {
      mic: "マイク", sound: "受信", on: "オン", off: "オフ", people: "メンバー", manage: "管理", manageTitle: "ルーム管理",
      micLocked: "ホストがマイクをオフにしました", chatMuted: "ホストがチャットを制限しました",
      micDenied: "ブラウザーのマイク使用を許可してください", micUnavailable: "マイクを使用できません",
      audioUnavailable: "音声を再生できません", connecting: "音声に接続中…",
      voiceFailed: "音声に接続できません。もう一度お試しください",
      disconnected: "音声が切断されました。もう一度お試しください",
      voiceBusy: "発言中の人数が上限に達しました。少し待ってからお話しください",
      kicked: "ホストによりルームから退出しました", openMic: "マイクを許可", closeMic: "マイクをオフにする",
      mute: "チャットを制限", unmute: "制限を解除", kick: "退出させる", confirm: "退出を確定",
      cancel: "キャンセル", close: "閉じる", empty: "ルームには自分だけがいます",
      guest: "ゲスト", host: "ホスト", hear: "聞く", failed: "操作できません。もう一度お試しください"
    }
  };

  let session = null;
  let view = null;
  let previousRoom = null;
  let ignored = new Set();

  const label = key => COPY[document.documentElement.lang === "ja" ? "ja" : "zh"][key];
  const isHost = () => !!session && session.hostId === session.pid;
  const restriction = pid => session?.restrictions?.[pid];
  const micLocked = () => !!session && restriction(session.pid)?.mic_locked === true;
  const textMuted = () => !!session && restriction(session.pid)?.muted === true;

  function button(className, fn) {
    const node = document.createElement("button");
    node.type = "button";
    node.className = className;
    node.addEventListener("click", fn);
    return node;
  }

  function buildView() {
    if (view) return view;
    const header = document.querySelector("#chatBox .chHd");
    if (!header) return null;

    const strip = document.createElement("div");
    strip.className = "roomVoiceStrip";
    const controls = document.createElement("div");
    controls.className = "roomVoiceControls";
    const mic = button("roomVoiceButton", toggleMic);
    const sound = button("roomVoiceButton", toggleSound);
    const people = button("roomVoiceButton", () => openDialog("people", people));
    const manage = button("roomVoiceButton", () => openDialog("manage", manage));
    mic.dataset.voiceControl = "mic";
    sound.dataset.voiceControl = "sound";
    people.dataset.voiceControl = "people";
    manage.dataset.voiceControl = "manage";
    mic.setAttribute("aria-pressed", "false");
    sound.setAttribute("aria-pressed", "false");
    people.setAttribute("aria-haspopup", "dialog");
    manage.setAttribute("aria-haspopup", "dialog");
    controls.append(mic, sound, people, manage);

    const status = document.createElement("div");
    status.className = "roomVoiceStatus";
    status.setAttribute("role", "status");
    status.hidden = true;
    strip.hidden = true;
    strip.append(controls, status);
    header.after(strip);

    const dialog = document.createElement("dialog");
    dialog.className = "roomVoiceDialog";
    dialog.setAttribute("aria-labelledby", "roomVoiceDialogTitle");
    const head = document.createElement("div");
    head.className = "roomVoiceDialogHead";
    const title = document.createElement("h2");
    title.id = "roomVoiceDialogTitle";
    const close = button("roomVoiceClose", () => dialog.close());
    close.textContent = "×";
    close.autofocus = true;
    head.append(title, close);
    const list = document.createElement("ul");
    list.className = "roomVoiceList";
    const dialogStatus = document.createElement("div");
    dialogStatus.className = "roomVoiceStatus";
    dialogStatus.setAttribute("role", "status");
    dialogStatus.hidden = true;
    dialog.append(head, dialogStatus, list);
    document.body.append(dialog);

    for (const node of [strip, dialog]) {
      node.addEventListener("keydown", event => event.stopPropagation());
      node.addEventListener("keyup", event => event.stopPropagation());
    }
    dialog.addEventListener("close", () => {
      view.confirmKick = null;
      if (view.opener && !view.opener.hidden) view.opener.focus();
      view.opener = null;
    });
    window.addEventListener("langchange", () => {
      render();
      renderList();
    });
    view = { strip, mic, sound, people, manage, status, dialog, title, close, list, dialogStatus };
    return view;
  }

  function renderToggle(control, key, pressed) {
    control.textContent = `${label(key)} ${label(pressed ? "on" : "off")}`;
    control.setAttribute("aria-label", label(key));
    control.setAttribute("aria-pressed", String(pressed));
  }

  function render() {
    const ui = buildView();
    if (!ui) return;
    ui.strip.hidden = !session;
    const voiceAllowed = !!session?.hostId;
    ui.mic.hidden = ui.sound.hidden = ui.people.hidden = !voiceAllowed;
    ui.manage.hidden = !isHost();
    renderToggle(ui.mic, "mic", !!session?.mic);
    renderToggle(ui.sound, "sound", !!session?.listening);
    ui.people.textContent = label("people");
    ui.manage.textContent = label("manage");
    ui.manage.setAttribute("aria-label", label("manageTitle"));
    ui.close.setAttribute("aria-label", label("close"));
    ui.mic.disabled = micLocked();
    ui.mic.title = micLocked() ? label("micLocked") : "";
    const status = [session?.status, micLocked() && "micLocked", textMuted() && "chatMuted"]
      .filter(Boolean).map(label).join(" · ");
    ui.status.textContent = status;
    ui.status.hidden = !status;
    ui.dialogStatus.textContent = session?.moderationFailed ? label("failed") : "";
    ui.dialogStatus.hidden = !ui.dialogStatus.textContent;
    for (const control of document.querySelectorAll("#chatIn, #chatSend, #chatQuick button")) {
      control.disabled = textMuted();
    }
    if (ui.dialog.open && (!session || (ui.mode === "manage" && !isHost()))) ui.dialog.close();
  }

  function openDialog(mode, opener) {
    if (!session || (mode === "manage" && !isHost())) return;
    view.mode = mode;
    view.opener = opener;
    view.confirmKick = null;
    session.moderationFailed = false;
    render();
    renderList(true);
    view.dialog.showModal();
  }

  function renderList(force = false) {
    if (!session || !view || (!view.dialog.open && !force)) return;
    view.title.textContent = label(view.mode === "manage" ? "manageTitle" : view.mode);
    view.dialog.classList.toggle("moderation", view.mode === "manage");
    const active = view.list.contains(document.activeElement) ? document.activeElement : null;
    const players = session.players.filter(player => player[0] !== session.pid);
    const fragment = document.createDocumentFragment();

    for (const [pid, name, color, seat] of players) {
      const row = document.createElement("li");
      const member = document.createElement("div");
      member.className = "roomVoiceName";
      const dot = document.createElement("i");
      if (/^#[\da-f]{6}$/i.test(color)) dot.style.backgroundColor = color;
      const nickname = document.createElement("span");
      nickname.textContent = `${seat}. ${name || label("guest")}`;
      member.append(dot, nickname);
      if (pid === session.hostId) {
        const role = document.createElement("small");
        role.textContent = label("host");
        member.append(role);
      }

      const actions = document.createElement("div");
      actions.className = "roomVoiceActions";
      const addAction = (key, action, handler) => {
        const actionButton = button("roomVoiceButton", handler);
        actionButton.textContent = label(key);
        actionButton.dataset.action = action;
        actionButton.dataset.pid = pid;
        actions.append(actionButton);
        return actionButton;
      };
      if (view.mode === "manage") {
        if (view.confirmKick === pid) {
          const confirm = addAction("confirm", "confirm", () => moderate(pid, "kick"));
          confirm.classList.add("danger");
          addAction("cancel", "cancel", () => {
            view.confirmKick = null;
            renderList();
          });
        } else {
          const muted = restriction(pid)?.muted;
          const locked = restriction(pid)?.mic_locked;
          addAction(muted ? "unmute" : "mute", "mute", () => moderate(pid, muted ? "unmute" : "mute"));
          addAction(locked ? "openMic" : "closeMic", "mic", () => moderate(pid, locked ? "mic_allow" : "mic_off"));
          const kick = addAction("kick", "kick", () => {
            view.confirmKick = pid;
            renderList();
          });
          kick.classList.add("danger");
        }
      } else {
        const hear = addAction("hear", "hear", () => {
          if (!ignored.delete(pid)) {
            ignored.add(pid);
            stopPlayback(pid);
          }
          renderList();
        });
        renderToggle(hear, "hear", !ignored.has(pid));
        hear.setAttribute("aria-label", `${label("hear")} ${name || label("guest")}`);
      }
      row.append(member, actions);
      fragment.append(row);
    }
    if (!players.length) {
      const empty = document.createElement("li");
      empty.className = "roomVoiceEmpty";
      empty.textContent = label("empty");
      fragment.append(empty);
    }

    view.list.replaceChildren(fragment);
    if (active) {
      const buttons = Array.from(view.list.querySelectorAll("button"));
      const same = buttons.find(item => item.dataset.pid === active.dataset.pid && item.dataset.action === active.dataset.action);
      const samePlayer = buttons.find(item => item.dataset.pid === active.dataset.pid);
      (same || samePlayer || view.close).focus();
    }
  }

  function moderate(pid, action) {
    if (!isHost()) return;
    const ref = session.send("moderate", { pid, action });
    session.moderationFailed = ref == null;
    if (ref != null) session.moderationRefs.add(String(ref));
    view.confirmKick = null;
    render();
    renderList();
  }

  function setStatus(key) {
    if (!session) return;
    clearTimeout(session.statusTimer);
    session.status = key;
    if (key === "voiceBusy") {
      session.statusTimer = setTimeout(() => setStatus(null), 2200);
    }
    render();
  }

  function join({ topic, pid, socket, ticket, send, onKick }) {
    leave({ reconnecting: true });
    if (previousRoom !== topic) ignored = new Set();
    previousRoom = topic;
    if (typeof ticket !== "string" || !ticket) return;
    session = {
      topic, pid, url: socket.url, ticket, send, onKick, hostId: null, restrictions: null,
      players: [], moderationRefs: new Set(), playback: new Map(),
      socket: null, connection: null, ready: false, context: null, mixer: null,
      stream: null, source: null, worklet: null, moduleReady: null,
      mic: false, micPending: false, micGeneration: 0, listening: false,
      soundPending: false, soundGeneration: 0, status: null
    };
    render();
  }

  function leave({ reconnecting = false } = {}) {
    if (session) {
      const old = session;
      session = null;
      clearTimeout(old.statusTimer);
      old.socket?.close();
      stopMic(old);
      stopPlayback(null, old);
      old.context?.close().catch(() => {});
    }
    if (!reconnecting) {
      previousRoom = null;
      ignored = new Set();
    }
    if (view) render();
  }

  function setPlayers(players) {
    if (!session) return;
    const next = players.map(([pid, name, color], index) => [pid, name, color, index + 1]);
    const unchanged = next.length === session.players.length
      && next.every((player, index) => player.every((value, i) => value === session.players[index][i]));
    if (unchanged) return;
    for (const [pid] of session.players) {
      if (!next.some(player => player[0] === pid)) stopPlayback(pid);
    }
    session.players = next;
    renderList();
  }

  function handle(message) {
    if (!session || message.topic !== session.topic) return false;
    if (message.event === "room_kicked") {
      const onKick = session.onKick;
      leave();
      onKick?.(label("kicked"));
      return true;
    }
    if (message.event === "room_moderation") {
      session.hostId = message.payload?.host_id;
      session.restrictions = message.payload?.members;
      if (micLocked() && (session.mic || session.micPending)) {
        stopMic(session);
        syncVoiceSettings();
      }
      for (const pid of Object.keys(session.restrictions || {})) {
        if (restriction(pid).mic_locked) stopPlayback(pid);
      }
      render();
      renderList();
      return true;
    }
    if (message.event === "phx_reply") {
      const reason = message.payload?.response?.reason;
      if (reason === "chat_muted") {
        return true;
      }
      if (session.moderationRefs.delete(String(message.ref))) {
        session.moderationFailed = message.payload?.status === "error";
        render();
        return true;
      }
    }
    return false;
  }

  function openVoice(active) {
    if (active.ready) return Promise.resolve();
    if (active.connection) return active.connection;
    const ws = new WebSocket(active.url);
    active.connection = new Promise((resolve, reject) => {
      active.socket = ws;
      ws.binaryType = "arraybuffer";
      const limit = setTimeout(() => ws.close(), 8000);
      ws.addEventListener("open", () => {
        ws.send(JSON.stringify({ event: "voice_join", payload: { ticket: active.ticket, batch: true } }));
      });
      ws.addEventListener("message", event => {
        if (session !== active || active.socket !== ws) return;
        if (typeof event.data === "string") {
          let message;
          try { message = JSON.parse(event.data); } catch { return; }
          if (message.event === "voice_ready" && !active.ready) {
            clearTimeout(limit);
            active.ready = true;
            resolve();
          } else if (message.event === "voice_error") {
            if (!active.ready) ws.close();
            else if (active.mic && message.reason === "voice_busy") setStatus("voiceBusy");
          }
        } else if (active.ready && active.listening) {
          playVoiceFrame(active, event.data);
        }
      });
      ws.addEventListener("close", () => {
        clearTimeout(limit);
        reject(new Error("Voice socket closed"));
        if (session !== active || active.socket !== ws) return;
        const wasReady = active.ready;
        active.socket = null;
        active.connection = null;
        active.ready = false;
        active.listening = active.soundPending = false;
        active.soundGeneration++;
        stopMic(active);
        stopPlayback(null, active);
        setStatus(wasReady ? "disconnected" : "voiceFailed");
      });
    });
    return active.connection;
  }

  function syncVoiceSettings() {
    if (session?.ready && session.socket.readyState === WebSocket.OPEN) {
      const active = session;
      active.socket.send(JSON.stringify({
        event: "voice_settings",
        payload: { mic: active.mic, listening: active.listening }
      }));
    }
  }

  async function audioContext(active) {
    if (!active.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      active.context = new Context({ latencyHint: "interactive" });
      active.mixer = active.context.createDynamicsCompressor();
      active.mixer.connect(active.context.destination);
    }
    if (active.context.state !== "running") await active.context.resume();
    return active.context;
  }

  async function toggleSound() {
    const active = session;
    if (!active) return;
    const generation = ++active.soundGeneration;
    if (active.listening || active.soundPending) {
      active.listening = active.soundPending = false;
      stopPlayback();
      syncVoiceSettings();
      setStatus(null);
      return;
    }

    active.soundPending = true;
    setStatus("connecting");
    let stage = "audioUnavailable";
    try {
      await audioContext(active);
      if (session !== active || active.soundGeneration !== generation) return;
      stage = "voiceFailed";
      await openVoice(active);
      if (session !== active || active.soundGeneration !== generation) return;
      active.listening = true;
      active.soundPending = false;
      syncVoiceSettings();
      setStatus(null);
    } catch {
      if (session !== active || active.soundGeneration !== generation) return;
      active.soundPending = false;
      setStatus(stage);
    }
  }

  function stopMic(active) {
    active.micGeneration++;
    active.mic = active.micPending = false;
    active.worklet?.disconnect();
    active.source?.disconnect();
    active.stream?.getTracks().forEach(track => track.stop());
    active.worklet = active.source = active.stream = null;
  }

  async function toggleMic() {
    const active = session;
    if (!active || micLocked()) return;
    if (active.mic || active.micPending) {
      stopMic(active);
      syncVoiceSettings();
      setStatus(null);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
      setStatus("micUnavailable");
      return;
    }

    const generation = ++active.micGeneration;
    const current = () => session === active && active.micGeneration === generation;
    active.micPending = true;
    const contextPromise = audioContext(active);
    // Invoke both APIs inside the same gesture, before waiting for permission.
    contextPromise.catch(() => {});
    setStatus("connecting");
    let stage = "micUnavailable";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      if (!current()) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      active.stream = stream;
      const context = await contextPromise;
      if (!current()) return;
      if (!active.moduleReady) {
        active.moduleReady = context.audioWorklet.addModule(workletUrl).catch(error => {
          active.moduleReady = null;
          throw error;
        });
      }
      await active.moduleReady;
      if (!current()) return;
      stage = "voiceFailed";
      await openVoice(active);
      if (!current()) return;
      stage = "micUnavailable";

      active.source = context.createMediaStreamSource(stream);
      active.worklet = new AudioWorkletNode(context, "mygo-room-microphone", { channelCount: 1 });
      active.worklet.port.onmessage = ({ data }) => {
        if (!current() || !active.mic || !active.ready || active.socket.readyState !== WebSocket.OPEN) return;
        if (active.socket.bufferedAmount < BLOCK_BYTES * 5) active.socket.send(data);
      };
      const onEnded = () => {
        if (!current()) return;
        stopMic(active);
        syncVoiceSettings();
        setStatus("micUnavailable");
      };
      stream.getAudioTracks().forEach(track => track.addEventListener("ended", onEnded));
      if (stream.getAudioTracks().every(track => track.readyState !== "live")) {
        onEnded();
        return;
      }
      active.source.connect(active.worklet);
      // The processor writes silence to its output. The connection keeps capture scheduled.
      active.worklet.connect(context.destination);
      active.mic = true;
      active.micPending = false;
      syncVoiceSettings();
      setStatus(null);
    } catch (error) {
      if (!current()) return;
      stopMic(active);
      syncVoiceSettings();
      setStatus(error.name === "NotAllowedError" ? "micDenied" : stage);
    }
  }

  function stopPlayback(pid, active = session) {
    if (!active) return;
    for (const [speaker, playback] of active.playback) {
      if (pid != null && speaker !== pid) continue;
      for (const node of playback.nodes) {
        node.stop();
        node.disconnect();
      }
      active.playback.delete(speaker);
    }
  }

  function playVoiceFrame(active, data) {
    if (!(data instanceof ArrayBuffer)) return;
    const bytes = new Uint8Array(data);
    const view = new DataView(data);
    // A zero prefix groups consecutive voice records. Legacy servers send one record per frame.
    const batched = bytes[0] === 0;
    let offset = batched ? 1 : 0;
    while (offset < bytes.length) {
      const size = bytes[offset];
      const block = offset + 1 + size;
      const end = block + BLOCK_BYTES;
      if (size === 0 || size > 48 || end > bytes.length || (!batched && end !== bytes.length)) return;
      playPacket(active, bytes, view, offset + 1, block);
      offset = end;
    }
  }

  function playPacket(active, bytes, view, pidStart, block) {
    const pid = String.fromCharCode(...bytes.subarray(pidStart, block));
    if (pid === active.pid || ignored.has(pid) || restriction(pid)?.mic_locked) return;

    const context = active.context;
    if (context.state !== "running") return;
    const now = context.currentTime;
    let playback = active.playback.get(pid);
    if (!playback) {
      playback = { next: 0, nodes: new Set() };
      active.playback.set(pid, playback);
    }
    if (playback.next > now + 0.22) return;
    if (playback.next < now + 0.008) playback.next = now + 0.075;

    let index = bytes[block + 2];
    if (index >= STEPS.length) return;
    let predictor = view.getInt16(block, true);
    const buffer = context.createBuffer(1, SAMPLES, RATE);
    const samples = buffer.getChannelData(0);
    samples[0] = predictor / 32768;
    for (let i = 1; i < SAMPLES; i++) {
      const packed = bytes[block + 4 + ((i - 1) >> 1)];
      const code = (packed >> (((i - 1) & 1) * 4)) & 15;
      const magnitude = code & 7;
      const delta = deltaFor(STEPS[index], magnitude);
      predictor = clampSample(predictor + (code & 8 ? -delta : delta));
      index = advanceIndex(index, magnitude);
      samples[i] = predictor / 32768;
    }
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.connect(active.mixer);
    playback.nodes.add(node);
    node.onended = () => {
      playback.nodes.delete(node);
      node.disconnect();
    };
    node.start(playback.next);
    playback.next += buffer.duration;
  }

  window.RoomVoice = {
    join, leave, handle, setPlayers,
    kickMessage: () => label("kicked"),
    get textMuted() { return textMuted(); }
  };
})();
