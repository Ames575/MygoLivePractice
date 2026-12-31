"use strict";

const element = id => document.getElementById(id);
const password = element("password");
const login = element("login");
const loginNotice = element("login-notice");
const snapshotNotice = element("snapshot-notice");
const updated = element("last-updated");
const roomEmpty = element("room-empty");
const roomList = element("room-list");
const roomTable = element("rooms");
const roomActionNotice = element("room-action-notice");
const allChat = element("all-chat");
const allChatFeed = element("all-chat-feed");
const allChatList = element("all-chat-list");
const allChatNotice = element("all-chat-notice");
const allChatEarlier = element("all-chat-earlier");
const allChatReload = element("all-chat-refresh");
const liveSources = element("live-sources");
const liveSourcesFeed = element("live-sources-feed");
const liveSourcesList = element("live-sources-list");
const liveSourcesNotice = element("live-sources-notice");
const liveSourcesEarlier = element("live-sources-earlier");
const liveSourcesRefresh = element("live-sources-refresh");
const deploymentPage = element("deployment");
const deploymentNotice = element("deployment-notice");
const deploymentPublish = element("deployment-publish");
const deploymentRefresh = element("deployment-refresh");
const actionDialog = element("room-action-dialog");
const actionNotice = element("action-notice");
const dismissMemberAction = element("dismiss-member-action");
const cancelRoomClose = element("cancel-room-close");
const confirmClose = element("confirm-close");
const historyMessages = element("history-messages");
const historyEarlier = element("earlier-history");
const historyRefresh = element("refresh-history");
const memberChatAction = element("member-chat-action");
const memberMicAction = element("member-mic-action");
const actionButtons = actionDialog.querySelectorAll("button[data-action]");
const retryLogout = element("retry-logout");
const numbers = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 1 });
const loadNumbers = new Intl.NumberFormat("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clock = new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const messageClock = new Intl.DateTimeFormat("zh-CN", {
  month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
});
const archiveClock = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  second: "2-digit", hourCycle: "h23",
});
const refreshDelay = 5000;
const deploymentRepository = "https://github.com/Ames575/MygoLivePractice";
const isReleaseCommit = sha => typeof sha === "string" && /^[0-9a-f]{40}$/.test(sha);

let authenticated = false;
let sessionBusy = false;
let initialSnapshotLoaded = false;
let pollRequest = null;
let refreshTimer = null;
let rooms = [];
let roomSignature = null;
let actionTarget = null;
let actionRequest = null;
let historyRequest = null;
let historyBefore = null;
let historyOnLatest = true;
let allChatRequest = null;
let allChatBefore = null;
let allChatOnLatest = true;
let liveSourcesRequest = null;
let liveSourcesBefore = null;
let liveSourcesOnLatest = true;
let deploymentRequest = null;
let deploymentRefreshing = false;
let deploymentTimer = null;
let deploymentPublishRequest = null;
let deploymentInfo = null;
let deploymentError = "";
let deploymentTarget = null;
let deploymentResult = "";
let deploymentConfirmed = false;

const actionDone = {
  close: "房间已关闭。",
  close_circle: "已关圈。",
  kick: "成员已移出房间。",
  mute: "已禁言。",
  unmute: "已解除禁言。",
  mic_off: "已强制关麦。",
  mic_allow: "已允许开麦。",
};
const actionErrors = {
  400: "操作无效。",
  403: "请求来源校验失败。",
  404: "房间或成员已不存在。",
  409: "当前无法管理该成员。",
  412: "房间已重开，请重新打开面板。",
  503: "服务暂不可用，请稍后重试。",
};

function notice(node, text) {
  if (node.textContent !== text) node.textContent = text;
  node.hidden = !text;
}

function numeric(value) {
  return Number.isFinite(value) ? numbers.format(value) : "—";
}

