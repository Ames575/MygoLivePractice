'use strict';
// Muted, isolated clients. Optional loopback SSH forwards carry WebSockets only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const base = new URL(process.env.SIM_URL || 'http://127.0.0.1:18768/');
const relays = process.env.CLOCK_RELAYS
  ? process.env.CLOCK_RELAYS.split(',').map(url => new URL(url)) : [base, base];
assert.equal(relays.length, 2);
for (const url of [base, ...relays]) assert.match(url.href, /^http:\/\/127\.0\.0\.1:\d+\/$/);
const track = process.env.CLOCK_TRACK || 'mayoiuta';
assert(['mayoiuta', 'firebird'].includes(track));
const largeBuffer = process.env.CLOCK_LARGE_BUFFER === '1';
const report = {track, largeBuffer, samples: [], errors: []};
const p95 = values => +values.sort((a,b) => a-b)[Math.ceil(.95*values.length)-1].toFixed(2);

async function join(browser, code) {
  const source = relays[code ? 1 : 0];
  const p = await browser.newPage({locale: 'zh-CN', serviceWorkers: 'block'});
  p.on('pageerror', error => report.errors.push(error.message));
  await p.route('**/*', r => {
    const url = new URL(r.request().url());
    if (url.origin !== source.origin) return r.abort();
    if (url.pathname === '/realtime') return r.continue();
    url.port = base.port;
    return r.continue({url: url.href});
  });
  await p.addInitScript(guest => {
    for (const key of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen']) localStorage.setItem(key,'1');
    window.realNow = Date.now;
    Date.now = () => realNow() + (guest ? 300000 : -300000);
    window.joins = 0;
    window.trace = [];
    window.probes = [];
    window.WebSocket = new Proxy(WebSocket, { construct(WS, args) {
      const u = new URL(args[0]);
      if (u.protocol !== 'ws:' || u.host !== location.host || u.pathname !== '/realtime') throw Error('Local only');
      const ws = new WS(...args);
      const sent = new Map(), send = ws.send.bind(ws);
      ws.send = data => {
        const packet = JSON.parse(data);
        if (['phx_join','heartbeat'].includes(packet.event)) sent.set(packet.ref, performance.now());
        send(data);
      };
      ws.addEventListener('message', event => {
        const message = JSON.parse(event.data);
        const clock = message.payload?.response?.clock;
        if (clock && sent.has(message.ref)) {
          const rtt = performance.now() - sent.get(message.ref) - (clock.sent - clock.received);
          probes.push({wall: realNow(), rtt});
          sent.delete(message.ref);
          if (message.topic !== 'phoenix') {
            window.socket = ws;
            window.joins++;
          }
        }
        // Extra downstream delay applies to snapshots only, never to calibration.
        if (guest && message.event === 'room_media_state') {
          event.stopImmediatePropagation();
          setTimeout(() => ws.onmessage(event), 120);
        }
      });
      return ws;
    }});
  }, Boolean(code));
  await p.goto(source.href, {waitUntil: 'domcontentloaded'});
  await p.waitForFunction(() => window.__mygoBackend && window.RoomMedia);
  if (await p.isVisible('#snCloseX')) await p.click('#snCloseX');
  await p.click('#roomBtn');
  if (code) await p.fill('#roomCodeIn', code);
  await p.click(code ? '#roomJoinCodeBtn' : '#roomMake');
  await p.waitForFunction(() => RoomMedia.state.ready && RoomClock.stats().samples >= 7);
  assert(await p.evaluate(() => RoomClock.synced && RoomMedia.now === RoomClock.now));
  await p.evaluate(() => {
    const a = document.querySelector('#bgmAudio');
    for (const event of ['waiting','seeking','seeked','ratechange','playing','stalled','pause','ended']) {
      a.addEventListener(event, () => {
        const s = RoomMedia.state.song;
        if (s) trace.push({event, wall: realNow(), pos: a.currentTime, rate: a.playbackRate,
          delta: 1000*(a.currentTime-s.position) - (s.playing ? RoomClock.now()-s.at : 0)});
      });
    }
  });
  return p;
}

function measure(page) {
  // Subtract the same computer's unmodified wall time at each read, so
  // sequential JS evaluations cannot manufacture an inter-device delay.
  return page.evaluate(() => {
    const {at, position} = RoomMedia.state.song;
    const a = document.querySelector('#bgmAudio');
    const stamp = realNow(), clock = RoomClock.now() - stamp;
    const audio = (a.currentTime - position)*1000 - (stamp-at);
    return {stamp, clock, audio, at, position, rate: a.playbackRate, targetMs: audio-clock,
      playing: !a.paused && !a.seeking && a.readyState >= 3, stage: window.mayo?.time};
  });
}

async function collect(pages, phase, count, interval = 200) {
  const rows = [];
  for (let i = 0; i < count; i++) {
    await pages[1].waitForTimeout(interval);
    const [a,b] = await Promise.all(pages.map(measure));
    assert.equal(a.at, b.at);
    assert.equal(a.position, b.position);
    const row = {phase, a, b, clock: Math.abs(a.clock-b.clock), audio: Math.abs(a.audio-b.audio)};
    rows.push(row);
    report.samples.push(row);
    if (process.env.CLOCK_TRACE) console.log(phase, i, a.audio.toFixed(1), b.audio.toFixed(1), a.rate, b.rate);
  }
  const summary = report[phase] = {n: count, playing: rows.filter(r => r.a.playing && r.b.playing).length,
    clockP95: p95(rows.map(r => r.clock)), audioP95: p95(rows.map(r => r.audio)),
    targetP95: ['a','b'].map(k => p95(rows.map(r => Math.abs(r[k].targetMs))))};
  console.log(phase, summary);
  return rows;
}

function recovery(rows) {
  let start = null, previous = 0;
  for (const {a,b,audio} of rows) {
    // A stalled tab or a transient seeked event must not count as 2 s of playback.
    const t = Math.max(a.stamp,b.stamp) - report.injected;
    if (t-previous > 375 || !a.playing || !b.playing || audio >= 50) start = null;
    previous = t;
    if (!a.playing || !b.playing || audio >= 50) continue;
    start ??= t;
    if (t-start >= 2000) return {startMs: start, confirmedMs: t};
  }
  return null;
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.EDGE_PATH || '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    args: ['--mute-audio','--autoplay-policy=no-user-gesture-required','--enable-gpu','--disable-background-networking',
      ...(largeBuffer ? ['--audio-buffer-size=4096'] : []),
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  });
  try {
    const host = await join(browser);
    const guest = await join(browser, await host.evaluate(() => RoomMedia.code));
    const pages = [host, guest];
    const control = (playing, position, delay = 0) => host.evaluate(({track,playing,position,delay}) =>
      RoomMedia.set('song', {file: BGM_LIST.find(t => t.performance === track).file,
        playing, position, loop: false, delay}), {track,playing,position,delay});
    assert(await control(true, 8, 5000));
    const waitPlaying = p => p.waitForFunction(() => {
      const a = document.querySelector('#bgmAudio');
      return RoomMedia.state.ready && !a.paused && a.currentTime > 9 && a.readyState >= 3;
    });
    await Promise.all(pages.map(waitPlaying));
    await collect(pages, 'startup', 25);
    await collect(pages, 'normal', 60);
    report.injected = await guest.evaluate(() => {
      const wall = realNow();
      document.querySelector('#bgmAudio').currentTime -= .8;
      return wall;
    });
    const rows = await collect(pages, 'fromStall', 150, 125);
    report.recovery = recovery(rows);
    report.tailP95 = p95(rows.slice(-30).map(r => r.audio));
    const seeks = await guest.evaluate(t => trace.filter(e => e.wall >= t && e.event === 'seeking'), report.injected);
    report.autoSeeks = seeks.slice(1).map(e => e.wall-report.injected); // first seek injects the stall
    console.log('Recovery, last 30 P95, automatic seek times (ms)', report.recovery, report.tailP95, report.autoSeeks);
    report.disconnect = await guest.evaluate(() => { window.socket.close(); return realNow(); });
    await guest.waitForFunction(() => joins === 2 && RoomClock.stats().samples >= 7 && RoomMedia.state.ready);
    await waitPlaying(guest);
    report.rejoinMs = Date.now() - report.disconnect;
    await collect(pages, 'reconnected', 25);
    assert(await control(false, 25));
    await Promise.all(pages.map(p => p.waitForFunction(() => {
      const a = document.querySelector('#bgmAudio');
      return !a.seeking && a.paused && Math.abs(a.currentTime - 25) < .05 && a.playbackRate === 1;
    })));
    report.clients = await Promise.all(pages.map(p => p.evaluate(() =>
      ({trace, probes, joins, paused: document.querySelector('#bgmAudio').currentTime, stats: RoomClock.stats()}))));
    assert.deepEqual(report.errors, []);
    assert(report.normal.clockP95 < 50 && report.reconnected.clockP95 < 50, 'room clock skew');
    assert(report.normal.playing === report.normal.n && report.normal.audioP95 < 50, 'normal playback skew');
    assert(report.autoSeeks.length >= 1 && report.autoSeeks.length <= 2, 'unexpected seek count after injection');
    assert(report.autoSeeks.length < 2 || report.autoSeeks[1]-report.autoSeeks[0] >= 1950, 'seek cooldown');
    assert(report.recovery && report.tailP95 < 50, 'playheads did not converge and stay together');
    assert(report.recovery.startMs <= 3000, 'playback recovery exceeded 3 seconds');
    assert(report.reconnected.playing === report.reconnected.n && report.reconnected.audioP95 < 50,
      'playback interrupted or out of sync after reconnect');
    report.passed = true;
    console.log('Playback, stable recovery, reconnect and pause passed', track);
  } catch (error) {
    report.failure = error.message;
    throw error;
  } finally {
    await browser.close();
    if (process.env.CLOCK_REPORT) fs.writeFileSync(process.env.CLOCK_REPORT, JSON.stringify(report,null,2));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
