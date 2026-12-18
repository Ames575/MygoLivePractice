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
    btn.textContent = on ? "✕ 退出全屏" : "⛶ 全屏";
  }
  function onFsChange() {
    updFs();
    window.dispatchEvent(new Event("resize"));
    setTimeout(() => window.dispatchEvent(new Event("resize")), 120);
  }
  btn.addEventListener("click", () => {
    if (!canFs()) {
      alert("当前浏览器不支持网页全屏，可尝试添加到主屏幕或使用桌面浏览器。");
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
  updFs();
})();