function bytes(value) {
  if (!Number.isFinite(value) || value < 0) return "—";
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${numbers.format(value)} ${units[index]}`;
}

function uptime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds % 86400 / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  if (days) return `${days} 天 ${hours} 小时`;
  if (hours) return `${hours} 小时 ${minutes} 分`;
  if (minutes) return `${minutes} 分 ${Math.floor(seconds % 60)} 秒`;
  return `${Math.floor(seconds)} 秒`;
}

function usage(id, value) {
  const progress = element(`${id}-progress`);
  const measured = Number.isFinite(value?.used_bytes) && Number.isFinite(value?.total_bytes) && value.total_bytes > 0;
  element(id).textContent = measured ? bytes(value.used_bytes) : "—";
  element(`${id}-detail`).textContent = measured ? `总计 ${bytes(value.total_bytes)}` : "";
  progress.hidden = !measured;
  if (measured) progress.value = Math.max(0, Math.min(1, value.used_bytes / value.total_bytes));
  else progress.removeAttribute("value");
}

function makeText(tag, content, className) {
  const node = document.createElement(tag);
  node.textContent = content;
  if (className) node.className = className;
  return node;
}

function roomControl(label, className, room, type, id = "") {
  const button = makeText("button", label, className);
  button.type = "button";
  button.dataset.room = room.code;
  button.dataset.control = `${room.code}/${type}/${id}`;
  button.dataset.type = type;
  if (type === "member") button.dataset.player = id;
  if (type === "circle") button.dataset.circle = id;
  button.setAttribute("aria-haspopup", "dialog");
  return button;
}

function focusRoomControl(key) {
  const control = roomList.querySelector(`button[data-control="${CSS.escape(key)}"]`);
  (control || element("room-heading")).focus({ preventScroll: true });
}

function renderRooms(nextRooms) {
  rooms = nextRooms;
  const signature = JSON.stringify(nextRooms);
  if (roomSignature === signature) return;
  roomSignature = signature;
  const active = document.activeElement;
  const focusedKey = roomList.contains(active) ? active.dataset.control : null;
  let playerCount = 0;
  const fragment = document.createDocumentFragment();
  for (const room of rooms) {
    const row = document.createElement("tr");
    const roomCode = `#${room.code}`;
    const heading = makeText("th", room.name || roomCode);
    heading.scope = "row";
    if (room.persistent) heading.append(makeText("span", "固定", "room-type"));
    if (room.name) heading.append(makeText("span", roomCode, "room-code"));
    const close = roomControl("关闭", "button danger compact room-close", room, "room");
    close.setAttribute("aria-label", `关闭房间 ${room.name || roomCode}`);
    const controls = document.createElement("div");
    controls.className = "room-controls";
    controls.append(roomControl("聊天记录", "button compact room-history", room, "history"), close);
    heading.append(controls);

    const roster = document.createElement("td");
    if (room.circle) {
      const { id, name, participants } = room.circle;
      const status = document.createElement("div");
      status.className = "circle-status";
      status.append(makeText("span", `${name ? `${name} 的圈` : "开圈"} · ${numeric(participants)} 人`));
      const stop = roomControl("关圈", "button danger compact circle-close", room, "circle", id);
      status.append(stop);
      roster.append(status);
    }
    if (room.players.length) {
      const list = document.createElement("ul");
      list.className = "players";
      for (const player of room.players) {
        const member = document.createElement("li");
        const className = player.host ? "player-pill host" : "player-pill";
        const name = player.name || "访客";
        const pill = player.pid ? roomControl(name, className, room, "member", player.pid) : makeText("span", name, className);
        if (player.host) pill.append(makeText("span", "房主", "host-label"));
        if (player.muted) pill.append(makeText("span", "禁言", "player-state"));
        if (player.mic_locked) pill.append(makeText("span", "已关麦", "player-state"));
        member.append(pill);
        list.append(member);
      }
      roster.append(list);
    } else {
      roster.append(makeText("span", "暂无成员", "no-players"));
    }
    row.append(heading, makeText("td", `${room.players.length} / ${room.max_players}`, "room-count"), roster);
    fragment.append(row);
    playerCount += room.players.length;
  }
  roomList.replaceChildren(fragment);
  roomTable.hidden = rooms.length === 0;
  roomEmpty.hidden = rooms.length > 0;
  roomEmpty.textContent = "暂无房间";
  element("room-summary").textContent = `${rooms.length} 间 · ${playerCount} 人在线`;
  if (focusedKey) focusRoomControl(focusedKey);
}

function renderRoomSnapshot({ rooms, connections }) {
  renderRooms(rooms);
  renderActionDialog();
  element("game-connections").textContent = `${numeric(connections.game)} / ${numeric(connections.max_game)}`;
  element("voice-connections").textContent = numeric(connections.voice);
  element("pending-connections").textContent = numeric(connections.pending);
}

function renderMetrics({ updated_at, server }) {
  element("cpu").textContent = Number.isFinite(server.cpu_percent) ? `${numeric(server.cpu_percent)}%` : "—";
  const cores = Number.isFinite(server.cpu_count) ? `${numeric(server.cpu_count)} 核` : "";
  const load = Array.isArray(server.load_average)
    ? `1/5/15 分钟负载 ${server.load_average.map(value => loadNumbers.format(value)).join(" / ")}`
    : "";
  element("load").textContent = [cores, load].filter(Boolean).join(" · ");
  usage("memory", server.memory);
  usage("disk", server.disk);
  element("uptime").textContent = uptime(server.uptime_seconds);
  element("rss").textContent = Number.isFinite(server.rss_bytes) ? `进程内存 ${bytes(server.rss_bytes)}` : "";
  const date = new Date(updated_at);
  if (Number.isFinite(date.valueOf())) {
    updated.dateTime = date.toISOString();
    updated.textContent = `更新于 ${clock.format(date)}`;
  }
}

function clearSnapshot() {
  for (const id of ["game-connections", "voice-connections", "pending-connections", "cpu", "uptime"]) {
    element(id).textContent = "—";
  }
  for (const id of ["load", "rss", "room-summary"]) element(id).textContent = "";
  usage("memory", null);
  usage("disk", null);
  updated.textContent = "";
  updated.removeAttribute("datetime");
  rooms = [];
  roomSignature = null;
  roomList.replaceChildren();
  roomTable.hidden = true;
  roomEmpty.textContent = "正在读取房间…";
  roomEmpty.hidden = false;
  notice(snapshotNotice, "");
  notice(roomActionNotice, "");
}

function stopPolling(abortRequest = true) {
  if (refreshTimer !== null) window.clearTimeout(refreshTimer);
  refreshTimer = null;
  if (!abortRequest) return;
  const request = pollRequest;
  pollRequest = null;
  request?.abort();
}

