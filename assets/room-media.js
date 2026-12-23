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

// Own the shared playback clock, grants, acknowledgements and room notices.
// Player and video controllers still consume the same public RoomMedia API.
window.createRoomMedia = function ({ room, connected, toast, chat }) {
  const r = (id) => document.getElementById(id);
  let latency = 0;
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
  let roomMediaClock = null;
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
    now() {
      return roomMediaClock ? roomMediaClock.at + performance.now() - roomMediaClock.received : Date.now();
    },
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

  function join(response, lag) {
    latency = lag;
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
      // Older servers omit this field and cannot accept notice updates.
      const announcement = typeof m.payload.announcement === "string" ? m.payload.announcement : null;
      const host = host_id === room.myPid;
      // Older servers only allow the host. Never infer a grant from UI state.
      const canControl = can_control === undefined ? host : can_control === true;
      if (Number.isFinite(now)) roomMediaClock = { at: now + latency, received: performance.now() };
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
      roomMediaClock = null;
      publishRoomMedia(emptyRoomMedia);
    } else if (roomMediaState.ready)
      publishRoomMedia({ ...roomMediaState, ready: false, host: false, canControl: false });
  }

  return { join, handle, disconnect };
};
