const controls = window.mygoActionControls;
const bar = document.querySelector("#bar .grp");
const pad = document.getElementById("pad");
const pinStorageKey = "masai.action-pins.v1";

const translations = {
  zh: {
    config: "配置", title: "动作配置", all: "全部", movement: "基础动作",
    hands: "手部与荧光棒", call: "应援动作", performance: "地下艺", view: "视角与画面", room: "房间与播放",
    reset: "恢复默认", close: "关闭", key: "快捷键", pin: "屏幕按钮",
    unbound: "未设置", listening: "按下快捷键", assign: "按下新键，退格清除，Esc 取消",
    conflict: "此键已用于", reserved: "此键由游戏或浏览器保留", invalid: "无法使用此键",
    play: "执行", hold: "按住", shortcuts: "自定义动作快捷栏", resetDone: "已恢复默认配置",
  },
  ja: {
    config: "操作設定", title: "アクション設定", all: "すべて", movement: "基本動作",
    hands: "手とペンライト", call: "応援動作", performance: "ヲタ芸", view: "視点と画面", room: "ルームと再生",
    reset: "初期設定に戻す", close: "閉じる", key: "キー設定", pin: "画面ボタン",
    unbound: "未設定", listening: "キーを入力", assign: "キーを入力、Backspace で解除、Esc でキャンセル",
    conflict: "割り当て済み", reserved: "このキーは予約されています", invalid: "このキーは使用できません",
    play: "実行", hold: "長押し", shortcuts: "カスタムアクション", resetDone: "初期設定に戻しました",
  },
};
const categories = ["all", "movement", "hands", "call", "performance", "view", "room"];
const labels = {
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
  BracketLeft: "[", BracketRight: "]", Backslash: "\\", Semicolon: ";",
  Quote: "'", Comma: ",", Period: ".", Slash: "/", Backquote: "`", Minus: "-", Equal: "=",
};

function language() {
  return (window.__I18N?.lang ?? document.documentElement.lang) === "ja" ? "ja" : "zh";
}

function keyLabel(code) {
  return labels[code] ?? code.replace(/^(Key|Digit|Numpad)/, "");
}

function actionLabel(item) {
  return item[language()] || item.zh || item.ja;
}

function readPins() {
  try {
    const stored = JSON.parse(localStorage.getItem(pinStorageKey));
    return new Map(Object.entries(stored || {}).filter(([, value]) => typeof value === "boolean"));
  } catch {
    return new Map();
  }
}

function storePins(pins) {
  try {
    localStorage.setItem(pinStorageKey, JSON.stringify(Object.fromEntries(pins)));
  } catch {
    // Private browsing can disable local storage.
  }
}

function makeButton(text, className = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = text;
  return button;
}