function setAuthenticated(value) {
  stopPolling();
  stopDeploymentPolling();
  deploymentInfo = null;
  deploymentError = "";
  authenticated = value;
  initialSnapshotLoaded = false;
  actionRequest?.abort();
  actionRequest = null;
  actionTarget = null;
  clearHistory();
  if (actionDialog.open) actionDialog.close();
  element("dashboard").hidden = !value;
  element("header-actions").hidden = !value;
  element("login-panel").hidden = value;
  clearSnapshot();
  syncDashboardView();
  if (value) {
    notice(loginNotice, "");
    refresh();
  }
}

function request(path, options = {}) {
  // With the page's "no-referrer", Safari sends "Origin: null" even to this server.
  return fetch(path, { mode: "same-origin", credentials: "same-origin", cache: "no-store", redirect: "error", referrerPolicy: "same-origin", ...options });
}

function roomRequestHeaders(generation) {
  return generation ? { "If-Match": '"' + generation + '"' } : {};
}

function expireSession() {
  const checkingDeployment = deploymentTarget || deploymentInfo?.pending_sha;
  setAuthenticated(false);
  notice(loginNotice, checkingDeployment ? "请重新登录查看发布结果。" : "登录已过期，请重新登录。");
  password.focus();
}

function showActionNotice(text, success = false) {
  actionNotice.classList.toggle("success", success);
  notice(actionNotice, text);
}

function renderActionDialog() {
  if (!actionTarget) return;
  const { code, pid, circleId, name, stale, type } = actionTarget;
  const room = rooms.find(entry => entry.code === code);
  const player = pid ? room?.players.find(entry => entry.pid === pid) : null;
  const isHistory = type === "history";
  const isCircle = type === "circle";
  const isMember = type === "member";
  const isConfirmation = !isHistory && !isMember;
  const roomName = room?.name || `#${code}`;
  const title = isHistory ? `${roomName} 聊天记录`
    : isMember ? `管理 ${player?.name || name}`
    : isCircle ? (name ? `解散 ${name} 的圈？` : "解散当前的圈？") : `关闭 ${roomName}？`;
  element("room-action-title").textContent = title;
  element("room-close-controls").hidden = !isConfirmation;
  element("member-actions").hidden = !isMember;
  element("room-history").hidden = !isHistory;
  actionDialog.classList.toggle("history-dialog", isHistory);
  dismissMemberAction.hidden = isConfirmation;
  dismissMemberAction.disabled = Boolean(actionRequest);
  if (isHistory) {
    if (stale || !room) closeRoomHistory(stale || undefined);
    return;
  }

  const unavailable = stale || !room || (isMember && !player) || (isCircle && room.circle?.id !== circleId);
  cancelRoomClose.disabled = Boolean(actionRequest);
  element("close-warning").textContent = isCircle ? "参与者将退出当前的圈。" : "关闭后，当前成员将被移出房间。";
  confirmClose.dataset.action = isCircle ? "close_circle" : "close";
  confirmClose.textContent = isCircle ? "确认解散" : "确认关闭";
  memberChatAction.dataset.action = player?.muted ? "unmute" : "mute";
  memberChatAction.textContent = player?.muted ? "解除禁言" : "禁言";
  memberMicAction.dataset.action = player?.mic_locked ? "mic_allow" : "mic_off";
  memberMicAction.textContent = player?.mic_locked ? "允许开麦" : "强制关麦";
  for (const button of actionButtons) {
    button.disabled = Boolean(unavailable);
    button.setAttribute("aria-disabled", String(Boolean(actionRequest)));
  }
  if (unavailable && !actionRequest) showActionNotice(stale || (isCircle ? "圈已解散或发生变化。" : actionErrors[404]));
}

function updateHistoryControls() {
  const unavailable = Boolean(historyRequest || actionTarget?.stale);
  historyEarlier.setAttribute("aria-disabled", String(unavailable || historyBefore === null));
  historyRefresh.setAttribute("aria-disabled", String(unavailable));
  historyRefresh.textContent = historyOnLatest ? "刷新" : "最新";
}

function clearHistory() {
  const request = historyRequest;
  historyRequest = null;
  request?.abort();
  historyMessages.replaceChildren();
  historyMessages.hidden = true;
  historyBefore = null;
  historyOnLatest = true;
  updateHistoryControls();
}

function closeRoomHistory(message = "房间已关闭。") {
  actionTarget.stale = message;
  clearHistory();
  showActionNotice(message);
}

function renderHistory(messages, changingPage) {
  const scrollTop = historyMessages.scrollTop;
  const atEnd = changingPage || historyMessages.scrollHeight - historyMessages.clientHeight - scrollTop < 32;
  const fragment = document.createDocumentFragment();
  for (const message of messages) {
    const row = document.createElement("li");
    const meta = document.createElement("div");
    meta.className = "chat-meta";
    meta.append(makeText("strong", message.name || "访客"));
    const timestamp = new Date(message.at);
    if (Number.isFinite(timestamp.valueOf())) {
      const time = makeText("time", messageClock.format(timestamp));
      time.dateTime = timestamp.toISOString();
      meta.append(time);
    }
    row.append(meta, makeText("p", message.text));
    fragment.append(row);
  }
  historyMessages.replaceChildren(fragment);
  historyMessages.hidden = messages.length === 0;
  historyMessages.scrollTop = atEnd ? historyMessages.scrollHeight : scrollTop;
  showActionNotice(messages.length ? "" : (historyOnLatest ? "暂无聊天记录。" : "没有更早的记录。"));
}

