(function(){
  const $ = id => document.getElementById(id);
  const T = s => (window.__T ? window.__T(s) : s);
  window.__I18N?.register?.({
    "📺 正在打开视频": "📺 動画を開いています",
    "正在解析直播…": "配信を確認中…",
    "▶ 重播": "▶ もう一度再生",
    "▶ 房间播放": "▶ ルームで再生",
    "启用本机声音": "この端末で音声をオンにする",
    "重新连接直播": "配信に再接続",
    "在斗鱼打开": "DouYu で開く",
    "在斗鱼打开直播": "DouYu で配信を開く",
    "在 YouTube 打开": "YouTube で開く",
    "YouTube ↗": "YouTube ↗",
    "直播间暂未开播": "配信はまだ始まっていません",
    "该 YouTube 视频限制站外嵌入，请在 YouTube 打开": "この YouTube 動画は外部サイトでの埋め込み再生が制限されています。YouTube で開いてください",
    "该 YouTube 视频限制站外嵌入，请点击「在 YouTube 打开」": "この YouTube 動画は埋め込み再生が制限されています。「YouTube で開く」を押してください",
    "已将 YouTube 视频加载到舞台背景板，点击画面播放即可！": "YouTube の動画を背景スクリーンに読み込みました！再生ボタンを押してください",
    "时长不可用": "長さ不明",
    "斗鱼直播": "DouYu の配信",
    "YouTube 直播": "YouTube の配信",
    "YouTube 视频": "YouTube の動画",
    "B 站直播": "bilibili の配信",
    "B 站视频": "bilibili の動画",
    "请输入 B 站视频、直播或斗鱼直播链接": "bilibili の動画・配信または DouYu の配信 URL を入力してください",
    "请输入 B 站、YouTube 视频/直播或斗鱼直播链接": "bilibili・YouTube の動画・配信または DouYu の配信 URL を入力してください",
    "当前联机服务器还不支持斗鱼直播": "接続中のサーバーは DouYu の配信に対応していません",
    "当前联机服务器还不支持 YouTube": "接続中のサーバーは YouTube に対応していません",
    "未找到斗鱼房间，请试试带房间号的链接": "DouYu の配信が見つかりません。ルーム番号を含む URL をお試しください"
  });
  const vidBtn = $("vidBtn"), panel = $("vidPanel"),
        inp = $("biliIn"), hideChk = $("hideBand"), lightChk = $("hideLights"), stageChk = $("hideStage"),
        sizeEl = $("biliSize"), sizeV = $("biliSizeV"), yEl = $("biliY"), yV = $("biliYV"),
        loadBtn = $("biliLoad"), capBtn = $("capBtn"), capAudioChk = $("capAudio"), capCoverChk = $("capCover"),
        capVolRow = $("capVolRow"), capVolEl = $("capVol"), capVolV = $("capVolV"),
        syncTimeIn = $("syncTimeIn"), timeRow = $("biliTimeRow"), loadRow = $("biliLoadRow"),
        seekRow = $("roomVideoSeekRow"), seekBar = $("roomVideoSeek"),
        seekTime = $("roomVideoSeekTime"), seekEnd = $("roomVideoSeekEnd"),
        syncCatchRow = $("syncCatchRow"),
        syncCatchBtn = $("syncCatchBtn"), captureControls = $("biliCaptureControls"),
        external = $("biliExternal"), douyuWatch = $("douyuWatch"), vidTip = $("vidTip"), liveStatus = $("biliLiveStatus"),
        actRow = $("biliActRow"), closeBtn = $("biliClose"),
        stageEl = $("biliStage"), camEl = $("biliCam"), scrEl = $("biliScreen");

  const STORE_KEY = "masai.bili.v1";
  let active = false;
  let mode = ""; // "bili" | "capture"
  const room = window.RoomMedia;
  const liveOrigin = "https://www.bilibili.com";
  const douyuOrigin = "https://www.douyu.com";
  const douyuHosts = new Set(["www.douyu.com", "m.douyu.com", "douyu.com"]);
  const youtubeEmbedOrigin = "https://www.youtube.com";
  const youtubeMessageOrigins = new Set(["https://www.youtube.com", "https://www.youtube-nocookie.com"]);
  const youtubeHosts = new Set([
    "www.youtube.com", "youtube.com", "m.youtube.com", "music.youtube.com",
    "youtu.be", "www.youtube-nocookie.com", "youtube-nocookie.com"
  ]);
  const youtubeVideoId = value => /^[A-Za-z0-9_-]{11}$/.test(value || "") ? value : null;
  const youtubeIdOf = media => media?.provider === "youtube" ? (media.type === "live" ? media.room_id : media.id) : "";
  const liveRoomId = value => /^[1-9]\d{0,11}$/.test(value || "");
  // Bilibili redirects these Singapore Major rooms to two aliases of the same page.
  const eventLiveRooms = {"34":"21622808", "35":"21622811"};
  let liveLookup = null;
  let currentMedia = null;
  let currentFrame = null;
  let openingPlayer = false;
  let liveNotice = "";
  let roomVideoKey; // undefined before the first snapshot, null when the screen is off
  let roomVideoTimer = 0;
  let seekSource = "";
  let seekDuration = 0;
  let seekLookup = null;
  let seekFrom = null;
  let seekSubmitTimer = 0;
  let wasInRoom = false;
  let soloDraft = "";
  let soloVideo = null;
  let capStream = null;
  let capVid = null;
  let nativeStage = null;
  let nativePending = null;
  let nativePendingTimer = 0;
  let preparingNativeRooms = 0;
  const preparedRooms = new Map();
  const nativeSources = new Map();
  let ejectVideoMuted = false;
  let ejectedFallbackFrame = null;
  let liveVolume = 80;
  let youtubeReady = false;
  let youtubeIsLive = false;
  let youtubeTitle = "";
  let youtubeDuration = 0;
  let youtubeListenTimer = 0;
  let youtubeAutoSeekAt = -Infinity;
  let youtubePlayRetryAt = -Infinity;
  const youtubePromotedLiveIds = new Set();

  function resetYoutubeState() {
    clearInterval(youtubeListenTimer);
    youtubeListenTimer = 0;
    youtubeReady = false;
    youtubeIsLive = false;
    youtubeTitle = "";
    youtubeDuration = 0;
    youtubeAutoSeekAt = -Infinity;
    youtubePlayRetryAt = -Infinity;
  }

  function sendYoutubeCommand(frame, func, args = []) {
    frame?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), youtubeEmbedOrigin);
  }

  function startYoutubeListening(frame) {
    clearInterval(youtubeListenTimer);
    const ping = () => {
      if (currentFrame !== frame || youtubeReady) {
        clearInterval(youtubeListenTimer);
        youtubeListenTimer = 0;
        return;
      }
      frame.contentWindow?.postMessage(
        JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
        youtubeEmbedOrigin
      );
    };
    ping();
    let tries = 0;
    youtubeListenTimer = setInterval(() => {
      if (++tries > 16) {
        clearInterval(youtubeListenTimer);
        youtubeListenTimer = 0;
        return;
      }
      ping();
    }, 500);
  }

  async function fetchMediaTitle(media) {
    if (media.provider === "youtube") return youtubeTitle;
    if (!/^https?:$/.test(location.protocol)) return "";
    const provider = media.provider === "douyu" ? "douyu" : "bilibili";
    const path = media.type === "live"
      ? "/" + provider + "/title/live/" + encodeURIComponent(media.room_id)
      : "/bilibili/title/vod/" + encodeURIComponent(media.bv) + "?p=" + media.p;
    const data = await fetchNativeJSON(path, 3200);
    if (typeof data?.title !== "string" || !data.title.trim()) return "";
    return typeof data.part === "string" && data.part.trim()
      ? data.title.trim() + "（" + data.part.trim() + "）"
      : data.title.trim();
  }

  function readableCaptureLabel() {
    if (mode !== "capture" || !capStream) return "";
    const raw = (capStream.getVideoTracks()[0]?.label || "").trim();
    if (!raw) return "";
    if (/^(screen|window|tab|monitor|display|current-web-contents|web-contents-media-stream)([:\s/#\d-].*)?$/i.test(raw)) return "";
    return raw.slice(0, 100);
  }

  // Restore last BV & capture prefs
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (saved && typeof saved === "object") {
      if (saved.raw) inp.value = saved.raw;
      if (typeof saved.hide === "boolean") hideChk.checked = saved.hide;
      if (typeof saved.hideL === "boolean") lightChk.checked = saved.hideL;
      if (typeof saved.hideS === "boolean") stageChk.checked = saved.hideS;
      if (typeof saved.capAudio === "boolean") capAudioChk.checked = saved.capAudio;
      if (typeof saved.capCover === "boolean") capCoverChk.checked = saved.capCover;
      if (Number.isFinite(+saved.capVol)) capVolEl.value = Math.max(0, Math.min(100, +saved.capVol));
      if (Number.isFinite(+saved.size)) sizeEl.value = Math.max(70, Math.min(180, +saved.size));
      if (Number.isFinite(+saved.yOff)) yEl.value = Math.max(-300, Math.min(300, +saved.yOff));
    }
  } catch {}
  capVolV.textContent = capVolEl.value + "%";

  function savePrefs() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        raw: (room.state.joined && !room.state.host ? soloDraft : inp.value).trim(),
        hide: hideChk.checked,
        hideL: lightChk.checked,
        hideS: stageChk.checked,
        capAudio: capAudioChk.checked,
        capCover: capCoverChk.checked,
        capVol: +capVolEl.value,
        size: +sizeEl.value,
        yOff: +yEl.value
      }));
    } catch {}
  }

  function parseYoutubeSec(url) {
    const raw = (url.searchParams.get("t") || url.searchParams.get("start") || "").trim();
    if (!raw) return 0;
    const hms = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i);
    if (hms && (hms[1] || hms[2] || hms[3])) {
      const sec = (parseInt(hms[1] || "0", 10) * 3600) +
        (parseInt(hms[2] || "0", 10) * 60) +
        parseInt(hms[3] || "0", 10);
      return Math.max(0, Math.min(36000, sec));
    }
    return parseSec(raw);
  }

  function parseVideoSource(raw) {
    const trimmed = (raw || "").trim();
    const s = (trimmed.match(/https?:\/\/[^\s"'<>]+/i)?.[0] || trimmed).trim();
    const bv = value => /^BV[0-9A-Za-z]{10}$/i.test(value||"") ? "BV"+value.slice(2) : null;
    const standalone = s.match(/^(BV[0-9A-Za-z]{10})(?:\?.*)?$/i);
    let url;
    try { url = new URL(standalone ? "https://www.bilibili.com/video/"+s : /^https?:\/\//i.test(s) ? s : "https://"+s); }
    catch { return null; }
    if (!/^https?:$/.test(url.protocol)||url.username||url.password||url.port) return null;
    if (youtubeHosts.has(url.hostname)) {
      if (url.hostname === "youtu.be") {
        const yt = youtubeVideoId(url.pathname.match(/^\/([^/]+)\/?$/)?.[1]);
        return yt ? { type: "vod", provider: "youtube", id: yt, sec: parseYoutubeSec(url) } : null;
      }
      const liveId = youtubeVideoId(url.pathname.match(/^\/live\/([^/]+)\/?$/)?.[1]);
      if (liveId) return { type: "live", provider: "youtube", room_id: liveId };
      let yt = null;
      if (url.pathname === "/watch" || url.pathname === "/watch/") {
        yt = youtubeVideoId(url.searchParams.get("v"));
      } else {
        yt = youtubeVideoId(url.pathname.match(/^\/(?:embed|shorts|v)\/([^/]+)\/?$/)?.[1]);
      }
      return yt ? { type: "vod", provider: "youtube", id: yt, sec: parseYoutubeSec(url) } : null;
    }
    if(douyuHosts.has(url.hostname)){
      const direct=url.pathname.match(/^\/(?:room\/share\/)?([1-9]\d{0,11})\/?$/)?.[1];
      if(direct)return {type:"live",provider:"douyu",room_id:direct};
      const ids=url.searchParams.getAll("rid");
      if(url.pathname.startsWith("/topic/")&&ids.length===1&&liveRoomId(ids[0])){
        return {type:"live",provider:"douyu",room_id:ids[0]};
      }
      const alias=url.pathname.match(/^\/([A-Za-z][A-Za-z0-9_-]{0,39})\/?$/)?.[1];
      return alias?{type:"live",provider:"douyu",publicId:alias}:null;
    }
    if (url.hostname === "live.bilibili.com") {
      const id = url.pathname.match(/^\/(?:blanc\/)?([1-9]\d{0,11})\/?$/)?.[1];
      return id ? {type:"live",publicId:id} : null;
    }
    if (url.hostname === "www.bilibili.com" && url.pathname === "/blackboard/live/live-activity-player.html") {
      const id=url.searchParams.get("cid");
      return liveRoomId(id) ? {type:"live",publicId:id} : null;
    }
    let id=null;
    if (["www.bilibili.com","bilibili.com","m.bilibili.com"].includes(url.hostname)) {
      id=bv(url.pathname.match(/^\/video\/([^/]+)\/?$/)?.[1]);
    } else if (url.hostname==="player.bilibili.com" && url.pathname==="/player.html") {
      id=bv(url.searchParams.get("bvid"));
    }
    if (!id) return null;
    const p=Math.max(1,Math.min(9999,parseInt(url.searchParams.get("p")||url.searchParams.get("page"),10)||1));
    return {type:"vod",bv:id,p,sec:parseSec(url.searchParams.get("t")),dm:false};
  }

  async function resolveLiveRoom({provider,publicId}, controller) {
    if (location.protocol !== "file:") {
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const path=provider==="douyu"?"/douyu/live/":"/bilibili/live/";
        const response = await fetch(path + encodeURIComponent(publicId), {signal:controller.signal});
        if (response.ok) {
          const {room_id} = await response.json();
          if (typeof room_id === "string" && liveRoomId(room_id)) return room_id;
        }
      } catch {} finally { clearTimeout(timeout); }
    }
    if(provider==="douyu")return null;
    return eventLiveRooms[publicId] ?? publicId;
  }

  function cancelLiveLookup() {
    liveLookup?.controller.abort();
    liveLookup = null;
  }

  function sourceUrl(media) {
    if (media.provider === "youtube") {
      return media.type === "live"
        ? "https://www.youtube.com/live/" + media.room_id
        : "https://www.youtube.com/watch?v=" + media.id;
    }
    if (media.type==="live") {
      const origin=media.provider==="douyu"?douyuOrigin:"https://live.bilibili.com";
      return origin+"/"+media.room_id;
    }
    return "https://www.bilibili.com/video/"+media.bv+(media.p>1?"?p="+media.p:"");
  }

  function updUI() {
    const state=room.state;
    const canSet=!state.joined||state.canControl;
    const selected=parseVideoSource(inp.value);
    const live=selected?.type==="live";
    const canReplay=state.joined&&state.canControl&&nativeStage?.key===nativeKey(selected)&&nativeStage.video.ended;
    if(!canSet)hideVideoPanel();
    vidBtn.hidden=!canSet;
    panel.inert=!canSet;
    scrEl.inert=!canSet;
    vidBtn.textContent = openingPlayer ? T("📺 正在打开视频") :
      active ? (mode === "capture" ? T("🖥️ 共有中") : T("📺 再生中")) : T("📺 背景動画");
    vidBtn.classList.toggle("playing", active);
    inp.placeholder=T("B 站、YouTube 视频/直播或斗鱼直播链接");
    inp.setAttribute("aria-label", inp.placeholder);
    inp.disabled=!canSet;
    timeRow.hidden=!state.joined||!canSet||live;
    $("syncTimeLbl").textContent=T("播放起点");
    loadRow.hidden=!canSet;
    loadBtn.disabled=!canSet||liveLookup!==null;
    loadBtn.textContent=liveLookup ? T("正在解析直播…") :
      canReplay ? T("▶ 重播") :
      state.joined ? T("▶ 房间播放") : T("▶ 加载到舞台背景板");
    actRow.hidden=!canSet||(!active&&!state.video);
    closeBtn.disabled=!canSet;
    captureControls.hidden=state.joined;
    syncSeekSource(state);
    const douyu=currentMedia?.provider==="douyu";
    const youtube=currentMedia?.provider==="youtube";
    const effectiveLive=currentMedia?.type==="live"||(youtube&&youtubeIsLive);
    const needsSound=liveNotice==="muted"||liveNotice==="blocked";
    syncCatchRow.hidden=!canSet||!currentMedia||(!state.joined&&!effectiveLive&&!needsSound);
    syncCatchBtn.textContent=needsSound ? T("启用本机声音") :
      effectiveLive ? T("重新连接直播") : T("同步当前进度");
    external.hidden=!currentMedia;
    if(currentMedia)external.href=sourceUrl(currentMedia);
    external.textContent=T(douyu?"在斗鱼打开":youtube?"在 YouTube 打开":"在 B 站打开");
    const showGuestWatch=!canSet&&(douyu||(youtube&&liveNotice==="embed_blocked"));
    douyuWatch.hidden=!showGuestWatch;
    if(douyuWatch.hidden)douyuWatch.removeAttribute("href");
    else douyuWatch.href=sourceUrl(currentMedia);
    douyuWatch.textContent=T(douyu?"斗鱼 ↗":"YouTube ↗");
    douyuWatch.setAttribute("aria-label",T(douyu?"在斗鱼打开直播":"在 YouTube 打开"));
    if(currentFrame){
      currentFrame.title=T(
        douyu ? "斗鱼直播" :
        youtube ? (effectiveLive ? "YouTube 直播" : "YouTube 视频") :
        currentMedia?.type==="live" ? "B 站直播" : "B 站视频"
      );
    }
    if(currentFrame?.dataset.roomVideo){
      const canActivateFrame=canSet&&((currentMedia?.type==="live"&&(douyu||needsSound))||(youtube&&needsSound));
      currentFrame.style.pointerEvents=canActivateFrame?"auto":"none";
    }
    liveStatus.hidden=liveNotice!=="offline"&&liveNotice!=="embed_blocked";
    liveStatus.textContent=T(liveNotice==="embed_blocked"?"该 YouTube 视频限制站外嵌入，请在 YouTube 打开":"直播间暂未开播");
    vidTip.hidden=state.joined;
    capBtn.textContent = (active && mode === "capture")
      ? T("🔄 キャプチャ画面を切り替え")
      : T("🖥️ 捕获标签页 / 窗口");
  }

  // Keep the same 960×540 player (and playback clock) in both layouts.
  // The stage rectangle already excludes the chat column or mobile dock.
  let projected=false, contextLost=false, screenTransform="";
  let lastFov="", lastCam="";
  function fitFlatVideo() {
    if (!active || projected) return;
    const scale=Math.min(stageEl.clientWidth/960,stageEl.clientHeight/540);
    scrEl.style.transform="translate(-50%,-50%) scale("+scale+")";
  }
  if (window.ResizeObserver) new ResizeObserver(fitFlatVideo).observe(stageEl);
  else window.addEventListener("resize",fitFlatVideo);

  const canvas=$("view").querySelector("canvas");
  canvas?.addEventListener("webglcontextlost",()=>{
    contextLost=true;
    projected=false;
    stageEl.classList.remove("projected");
    stageEl.style.visibility="visible";
    stageEl.style.perspective=lastFov="";
    camEl.style.transform=lastCam="";
    fitFlatVideo();
  });
  canvas?.addEventListener("webglcontextrestored",()=>{contextLost=false});

  // Exact Three.js CSS3DRenderer matrix math matching WebGL PerspectiveCamera G & screen at (0, 3.8, -7.55) size 9.6m x 5.4m
  const eps = v => Math.abs(v) < 1e-10 ? 0 : v;
  // Object matrix: scale 0.01 (960px -> 9.6m, 540px -> 5.4m) with negated Y axis for CSS +Y-down -> Three +Y-up, translated to (0, 3.8, -7.55)
  function applySize() {
    const sc = (+sizeEl.value || 130) / 100;
    const yOff = (+yEl.value || 0) / 100;
    const cy = 1.06 + 2.7 * sc + yOff;
    sizeV.textContent = Math.round(sc * 100) + "%";
    yV.textContent = (yOff > 0 ? "+" : "") + yOff.toFixed(2) + "m";
    screenTransform = "translate(-50%,-50%) matrix3d(" + sc + ",0,0,0,0," + (-sc) + ",0,0,0,0,1,0,0," + (cy * 100).toFixed(2) + ",-755,1)";
    if (projected) scrEl.style.transform=screenTransform;
    else fitFlatVideo();
    if (active && window.__setBili3D) window.__setBili3D(true, hideChk.checked, sc, yOff, lightChk.checked, stageChk.checked);
  }
  applySize();

  // The render loop only reaches here after drawing a complete stage.
  // Apply the screen's Y flip together with the camera's matching flip.
  window.__syncBili = function(G, W, H) {
    if (!active || contextLost) return;
    if (!projected) {
      projected=true;
      scrEl.style.transform=screenTransform;
      stageEl.classList.add("projected");
    }
    // Check if camera is in front of the screen and facing roughly toward it (hide if behind or facing audience)
    const e = G.matrixWorldInverse.elements;
    // Screen center (0, 3.8, -7.55) in camera space Z:
    const _cy = 1.06 + 2.7 * ((+sizeEl.value || 130) / 100) + ((+yEl.value || 0) / 100);
    const camZ = e[6] * _cy + e[10] * (-7.55) + e[14];
    const camInFront = G.position.z > -7.45 && camZ < -0.5;
    if (!camInFront) {
      if (stageEl.style.visibility !== "hidden") stageEl.style.visibility = "hidden";
      return;
    }
    if (stageEl.style.visibility !== "visible") stageEl.style.visibility = "visible";

    const fovPx = 0.5 * G.projectionMatrix.elements[5] * H;
    const fovStr = fovPx.toFixed(2) + "px";
    if (fovStr !== lastFov) {
      lastFov = fovStr;
      stageEl.style.perspective = fovStr;
    }
    const camCss = "translateZ(" + fovPx.toFixed(2) + "px) matrix3d(" +
      eps(e[0]) + "," + eps(-e[1]) + "," + eps(e[2]) + "," + eps(e[3]) + "," +
      eps(e[4]) + "," + eps(-e[5]) + "," + eps(e[6]) + "," + eps(e[7]) + "," +
      eps(e[8]) + "," + eps(-e[9]) + "," + eps(e[10]) + "," + eps(e[11]) + "," +
      eps(e[12]*100) + "," + eps(-e[13]*100) + "," + eps(e[14]*100) + "," + eps(e[15]) + ")";
    if (camCss !== lastCam) {
      lastCam = camCss;
      camEl.style.transform = camCss;
    }
  };

  let videoToast = null;
  function showToast(key) {
    const t = $("toast");
    if (!t) return;
    const msg = T(key);
    videoToast = {key, msg};
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(window.__biliToastT);
    window.__biliToastT = setTimeout(() => {
      if (t.textContent === videoToast?.msg) t.classList.remove("show");
      videoToast = null;
    }, 3200);
  }

  function stopCaptureOnly() {
    if (capStream) {
      try { capStream.getTracks().forEach(tr => tr.stop()); } catch {}
      capStream = null;
    }
    if (capVid) {
      try { capVid.pause(); capVid.srcObject = null; } catch {}
      capVid = null;
    }
    capVolRow.hidden = true;
  }

  function parseSec(str) {
    const s = String(str || "").trim();
    if (!s) return 0;
    if (/^\d+$/.test(s)) return Math.max(0, Math.min(36000, parseInt(s, 10)));
    const parts = s.split(":").map(x => parseInt(x, 10));
    if (parts.some(isNaN) || parts.length > 3) return 0;
    let sec = 0;
    for (const p of parts) sec = sec * 60 + Math.max(0, p);
    return Math.min(36000, sec);
  }
  function fmtSec(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), ss = sec % 60;
    const mm = String(m).padStart(2, "0"), s2 = String(ss).padStart(2, "0");
    return h > 0 ? (h + ":" + mm + ":" + s2) : (mm + ":" + s2);
  }
  function roomPosition(media) {
    return Math.min(36000,media.sec+Math.max(0,(room.now()-media.at)/1000));
  }

  function nativeKey(media) {
    return media?.type==="vod"&&media.provider!=="youtube"&&media.bv?media.bv+"/"+media.p:"";
  }

  function nativeSourceExpired(source) {
    const deadline=Number(new URL(source.src).searchParams.get("deadline"));
    return deadline>0&&deadline*1000<=room.now();
  }

  function storeNativeRecord(cache,key,value) {
    cache.delete(key);
    if(cache.size>=32)cache.delete(cache.keys().next().value);
    cache.set(key,value);
  }

  async function fetchNativeJSON(path, waitMs) {
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),waitMs);
    try {
      const response=await fetch(path,{signal:controller.signal});
      return response.ok?await response.json():null;
    }catch{
      return null;
    }finally{
      clearTimeout(timeout);
    }
  }

  function resolveNativeSource(media, fresh=false, code=room.code) {
    const key=nativeKey(media);
    if(!key||!/^[a-z0-9]{4,12}$/.test(code||""))return Promise.resolve(null);
    const cached=nativeSources.get(key);
    if(!fresh&&cached&&performance.now()-cached.at<120000)return cached.result;
    const result=fetchNativeJSON("/bilibili/vod/"+key+"/source?room="+encodeURIComponent(code),5500)
      .then(source=>source?.src&&!nativeSourceExpired(source)?source:null)
      .catch(()=>null);
    result.then(source=>{
      if(!source&&nativeSources.get(key)?.result===result)nativeSources.delete(key);
    });
    storeNativeRecord(nativeSources,key,{at:performance.now(),result});
    return result;
  }

  function prepareNativeRoom(code) {
    if(!/^[a-z0-9]{4,12}$/.test(code||""))return null;
    const existing=preparedRooms.get(code);
    if(existing&&performance.now()-existing.started<20000)return existing.ready;
    if(preparingNativeRooms>=4)return null;
    const entry={started:performance.now(),source:null};
    storeNativeRecord(preparedRooms,code,entry);
    preparingNativeRooms++;
    entry.ready=(async()=>{
      try {
        const state=await fetchNativeJSON("/rooms/"+code+"/video",2500);
        if(!state)return;
        const {video,now}=state;
        if(!nativeKey(video))return;
        entry.media=video;
        entry.sec=Math.max(0,video.sec+Math.max(0,now-video.at)/1000);
        entry.received=performance.now();
        entry.source=await resolveNativeSource(video,false,code);
      } finally {
        preparingNativeRooms--;
      }
    })();
    return entry.ready;
  }

  function newNativeVideo(media, source) {
    const video=document.createElement("video");
    video.playsInline=true;
    video.preload="auto";
    video.dataset.roomNativeVideo="";
    video.src=source.src;
    return {video,key:nativeKey(media),source,playback:null,sync:window.createRoomPlaybackSync(video)};
  }

  function updateNativePhotoAudio(holder) {
    const video = holder.video;
    const mobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    if (ejectVideoMuted && !holder.photoAudio) {
      holder.photoAudio = {volume: video.volume, muted: video.muted};
      video.volume *= 0.14;
      if (mobile) video.muted = true;
    } else if (!ejectVideoMuted && holder.photoAudio) {
      const {volume, muted} = holder.photoAudio;
      holder.photoAudio = null;
      video.volume = volume;
      if (mobile) video.muted = muted;
    }
  }

  function releaseNative(holder) {
    if(!holder)return;
    holder.video.pause();
    holder.video.removeAttribute("src");
    holder.video.load();
  }

  function cancelNativePending() {
    const holder=nativePending;
    nativePending=null;
    clearTimeout(nativePendingTimer);
    releaseNative(holder);
  }

  function primeNativeRoom(code) {
    cancelNativePending();
    const entry=preparedRooms.get(code);
    if(!entry?.source?.src||performance.now()-entry.started>25000||nativeSourceExpired(entry.source))return;
    const position=entry.sec+(performance.now()-entry.received)/1000;
    if(position>=entry.source.duration)return;
    const holder=newNativeVideo(entry.media,entry.source);
    nativePending=holder;
    holder.video.currentTime=position;
    holder.playback=holder.video.play().catch(error=>error);
    nativePendingTimer=setTimeout(cancelNativePending,12000);
  }

  window.RoomNativeVideo={prepare:prepareNativeRoom,prime:primeNativeRoom,cancel:cancelNativePending};
  const invitedCode=new URLSearchParams(location.search).get("room")?.toLowerCase();
  const invitedPreparation=prepareNativeRoom(invitedCode);
  if(invitedPreparation){
    const enter=$("roomEnter");
    enter.disabled=true;
    invitedPreparation.finally(()=>{enter.disabled=false});
  }

  function fallbackNativeVideo(holder) {
    const media=room.state.video;
    if(nativeStage===holder&&nativeKey(media)===holder.key){
      nativeSources.delete(holder.key);
      loadVideo(media,true);
    }
  }

  function resumeNativeVideo(holder) {
    if(holder.observing)return;
    const video=holder.video;
    const attempt=holder.playback??=video.play().catch(error=>error);
    holder.observing=attempt;
    attempt.then(error=>{
      if(holder.observing!==attempt)return;
      holder.playback=null;
      holder.observing=null;
      if(nativeStage!==holder||!error||error.name==="AbortError")return;
      if(error.name==="NotAllowedError"&&!video.muted){
        video.muted=true;
        resumeNativeVideo(holder);
      }else if(nativeSourceExpired(holder.source)){
        refreshNativeVideo(holder);
      }else{
        fallbackNativeVideo(holder);
      }
    });
  }

  function syncNativePlayback(holder,media,forceSeek=true) {
    const video=holder.video;
    const duration=video.duration>0&&Number.isFinite(video.duration)?video.duration:holder.source.duration;
    const position=Math.min(duration,roomPosition(media));
    if(position>=duration){
      if(!video.paused)video.pause();
      holder.sync.reset();
      if(!video.ended&&video.currentTime<duration)video.currentTime=duration;
      return;
    }
    const needsPlayback=video.paused||video.ended||holder.playback;
    holder.sync.align(position,forceSeek||video.paused||video.ended);
    if(needsPlayback)resumeNativeVideo(holder);
  }

  function correctNativePlayback() {
    const holder=nativeStage;
    if(!holder||holder.refreshing||holder.playback||holder.video.error||holder.video.ended)return;
    const {ready,video:media}=room.state;
    if(!ready||document.hidden||nativeKey(media)!==holder.key||media.at>room.now()){
      holder.sync.reset();
      return;
    }
    syncNativePlayback(holder,media,false);
  }

  document.addEventListener("visibilitychange",correctNativePlayback);

  async function refreshNativeVideo(holder) {
    if(holder.refreshing)return;
    holder.refreshing=true;
    const source=await resolveNativeSource(room.state.video,true);
    if(nativeStage!==holder||nativeKey(room.state.video)!==holder.key)return;
    holder.refreshing=false;
    if(!source?.src||source.src===holder.source.src){fallbackNativeVideo(holder);return}
    holder.source=source;
    holder.playback=null;
    holder.observing=null;
    holder.video.src=source.src;
    syncNativePlayback(holder,room.state.video);
  }

  async function loadRoomVideo(media) {
    const key=nativeKey(media);
    if(!key){cancelNativePending();loadVideo(media,true);return}
    if(nativeStage?.key===key){
      currentMedia=media;
      if(nativeSourceExpired(nativeStage.source))refreshNativeVideo(nativeStage);
      else syncNativePlayback(nativeStage,media);
      updUI();
      return;
    }
    const revision=roomVideoKey;
    const source=nativePending?.key===key?nativePending.source:await resolveNativeSource(media);
    if(roomVideoKey!==revision||!room.state.ready)return;
    if(!source?.src){cancelNativePending();loadVideo(media,true);return}
    let holder;
    if(nativePending?.key===key){
      holder=nativePending;
      nativePending=null;
      clearTimeout(nativePendingTimer);
    }else{
      cancelNativePending();
      holder=newNativeVideo(media,source);
    }
    releaseNative(nativeStage);
    resetYoutubeState();
    nativeStage=holder;
    updateNativePhotoAudio(holder);
    currentMedia=media;
    currentFrame=null;
    openingPlayer=false;
    liveNotice="";
    const onError=()=>{
      if(nativeStage!==holder||nativeKey(room.state.video)!==holder.key)return;
      if(nativeSourceExpired(holder.source))refreshNativeVideo(holder);
      else fallbackNativeVideo(holder);
    };
    holder.video.addEventListener("error",onError);
    holder.video.addEventListener("ended",updUI);
    holder.video.addEventListener("playing",updUI);
    scrEl.replaceChildren(holder.video);
    active=true;
    mode="bili";
    stageEl.classList.add("on");
    stageEl.style.visibility="visible";
    applySize();
    updUI();
    if(holder.video.error){onError();return}
    syncNativePlayback(holder,media);
  }

  function showSeekTime(sec) {
    const time=fmtSec(sec);
    seekTime.textContent=time;
    seekBar.setAttribute("aria-valuetext",time);
  }

  function updateSeekProgress() {
    if(seekRow.hidden||seekFrom!==null||seekBar.matches(":active"))return;
    const sec=Math.floor(roomPosition(room.state.video));
    const position=seekDuration?Math.min(sec,Number(seekBar.max)):sec;
    if(seekDuration)seekBar.value=String(position);
    showSeekTime(position);
  }

  function renderSeek() {
    seekRow.hidden=!seekSource;
    seekBar.disabled=seekDuration<=1;
    seekBar.max=String(Math.max(0,seekDuration-1));
    seekBar.setAttribute("aria-label",T("房间播放进度"));
    seekEnd.textContent=seekDuration?fmtSec(seekDuration):seekLookup?"…":T("时长不可用");
    updateSeekProgress();
  }

  async function loadSeekDuration() {
    if(!seekSource||seekDuration||seekLookup)return;
    if(seekSource.startsWith("youtube:")){
      if(youtubeDuration>1){
        seekDuration=youtubeDuration;
        renderSeek();
      }
      return;
    }
    const controller=new AbortController();
    seekLookup=controller;
    renderSeek();
    try {
      const response=await fetch("/bilibili/vod/"+seekSource,{signal:controller.signal});
      if(!response.ok)return;
      const {duration}=await response.json();
      if(seekLookup===controller&&Number.isInteger(duration)&&duration>0){
        seekDuration=Math.min(duration,36000);
      }
    } catch {} finally {
      if(seekLookup===controller){
        seekLookup=null;
        renderSeek();
      }
    }
  }

  function seekKey(media) {
    if(!media||media.type!=="vod")return "";
    if(media.provider==="youtube")return youtubeIsLive?"":"youtube:"+media.id;
    return media.bv+"/"+media.p;
  }

  function cancelVideoSeek() {
    clearTimeout(seekSubmitTimer);
    seekSubmitTimer=0;
    seekFrom=null;
  }

  function syncSeekSource(state) {
    const media=state.ready&&state.canControl&&state.video?.type==="vod"?state.video:null;
    const source=seekKey(media);
    if(source!==seekSource){
      seekLookup?.abort();
      seekLookup=null;
      seekSource=source;
      seekDuration=source.startsWith("youtube:")&&youtubeDuration>1?youtubeDuration:0;
      cancelVideoSeek();
      if(source)loadSeekDuration();
    }else if(source.startsWith("youtube:")&&youtubeDuration>1&&seekDuration!==youtubeDuration){
      seekDuration=youtubeDuration;
    }
    renderSeek();
  }

  seekBar.addEventListener("input",()=>{
    if(seekBar.disabled)return;
    clearTimeout(seekSubmitTimer);
    seekSubmitTimer=0;
    seekFrom??=roomVideoKey;
    showSeekTime(Number(seekBar.value));
  });
  seekBar.addEventListener("change",()=>{
    if(seekBar.disabled||seekFrom===null)return;
    clearTimeout(seekSubmitTimer);
    const sec=Number(seekBar.value);
    const key=seekFrom;
    seekSubmitTimer=setTimeout(()=>{
      seekSubmitTimer=0;
      seekFrom=null;
      const {ready,canControl,video}=room.state;
      if(ready&&canControl&&video?.type==="vod"&&key===roomVideoKey){
        const next=video.provider==="youtube"
          ? {type:"vod",provider:"youtube",id:video.id,sec}
          : {...video,sec,dm:false};
        room.set("video",next);
      }
    },150);
  });
  for(const event of ["pointercancel","blur"]){
    seekBar.addEventListener(event,()=>{
      if(!seekSubmitTimer)seekFrom=null;
    });
  }
  setInterval(()=>{
    correctNativePlayback();
    if(panel.classList.contains("open"))updateSeekProgress();
  },500);

  function loadVideo(media, shared) {
    const previousNative=nativeStage;
    nativeStage=null;
    releaseNative(previousNative);
    stopCaptureOnly();
    const live=media.type==="live";
    const youtube=media.provider==="youtube";
    const ytId=youtubeIdOf(media);
    if(
      shared && youtube && active && mode==="bili" &&
      currentFrame?.dataset.youtubeId===ytId &&
      currentFrame.dataset.roomVideo==="vod" && !ejectedFallbackFrame &&
      ((!live && !youtubeIsLive && youtubeReady) || (live && youtubeIsLive))
    ){
      currentMedia=media;
      if(shared)currentFrame.dataset.roomVideo=media.type;
      if(live)youtubeIsLive=true;
      if(shared && !live && !youtubeIsLive && youtubeReady){
        youtubeAutoSeekAt=performance.now();
        sendYoutubeCommand(currentFrame,"seekTo",[Math.max(0,roomPosition(media)),true]);
        sendYoutubeCommand(currentFrame,"playVideo");
      }
      openingPlayer=false;
      updUI();
      return;
    }
    resetYoutubeState();
    if(youtube&&live)youtubeIsLive=true;
    const douyu=live&&media.provider==="douyu";
    const sharedVod=shared&&!live;
    const appleMobile=/iPhone|iPad|iPod/.test(navigator.userAgent)||
      (/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
    const legacyMobileVod=sharedVod&&!youtube&&appleMobile;
    const android=/Android/.test(navigator.userAgent);
    const mobileVod=legacyMobileVod||(sharedVod&&!youtube&&android);
    const mobileDouyu=douyu&&(appleMobile||android);
    let player="https://player.bilibili.com/player.html";
    if(youtube){
      player=youtubeEmbedOrigin+"/embed/"+ytId;
    }else if(douyu){
      player=mobileDouyu?"https://m.douyu.com/"+media.room_id:sourceUrl(media)+"#js-player-video-first";
    }else if(live)player=liveOrigin+"/blackboard/live/live-activity-player.html";
    // Bilibili's redirected player can leave the screen blank in iOS WebKit.
    else if(legacyMobileVod)player=liveOrigin+"/blackboard/html5mobileplayer.html";
    const src=new URL(player);
    if(youtube){
      const startSec=!live?Math.floor(shared?roomPosition(media):(media.sec||0)):0;
      const params={
        autoplay:live||shared?1:0,
        controls:shared?0:1,
        rel:0,
        playsinline:1,
        iv_load_policy:3,
        enablejsapi:1
      };
      if(shared){
        params.disablekb=1;
        params.fs=0;
      }
      if(!live&&startSec>0)params.start=startSec;
      if(/^https?:$/.test(location.protocol))params.origin=location.origin;
      src.search=new URLSearchParams(params);
    }else if(!douyu){
      const params=live ? {cid:media.room_id,enableCtrlUI:shared?0:1,enableAutoPlayTips:shared&&!room.state.canControl?0:1,danmaku:0,entrance:0,recommend:0} :
        {isOutside:"true",bvid:media.bv,p:media.p,t:Math.floor(shared?roomPosition(media):media.sec),high_quality:1,
         danmaku:0,autoplay:mobileVod?"true":shared?1:0,muted:0};
      // This player treats the presence of muted, including muted=0, as a mute request.
      if(legacyMobileVod)delete params.muted;
      src.search=new URLSearchParams(params);
    }
    const ifr = document.createElement("iframe");
    ifr.referrerPolicy = youtube ? "strict-origin-when-cross-origin" : "no-referrer";
    if(youtube){
      ifr.dataset.provider="youtube";
      ifr.dataset.youtubeId=ytId;
    }else if(douyu){
      ifr.dataset.provider="douyu";
      ifr.classList.toggle("douyu-compact",!mobileDouyu);
      ifr.setAttribute("sandbox","allow-scripts allow-same-origin");
    }
    ifr.setAttribute("scrolling", "no");
    ifr.setAttribute("frameborder", "no");
    // The Bilibili mobile player redirects from player.bilibili.com to www.bilibili.com.
    ifr.setAttribute("allow",youtube?
      "autoplay; encrypted-media; fullscreen; picture-in-picture":
      sharedVod?
      "autoplay https://player.bilibili.com https://www.bilibili.com; encrypted-media; fullscreen":
      "autoplay; encrypted-media; fullscreen");
    ifr.src = src.href;
    if(shared){ifr.dataset.roomVideo=media.type;ifr.tabIndex=-1;ifr.style.pointerEvents="none"}
    currentMedia=media;
    currentFrame=ifr;
    ejectedFallbackFrame=null;
    liveVolume=80;
    if(youtube){
      ifr.addEventListener("load",()=>{
        if(currentFrame===ifr)startYoutubeListening(ifr);
      });
    }
    if(ejectVideoMuted&&!youtube){
      if(live&&!douyu)ifr.addEventListener("load",()=>setBilibiliLiveVolume(ifr,12),{once:true});
      else if(shared&&!live){
        ejectedFallbackFrame=ifr;
        ifr.src="about:blank";
      }
    }
    openingPlayer=shared&&!live;
    liveNotice="";
    if(openingPlayer)ifr.addEventListener("load",()=>{
      if(currentFrame!==ifr)return;
      openingPlayer=false;
      updUI();
    },{once:true});
    scrEl.replaceChildren(ifr);

    active = true;
    mode = "bili";
    stageEl.classList.add("on");
    stageEl.style.visibility = "visible";
    applySize();
    updUI();
  }

  async function startCapture() {
    if(room.state.joined)return;
    cancelLiveLookup();
    updUI();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      showToast(location.protocol === "file:"
        ? "ローカル file:// では画面共有を使えません。HTTPS ページまたは localhost で開いてください"
        : "このブラウザは画面キャプチャに対応していません（PC版 Chrome / Edge 推奨）");
      return;
    }
    const wantAudio = !!capAudioChk.checked;
    let stream = null;
    try {
      const constraints = {
        video: { cursor: "never", frameRate: { ideal: 60, max: 60 } },
        audio: wantAudio ? { suppressLocalAudioPlayback: true, echoCancellation: false, noiseSuppression: false, autoGainControl: false } : false,
        selfBrowserSurface: "exclude",
        surfaceSwitching: "include",
        preferCurrentTab: false
      };
      try {
        stream = await navigator.mediaDevices.getDisplayMedia(constraints);
      } catch (err) {
        if (err && (err.name === "TypeError" || err.name === "OverconstrainedError")) {
          stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: wantAudio });
        } else {
          throw err;
        }
      }
    } catch (err) {
      if (err && (err.name === "NotAllowedError" || err.name === "AbortError")) return;
      showToast("このブラウザは画面キャプチャに対応していません（PC版 Chrome / Edge 推奨）");
      return;
    }
    if (!stream) return;
    if(room.state.joined){stream.getTracks().forEach(track=>track.stop());return}

    stopCaptureOnly();
    savePrefs();
    capStream = stream;

    const v = document.createElement("video");
    v.autoplay = true;
    v.playsInline = true;
    v.classList.toggle("cover", capCoverChk.checked);
    const hasAudio = wantAudio && stream.getAudioTracks().length > 0;
    v.muted = !hasAudio;
    v.volume = (+capVolEl.value || 100) / 100;
    capVolRow.hidden = !hasAudio;
    v.srcObject = stream;
    capVid = v;

    scrEl.textContent = "";
    scrEl.appendChild(v);
    resetYoutubeState();
    currentFrame=null;
    currentMedia=null;
    ejectedFallbackFrame=null;
    openingPlayer=false;
    liveNotice="";
    v.play().catch(() => {});

    const vTrack = stream.getVideoTracks()[0];
    if (vTrack) {
      vTrack.addEventListener("ended", () => {
        if (capStream === stream) closeVideo(true);
      });
    }

    active = true;
    mode = "capture";
    stageEl.classList.add("on");
    stageEl.style.visibility = "visible";
    applySize();
    updUI();
    panel.classList.remove("open");
    vidBtn.setAttribute("aria-expanded", "false");
    showToast("ステージの大型スクリーンに投影しました！元タブで「ウェブ全画面」にすると最適です");
  }

  function closeVideo(fromCaptureEnd, silent=false) {
    const previousNative=nativeStage;
    nativeStage=null;
    releaseNative(previousNative);
    const wasCap = mode === "capture";
    stopCaptureOnly();
    resetYoutubeState();
    active = false;
    mode = "";
    currentFrame=null;
    currentMedia=null;
    ejectedFallbackFrame=null;
    openingPlayer=false;
    liveNotice="";
    scrEl.textContent = "";
    stageEl.classList.remove("on");
    if (window.__setBili3D) window.__setBili3D(false, false, void 0, void 0, false, false);
    updUI();
    if(!silent)showToast((fromCaptureEnd || wasCap) ? "画面キャプチャを終了しました" : "背景動画を閉じました");
  }

  function hideVideoPanel() {
    panel.classList.remove("open");
    vidBtn.setAttribute("aria-expanded", "false");
  }

  async function requestVideo() {
    const state=room.state;
    if((state.joined&&!state.canControl)||liveLookup)return;
    let media=parseVideoSource(inp.value);
    if(!media){
      showToast("请输入 B 站、YouTube 视频/直播或斗鱼直播链接");
      inp.focus();
      return;
    }
    cancelVideoSeek();
    if(media.provider==="douyu"&&state.joined&&!state.douyu){
      showToast("当前联机服务器还不支持斗鱼直播");
      return;
    }
    if(media.provider==="youtube"&&state.joined&&!state.youtube){
      showToast("当前联机服务器还不支持 YouTube");
      return;
    }
    if(media.publicId){
      const controller=new AbortController();
      const lookup={controller,joined:state.joined};
      liveLookup=lookup;
      updUI();
      const roomId=await resolveLiveRoom(media,controller);
      if(liveLookup!==lookup)return;
      liveLookup=null;
      updUI();
      if(!roomId){
        showToast("未找到斗鱼房间，请试试带房间号的链接");
        return;
      }
      const {publicId,...resolved}=media;
      media={...resolved,room_id:roomId};
    }
    if(media.type==="vod"&&state.joined){
      const start=syncTimeIn.value.trim();
      if(start)media.sec=parseSec(start);
      else if(nativeStage?.key===nativeKey(media)&&nativeStage.video.ended)media.sec=0;
    }
    savePrefs();
    if(state.joined){
      if(room.set("video",media)){
        if(media.type==="vod")syncTimeIn.value="";
        hideVideoPanel();
      }
      return;
    }
    loadVideo(media,false);
    hideVideoPanel();
    if(media.type==="vod"){
      showToast(media.provider==="youtube"
        ? "已将 YouTube 视频加载到舞台背景板，点击画面播放即可！"
        : "背景スクリーンに動画を読み込みました！再生ボタンを押してください");
    }
  }

  function syncVideo(state) {
    if(liveLookup && (state.joined!==liveLookup.joined || (state.joined&&!state.canControl))){
      cancelLiveLookup();
    }
    if(state.joined&&!wasInRoom){
      soloDraft=inp.value;
      soloVideo=currentMedia;
      wasInRoom=true;
      if(active)closeVideo(false,true);
    }
    // Do not keep an independently streaming player alive while the relay
    // is unavailable. A fresh snapshot may restart even the same source.
    if(state.joined&&!state.ready&&roomVideoKey!==undefined){
      roomVideoKey=undefined;
      clearTimeout(roomVideoTimer);
      cancelNativePending();
      if(active)closeVideo(false,true);
    }
    if(!state.joined&&wasInRoom){
      wasInRoom=false;
      soloVideo=null;
      roomVideoKey=undefined;
      inp.value=soloDraft;
      syncTimeIn.value="";
      clearTimeout(roomVideoTimer);
      if(active)closeVideo(false,true);
    }
    if(state.ready){
      const media=state.video;
      // Only the host may bring in solo playback on entry. Other controllers
      // join the current stream and change it only through an explicit action.
      if(state.host&&!media&&soloVideo)room.set("video",soloVideo);
      soloVideo=null;
      const key=media ? JSON.stringify(media) : null;
      if(key!==roomVideoKey){
        // A later video selection supersedes unfinished lookups on both
        // controllers. Song-only updates must leave a draft URL untouched.
        cancelLiveLookup();
        if(media)inp.value=sourceUrl(media);
        else if(!state.host||roomVideoKey!==undefined)inp.value="";
        syncTimeIn.value="";
        roomVideoKey=key;
        clearTimeout(roomVideoTimer);
        if(!media){
          // A preloaded video can be playing before the first snapshot.
          cancelNativePending();
          if(active)closeVideo(false,true);
        }else{
          // Recheck scheduled starts as the room clock converges.
          const play=()=>{
            if(roomVideoKey!==key)return;
            const delay=media.at-room.now();
            if(delay>0)roomVideoTimer=setTimeout(play,Math.min(250,Math.ceil(delay)));
            else loadRoomVideo(media);
          };
          play();
        }
      }
    }
    updUI();
  }

  function activateYoutubeSound(media) {
    if (!currentFrame || !youtubeReady) return false;
    sendYoutubeCommand(currentFrame, "unMute");
    sendYoutubeCommand(
      currentFrame,
      "setVolume",
      [ejectVideoMuted ? Math.round((liveVolume || 80) * .15) : (liveVolume || 80)]
    );
    if (room.state.joined && media.type === "vod" && !youtubeIsLive) {
      youtubeAutoSeekAt = performance.now();
      sendYoutubeCommand(currentFrame, "seekTo", [Math.max(0, roomPosition(media)), true]);
    }
    sendYoutubeCommand(currentFrame, "playVideo");
    liveNotice = "";
    updUI();
    return true;
  }

  for (const gesture of ["pointerdown", "keydown"]) {
    window.addEventListener(gesture, () => {
      if (
        active && mode === "bili" && currentFrame?.dataset.roomVideo &&
        currentMedia?.provider === "youtube" && (liveNotice === "muted" || liveNotice === "blocked")
      ) {
        activateYoutubeSound(room.state.video || currentMedia);
      }
    }, { passive: true });
  }

  syncCatchBtn.addEventListener("click", () => {
    if(room.state.joined&&!room.state.canControl)return;
    const media=room.state.joined?room.state.video:currentMedia;
    if(!media)return;
    if(liveNotice==="muted"||liveNotice==="blocked"){
      if(media.provider==="youtube"){
        if(!activateYoutubeSound(media))loadVideo(media,room.state.joined);
        return;
      }
      if(media.type==="live"){
        for(const action of [{type:"play",value:true},{type:"changeVolume",value:{volume:80}}]){
          currentFrame?.contentWindow?.postMessage("setPlayer-"+JSON.stringify(action),liveOrigin);
        }
        return;
      }
    }
    if(room.state.joined&&media.at>room.now())return;
    if(media.provider==="youtube"&&(media.type==="live"||youtubeIsLive)&&currentFrame){
      currentFrame.dataset.youtubeId="";
    }
    if(room.state.joined)loadRoomVideo(media);
    else loadVideo(media,false);
  });

  window.addEventListener("roommediachange",event=>syncVideo(event.detail));
  window.addEventListener("message",event=>{
    if(
      youtubeMessageOrigins.has(event.origin) &&
      event.source===currentFrame?.contentWindow &&
      currentMedia?.provider==="youtube"
    ){
      let data=event.data;
      if(typeof data==="string"){
        try{data=JSON.parse(data)}catch{return}
      }
      if(!data||typeof data!=="object")return;
      const firstReady=!youtubeReady;
      youtubeReady=true;
      clearInterval(youtubeListenTimer);
      youtubeListenTimer=0;
      if(firstReady&&ejectVideoMuted){
        sendYoutubeCommand(currentFrame,"setVolume",[Math.round(liveVolume*.15)]);
      }
      if(data.event==="onError"){
        if([101,150,153].includes(Number(data.info))){
          openingPlayer=false;
          liveNotice="embed_blocked";
          showToast("该 YouTube 视频限制站外嵌入，请点击「在 YouTube 打开」");
          updUI();
        }
        return;
      }
      const info=data.info;
      if(info&&typeof info==="object"){
        if(typeof info.videoData?.title==="string"&&info.videoData.title.trim()){
          youtubeTitle=info.videoData.title.trim();
        }
        if(info.videoData?.isLive===true&&info.videoData?.isUpcoming!==true){
          youtubeIsLive=true;
          const ytId=currentFrame.dataset.youtubeId;
          if(
            ytId && room.state.ready && room.state.canControl &&
            room.state.video?.provider==="youtube" && room.state.video?.type==="vod" &&
            room.state.video?.id===ytId && !youtubePromotedLiveIds.has(ytId)
          ){
            youtubePromotedLiveIds.add(ytId);
            room.set("video",{type:"live",provider:"youtube",room_id:ytId});
          }
        }
        if(!youtubeIsLive&&Number.isFinite(info.duration)&&info.duration>1){
          youtubeDuration=Math.min(Math.floor(info.duration),36000);
        }
        if(Number.isFinite(info.volume)&&!ejectVideoMuted&&info.volume>0){
          liveVolume=Math.max(0,Math.min(100,Math.round(info.volume)));
        }
        if(info.muted===true&&liveNotice!=="embed_blocked")liveNotice="muted";
        else if(info.muted===false&&liveNotice==="muted")liveNotice="";
        if(currentFrame.dataset.roomVideo){
          if(info.playerState===1){
            openingPlayer=false;
            if(liveNotice==="blocked")liveNotice=info.muted?"muted":"";
            if(currentMedia.type==="vod"&&!youtubeIsLive&&Number.isFinite(info.currentTime)){
              const target=roomPosition(currentMedia);
              if(
                (!youtubeDuration||target<youtubeDuration-1) &&
                Math.abs(info.currentTime-target)>2.5 &&
                performance.now()-youtubeAutoSeekAt>4000
              ){
                youtubeAutoSeekAt=performance.now();
                sendYoutubeCommand(currentFrame,"seekTo",[target,true]);
              }
            }
          }else if(info.playerState===-1||info.playerState===5){
            if(performance.now()-youtubePlayRetryAt>2000){
              youtubePlayRetryAt=performance.now();
              sendYoutubeCommand(currentFrame,"playVideo");
            }else if(!liveNotice){
              openingPlayer=false;
              liveNotice="blocked";
            }
          }else if(
            info.playerState===2 && currentMedia.type==="vod" && !youtubeIsLive &&
            (!youtubeDuration||roomPosition(currentMedia)<youtubeDuration-1) &&
            performance.now()-youtubeAutoSeekAt>2500 && !liveNotice
          ){
            openingPlayer=false;
            liveNotice="blocked";
          }
        }
        updUI();
      }
      return;
    }
    if(event.origin!==liveOrigin||event.source!==currentFrame?.contentWindow||currentMedia?.type!=="live"||
       currentMedia.provider==="douyu"||
       typeof event.data!=="string"||!event.data.startsWith("playerOperation-"))return;
    let message;
    try{message=JSON.parse(event.data.slice("playerOperation-".length))}catch{return}
    if(message?.type==="MutePlay")liveNotice="muted";
    else if(message?.type==="NotAutoPlay")liveNotice="blocked";
    else if(message?.type==="liveStateChange"&&message.value?.status===0)liveNotice="offline";
    else if(message?.type==="playing"&&liveNotice!=="muted")liveNotice="";
    else if(message?.type==="volumeChange"&&Number.isFinite(message.value?.value)&&!message.value.disabled){
      if(!ejectVideoMuted)liveVolume=Math.max(0,Math.min(100,message.value.value));
      if(message.value.value>0)liveNotice="";
    }
    else return;
    updUI();
  });
  loadBtn.addEventListener("click",requestVideo);
  capBtn.addEventListener("click", startCapture);
  inp.addEventListener("input",()=>{
    cancelLiveLookup();
    updUI();
  });
  for(const input of [inp,syncTimeIn])input.addEventListener("keydown",e=>{
    if(e.key==="Enter"){e.preventDefault();requestVideo()}
  });
  closeBtn.addEventListener("click",()=>{
    // Do not let a delayed slider submission undo the stop before its echo.
    cancelVideoSeek();
    cancelLiveLookup();
    updUI();
    if(!room.state.joined)closeVideo(false);
    else if(room.state.canControl)room.set("video",null);
  });

  hideChk.addEventListener("change", () => {
    savePrefs();
    if (active) applySize();
  });
  lightChk.addEventListener("change", () => {
    savePrefs();
    if (active) applySize();
  });
  stageChk.addEventListener("change", () => {
    savePrefs();
    if (active) applySize();
  });
  capAudioChk.addEventListener("change", savePrefs);
  capCoverChk.addEventListener("change", () => {
    savePrefs();
    if (capVid) capVid.classList.toggle("cover", capCoverChk.checked);
  });
  capVolEl.addEventListener("input", () => {
    capVolV.textContent = capVolEl.value + "%";
    if (capVid && !capVid.muted) capVid.volume = ((+capVolEl.value || 0) / 100) * (ejectVideoMuted ? 0.14 : 1);
  });
  capVolEl.addEventListener("change", savePrefs);
  sizeEl.addEventListener("input", applySize);
  sizeEl.addEventListener("change", savePrefs);
  yEl.addEventListener("input", applySize);
  yEl.addEventListener("change", savePrefs);

  // Mutual exclusion with BGM / Settings / Room panels
  vidBtn.addEventListener("click", () => {
    if(room.state.joined&&!room.state.canControl)return;
    const open = panel.classList.toggle("open");
    vidBtn.setAttribute("aria-expanded", open);
    if (open) {
      loadSeekDuration();
      $("panel").classList.remove("open");
      $("setBtn").setAttribute("aria-expanded", "false");
      $("bgmPanel").classList.remove("open");
      $("bgmBtn").setAttribute("aria-expanded", "false");
      $("roomPanel").classList.remove("open");
    }
  });
  ["setBtn", "bgmBtn", "roomBtn", "hudBtn"].forEach(id => {
    const el = $(id);
    if (el) el.addEventListener("click", () => {
      panel.classList.remove("open");
      vidBtn.setAttribute("aria-expanded", "false");
    });
  });

  window.__getEventTitle = () => {
    if (active && mode === "bili" && currentMedia) {
      if (currentMedia.provider === "youtube") {
        if (youtubeTitle) return youtubeTitle;
        return currentMedia.type === "live" || youtubeIsLive
          ? ("YouTube Live #" + youtubeIdOf(currentMedia))
          : ("YouTube Video（" + currentMedia.id + "）");
      }
      const source=currentMedia.provider==="douyu"?"Douyu":"Bilibili";
      return currentMedia.type === "live"
        ? (source + " Live #" + currentMedia.room_id)
        : ("MyGO!!!!! Special LIVE（" + currentMedia.bv + (currentMedia.p > 1 ? " P" + currentMedia.p : "") + "）");
    }
    const capTitle = active && mode === "capture" ? readableCaptureLabel() : "";
    if (capTitle) return capTitle;
    const bgmTitle = window.__getBgmTitle ? window.__getBgmTitle() : "";
    if (bgmTitle) return "MyGO!!!!! Special LIVE「" + bgmTitle + "」";
    return "MyGO!!!!! Special LIVE";
  };
  window.__resolveEventTitle = async () => {
    if (active && mode === "bili" && currentMedia) return fetchMediaTitle(currentMedia);
    return "";
  };

  function setBilibiliLiveVolume(frame, volume) {
    frame.contentWindow?.postMessage(
      "setPlayer-" + JSON.stringify({ type: "changeVolume", value: { volume } }),
      liveOrigin
    );
  }

  window.__setEjectMuteVideo = muted => {
    const next = Boolean(muted);
    if (ejectVideoMuted === next) return;
    ejectVideoMuted = next;
    if (capVid && !capVid.muted) {
      capVid.volume = ((+capVolEl.value || 0) / 100) * (next ? 0.14 : 1);
    }
    if (nativeStage) {
      updateNativePhotoAudio(nativeStage);
      if (!next && room.state.video) syncNativePlayback(nativeStage, room.state.video);
      return;
    }
    if (!active || mode !== "bili" || !currentMedia || !currentFrame) return;
    if (currentMedia.provider === "youtube") {
      if (youtubeReady) {
        sendYoutubeCommand(currentFrame, "setVolume", [next ? Math.round(liveVolume * .15) : liveVolume]);
      }
      return;
    }
    if (currentMedia.type === "live") {
      if (currentMedia.provider !== "douyu") {
        setBilibiliLiveVolume(currentFrame, next ? Math.round(liveVolume * .15) : liveVolume);
      }
    } else if (room.state.joined) {
      if (next) {
        ejectedFallbackFrame = currentFrame;
        currentFrame.src = "about:blank";
      } else if (currentFrame === ejectedFallbackFrame && room.state.video) {
        ejectedFallbackFrame = null;
        loadRoomVideo(room.state.video);
      }
    }
  };
  window.addEventListener("langchange", () => {
    // Update the existing player in place. Reloading the source would reset playback.
    updUI();
    const toast = $("toast");
    if (videoToast && toast?.textContent === videoToast.msg) {
      videoToast.msg = toast.textContent = T(videoToast.key);
    }
  });
  syncVideo(room.state);
})();
