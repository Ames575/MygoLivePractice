"use strict";
window.__I18N?.register?.({
  "编辑": "編集",
  "公告已更新": "お知らせが更新されました",
  "保留草稿": "下書きを残す",
  "移除公告": "お知らせを削除",
  "公告发送失败，请重试": "お知らせを送信できませんでした。もう一度お試しください",
  "房间有新公告": "ルームに新しいお知らせがあります",
  "查看": "見る",
  "房间公告已清空": "ルームのお知らせが削除されました",
  "公告已更新，请核对后再发布": "お知らせが更新されました。内容を確認してから投稿してください",
  "请检查公告内容，最多 200 字": "お知らせの内容を確認してください（最大200文字）",
  "你已没有公告编辑权限": "お知らせの編集権限がなくなりました",
  "公告保存失败，请重试": "お知らせを保存できませんでした。もう一度お試しください",
  "直播设置保存失败，请重试": "配信設定を保存できませんでした。もう一度お試しください",
  "房间播放更新失败": "ルームの再生状態を更新できませんでした",
});

// Shared playback state, grants, acknowledgements and room notices.
// Player and video controllers still consume the same public RoomMedia API.
window.createRoomMedia = function ({ room, connected, toast, chat }) {
  const r = (id) => document.getElementById(id);
  const emptyRoomMedia = {
    joined: false,
    ready: false,
    supported: false,
    douyu: false,
    youtube: false,
    host: false,
    canControl: false,
    host_id: null,
    announcement: null,
    song: null,
    video: null,
    revision: 0,
  };
  let roomMediaState = emptyRoomMedia;
  const roomMediaRefs = new Set();
  function publishRoomMedia(state) {
    const previous = roomMediaState;
    roomMediaState = state;
    roomNoticeUi.sync(previous);
    window.dispatchEvent(new CustomEvent("roommediachange", { detail: state }));
  }
  window.RoomMedia = {
    get code() {
      return room.code;
    },
    get state() {
      return roomMediaState;
    },
    now: window.RoomClock.now,
    set(kind, media) {
      if (!roomMediaState.ready || !roomMediaState.canControl || !room.joined || !connected()) return false;
      if (kind === "video" && media?.provider === "douyu" && !roomMediaState.douyu) return false;
      if (kind === "video" && media?.provider === "youtube" && !roomMediaState.youtube) return false;
      const ref = String(++room.refN);
      try {
        room.ws.send(
          JSON.stringify({ topic: room.topic, event: "room_media", payload: { kind, media }, ref }),
        );
      } catch {
        return false;
      }
      roomMediaRefs.add(ref);
      return true;
    },
  };

  const roomNoticeUi = (() => {
    const section = r("roomNotice"),
      current = r("roomNoticeText"),
      edit = r("roomNoticeEdit");
    const editor = r("roomNoticeEditor"),
      input = r("roomNoticeInput"),
      count = r("roomNoticeCount");
    const clear = r("roomNoticeClear"),
      cancel = r("roomNoticeCancel"),
      save = r("roomNoticeSave");
    let original = null,
      pending = null;

    function reset() {
      original = pending = null;
      input.value = "";
    }
    function render() {
      const { ready, canControl, announcement } = roomMediaState;
      const editable = ready && canControl && announcement !== null;
      if (!editable) reset();
      const editing = original !== null;
      const changed = editing && !pending && original !== announcement;
      section.hidden = !ready || (!editable && !announcement);
      edit.hidden = !editable || editing;
      edit.textContent = __T(announcement ? "编辑" : "设置");
      current.hidden = !announcement || (editing && !changed);
      editor.hidden = !editing;
      if (!editing) return;
      const size = Array.from(input.value).length;
      const draft = input.value.trim();
      count.textContent = changed ? __T("公告已更新") : size + "/200";
      count.classList.toggle("warn", changed || size > 200);
      input.disabled = cancel.disabled = !!pending;
      clear.hidden = !input.value;
      clear.disabled = !!pending;
      save.disabled = !!pending || (!changed && (size > 200 || draft === announcement));
      save.textContent = __T(changed ? "保留草稿" : !draft && announcement ? "移除公告" : "发布");
    }
    window.addEventListener("langchange", render);
    edit.addEventListener("click", () => {
      original = input.value = roomMediaState.announcement;
      render();
      input.focus();
    });
    input.addEventListener("input", render);
    input.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !event.isComposing) cancel.click();
    });
    clear.addEventListener("click", () => {
      input.value = "";
      render();
      input.focus();
    });
    cancel.addEventListener("click", () => {
      reset();
      render();
      edit.focus();
    });
    save.addEventListener("click", () => {
      const { ready, canControl, announcement } = roomMediaState;
      if (!ready || !canControl || pending || original === null || !room.joined || !connected()) return;
      // Require a separate action to keep the draft after a concurrent change.
      if (original !== announcement) {
        original = announcement;
        render();
        input.focus();
        return;
      }
      const ref = String(++room.refN);
      const payload = { text: input.value.trim(), previous: original };
      try {
        room.ws.send(JSON.stringify({ topic: room.topic, event: "room_announcement", payload, ref }));
      } catch {
        toast(__T("公告发送失败，请重试"));
        return;
      }
      pending = ref;
      render();
    });

    return {
      sync(previous) {
        const { ready, announcement } = roomMediaState;
        if (previous.announcement !== announcement) {
          current.textContent = announcement || "";
          current.scrollTop = 0;
          if (ready && announcement) {
            chat.system(() => __T("房间公告") + " · " + announcement);
            if (!r("roomPanel").classList.contains("open")) {
              toast(__T("房间有新公告"), __T("查看"), () => {
                if (section.hidden) return;
                if (!r("roomPanel").classList.contains("open")) r("roomBtn").click();
                section.scrollIntoView({ block: "nearest" });
              });
            }
          } else if (ready && previous.announcement) chat.system(() => __T("房间公告已清空"));
        }
        render();
      },
      reply(message) {
        if (!pending || pending !== message.ref) return false;
        pending = null;
        if (message.payload?.status === "ok") reset();
        else {
          const reason = message.payload?.response?.reason;
          if (reason === "announcement_changed") toast(__T("公告已更新，请核对后再发布"));
          else if (reason === "invalid_announcement") toast(__T("请检查公告内容，最多 200 字"));
          else if (reason === "host_only") toast(__T("你已没有公告编辑权限"));
          else toast(__T("公告保存失败，请重试"));
        }
        render();
        return true;
      },
    };
  })();

  function join(response) {
    publishRoomMedia({
      ...roomMediaState,
      joined: true,
      ready: false,
      host: false,
      canControl: false,
      supported: response?.capabilities?.includes("room_media") === true,
      douyu: response?.capabilities?.includes("douyu_live") === true,
      youtube: response?.capabilities?.includes("youtube_media") === true,
    });
  }

  function handle(m) {
    if (m.topic === room.topic && m.event === "room_media_state" && roomMediaState.supported && m.payload) {
      const { host_id, can_control, song, video, revision, now } = m.payload;
      // Revisions belong to a single connection's room. Equal revisions
      // still carry host, permissions and announcement changes.
      if (roomMediaState.ready && Number.isSafeInteger(revision) && revision < roomMediaState.revision) return true;
      // Older servers omit this field and cannot accept notice updates.
      const announcement = typeof m.payload.announcement === "string" ? m.payload.announcement : null;
      const host = host_id === room.myPid;
      // Older servers only allow the host. Never infer a grant from UI state.
      const canControl = can_control === undefined ? host : can_control === true;
      window.RoomClock.bootstrap(now);
      if (
        !roomMediaState.ready &&
        !roomMediaState.video &&
        video?.type === "vod" &&
        !canControl &&
        innerWidth < 720
      ) {
        r("roomPanel").classList.remove("open");
        r("roomBtn").setAttribute("aria-expanded", "false");
      }
      publishRoomMedia({
        ...roomMediaState,
        ready: true,
        host,
        canControl,
        host_id,
        announcement,
        song,
        video,
        revision,
      });
      return true;
    }
    if (m.event === "phx_reply" && roomNoticeUi.reply(m)) return true;
    if (m.event === "phx_reply" && roomMediaRefs.delete(m.ref)) {
      if (m.payload?.response?.reason === "live_source_storage_unavailable") {
        toast(__T("直播设置保存失败，请重试"));
      } else if (m.payload?.status === "error") {
        toast(__T("房间播放更新失败"));
      }
      return true;
    }
    return false;
  }

  function disconnect(leave) {
    roomMediaRefs.clear();
    if (leave && roomMediaState.joined) {
      publishRoomMedia(emptyRoomMedia);
    } else if (roomMediaState.ready)
      publishRoomMedia({ ...roomMediaState, ready: false, host: false, canControl: false, video: null });
  }

  return { join, handle, disconnect };
};