async function refreshHistory(before = null) {
  if (!authenticated || actionTarget?.type !== "history" || actionTarget.stale || historyRequest) return;
  const controller = new AbortController();
  historyRequest = controller;
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  const code = encodeURIComponent(actionTarget.code);
  const query = before === null ? "" : `?before=${before}`;
  updateHistoryControls();
  showActionNotice("正在读取聊天记录…");
  try {
    const response = await request(`/api/rooms/${code}/chat${query}`, {
      headers: roomRequestHeaders(actionTarget.generation),
      signal: controller.signal,
    });
    if (historyRequest !== controller) return;
    if (response.status === 401) {
      expireSession();
      return;
    }
    if (response.status === 404 || response.status === 412) {
      closeRoomHistory(response.status === 412 ? actionErrors[412] : undefined);
      return;
    }
    if (!response.ok) {
      showActionNotice("聊天记录读取失败，请重试。");
      return;
    }
    const { messages, before: nextBefore } = await response.json();
    if (historyRequest !== controller) return;
    if (!Array.isArray(messages)) throw new Error("Invalid chat history");
    const changingPage = before !== null || !historyOnLatest;
    historyBefore = Number.isSafeInteger(nextBefore) ? nextBefore : null;
    historyOnLatest = before === null;
    renderHistory(messages, changingPage);
  } catch {
    if (historyRequest === controller) showActionNotice("聊天记录读取失败，请重试。");
  } finally {
    window.clearTimeout(timeout);
    if (historyRequest === controller) {
      historyRequest = null;
      updateHistoryControls();
    }
  }
}

function updateAllChatControls() {
  allChatEarlier.disabled = Boolean(allChatRequest) || allChatBefore === null;
  allChatReload.disabled = Boolean(allChatRequest);
  allChatReload.textContent = allChatOnLatest ? "刷新" : "最新";
}

function clearAllChat() {
  const request = allChatRequest;
  allChatRequest = null;
  request?.abort();
  allChatList.replaceChildren();
  allChatFeed.hidden = true;
  allChatBefore = null;
  allChatOnLatest = true;
  notice(allChatNotice, "");
  updateAllChatControls();
}

function renderAllChat(messages) {
  const fragment = document.createDocumentFragment();
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const { name, text, at, room_code: roomCode, archived } = messages[index];
    const row = document.createElement("tr");
    row.setAttribute("role", "row");
    const date = new Date(at);
    const timeCell = makeText("td", "", "all-chat-date");
    if (Number.isFinite(date.valueOf())) {
      const time = makeText("time", archiveClock.format(date));
      time.dateTime = date.toISOString();
      timeCell.append(time);
    }
    const roomCell = document.createElement("td");
    roomCell.append(makeText("span", "#" + roomCode, "all-chat-code"));
    if (archived) roomCell.append(makeText("small", "已关闭", "all-chat-archived"));
    row.append(timeCell, roomCell, makeText("td", name || "访客", "all-chat-author"),
      makeText("td", text, "all-chat-text"));
    for (const cell of row.cells) cell.setAttribute("role", "cell");
    fragment.append(row);
  }
  allChatList.replaceChildren(fragment);
  allChatFeed.hidden = messages.length === 0;
  allChatFeed.scrollTop = 0;
  notice(allChatNotice, messages.length ? "" : "暂无对话记录。");
}

async function refreshAllChat(before = null) {
  if (!authenticated || allChat.hidden || allChatRequest) return;
  const controller = new AbortController();
  allChatRequest = controller;
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  const query = before === null ? "" : `?before=${before}`;
  updateAllChatControls();
  notice(allChatNotice, "正在读取对话记录…");
  try {
    const response = await request("/api/chat" + query, { signal: controller.signal });
    if (allChatRequest !== controller) return;
    if (response.status === 401 || response.status === 403) {
      expireSession();
      return;
    }
    if (!response.ok) throw new Error("Chat history unavailable");
    const { messages, before: nextBefore } = await response.json();
    if (allChatRequest !== controller) return;
    if (!Array.isArray(messages)) throw new Error("Invalid chat history");
    allChatBefore = Number.isSafeInteger(nextBefore) && nextBefore > 0 ? nextBefore : null;
    allChatOnLatest = before === null;
    renderAllChat(messages);
  } catch {
    if (allChatRequest === controller) notice(allChatNotice, "对话记录读取失败，请重试。");
  } finally {
    window.clearTimeout(timeout);
    if (allChatRequest === controller) {
      allChatRequest = null;
      updateAllChatControls();
    }
  }
}

const liveSourceActions = new Map([
  ["set", "开始播放"],
  ["stop", "停止播放"],
  ["replace", "切换来源"],
  ["close", "关闭房间"],
]);
const liveSourceProviders = new Map([
  ["bilibili", { name: "B 站", base: "https://live.bilibili.com/", prefix: " #", valid: /^[1-9][0-9]{0,11}$/ }],
  ["douyu", { name: "斗鱼", base: "https://www.douyu.com/", prefix: " #", valid: /^[1-9][0-9]{0,11}$/ }],
  ["youtube", { name: "YouTube", base: "https://www.youtube.com/live/", prefix: " ", valid: /^[A-Za-z0-9_-]{11}$/ }],
]);

