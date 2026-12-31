"use strict";
window.__I18N?.register?.({
  "管理员登录失败": "管理者ログインに失敗しました",
  "请重新登录管理员": "管理者として再ログインしてください",
  "尝试次数过多，请稍后再试": "試行回数が上限に達しました。しばらくしてからお試しください",
  "房间号已被占用": "そのルーム番号は使用中です",
  "无法完成操作，请重试": "操作できませんでした。もう一度お試しください",
  "固定房间已创建": "固定ルームを作成しました",
  "固定房间": "固定ルーム",
  "已满": "満員",
  "加入": "参加",
  "关闭房间": "ルームを閉じる",
  "正在查找房间…": "ルームを読み込み中…",
  "当前没有开启的房间": "現在開いているルームはありません",
  "暂时无法加载房间列表": "ルーム一覧を読み込めません",
  "房间已关闭": "ルームを閉じました",
});

// Public room listing and same-origin admin session. The relay owns membership.
window.createRoomDirectory = function ({ canJoin, join, toast }) {
  const r = (id) => document.getElementById(id);
  const directoryPanel = r("roomPanel");
  const directoryLobby = r("roomOut");
  const directoryList = r("roomDirectoryList");
  const directoryStatus = r("roomDirectoryStatus");
  const adminPanel = r("roomAdmin");
  const adminLogin = r("roomAdminLogin");
  const adminCreate = r("roomAdminCreate");
  const adminKey = r("roomAdminKey");
  const fixedRoomCode = r("fixedRoomCode");
  const fixedRoomName = r("fixedRoomName");
  const ADMIN_SESSION_PATH = "/admin/session";
  let roomAdminSession = { enabled: false, authenticated: false };
  let roomAdminBusy = false;
  let adminStatus = "";
  let directoryRooms = [];
  let directoryState = "loading";
  let directoryView = "";
  let directoryPoll = null;
  let directoryRequest = null;
  const visibleNativeRooms = new Set();
  const visibleRoomObserver =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              const code = entry.target.dataset.roomCode;
              if (entry.isIntersecting) {
                visibleNativeRooms.add(code);
                window.RoomNativeVideo?.prepare(code);
              } else visibleNativeRooms.delete(code);
            }
          },
          { root: directoryList },
        )
      : null;

  function renderRoomAdmin() {
    adminPanel.hidden = !roomAdminSession.enabled;
    adminLogin.hidden = roomAdminSession.authenticated;
    r("roomAdminManage").hidden = !roomAdminSession.authenticated;
    r("roomAdminTitle").textContent = __T("管理员");
    r("roomAdminLoginBtn").textContent = __T("登录");
    r("roomAdminLogout").textContent = __T("退出管理");
    r("fixedRoomCreateBtn").textContent = __T("创建固定房间");
    for (const [input, label] of [
      [adminKey, "管理员密钥"],
      [fixedRoomCode, "房间号（4–12 位）"],
      [fixedRoomName, "房间名（可选）"],
    ]) {
      input.placeholder = __T(label);
      input.setAttribute("aria-label", input.placeholder);
    }
    for (const button of adminPanel.querySelectorAll("button")) button.disabled = roomAdminBusy;
    renderRoomDirectory();
  }

  function displayRoomAdminStatus(message) {
    adminStatus = message;
    const status = r("roomAdminStatus");
    status.textContent = __T(message);
    status.hidden = !message;
  }

  async function requestRoomAdmin(path, method = "GET", payload) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const options = {
      method,
      mode: "same-origin",
      redirect: "error",
      cache: "no-store",
      // With the page's "no-referrer", Safari sends "Origin: null" even to this server.
      referrerPolicy: "same-origin",
      signal: controller.signal,
    };
    if (payload) {
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(payload);
    }
    try {
      const response = await fetch(path, options);
      if (response.ok && path === ADMIN_SESSION_PATH) {
        const data = await response.json();
        roomAdminSession = {
          enabled: data.enabled === true,
          authenticated: data.enabled === true && data.authenticated === true,
        };
      }
      return response;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function refreshRoomAdminSession() {
    if (!window.isSecureContext || !/^https?:$/.test(location.protocol) || roomAdminBusy) return;
    roomAdminBusy = true;
    renderRoomAdmin();
    try {
      await requestRoomAdmin(ADMIN_SESSION_PATH);
    } catch {
    } finally {
      roomAdminBusy = false;
      renderRoomAdmin();
    }
  }

  async function changeRoomAdmin(path, method, payload) {
    if (roomAdminBusy || !roomAdminSession.enabled) return false;
    roomAdminBusy = true;
    displayRoomAdminStatus("");
    renderRoomAdmin();
    let error = "";
    try {
      const response = await requestRoomAdmin(path, method, payload);
      if (response.ok) return true;
      if (response.status === 401 || response.status === 403) {
        roomAdminSession = { ...roomAdminSession, authenticated: false };
        error = path === ADMIN_SESSION_PATH ? "管理员登录失败" : "请重新登录管理员";
      } else if (response.status === 429) {
        error = "尝试次数过多，请稍后再试";
      } else if (response.status === 409) {
        error = "房间号已被占用";
      }
    } catch {
    } finally {
      roomAdminBusy = false;
      renderRoomAdmin();
    }
    error = error || "无法完成操作，请重试";
    displayRoomAdminStatus(error);
    if (!adminPanel.open) toast(__T(error));
    return false;
  }

  function refreshRoomDirectoryAfterChange() {
    directoryRequest?.abort();
    directoryRequest = null;
    refreshRoomDirectory();
  }

  adminLogin.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (roomAdminBusy) return;
    const key = adminKey.value;
    adminKey.value = "";
    if (await changeRoomAdmin(ADMIN_SESSION_PATH, "POST", { key })) fixedRoomCode.focus();
    else adminKey.focus();
  });
  r("roomAdminLogout").addEventListener("click", async () => {
    if (await changeRoomAdmin(ADMIN_SESSION_PATH, "DELETE")) adminKey.focus();
  });
  adminCreate.addEventListener("submit", async (event) => {
    event.preventDefault();
    const code = fixedRoomCode.value.trim().toLowerCase();
    const name = fixedRoomName.value.trim();
    if (!roomAdminSession.authenticated || !(await changeRoomAdmin("/admin/rooms", "POST", { code, name })))
      return;
    adminCreate.reset();
    displayRoomAdminStatus("固定房间已创建");
    refreshRoomDirectoryAfterChange();
  });

  function renderRoomDirectory() {
    const snapshot = JSON.stringify([
      window.__I18N?.lang,
      directoryState,
      directoryRooms,
      roomAdminSession.authenticated,
      roomAdminBusy,
    ]);
    if (snapshot === directoryView) return;
    directoryView = snapshot;
    const focused = directoryList.contains(document.activeElement) ? document.activeElement.dataset : null;
    const fragment = document.createDocumentFragment();
    let restoreFocus = null;
    for (const room of directoryRooms) {
      const item = document.createElement("li");
      const code = document.createElement("span");
      code.className = "room-code";
      code.textContent = room.persistent && room.name ? room.name : "#" + room.code;
      if (room.persistent) {
        const kind = document.createElement("span");
        kind.className = "room-kind";
        kind.textContent = __T("固定房间") + (room.name ? " · #" + room.code : "");
        code.append(kind);
      }
      const count = document.createElement("span");
      count.className = "room-count";
      count.textContent = room.players + "/" + room.max_players;
      const join = document.createElement("button");
      join.type = "button";
      join.className = "ghostBtn";
      join.dataset.roomCode = room.code;
      join.disabled = room.players >= room.max_players;
      join.textContent = __T(join.disabled ? "已满" : "加入");
      join.setAttribute("aria-label", join.textContent + " #" + room.code);
      if (room.code === focused?.roomCode && !join.disabled) restoreFocus = join;
      item.append(code, count, join);
      if (roomAdminSession.authenticated) {
        const close = document.createElement("button");
        close.type = "button";
        close.className = "ghostBtn";
        close.dataset.closeRoom = room.code;
        close.disabled = roomAdminBusy;
        close.textContent = __T("关闭");
        close.setAttribute("aria-label", __T("关闭房间") + " #" + room.code);
        if (room.code === focused?.closeRoom && !close.disabled) restoreFocus = close;
        item.append(close);
      }
      fragment.append(item);
    }
    visibleRoomObserver?.disconnect();
    visibleNativeRooms.clear();
    directoryList.replaceChildren(fragment);
    if (visibleRoomObserver) {
      for (const button of directoryList.querySelectorAll("button[data-room-code]:enabled"))
        visibleRoomObserver.observe(button);
    }
    restoreFocus?.focus({ preventScroll: true });
    r("roomDirectoryTitle").textContent = __T("开启的房间");
    const status =
      {
        loading: "正在查找房间…",
        empty: "当前没有开启的房间",
        unavailable: "暂时无法加载房间列表",
      }[directoryState] || "";
    directoryStatus.textContent = __T(status);
    directoryStatus.hidden = !status;
  }

  function roomDirectoryVisible() {
    return directoryPanel.classList.contains("open") && !directoryLobby.hidden && !document.hidden;
  }

  async function refreshRoomDirectory() {
    if (!roomDirectoryVisible() || directoryRequest) return;
    const controller = new AbortController();
    directoryRequest = controller;
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch("/rooms", { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error("Room directory unavailable");
      const { rooms } = await response.json();
      if (directoryRequest !== controller) return;
      directoryRooms = rooms.filter(
        (room) =>
          room &&
          typeof room.code === "string" &&
          /^[a-z0-9]{4,12}$/.test(room.code) &&
          Number.isSafeInteger(room.players) &&
          room.players >= (room.persistent === true ? 0 : 1) &&
          Number.isSafeInteger(room.max_players) &&
          room.max_players > 0,
      );
      directoryState = directoryRooms.length ? "ready" : "empty";
      renderRoomDirectory();
      for (const code of visibleNativeRooms) window.RoomNativeVideo?.prepare(code);
    } catch {
      if (directoryRequest !== controller) return;
      directoryRooms = [];
      directoryState = "unavailable";
      renderRoomDirectory();
    } finally {
      clearTimeout(timeout);
      if (directoryRequest === controller) directoryRequest = null;
    }
  }

  function updateRoomDirectoryPolling() {
    if (!roomDirectoryVisible()) {
      clearInterval(directoryPoll);
      directoryPoll = null;
      directoryRequest?.abort();
      directoryRequest = null;
      return;
    }
    if (directoryPoll !== null) return;
    directoryRooms = [];
    directoryState = /^https?:$/.test(location.protocol) ? "loading" : "unavailable";
    renderRoomDirectory();
    if (directoryState !== "loading") return;
    refreshRoomDirectory();
    directoryPoll = setInterval(refreshRoomDirectory, 8000);
  }

  const roomDirectoryObserver = new MutationObserver(updateRoomDirectoryPolling);
  roomDirectoryObserver.observe(directoryPanel, { attributes: true, attributeFilter: ["class"] });
  roomDirectoryObserver.observe(directoryLobby, { attributes: true, attributeFilter: ["hidden"] });
  document.addEventListener("visibilitychange", updateRoomDirectoryPolling);
  window.addEventListener("langchange", () => {
    renderRoomAdmin();
    displayRoomAdminStatus(adminStatus);
  });
  directoryList.addEventListener("click", async (event) => {
    const close = event.target.closest("button[data-close-room]");
    if (close && !close.disabled && roomAdminSession.authenticated) {
      const code = close.dataset.closeRoom;
      const prompt = window.__I18N?.lang === "ja"
        ? `ルーム #${code} を閉じますか？参加者は全員退出します。`
        : `关闭房间 #${code}？房间内的玩家也会退出。`;
      if (!confirm(prompt)) return;
      if (await changeRoomAdmin("/admin/rooms/" + code, "DELETE")) {
        displayRoomAdminStatus("房间已关闭");
        refreshRoomDirectoryAfterChange();
      }
      return;
    }
    const button = event.target.closest("button[data-room-code]");
    if (button && !button.disabled && canJoin()) join(button.dataset.roomCode);
  });
  refreshRoomAdminSession();

  return {
    refresh: refreshRoomDirectory,
    refreshSession: refreshRoomAdminSession,
    get requiresSameOrigin() {
      return roomAdminSession.authenticated || roomAdminBusy;
    },
    endSession() {
      roomAdminSession = { ...roomAdminSession, authenticated: false };
      renderRoomAdmin();
    },
  };
};