// Follow the room timeline without repeatedly seeking a buffering player.
// The caller owns play/pause and supplies the target in seconds.
window.createRoomPlaybackSync = function (element) {
  let retrySeekAt = 0;
  let pending = null, seekCost = 0;
  let attempts = 0, previousDelta = null, retryMeasured = false;

  function setRate(rate) {
    if (element.playbackRate !== rate) element.playbackRate = rate;
  }

  function reset() {
    retrySeekAt = 0;
    pending = null;
    seekCost = 0;
    attempts = 0;
    previousDelta = null;
    retryMeasured = false;
    setRate(1);
  }

  function bufferedThrough(start, end) {
    const ranges = element.buffered;
    for (let i = 0; i < (ranges?.length || 0); i++) {
      if (ranges.start(i) <= start && ranges.end(i) >= end) return true;
    }
    return false;
  }

  function seek(target, lead, now) {
    setRate(1);
    const position = target + lead;
    // seeked can fire immediately, before currentTime actually advances.
    pending = { now, target, position };
    previousDelta = null;
    retryMeasured = false;
    if (element.currentTime !== position) element.currentTime = position;
  }

  function align(target, forceSeek = false) {
    if (!Number.isFinite(target)) return;
    const now = performance.now();
    let delta = target - element.currentTime;
    if (forceSeek) {
      reset();
      seek(target, 0, now);
      return;
    }
    if (element.paused || element.ended || element.seeking || element.readyState < 3) {
      setRate(1);
      return;
    }
    if (pending) {
      const elapsed = (now - pending.now) / 1000;
      const progress = element.currentTime - pending.position;
      // Discard stale samples after a stall, loop, or a room timeline change.
      // Wait for sustained playback instead of measuring the seek event.
      if (elapsed > 1.2) {
        seekCost = 0;
      } else if (Math.abs(target - pending.target - elapsed) < .06 && progress >= -.01) {
        if (elapsed < .32 || (progress < .06 && elapsed < .5)) return;
        const cost = elapsed - progress;
        if (progress >= .06 && cost >= -.02 && cost <= .3) {
          seekCost = cost < .02 ? 0 : Math.min(cost, .25);
          // A change of device latency can leave us on either side of
          // the target. Remember a large miss through the seek cooldown.
          retryMeasured = Math.abs(delta) > .12;
        } else if (cost > .3) {
          seekCost = 0;
        }
      }
      pending = null;
    }
    // Either playhead may have wrapped just before the other one.
    if (element.loop && Number.isFinite(element.duration) && Math.abs(delta) > element.duration / 2) {
      delta -= Math.sign(delta) * element.duration;
    }
    const drift = Math.abs(delta);
    // Limit normal corrections to two, even when a slow decoder loses
    // more than 200 ms every time it seeks. A new jump starts afresh.
    if (drift <= .06 || (previousDelta !== null && Math.abs(delta - previousDelta) > .2)) {
      attempts = 0;
      retryMeasured = false;
    }
    previousDelta = delta;
    if (drift <= .09) retryMeasured = false;
    // Compensate only automatic corrections in buffered media, away from
    // the end. A paused/manual seek must always land at its exact target.
    // A long rebuffer during the second seek can leave seconds of lag.
    // Only try again in buffered media, at most once every five seconds.
    const stalled = attempts >= 2;
    const canRetry = stalled ? delta > 1 && now >= retrySeekAt + 3000 : now >= retrySeekAt;
    if (canRetry && (drift > .2 || retryMeasured)) {
      const buffered = target + seekCost + .25 < element.duration &&
        bufferedThrough(target, target + seekCost + .1);
      if (buffered || (!stalled && drift > .2)) {
        attempts++;
        retrySeekAt = now + 2000;
        seek(target, buffered ? seekCost : 0, now);
        return;
      }
    }
    // Peers can sit on opposite sides of the target. A 20 ms tolerance
    // per player leaves some headroom for a 50 ms pairwise target.
    const step = drift > 0.06 ? 0.02 : drift > 0.02 ? 0.01 : 0;
    setRate(1 + Math.sign(delta) * step);
  }

  return { align, reset };
};