function updateLiveSourcesControls() {
  liveSourcesEarlier.disabled = Boolean(liveSourcesRequest) || liveSourcesBefore === null;
  liveSourcesRefresh.disabled = Boolean(liveSourcesRequest);
  liveSourcesRefresh.textContent = liveSourcesOnLatest ? "刷新" : "最新";
}

function clearLiveSources() {
  const request = liveSourcesRequest;
  liveSourcesRequest = null;
  request?.abort();
  liveSourcesList.replaceChildren();
  liveSourcesFeed.hidden = true;
  liveSourcesBefore = null;
  liveSourcesOnLatest = true;
  notice(liveSourcesNotice, "");
  updateLiveSourcesControls();
}

function renderLiveSources(events) {
  const fragment = document.createDocumentFragment();
  for (const { at, room_code, archived, actor, action, provider, source_room_id } of events) {
    const row = document.createElement("tr");
    row.setAttribute("role", "row");
    const timeCell = makeText("td", "", "all-chat-date");
    const date = new Date(at);
    if (Number.isFinite(at) && Number.isFinite(date.valueOf())) {
      const time = makeText("time", archiveClock.format(date));
      time.dateTime = date.toISOString();
      timeCell.append(time);
    } else {
      timeCell.textContent = "—";
    }
    const roomCell = document.createElement("td");
    roomCell.append(makeText("span", "#" + room_code, "all-chat-code"));
    if (archived) roomCell.append(makeText("small", "已关闭", "all-chat-archived"));
    const linkCell = makeText("td", "", "live-source");
    const source = liveSourceProviders.get(provider);
    if (source && typeof source_room_id === "string" && source.valid.test(source_room_id)) {
      linkCell.append(externalLink(source.name + source.prefix + source_room_id, source.base + source_room_id));
    } else {
      linkCell.textContent = "—";
    }
    row.append(timeCell, roomCell, makeText("td", actor || "—", "all-chat-author"),
      makeText("td", liveSourceActions.get(action) || "—"), linkCell);
    for (const cell of row.cells) cell.setAttribute("role", "cell");
    fragment.append(row);
  }
  liveSourcesList.replaceChildren(fragment);
  liveSourcesFeed.hidden = events.length === 0;
  liveSourcesFeed.scrollTop = 0;
  notice(liveSourcesNotice, events.length ? "" : "暂无直播记录。");
}

async function refreshLiveSources(before = null) {
  if (!authenticated || liveSources.hidden || liveSourcesRequest) return;
  const controller = new AbortController();
  liveSourcesRequest = controller;
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  const query = before === null ? "" : `?before=${before}`;
  updateLiveSourcesControls();
  notice(liveSourcesNotice, "正在读取直播记录…");
  try {
    const response = await request("/api/live-sources" + query, { signal: controller.signal });
    if (liveSourcesRequest !== controller) return;
    if (response.status === 401 || response.status === 403) {
      expireSession();
      return;
    }
    if (!response.ok) throw new Error("Live source history unavailable");
    const { events, before: nextBefore } = await response.json();
    if (liveSourcesRequest !== controller) return;
    if (!Array.isArray(events)) throw new Error("Invalid live source history");
    renderLiveSources(events);
    liveSourcesBefore = Number.isSafeInteger(nextBefore) && nextBefore > 0 ? nextBefore : null;
    liveSourcesOnLatest = before === null;
  } catch {
    if (liveSourcesRequest === controller) notice(liveSourcesNotice, "直播记录读取失败，请重试。");
  } finally {
    window.clearTimeout(timeout);
    if (liveSourcesRequest === controller) {
      liveSourcesRequest = null;
      updateLiveSourcesControls();
    }
  }
}

