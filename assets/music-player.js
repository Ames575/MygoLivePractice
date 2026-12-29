(function(){
  const $ = id => document.getElementById(id);
  const T = s => (window.__T ? window.__T(s) : s);
  window.__I18N?.register?.({
    "该服务器暂不支持房间音乐同步": "このサーバーではルームの音楽を同期できません",
    "正在连接房间…": "ルームに接続中…",
    "等待房主或管理员选歌": "ホストまたは管理者の選曲を待っています",
    "歌曲加载失败": "曲を読み込めませんでした",
    "重试": "再試行"
  });
  const btn = $("bgmBtn"), panel = $("bgmPanel"), picker = $("bgmPicker"),
        selectBtn = $("bgmSel"), selectedLabel = $("bgmSelectedLabel"), options = $("bgmOptions"),
        localFiles = $("bgmLocalFiles"), transport = $("bgmTransport"), primaryRow = $("bgmPrimaryRow"),
        dirBtn = $("bgmDirBtn"), fileBtn = $("bgmFileBtn"),
        dirIn = $("bgmDirIn"), fileIn = $("bgmFileIn"),
        goBtn = $("bgmGo"), listenBtn = $("bgmListen"), statEl = $("bgmStat"), ctrlEl = $("bgmCtrl"),
        nowEl = $("bgmNow"), seekEl = $("bgmSeek"), timeEl = $("bgmTime"),
        playBtn = $("bgmPlay"), re5Btn = $("bgmRe5"), stopBtn = $("bgmStop"),
        volEl = $("bgmVol"), volV = $("bgmVolV"), loopEl = $("bgmLoop"),
        cdWrap = $("bgmCd"), cdSong = $("bgmCdSong"), cdNum = $("bgmCdNum"),
        cdCancel = $("bgmCdCancel"), audio = $("bgmAudio");

  const SILENT_WAV = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
  const {installedTracks, isSelectable, trackUrl} = window.concertCatalog;
  const tracks = installedTracks(window.BGM_LIST);
  let curTrack = null;
  let loadedKey = "";
  let blobUrl = "";
  let abortCtrl = null;
  let cdTimer = 0;
  let loadSeq = 0;
  let unlocked = false;
  let actx = null;
  let state = "idle"; // idle | loading | countdown | playing | paused | ended
  let loadPct = -1;
  let cdSec = 5;
  let seeking = false;
  let seekDirty = false;
  let shownTracks = [];
  let selectedKey = "";
  let activeOption = -1;
  let roomJoined = false;
  let soloSelection = "";
  let soloLoop = false;
  let entrySong = null;
  let roomSong = null;
  let roomSongKey = "";
  let pendingRoomSong = null;
  let playAttempt = null;
  let needsGesture = false;
  let roomLoadError = false;
  let localLoadError = false;
  let ejectMuted = false;
  const syncBgmVol = () => { audio.volume = (Number(volEl.value) / 100) * (ejectMuted ? 0.14 : 1); };

  const roomState = () => window.RoomMedia?.state;
  const roomClock = () => window.RoomMedia.now();
  const playbackSync = window.createRoomPlaybackSync(audio);
  const canControl = () => !roomJoined || (roomState()?.ready && roomState()?.canControl);

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) sec = 0;
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function playTick(high) {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
      const osc = actx.createOscillator(), g = actx.createGain();
      osc.type = "sine";
      osc.frequency.value = high ? 1320 : 880;
      g.gain.setValueAtTime(high ? 0.14 : 0.09, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + (high ? 0.18 : 0.09));
      osc.connect(g); g.connect(actx.destination);
      osc.start(); osc.stop(actx.currentTime + (high ? 0.19 : 0.1));
    } catch {}
  }

  function unlockAudio(primeEl) {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
    } catch {}
    if (unlocked || !primeEl) return;
    unlocked = true;
    try {
      audio.muted = true;
      audio.src = SILENT_WAV;
      const p = audio.play();
      if (p && p.then) p.then(() => {
        if (audio.src === SILENT_WAV) audio.pause();
        audio.muted = false;
      }).catch(() => { audio.muted = false; });
      else audio.muted = false;
    } catch { audio.muted = false; }
  }

  function updStatusText() {
    statEl.hidden = state === "idle" && canControl() && shownTracks.length > 0;
    if (state === "idle") {
      if (roomJoined && !roomState()?.ready) {
        statEl.textContent = roomState()?.supported === false
          ? T("该服务器暂不支持房间音乐同步")
          : T("正在连接房间…");
      } else if (roomJoined && !canControl()) {
        statEl.textContent = T("等待房主或管理员选歌");
      } else if (localLoadError) {
        statEl.hidden = false;
        statEl.textContent = T("読み込みに失敗しました。music フォルダ内に MP3 があるか確認してください");
      } else if (!shownTracks.length) {
        statEl.textContent = T("music フォルダに MP3 がありません。「📂 フォルダーを選択」または「🎵 MP3を選択」も使えます");
      }
      btn.textContent = "🎵 BGM";
      btn.classList.remove("playing");
    } else if (state === "loading") {
      statEl.textContent = T("読み込み中…") + (loadPct >= 0 ? " " + loadPct + "%" : "");
      btn.textContent = "🎵 " + (loadPct >= 0 ? loadPct + "%" : "…");
      btn.classList.remove("playing");
    } else if (state === "countdown") {
      statEl.textContent = T("読み込み完了！カウントダウン中：") + cdSec + "s";
      btn.textContent = "🎵 " + cdSec + "s";
      btn.classList.remove("playing");
    } else if (state === "playing") {
      statEl.textContent = T("再生中");
      btn.textContent = T("🎵 再生中");
      btn.classList.add("playing");
      playBtn.textContent = T("⏸ 一時停止");
    } else if (state === "paused") {
      statEl.textContent = T("一時停止中");
      btn.textContent = T("🎵 一時停止");
      btn.classList.remove("playing");
      playBtn.textContent = T("▶ 再開");
    } else if (state === "ended") {
      statEl.textContent = T("再生終了");
      btn.textContent = "🎵 BGM";
      btn.classList.remove("playing");
      playBtn.textContent = T("▶ もう一度再生");
    }
    if (curTrack && !cdWrap.hidden && cdWrap.classList.contains("show")) {
      cdSong.textContent = "🎵 " + curTrack.title;
    }
    if (roomLoadError) {
      statEl.hidden = false;
      statEl.textContent = T("歌曲加载失败");
    } else if (needsGesture) statEl.hidden = true;
    updateControls();
  }

  // A selection can change while the previous song is still playing.
  // Do not animate the next performance until the active transport changes.
  const selectedTrack = () => shownTracks.find(track => track.key === selectedKey);
  function currentTrack() {
    // A legacy host can pause or scrub a song absent from the current menu.
    const followingHidden = roomJoined && roomSong && curTrack && roomSong.file === curTrack.file &&
      (roomSong.playing || roomSong.position > 0) && !isSelectable(curTrack);
    const inUse = loadedKey && (followingHidden || state === "playing" || state === "countdown" || !audio.paused);
    return (inUse || state === "loading") ? curTrack : selectedTrack();
  }
  window.practiceMusic = {
    get performance() { return currentTrack()?.performance; },
    // Stop leaves the audio element paused at zero. A pause elsewhere
    // holds the requested frame, including when the host is scrubbing.
    get idle() {
      if (!loadedKey || currentTrack()?.key !== loadedKey) return true;
      if (roomJoined && roomSong) {
        if (!roomSong.playing) return roomSong.position === 0;
        const elapsed = (roomClock() - roomSong.at) / 1000;
        return elapsed < 0 || (!roomSong.loop && roomSong.position + elapsed >= audio.duration);
      }
      return state === "loading" || state === "countdown" ||
        (audio.paused && (audio.currentTime === 0 || audio.ended));
    },
    get time() {
      if (!loadedKey || currentTrack()?.key !== loadedKey || state === "countdown") return 0;
      // A guest can see the performance before granting sound playback.
      if (roomJoined && roomSong?.playing && (needsGesture || roomLoadError)) {
        const t = roomSong.position + Math.max(0, roomClock() - roomSong.at) / 1000;
        return roomSong.loop && audio.duration ? t % audio.duration : t;
      }
      return audio.currentTime;
    }
  };

  function updateControls() {
    const displayed = currentTrack();
    if (displayed?.performance) btn.textContent = "♫ " + displayed.title;
    else if (state === "idle") btn.textContent = "🎵 BGM";
    const editable = canControl();
    selectBtn.disabled = !editable || !shownTracks.length;
    goBtn.hidden = !editable;
    goBtn.disabled = !selectedKey || (!roomJoined && state === "loading");
    localFiles.hidden = roomJoined;
    transport.hidden = !editable;
    seekEl.disabled = !editable;
    loopEl.disabled = !editable;
    nowEl.hidden = curTrack?.key === selectedKey;
    cdCancel.hidden = !editable || state !== "countdown";
    listenBtn.hidden = !(roomJoined && roomSong?.playing && (needsGesture || roomLoadError));
    listenBtn.textContent = roomLoadError ? T("重试") : T("▶ 同步收听");
    primaryRow.hidden = goBtn.hidden && listenBtn.hidden;
    if (selectBtn.disabled && !options.hidden) closePicker();
  }

  function closePicker(restoreFocus = false) {
    options.hidden = true;
    selectBtn.setAttribute("aria-expanded", "false");
    if (restoreFocus) selectBtn.focus();
  }

  function highlightOption(index) {
    if (!shownTracks.length) return;
    options.children[activeOption]?.classList.remove("active");
    activeOption = Math.max(0, Math.min(index, shownTracks.length - 1));
    const option = options.children[activeOption];
    option.classList.add("active");
    options.setAttribute("aria-activedescendant", option.id);
    option.scrollIntoView({ block: "nearest" });
  }

  function openPicker() {
    if (selectBtn.disabled) return;
    options.hidden = false;
    selectBtn.setAttribute("aria-expanded", "true");
    options.focus({ preventScroll: true });
    highlightOption(Math.max(0, shownTracks.findIndex(tr => tr.key === selectedKey)));
  }

  function chooseOption(index) {
    if (!canControl() || !shownTracks[index]) return;
    const old = shownTracks.findIndex(tr => tr.key === selectedKey);
    options.children[old]?.setAttribute("aria-selected", "false");
    const track = shownTracks[index];
    selectedKey = track.key;
    localLoadError = false;
    selectedLabel.textContent = track.title;
    options.children[index].setAttribute("aria-selected", "true");
    updStatusText();
    closePicker(true);
  }

  function rebuildSelect(keepKey = selectedKey) {
    localLoadError = false;
    // Keep the full catalog for rooms already playing a song on an older client.
    shownTracks = tracks.filter(track => (!roomJoined || track.shared) && isSelectable(track));
    selectedKey = shownTracks.some(tr => tr.key === keepKey) ? keepKey : "";
    if (!selectedKey) selectedKey = shownTracks.find(track => track.performance)?.key || "";
    if (!selectedKey && shownTracks.length === 1 && canControl()) selectedKey = shownTracks[0].key;
    selectedLabel.textContent = shownTracks.find(tr => tr.key === selectedKey)?.title || T("曲を選択");
    options.replaceChildren();
    activeOption = -1;
    const fragment = document.createDocumentFragment();
    shownTracks.forEach((tr, idx) => {
      const option = document.createElement("div");
      option.id = "bgmOption-" + idx;
      option.className = "bgmOption";
      option.dataset.index = idx;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", String(tr.key === selectedKey));
      option.textContent = tr.title + (tr.bpm ? " (" + tr.bpm + " BPM)" : "");
      fragment.appendChild(option);
    });
    options.appendChild(fragment);
    if (!options.hidden) highlightOption(Math.max(0, shownTracks.findIndex(tr => tr.key === selectedKey)));
    updStatusText();
  }

  selectBtn.addEventListener("click", () => options.hidden ? openPicker() : closePicker());
  selectBtn.addEventListener("keydown", event => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    event.stopPropagation();
    openPicker();
  });
  let typeAhead = "", typeTime = 0;
  options.addEventListener("keydown", event => {
    event.stopPropagation();
    if (event.key === "Tab") return;
    const keys = { ArrowUp: activeOption - 1, ArrowDown: activeOption + 1, Home: 0, End: shownTracks.length - 1 };
    if (Object.hasOwn(keys, event.key)) highlightOption(keys[event.key]);
    else if (event.key === "Enter" || event.key === " ") chooseOption(activeOption);
    else if (event.key === "Escape") closePicker(true);
    else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = performance.now();
      typeAhead = (now - typeTime < 700 ? typeAhead : "") + event.key.toLocaleLowerCase();
      typeTime = now;
      const match = shownTracks.findIndex(tr => tr.title.toLocaleLowerCase().startsWith(typeAhead));
      if (match >= 0) highlightOption(match);
    } else return;
    event.preventDefault();
  });
  options.addEventListener("keyup", event => event.stopPropagation());
  options.addEventListener("mousedown", event => event.preventDefault());
  options.addEventListener("click", event => {
    const option = event.target.closest(".bgmOption");
    if (option) chooseOption(Number(option.dataset.index));
  });
  picker.addEventListener("focusout", event => {
    if (!picker.contains(event.relatedTarget)) closePicker();
  });
  document.addEventListener("pointerdown", event => {
    if (!options.hidden && !picker.contains(event.target)) closePicker();
  });

  const initialSong = new URLSearchParams(location.search).get("song");
  rebuildSelect(tracks.find(t => t.performance === initialSong)?.key);

  // 2. If served over local HTTP server (e.g. python3 -m http.server), auto-discover ./music/*.mp3 filenames from directory index (HTML listing only, zero audio bytes!)
  if (/^https?:$/.test(location.protocol) && /^(localhost|127\.0\.0\.1|192\.168\.|10\.)/.test(location.hostname)) {
    window.__mygoBackendProbe.then(() => window.__mygoBackend ? "" :
      fetch("./music/", { cache: "no-store" }).then(r => r.ok ? r.text() : "")
    ).then(html => {
      if (!html || !/<a\s/i.test(html)) return;
      const re = /href=["']([^"'?#]+\.mp3)["']/ig;
      let m, added = false;
      while ((m = re.exec(html))) {
        let fn = decodeURIComponent(m[1]).replace(/^.*\/+/, "");
        if (fn && !tracks.some(t => t.key === "dir:" + fn)) {
          const bm = fn.match(/(\d{2,3})\s*bpm/i);
          tracks.push({ key: "dir:" + fn, file: fn, title: fn.replace(/\.mp3$/i, ""), bpm: bm ? +bm[1] : null, fileObj: null });
          added = true;
        }
      }
      if (added) rebuildSelect();
    }).catch(() => {});
  }

  // 3. Local folder / MP3 file picker (stores File references only; zero bytes read until user clicks Load!)
  function onLocalFiles(fileList) {
    if (roomJoined || !fileList || !fileList.length) return;
    const mp3s = [...fileList].filter(f => /\.mp3$/i.test(f.name) || f.type === "audio/mpeg")
      .sort((a, b) => a.name.localeCompare(b.name));
    if (!mp3s.length) return;
    let firstNew = "";
    mp3s.forEach(f => {
      const key = "local:" + f.name + ":" + f.size;
      if (!firstNew) firstNew = key;
      if (!tracks.some(t => t.key === key)) {
        const bm = f.name.match(/(\d{2,3})\s*bpm/i);
        tracks.push({ key, file: f.name, title: f.name.replace(/\.mp3$/i, ""), bpm: bm ? +bm[1] : null, fileObj: f });
      }
    });
    rebuildSelect(firstNew);
  }
  dirBtn.addEventListener("click", () => dirIn.click());
  fileBtn.addEventListener("click", () => fileIn.click());
  dirIn.addEventListener("change", e => { onLocalFiles(e.target.files); dirIn.value = ""; });
  fileIn.addEventListener("change", e => { onLocalFiles(e.target.files); fileIn.value = ""; });

  function clearCountdown() {
    if (cdTimer) { clearInterval(cdTimer); clearTimeout(cdTimer); cdTimer = 0; }
    cdWrap.classList.remove("show");
  }

  function stopAll(resetLoaded) {
    loadSeq++;
    if (abortCtrl) { try { abortCtrl.abort(); } catch {} abortCtrl = null; }
    clearCountdown();
    try { audio.pause(); } catch {}
    try { if (audio.readyState > 0) audio.currentTime = 0; } catch {}
    if (resetLoaded) {
      // Never call removeAttribute("src") + audio.load() here: per HTML5 spec that queues an async error event that races with the next load!
      loadedKey = "";
      ctrlEl.hidden = true;
      state = "idle";
    } else if (loadedKey) {
      state = "paused";
      playBtn.textContent = T("▶ 再開");
    } else {
      state = "idle";
    }
    updStatusText();
  }

  function drawCountdown(text, high) {
    cdNum.textContent = text;
    cdNum.classList.remove("pop");
    void cdNum.offsetWidth;
    cdNum.classList.add("pop");
    playTick(high);
  }

  function applyBeat() {
    if (curTrack?.bpm) {
      const bpmEl = $("bpm");
      if (bpmEl) {
        bpmEl.value = Math.round(curTrack.bpm);
        bpmEl.dispatchEvent(new Event("input"));
      }
    }
    window.__resetBeat?.();
  }

  for (const event of ["playing", "seeked"]) {
    audio.addEventListener(event, () => {
      if (loadedKey && (roomJoined || curTrack?.performance) && !audio.paused) window.__resetBeat(audio.currentTime);
    });
  }

  function setRoomSong(track, position, playing, delay = 0) {
    if (!roomJoined || !canControl() || !track?.shared) return;
    sendRoomSong({
      file: track.file, position, playing, loop: loopEl.checked, delay
    });
  }

  function sendRoomSong(song) {
    if (window.RoomMedia.set("song", song)) {
      pendingRoomSong = { ...song, at: roomClock() + (song.delay || 0), expires: performance.now() + 3000 };
    }
  }

  function songPending() {
    return pendingRoomSong && performance.now() < pendingRoomSong.expires ? pendingRoomSong : null;
  }

  function remainingDelay(song) {
    return Math.min(5000, Math.max(0, Math.round(song.at - roomClock())));
  }

  function syncRoomPlayback(forceSeek = false) {
    const song = roomSong;
    if (!song || !roomState()?.ready) return;
    // The countdown owns the start, even if a periodic check fires first.
    if (!forceSeek && state === "countdown" && cdTimer && audio.paused) return;
    const now = roomClock();
    if (song.playing && now < song.at) return;
    const elapsed = song.playing ? (now - song.at) / 1000 : 0;
    let position = song.position + elapsed;
    const duration = audio.duration;
    const ended = song.playing && !song.loop && Number.isFinite(duration) && position >= duration;
    // Never restart a track that naturally ended just before the room clock.
    if (!forceSeek && audio.ended && !song.loop) return;
    if (Number.isFinite(duration) && duration > 0) {
      position = song.loop ? position % duration : Math.min(position, duration);
    }
    if (roomLoadError || (needsGesture && !ended)) {
      if (song.playing && !ended) window.__resetBeat?.(position);
      return;
    }
    if (audio.readyState > 0 && !seeking) {
      playbackSync.align(position, forceSeek || !song.playing || ended || audio.paused);
      // A seek can finish before the device starts advancing audio. Re-anchor
      // the crowd on the actual playhead even if no rate change was needed.
      if (!audio.paused && !audio.seeking && audio.readyState >= 3) {
        window.__resetBeat?.(audio.currentTime);
      }
    }
    if (!song.playing || ended) {
      playbackSync.reset();
      audio.pause();
      if (ended) needsGesture = false;
      state = ended ? "ended" : "paused";
    } else if (audio.paused && !needsGesture && !playAttempt) {
      const attempt = playAttempt = audio.play();
      attempt.then(() => {
        if (playAttempt !== attempt) return;
        playAttempt = null;
        needsGesture = false;
        syncRoomPlayback();
      }, error => {
        if (playAttempt !== attempt) return;
        playAttempt = null;
        needsGesture = error.name === "NotAllowedError";
        roomLoadError = !needsGesture;
        state = "paused";
        updStatusText();
      });
      return;
    } else if (!audio.paused) {
      if (!forceSeek && state === "playing") return;
      state = "playing";
    }
    updStatusText();
  }

  function startRoomSchedule(song) {
    let lastShown = 0;
    const countdown = () => {
      if (roomSong !== song) return;
      const remaining = Math.ceil((song.at - roomClock()) / 1000);
      if (remaining < 1) {
        const showStart = cdWrap.classList.contains("show");
        clearCountdown();
        if (showStart) {
          cdWrap.classList.add("show");
          drawCountdown("START!", true);
          cdTimer = setTimeout(clearCountdown, 480);
          applyBeat();
        }
        syncRoomPlayback(true);
      } else if (remaining !== lastShown) {
        lastShown = remaining;
        cdSec = remaining;
        cdSong.textContent = "🎵 " + curTrack.title;
        drawCountdown(String(remaining), false);
        updStatusText();
      }
    };
    if (song.playing && song.at > roomClock()) {
      state = "countdown";
      panel.classList.remove("open");
      closePicker();
      btn.setAttribute("aria-expanded", "false");
      cdWrap.classList.add("show");
      cdTimer = setInterval(countdown, 50);
      countdown();
    } else {
      syncRoomPlayback(true);
    }
  }

  function followRoomSong(song, reload = false) {
    const track = tracks.find(item => item.shared && item.file === song?.file);
    clearCountdown();
    playbackSync.reset();
    playAttempt = null;
    needsGesture = false;
    roomLoadError = false;
    seeking = seekDirty = false;
    if (!track) {
      if (!canControl()) rebuildSelect("");
      stopAll(true);
      return;
    }
    if (track.performance && (song.playing || song.position > 0)) {
      window.requestConcertStage?.(track.performance, { auto: true });
    }
    if (loadedKey !== track.key || reload) {
      audio.pause();
      if (loadedKey !== track.key) rebuildSelect(track.key);
      loadedKey = track.key;
      state = "loading";
      loadPct = -1;
      audio.src = trackUrl(track);
      audio.load();
    } else if (!song.playing || song.at > roomClock()) {
      audio.pause();
    }
    curTrack = track;
    loopEl.checked = audio.loop = song.loop;
    nowEl.textContent = "🎵 " + track.title;
    ctrlEl.hidden = false;
    updStatusText();
    startRoomSchedule(song);
  }

  function onRoomMediaChange() {
    const room = roomState();
    const joined = !!room?.joined;
    if (joined !== roomJoined) {
      if (joined) {
        soloSelection = selectedKey;
        soloLoop = loopEl.checked;
        if (curTrack?.shared && !audio.paused && !audio.ended) {
          entrySong = { file: curTrack.file, position: audio.currentTime, playing: true, loop: audio.loop };
        }
      } else {
        entrySong = null;
      }
      roomJoined = joined;
      roomSong = null;
      roomSongKey = "";
      pendingRoomSong = null;
      playAttempt = null;
      needsGesture = false;
      roomLoadError = false;
      stopAll(true);
      if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = ""; }
      audio.preload = joined ? "auto" : "none";
      loopEl.checked = audio.loop = joined ? false : soloLoop;
      closePicker();
      rebuildSelect(joined ? "" : soloSelection);
    }
    if (!room?.canControl || !room?.ready) pendingRoomSong = null;
    if (!roomJoined || !room?.ready) {
      playbackSync.reset();
      updStatusText();
      return;
    }
    if (entrySong) {
      const song = entrySong;
      entrySong = null;
      if (room.host && !room.song && room.revision === 0) sendRoomSong(song);
    }
    if (pendingRoomSong && room.song && ["file", "position", "playing", "loop"].every(key =>
      pendingRoomSong[key] === room.song[key])) pendingRoomSong = null;
    const nextKey = room.song ? JSON.stringify(room.song) : "";
    if (nextKey === roomSongKey) { updStatusText(); return; }
    roomSong = room.song;
    roomSongKey = nextKey;
    followRoomSong(roomSong);
  }

  function startFiveSecCountdown(seq) {
    if (seq !== loadSeq || !curTrack) return;
    clearCountdown();
    try { audio.pause(); audio.currentTime = 0; } catch {}
    state = "countdown";
    cdSec = 5;
    // Close BGM sheet so user has full view of the 3D stage to prepare
    panel.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
    cdSong.textContent = "🎵 " + curTrack.title;
    cdCancel.hidden = false;
    cdWrap.classList.add("show");

    drawCountdown("5", false);
    updStatusText();

    const tStart = performance.now();
    let lastShown = 5;
    cdTimer = setInterval(() => {
      if (seq !== loadSeq) { clearCountdown(); return; }
      const elapsed = (performance.now() - tStart) / 1000;
      const rem = Math.ceil(5 - elapsed);
      if (rem >= 1 && rem < lastShown) {
        lastShown = rem;
        cdSec = rem;
        drawCountdown(String(rem), false);
        updStatusText();
      } else if (elapsed >= 5) {
        clearInterval(cdTimer);
        cdTimer = 0;
        cdCancel.hidden = true;
        drawCountdown("START!", true);
        // Sync stage BPM (if specified) & beat phase right at song start!
        applyBeat();
        syncBgmVol();
        audio.loop = loopEl.checked;
        audio.currentTime = 0;
        const p = audio.play();
        state = "playing";
        ctrlEl.hidden = false;
        nowEl.textContent = "🎵 " + curTrack.title;
        updStatusText();
        if (p && p.catch) {
          p.catch(() => {
            state = "paused";
            panel.classList.add("open");
            btn.setAttribute("aria-expanded", "true");
            updStatusText();
          });
        }
        cdTimer = setTimeout(() => { cdWrap.classList.remove("show"); }, 480);
      }
    }, 50);
  }

  function assignAndWaitReady(seq, newSrc, oldBlobToRevoke) {
    return new Promise((resolve, reject) => {
      if (seq !== loadSeq) return reject(new Error("aborted"));
      let done = false;
      const cleanup = () => {
        audio.removeEventListener("canplaythrough", onOk);
        audio.removeEventListener("canplay", onOk);
        audio.removeEventListener("loadeddata", onLoaded);
        audio.removeEventListener("error", onErr);
      };
      const finish = () => {
        if (done) return;
        done = true;
        cleanup();
        if (oldBlobToRevoke) { try { URL.revokeObjectURL(oldBlobToRevoke); } catch {} }
        resolve();
      };
      const onOk = () => finish();
      const onLoaded = () => { if (audio.readyState >= 2) finish(); };
      const onErr = () => {
        if (done) return;
        // Ignore stale error events that do not belong to newSrc
        if (audio.src && audio.src.startsWith("data:")) return;
        done = true;
        cleanup();
        reject(new Error("audio_error"));
      };
      audio.src = newSrc;
      if (audio.readyState >= 3) { finish(); return; }
      audio.addEventListener("canplaythrough", onOk);
      audio.addEventListener("canplay", onOk);
      audio.addEventListener("loadeddata", onLoaded);
      audio.addEventListener("error", onErr);
      audio.load();
    });
  }

  async function loadSelectedAndCountdown() {
    const tr = shownTracks.find(t => t.key === selectedKey);
    if (!tr || !canControl()) return;
    localLoadError = false;
    if (tr.performance) {
      window.requestConcertStage?.(tr.performance, { auto: true });
    }
    if (roomJoined) {
      unlockAudio(!loadedKey);
      setRoomSong(tr, 0, true, 5000);
      return;
    }

    const isAsyncFetch = !tr.fileObj && /^https?:$/.test(location.protocol);
    unlockAudio(isAsyncFetch);

    // If this exact track is ALREADY loaded in memory, go straight to the 5-second countdown without re-downloading!
    if (loadedKey === tr.key && audio.src && !audio.src.startsWith("data:")) {
      curTrack = tr;
      startFiveSecCountdown(++loadSeq);
      return;
    }

    const prevBlob = blobUrl;
    blobUrl = "";
    stopAll(true);
    const seq = ++loadSeq;
    curTrack = tr;
    state = "loading";
    loadPct = -1;
    goBtn.disabled = true;
    updStatusText();

    try {
      if (tr.fileObj) {
        // Local File picked by user: ONLY this 1 selected File is turned into an ObjectURL and decoded!
        blobUrl = URL.createObjectURL(tr.fileObj);
        await assignAndWaitReady(seq, blobUrl, prevBlob);
        unlocked = true;
      } else if (isAsyncFetch) {
        // HTTP / GitHub Pages: stream ONLY this 1 selected MP3 completely into memory Blob before starting 5s countdown!
        abortCtrl = new AbortController();
        const url = trackUrl(tr);
        const resp = await fetch(url, { signal: abortCtrl.signal });
        if (!resp.ok) throw new Error("http_" + resp.status);
        const total = +(resp.headers.get("content-length") || 0);
        if (resp.body && resp.body.getReader) {
          const reader = resp.body.getReader();
          const chunks = [];
          let rec = 0;
          loadPct = 0;
          updStatusText();
          while (true) {
            const { done, value } = await reader.read();
            if (seq !== loadSeq) { try { reader.cancel(); } catch {} return; }
            if (done) break;
            chunks.push(value);
            rec += value.byteLength;
            if (total > 0) {
              loadPct = Math.min(99, Math.round(rec / total * 100));
              updStatusText();
            }
          }
          const blob = new Blob(chunks, { type: "audio/mpeg" });
          blobUrl = URL.createObjectURL(blob);
        } else {
          const blob = await resp.blob();
          if (seq !== loadSeq) return;
          blobUrl = URL.createObjectURL(blob);
        }
        abortCtrl = null;
        loadPct = 100;
        updStatusText();
        await assignAndWaitReady(seq, blobUrl, prevBlob);
      } else {
        // file:// direct open: prime & load ONLY the 1 selected MP3 directly without SILENT_WAV swap
        const localUrl = trackUrl(tr);
        await assignAndWaitReady(seq, localUrl, prevBlob);
        if (!unlocked) {
          unlocked = true;
          try {
            audio.muted = true;
            const p = audio.play();
            if (p && p.then) p.then(() => { if (state !== "playing") { audio.pause(); audio.currentTime = 0; } audio.muted = false; }).catch(() => { audio.muted = false; });
            else audio.muted = false;
          } catch { audio.muted = false; }
        }
      }

      if (seq !== loadSeq) return;
      loadedKey = tr.key;
      goBtn.disabled = false;
      ctrlEl.hidden = false;
      nowEl.textContent = "🎵 " + tr.title;
      startFiveSecCountdown(seq);
    } catch (err) {
      if (seq !== loadSeq) return;
      goBtn.disabled = !selectedKey;
      localLoadError = true;
      stopAll(true);
    }
  }

  goBtn.addEventListener("click", loadSelectedAndCountdown);
  const retryRoomAudio = () => {
    if (!roomJoined || !roomSong?.playing) return;
    unlockAudio();
    if (roomLoadError) followRoomSong(roomSong, true);
    else {
      needsGesture = false;
      syncRoomPlayback(true);
    }
  };
  listenBtn.addEventListener("click", retryRoomAudio);
  syncBgmVol();
  re5Btn.addEventListener("click", () => {
    if (!canControl() || !loadedKey || !curTrack) return;
    unlockAudio();
    if (roomJoined) {
      setRoomSong(curTrack, 0, true, 5000);
      return;
    }
    startFiveSecCountdown(++loadSeq);
  });
  cdCancel.addEventListener("click", () => {
    if (!canControl()) return;
    if (roomJoined) {
      if (roomSong) setRoomSong(curTrack, roomSong.position, false);
      panel.classList.add("open");
      btn.setAttribute("aria-expanded", "true");
      return;
    }
    clearCountdown();
    if (loadedKey) {
      state = "paused";
      ctrlEl.hidden = false;
      panel.classList.add("open");
      btn.setAttribute("aria-expanded", "true");
    } else {
      state = "idle";
    }
    updStatusText();
  });

  playBtn.addEventListener("click", () => {
    if (!canControl() || !loadedKey) return;
    unlockAudio();
    if (roomJoined) {
      const pending = songPending();
      const song = pending || roomSong;
      const ended = !pending && state === "ended";
      if (!pending && song?.playing && (needsGesture || roomLoadError)) retryRoomAudio();
      else if (song?.file === curTrack?.file) {
        setRoomSong(curTrack, ended ? 0 : (pending?.position ?? audio.currentTime), ended || !song.playing);
      }
      return;
    }
    if (audio.paused) {
      if (curTrack?.performance) window.requestConcertStage?.(curTrack.performance, { auto: true });
      if (audio.ended) audio.currentTime = 0;
      audio.play().then(() => { state = "playing"; updStatusText(); }).catch(() => {});
    } else {
      audio.pause();
      state = "paused";
      updStatusText();
    }
  });

  stopBtn.addEventListener("click", () => {
    if (!canControl() || !loadedKey) return;
    if (roomJoined) {
      setRoomSong(curTrack, 0, false);
      return;
    }
    clearCountdown();
    audio.pause();
    audio.currentTime = 0;
    seekEl.value = 0;
    timeEl.textContent = "0:00 / " + fmtTime(audio.duration);
    state = "paused";
    updStatusText();
  });

  audio.addEventListener("timeupdate", () => {
    if (seeking) return;
    const dur = audio.duration || 0, cur = audio.currentTime || 0;
    if (dur > 0) seekEl.value = Math.round(cur / dur * 1000);
    timeEl.textContent = fmtTime(cur) + " / " + fmtTime(dur);
  });
  audio.addEventListener("loadedmetadata", () => {
    if (roomJoined && roomSong) syncRoomPlayback(true);
    timeEl.textContent = fmtTime(audio.currentTime || 0) + " / " + fmtTime(audio.duration || 0);
  });
  audio.addEventListener("error", () => {
    if (!roomJoined || !roomSong || !audio.error || audio.src.startsWith("data:")) return;
    playbackSync.reset();
    roomLoadError = true;
    updStatusText();
  });
  audio.addEventListener("ended", () => {
    if (roomJoined) playbackSync.reset();
    if (!audio.loop) { state = "ended"; updStatusText(); }
  });

  seekEl.addEventListener("pointerdown", () => { seeking = canControl(); });
  seekEl.addEventListener("input", () => {
    if (!canControl()) return;
    seeking = seekDirty = true;
    const dur = audio.duration || 0;
    if (dur > 0) timeEl.textContent = fmtTime(seekEl.value / 1000 * dur) + " / " + fmtTime(dur);
  });
  const endSeek = () => {
    if (!seekDirty || !canControl()) return;
    seeking = seekDirty = false;
    const dur = audio.duration || 0;
    if (!(dur > 0)) return;
    const position = seekEl.value / 1000 * dur;
    if (roomJoined) {
      const song = songPending() || roomSong;
      if (song?.file === curTrack?.file) {
        setRoomSong(curTrack, position, song.playing, remainingDelay(song));
      }
    } else audio.currentTime = position;
  };
  seekEl.addEventListener("change", endSeek);
  seekEl.addEventListener("pointerup", () => { seeking = false; });
  seekEl.addEventListener("pointercancel", () => { seeking = seekDirty = false; });
  seekEl.addEventListener("blur", () => { seeking = false; });

  volEl.addEventListener("input", () => {
    const v = +volEl.value;
    syncBgmVol();
    volV.textContent = v + "%";
  });
  loopEl.addEventListener("change", () => {
    if (!canControl()) return;
    if (roomJoined) {
      const pending = songPending();
      const song = pending || roomSong;
      if (song?.file === curTrack?.file) {
        const delay = remainingDelay(song);
        const position = pending || delay ? song.position : audio.currentTime;
        setRoomSong(curTrack, position, song.playing, delay);
      }
    } else audio.loop = loopEl.checked;
  });

  // Toggle BGM sheet mutually exclusively with Settings & Room panels
  btn.addEventListener("click", () => {
    const open = panel.classList.toggle("open");
    if (!open) closePicker();
    btn.setAttribute("aria-expanded", open);
    if (open) {
      $("panel").classList.remove("open");
      $("setBtn").setAttribute("aria-expanded", "false");
      $("roomPanel").classList.remove("open");
    }
  });
  $("setBtn").addEventListener("click", () => {
    panel.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
    closePicker();
  });
  $("hudBtn").addEventListener("click", () => {
    panel.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
    closePicker();
  });

  window.addEventListener("langchange", () => {
    // Song titles belong to the installed catalogue or to local files.
    selectedLabel.textContent = selectedTrack()?.title || T("曲を選択");
    updStatusText();
  });
  window.addEventListener("roommediachange", onRoomMediaChange);
  document.addEventListener("visibilitychange", () => {
    if (!roomJoined || !roomSong) return;
    if (document.hidden) playbackSync.reset();
    else syncRoomPlayback();
  });
  setInterval(() => {
    if (!document.hidden && roomJoined && roomSong?.playing && !playAttempt) syncRoomPlayback();
  }, 500);
  window.__getBgmTitle = () => {
    if (loadedKey && curTrack && (state === "playing" || state === "countdown" || !audio.paused)) {
      return (curTrack.title || curTrack.file || "").replace(/\.mp3$/i, "").trim();
    }
    if (roomJoined && roomSong?.file) {
      return roomSong.file.replace(/\.mp3$/i, "").trim();
    }
    return "";
  };
  window.__setEjectMuteBgm = muted => {
    ejectMuted = Boolean(muted);
    syncBgmVol();
  };
  onRoomMediaChange();
})();
