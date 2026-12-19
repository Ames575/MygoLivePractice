(function(){
  const btn = document.getElementById("fsBtn");
  if (!btn) return;
  const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
  const canFs = () => {
    const el = document.documentElement;
    return !!(el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen);
  };
  function updFs() {
    const on = isFs();
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    const ja = window.__I18N?.lang === "ja";
    btn.textContent = on ? (ja ? "✕ 全画面終了" : "✕ 退出全屏") : (ja ? "⛶ 全画面" : "⛶ 全屏");
  }
  function onFsChange() {
    updFs();
    window.dispatchEvent(new Event("resize"));
    setTimeout(() => window.dispatchEvent(new Event("resize")), 120);
  }
  btn.addEventListener("click", () => {
    if (!canFs()) {
      alert(window.__I18N?.lang === "ja"
        ? "このブラウザでは全画面表示ができません。ホーム画面に追加するか、パソコンのブラウザでお試しください。"
        : "当前浏览器不支持网页全屏，可尝试添加到主屏幕或使用桌面浏览器。");
      return;
    }
    try {
      if (isFs()) {
        const ex = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
        if (ex) Promise.resolve(ex.call(document)).catch(() => {});
      } else {
        const el = document.documentElement;
        const rq = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
        if (rq) Promise.resolve(rq.call(el)).catch(() => {});
      }
    } catch (e) {}
  });
  ["fullscreenchange", "webkitfullscreenchange", "mozfullscreenchange", "MSFullscreenChange"].forEach(ev => document.addEventListener(ev, onFsChange));
  window.addEventListener("langchange", updFs);
  updFs();
})();