function externalLink(label, url) {
  const link = makeText("a", label);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function renderRelease(id, release) {
  const node = element(id);
  const sha = release?.sha;
  const pr = release?.pr;
  const signature = JSON.stringify([sha, pr?.number, pr?.title]);
  if (node.dataset.version === signature) return;
  node.dataset.version = signature;
  if (!isReleaseCommit(sha)) {
    node.textContent = "—";
    return;
  }
  const commit = externalLink(sha.slice(0, 7), deploymentRepository + "/commit/" + sha);
  commit.className = "deployment-sha";
  commit.title = sha;
  const pullRequest = makeText("span", "", "deployment-pr");
  if (Number.isSafeInteger(pr?.number) && pr.number > 0) {
    const label = "PR #" + pr.number + (pr.title ? " · " + pr.title : "");
    pullRequest.append(externalLink(label, deploymentRepository + "/pull/" + pr.number));
  } else {
    pullRequest.textContent = "未找到对应 PR";
  }
  node.replaceChildren(commit, pullRequest);
}

function renderDeploymentWorkflow(workflow) {
  const node = element("deployment-workflow");
  const signature = JSON.stringify([workflow?.status, workflow?.conclusion, workflow?.url]);
  if (node.dataset.workflow === signature) return;
  node.dataset.workflow = signature;
  const outcomes = {
    success: "验证通过", failure: "验证失败", cancelled: "已取消", timed_out: "验证超时",
  };
  const status = { queued: "排队中", in_progress: "验证中", completed: "验证未通过" };
  const conclusion = workflow?.conclusion;
  const state = workflow?.status;
  const label = Object.hasOwn(outcomes, conclusion) ? outcomes[conclusion]
    : Object.hasOwn(status, state) ? status[state] : "暂无验证记录";
  const runPath = /^https:\/\/github\.com\/Ames575\/MygoLivePractice\/actions\/runs\/[1-9][0-9]*$/i;
  if (typeof workflow?.url === "string" && runPath.test(workflow.url)) node.replaceChildren(externalLink(label, workflow.url));
  else node.textContent = label;
}

function updateDeploymentControls() {
  const data = deploymentInfo;
  const pending = isReleaseCommit(data?.pending_sha);
  const sha = data?.validated?.sha;
  const waiting = deploymentTarget !== null;
  deploymentRefresh.disabled = deploymentRefreshing || deploymentPublishRequest !== null;
  deploymentPublish.disabled = deploymentPublishRequest !== null || waiting || pending || !data?.can_publish ||
    data.stale || Boolean(data.error) || Boolean(deploymentError) || !isReleaseCommit(sha) || sha === data.current?.sha;
  let message = deploymentError;
  if (!message && (data?.stale || data?.error)) message = "上游版本信息暂时无法更新。";
  if (!message && deploymentPublishRequest) message = "正在提交发布请求…";
  if (!message && pending) message = "等待发布 " + data.pending_sha.slice(0, 7) + "…";
  if (!message && waiting) message = "等待确认 " + deploymentTarget.sha.slice(0, 7) + " 的发布结果…";
  if (!message) message = deploymentResult;
  if (!message && !data) message = "正在读取版本…";
  deploymentNotice.classList.toggle("success", Boolean(deploymentConfirmed && message && message === deploymentResult));
  notice(deploymentNotice, message);
}

function renderDeployment(data) {
  deploymentInfo = data;
  deploymentError = "";
  renderRelease("deployment-current", data.current);
  renderRelease("deployment-latest", data.latest);
  renderRelease("deployment-validated", data.validated);
  renderDeploymentWorkflow(data.workflow);
  const refreshed = element("deployment-updated");
  const timestamp = data.updated_at;
  const date = new Date(Number.isFinite(timestamp) && timestamp < 1e12 ? timestamp * 1000 : timestamp);
  if (timestamp && Number.isFinite(date.valueOf())) {
    refreshed.dateTime = date.toISOString();
    refreshed.textContent = (data.stale ? "上次更新 " : "更新于 ") + clock.format(date);
  } else {
    refreshed.removeAttribute("datetime");
    refreshed.textContent = "";
  }
  if (deploymentTarget && !data.stale && !data.error) {
    const sha = deploymentTarget.sha;
    if (sha === data.current?.sha) {
      deploymentTarget = null;
      deploymentConfirmed = true;
      deploymentResult = "已发布 " + sha.slice(0, 7) + "。";
    } else if (!data.pending_sha && Date.now() >= deploymentTarget.deadline) {
      deploymentTarget = null;
      deploymentResult = "尚未确认 " + sha.slice(0, 7) + " 已发布。";
    }
  }
  updateDeploymentControls();
}

function stopDeploymentPolling() {
  window.clearTimeout(deploymentTimer);
  deploymentTimer = null;
  const controller = deploymentRequest;
  deploymentRequest = null;
  deploymentRefreshing = false;
  controller?.abort();
}

async function refreshDeployment(force = false) {
  if (!authenticated || deploymentPage.hidden || document.hidden || deploymentPublishRequest) return;
  if (deploymentRequest && (!force || deploymentRefreshing)) return;
  stopDeploymentPolling();
  const controller = new AbortController();
  deploymentRequest = controller;
  deploymentRefreshing = force;
  updateDeploymentControls();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await request(force ? "/api/deployment?refresh=1" : "/api/deployment", { signal: controller.signal });
    if (deploymentRequest !== controller) return;
    if (response.status === 401 || response.status === 403) {
      expireSession();
      return;
    }
    if (response.status === 429 && force) {
      deploymentResult = "已请求刷新，请稍后再试。";
      deploymentConfirmed = false;
      return;
    }
    if (!response.ok) throw new Error("Deployment status unavailable");
    const data = await response.json();
    if (deploymentRequest !== controller) return;
    if (!data || typeof data !== "object") throw new Error("Invalid deployment status");
    renderDeployment(data);
  } catch {
    if (deploymentRequest === controller) {
      deploymentError = "版本信息读取失败，将自动重试。";
      updateDeploymentControls();
    }
  } finally {
    window.clearTimeout(timeout);
    if (deploymentRequest === controller) {
      deploymentRequest = null;
      deploymentRefreshing = false;
      updateDeploymentControls();
      deploymentTimer = window.setTimeout(refreshDeployment, refreshDelay);
    }
  }
}