function mountActionConfig() {
  const configButton = makeButton("", "b");
  configButton.id = "actionConfigBtn";
  configButton.setAttribute("aria-haspopup", "dialog");
  configButton.setAttribute("aria-controls", "actionConfigDialog");
  bar.insertBefore(configButton, document.getElementById("setBtn"));

  const dialog = document.createElement("dialog");
  dialog.id = "actionConfigDialog";
  dialog.className = "action-config-dialog";
  dialog.setAttribute("aria-labelledby", "actionConfigTitle");
  dialog.innerHTML = `
    <header>
      <h2 id="actionConfigTitle"></h2>
      <button type="button" class="action-config-reset"></button>
      <button type="button" class="action-config-close" autofocus>×</button>
    </header>
    <nav class="action-config-categories"></nav>
    <div class="action-config-list"></div>
    <output class="action-config-status" role="status" hidden></output>
  `;
  document.body.append(dialog);

  const tray = document.createElement("div");
  tray.id = "actionConfigShortcuts";
  tray.hidden = true;
  pad.prepend(tray);

  const title = dialog.querySelector("h2");
  const reset = dialog.querySelector(".action-config-reset");
  const close = dialog.querySelector(".action-config-close");
  const nav = dialog.querySelector("nav");
  const list = dialog.querySelector(".action-config-list");
  const status = dialog.querySelector("output");
  const holds = new Map();
  let pins = readPins();
  let category = "all";
  let capturing = "";

  function say(text = "") {
    status.textContent = text;
    status.hidden = !text;
  }

  function getTarget(item) {
    if (!item.targetId || item.keepVisible) return null;
    const target = document.getElementById(item.targetId);
    return target?.closest("#chips, #big") ? target : null;
  }

  function selected(item) {
    return pins.get(item.id) ?? Boolean(getTarget(item));
  }

  function startHold(button, item, input) {
    if (holds.has(button) || !controls.press(item.id, button)) return false;
    holds.set(button, { item, input });
    button.setAttribute("aria-pressed", "true");
    return true;
  }

  function releaseHold(button) {
    const held = holds.get(button);
    if (!held) return;
    holds.delete(button);
    clearTimeout(held.timer);
    button.setAttribute("aria-pressed", "false");
    controls.release(held.item.id, button);
  }

  function releaseHolds(container) {
    for (const button of holds.keys()) {
      if (!container || container.contains(button)) releaseHold(button);
    }
  }

  function bindHeldAction(button, item) {
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || !startHold(button, item, event.pointerId)) return;
      // Leave default touch scrolling enabled. A pan cancels the held action.
      if (event.isTrusted) button.setPointerCapture(event.pointerId);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(type, (event) => {
        if (holds.get(button)?.input === event.pointerId) releaseHold(button);
      });
    }
    button.addEventListener("keydown", (event) => {
      if (event.code !== "Space" && event.code !== "Enter") return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) startHold(button, item, event.code);
    });
    button.addEventListener("keyup", (event) => {
      if (holds.get(button)?.input !== event.code) return;
      event.preventDefault();
      event.stopPropagation();
      releaseHold(button);
    });
    button.addEventListener("blur", () => {
      if (typeof holds.get(button)?.input === "string") releaseHold(button);
    });
    button.addEventListener("click", (event) => {
      // Assistive technologies can activate a button without a down/up pair.
      if (event.detail === 0 && startHold(button, item, null)) {
        holds.get(button).timer = setTimeout(() => releaseHold(button), 180);
      }
    });
  }

  function refreshShortcuts() {
    releaseHolds(tray);
    tray.replaceChildren();
    for (const target of pad.querySelectorAll(".action-config-hidden")) {
      target.classList.remove("action-config-hidden");
    }

    for (const item of controls.items()) {
      const target = getTarget(item);
      const pinned = selected(item);
      if (target) {
        target.classList.toggle("action-config-hidden", !pinned);
        continue;
      }
      if (!pinned) continue;

      const button = makeButton(actionLabel(item), "b");
      const key = controls.keyFor(item.id);
      if (key) {
        const hint = document.createElement("kbd");
        hint.textContent = keyLabel(key);
        button.append(hint);
      }
      if (item.hold) bindHeldAction(button, item);
      else button.addEventListener("click", () => controls.press(item.id, button));
      tray.append(button);
    }
    tray.hidden = tray.childElementCount === 0;
  }

  function focusKey(id) {
    const button = [...list.querySelectorAll(".action-config-key")].find(
      candidate => candidate.dataset.actionId === id,
    );
    button?.focus({preventScroll: true});
  }

  function buildRow(item, copy) {
    const row = document.createElement("div");
    row.className = "action-config-row";
    const name = actionLabel(item);
    const run = makeButton(name, "action-config-run");
    run.setAttribute("aria-label", `${item.hold ? copy.hold : copy.play} ${name}`);
    if (item.hold) bindHeldAction(run, item);
    else run.addEventListener("click", () => {
      dialog.close();
      controls.press(item.id, run);
    });

    const key = controls.keyFor(item.id);
    const keys = [key, ...(controls.aliasesFor?.(item.id) ?? [])].filter(Boolean);
    const shownKey = keys.map(keyLabel).join(" / ");
    const binding = makeButton(
      capturing === item.id ? copy.listening : shownKey || copy.unbound,
      "action-config-key",
    );
    binding.classList.toggle("unbound", !shownKey);
    binding.dataset.actionId = item.id;
    binding.setAttribute("aria-label", `${name} · ${copy.key} · ${binding.textContent}`);
    binding.setAttribute("aria-pressed", String(capturing === item.id));
    binding.disabled = item.configurable === false;
    binding.addEventListener("click", () => {
      capturing = capturing === item.id ? "" : item.id;
      say(capturing ? copy.assign : "");
      render();
      focusKey(item.id);
    });

    const pin = document.createElement("input");
    pin.type = "checkbox";
    pin.className = "action-config-pin";
    pin.checked = selected(item);
    pin.setAttribute("aria-label", `${name} · ${copy.pin}`);
    pin.title = copy.pin;
    pin.addEventListener("change", () => {
      pins.set(item.id, pin.checked);
      storePins(pins);
      refreshShortcuts();
    });

    row.append(run, binding, pin);
    return row;
  }

  function render() {
    const copy = translations[language()];
    const items = controls.items();
    configButton.textContent = copy.config;
    title.textContent = copy.title;
    reset.textContent = copy.reset;
    close.setAttribute("aria-label", copy.close);
    tray.setAttribute("aria-label", copy.shortcuts);

    nav.replaceChildren();
    releaseHolds(list);
    list.replaceChildren();
    for (const group of categories) {
      const actions = items.filter(item => item.category === group);
      if (group !== "all" && !actions.length) continue;
      const filter = makeButton(copy[group]);
      filter.setAttribute("aria-pressed", String(category === group));
      filter.addEventListener("click", () => {
        category = group;
        capturing = "";
        say();
        render();
        nav.querySelector('[aria-pressed="true"]')?.focus();
        list.scrollTop = 0;
      });
      nav.append(filter);
      if (group === "all" || (category !== "all" && category !== group)) continue;

      const section = document.createElement("section");
      const headings = document.createElement("div");
      headings.className = "action-config-column-headings";
      const heading = document.createElement("h3");
      heading.textContent = copy[group];
      const keys = document.createElement("span");
      keys.textContent = copy.key;
      const pinned = document.createElement("span");
      pinned.textContent = copy.pin;
      headings.append(heading, keys, pinned);
      section.append(headings);
      for (const item of actions) section.append(buildRow(item, copy));
      list.append(section);
    }
  }

  configButton.addEventListener("click", () => {
    controls.releaseKeys?.();
    render();
    dialog.showModal();
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    releaseHolds(list);
    capturing = "";
    say();
  });
  reset.addEventListener("click", () => {
    capturing = "";
    controls.resetKeys();
    pins.clear();
    storePins(pins);
    render();
    refreshShortcuts();
    say(translations[language()].resetDone);
  });
  dialog.addEventListener("keydown", (event) => {
    if (!capturing || event.isComposing) return;

    const id = capturing;
    if (event.key === "Tab" || event.key === "Escape") {
      if (event.key === "Escape") event.preventDefault();
      event.stopPropagation();
      capturing = "";
      say();
      render();
      focusKey(id);
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    if (!event.code || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (/^(Shift|Control|Alt|Meta)/.test(event.code)) return;

    const code = event.code === "Backspace" ? "" : event.code;
    const result = controls.setKey(id, code);
    if (result.ok) {
      capturing = "";
      say();
      render();
      focusKey(id);
      refreshShortcuts();
      return;
    }

    const copy = translations[language()];
    const other = controls.items().find(item => item.id === result.conflictId);
    say(other ? `${copy.conflict} ${actionLabel(other)}` : copy[result.reason] || copy.invalid);
  }, true);

  window.addEventListener("blur", () => releaseHolds());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) releaseHolds();
  });
  window.addEventListener("langchange", () => {
    capturing = "";
    say();
    render();
    refreshShortcuts();
  });
  window.addEventListener("mygo:techniquesloaded", () => {
    render();
    if (capturing) focusKey(capturing);
    refreshShortcuts();
  });
  render();
  refreshShortcuts();
}

if (controls && bar && pad) mountActionConfig();