async function publishDeployment() {
  const sha = deploymentInfo?.validated?.sha;
  if (!authenticated || deploymentPublish.disabled || !isReleaseCommit(sha)) return;
  if (!window.confirm("发布 " + sha.slice(0, 7) + "？服务将重启，当前房间连接会断开。")) return;

  stopDeploymentPolling();
  const controller = new AbortController();
  deploymentPublishRequest = controller;
  deploymentConfirmed = false;
  deploymentResult = "";
  deploymentTarget = { sha, deadline: Date.now() + 2 * 60 * 1000 };
  updateDeploymentControls();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await request("/api/deployment/publish", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sha }), signal: controller.signal,
    });
    if (deploymentPublishRequest !== controller || response.status === 202) return;
    deploymentTarget = null;
    if (response.status === 401) {
      expireSession();
    } else if (response.status === 409 || response.status === 412) {
      deploymentResult = "可发布版本已变化，请核对后重试。";
    } else {
      deploymentResult = "发布请求未获确认，正在检查版本。";
    }
  } catch {
    if (deploymentPublishRequest === controller) deploymentTarget.deadline = Date.now() + 15000;
  } finally {
    window.clearTimeout(timeout);
    if (deploymentPublishRequest === controller) {
      deploymentPublishRequest = null;
      updateDeploymentControls();
      refreshDeployment();
    }
  }
}

function syncDashboardView() {
  const hashes = ["#room-panel", "#all-chat", "#live-sources", "#deployment"];
  const view = hashes.includes(location.hash) ? location.hash : "#overview";
  for (const link of document.querySelectorAll("#header-actions nav a")) {
    if (link.hash === view) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
  const show = authenticated && view === "#all-chat";
  const wasHidden = allChat.hidden;
  allChat.hidden = !show;
  if (!show) {
    clearAllChat();
  } else if (wasHidden) {
    allChat.scrollIntoView({ block: "start" });
    refreshAllChat();
  }
  const showLiveSources = authenticated && view === "#live-sources";
  const liveSourcesWasHidden = liveSources.hidden;
  liveSources.hidden = !showLiveSources;
  if (!showLiveSources) {
    clearLiveSources();
  } else if (liveSourcesWasHidden) {
    liveSources.scrollIntoView({ block: "start" });
    refreshLiveSources();
  }
  const showDeployment = authenticated && view === "#deployment";
  const deploymentWasHidden = deploymentPage.hidden;
  deploymentPage.hidden = !showDeployment;
  if (!showDeployment) {
    stopDeploymentPolling();
    deploymentInfo = null;
    deploymentError = "";
  } else if (deploymentWasHidden) {
    deploymentPage.scrollIntoView({ block: "start" });
    updateDeploymentControls();
    refreshDeployment();
  }
}

function applyRoomAction(action, room, player, circleId) {
  if (!room) return;
  if (action === "close") {
    renderRooms(rooms.filter(entry => entry !== room));
    return;
  }
  if (action === "close_circle") {
    if (room.circle?.id === circleId) room.circle = null;
    renderRooms(rooms);
    return;
  }
  if (!player) return;
  if (action === "kick") room.players = room.players.filter(entry => entry !== player);
  if (action === "mute" || action === "unmute") player.muted = action === "mute";
  if (action === "mic_off" || action === "mic_allow") player.mic_locked = action === "mic_off";
  renderRooms(rooms);
}

async function runRoomAction(action) {
  if (!authenticated || !actionTarget || actionRequest) return;
  const { code, pid, key, circleId, generation } = actionTarget;
  const roomPath = `/api/rooms/${encodeURIComponent(code)}`;
  const path = pid ? `${roomPath}/moderation` : circleId ? `${roomPath}/circle/${encodeURIComponent(circleId)}` : roomPath;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  actionRequest = controller;
  renderActionDialog();
  showActionNotice("正在执行…");
  try {
    const options = {
      method: pid ? "POST" : "DELETE",
      headers: roomRequestHeaders(generation),
      signal: controller.signal,
    };
    if (pid) {
      options.headers["Content-Type"] = "application/json";
      options.body = JSON.stringify({ pid, action });
    }
    const response = await request(path, options);
    if (actionRequest !== controller) return;
    if (response.status === 401) {
      expireSession();
      return;
    }
    if (response.status !== 204) {
      if (response.status === 404 || response.status === 412) {
        actionTarget.stale = actionErrors[response.status];
      } else if (circleId && response.status === 409) {
        actionTarget.stale = "圈已解散或发生变化。";
      }
      showActionNotice(actionTarget.stale || actionErrors[response.status] || "操作失败，请重试。");
      return;
    }
    if (action === "close" || action === "close_circle" || action === "kick") {
      actionTarget = null;
      actionDialog.close();
      notice(roomActionNotice, actionDone[action]);
    } else {
      showActionNotice(actionDone[action], true);
    }
    const room = rooms.find(entry => entry.code === code);
    applyRoomAction(action, room, room?.players.find(entry => entry.pid === pid), circleId);
    if (!actionDialog.open) focusRoomControl(key);
  } catch {
    if (actionRequest === controller) {
      showActionNotice("操作结果未确认。");
    }
  } finally {
    window.clearTimeout(timeout);
    if (actionRequest === controller) {
      actionRequest = null;
      renderActionDialog();
    }
  }
}

roomList.addEventListener("click", event => {
  const control = event.target.closest("button[data-control]");
  if (!control || actionRequest || actionDialog.open) return;
  const { room: code, player: pid, control: key, circle: circleId, type } = control.dataset;
  const room = rooms.find(entry => entry.code === code);
  const player = pid ? room?.players.find(entry => entry.pid === pid) : null;
  if (!room || (pid && !player) || (circleId && room.circle?.id !== circleId)) return;
  const name = pid ? player.name || "访客" : room.circle?.name || "";
  actionTarget = { code, pid, key, name, circleId, type, generation: room.generation };
  notice(roomActionNotice, "");
  showActionNotice("");
  renderActionDialog();
  actionDialog.showModal();
  (type === "room" || type === "circle" ? cancelRoomClose : dismissMemberAction).focus();
  if (type === "history") refreshHistory();
});

actionDialog.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (button && !button.disabled) runRoomAction(button.dataset.action);
});
actionDialog.addEventListener("cancel", event => {
  if (actionRequest) event.preventDefault();
});
actionDialog.addEventListener("close", () => {
  const key = actionTarget?.key;
  clearHistory();
  actionTarget = null;
  if (authenticated && key) focusRoomControl(key);
});
dismissMemberAction.addEventListener("click", () => actionDialog.close());
cancelRoomClose.addEventListener("click", () => actionDialog.close());
historyEarlier.addEventListener("click", () => {
  if (historyBefore !== null) refreshHistory(historyBefore);
});
historyRefresh.addEventListener("click", () => refreshHistory());
allChatEarlier.addEventListener("click", () => {
  if (allChatBefore !== null) refreshAllChat(allChatBefore);
});
allChatReload.addEventListener("click", () => refreshAllChat());
liveSourcesEarlier.addEventListener("click", () => {
  if (liveSourcesBefore !== null) refreshLiveSources(liveSourcesBefore);
});
liveSourcesRefresh.addEventListener("click", () => refreshLiveSources());
deploymentPublish.addEventListener("click", publishDeployment);
deploymentRefresh.addEventListener("click", () => refreshDeployment(true));
window.addEventListener("hashchange", syncDashboardView);

async function refresh() {
  if (!authenticated || document.hidden || pollRequest) return;
  if (refreshTimer !== null) window.clearTimeout(refreshTimer);
  refreshTimer = null;
  const controller = new AbortController();
  pollRequest = controller;
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  const initial = !initialSnapshotLoaded;
  try {
    const response = await request(initial ? "/api/status" : "/api/metrics", { signal: controller.signal });
    if (pollRequest !== controller) return;
    if (response.status === 401 || response.status === 403) {
      expireSession();
      return;
    }
    if (!response.ok) throw new Error("Dashboard data unavailable");
    const data = await response.json();
    if (pollRequest !== controller) return;
    if (initial) renderRoomSnapshot(data);
    renderMetrics(data);
    initialSnapshotLoaded = true;
    notice(snapshotNotice, "");
  } catch {
    if (pollRequest === controller) notice(snapshotNotice, "更新失败，将自动重试。");
  } finally {
    window.clearTimeout(timeout);
    if (pollRequest === controller) {
      pollRequest = null;
      if (!document.hidden) refreshTimer = window.setTimeout(refresh, refreshDelay);
    }
  }
}

function setBusy(busy) {
  sessionBusy = busy;
  password.disabled = busy;
  login.disabled = busy;
  retryLogout.disabled = busy;
  element("logout").disabled = busy;
}

async function session(method = "GET", key) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  try {
    const options = { method, signal: controller.signal };
    if (method === "POST") {
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify({ key });
    }
    const response = await request("/api/session", options);
    if (!response.ok) return { status: response.status, authenticated: false };
    const data = await response.json();
    return { status: response.status, authenticated: data.authenticated === true };
  } finally {
    window.clearTimeout(timeout);
  }
}

element("login-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (sessionBusy) return;
  const key = password.value;
  password.value = "";
  setBusy(true);
  notice(loginNotice, "");
  try {
    const result = await session("POST", key);
    if (result.authenticated) {
      retryLogout.hidden = true;
      setAuthenticated(true);
    } else if (result.status === 429) {
      notice(loginNotice, "尝试次数过多，请稍后重试。");
    } else if (result.status === 401 || result.status === 403) {
      notice(loginNotice, "管理员密码错误。");
    } else {
      notice(loginNotice, "登录失败，请重试。");
    }
  } catch {
    notice(loginNotice, "无法连接服务器，请重试。");
  } finally {
    setBusy(false);
    if (!authenticated) password.focus();
  }
});

async function logout() {
  if (sessionBusy) return;
  setBusy(true);
  password.value = "";
  retryLogout.hidden = true;
  deploymentPublishRequest?.abort();
  deploymentPublishRequest = null;
  deploymentTarget = null;
  deploymentResult = "";
  deploymentConfirmed = false;
  setAuthenticated(false);
  notice(loginNotice, "");
  try {
    const result = await session("DELETE");
    if (result.status < 200 || result.status >= 300 || result.authenticated) throw new Error("Logout failed");
  } catch {
    retryLogout.hidden = false;
    notice(loginNotice, "服务器未确认退出，请重试。");
  } finally {
    setBusy(false);
    (retryLogout.hidden ? password : retryLogout).focus();
  }
}

element("logout").addEventListener("click", logout);
retryLogout.addEventListener("click", logout);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopPolling(initialSnapshotLoaded);
    stopDeploymentPolling();
  } else {
    refresh();
    refreshDeployment();
  }
});

async function start() {
  setBusy(true);
  try {
    const result = await session();
    if (result.authenticated) setAuthenticated(true);
    else if (result.status >= 400) notice(loginNotice, "无法检查登录状态，请重试。");
  } catch {
    notice(loginNotice, "无法连接服务器，请重试。");
  } finally {
    setBusy(false);
  }
}

start();
