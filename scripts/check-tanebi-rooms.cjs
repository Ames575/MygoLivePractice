'use strict';
// Run with Playwright on NODE_PATH: node check-tanebi-rooms.cjs http://127.0.0.1:18772/
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = new URL(process.argv[2] || process.env.SIM_URL || 'http://127.0.0.1:18772/');
assert(/^http:\/\/127\.0\.0\.1:\d+\/$/.test(url.href), 'Expected http://127.0.0.1:PORT/');
const tracks = { tanebi: '焚音打', mayoiuta: '迷星叫' };
const errors = [];

async function player(browser, name, legacy = false) {
  const ctx = await browser.newContext({
    locale: 'zh-CN', viewport: {width: 1370, height: 790}, serviceWorkers: 'block', permissions: []
  });
  await ctx.route('**/*', route => {
    const u = new URL(route.request().url());
    return u.origin === url.origin && !/^\/(bilibili|douyu)\//.test(u.pathname)
      ? route.continue() : route.abort('blockedbyclient');
  });
  await ctx.addInitScript(() => {
    for (const k of ['masai.tutorial.v2', 'masai.hero.v2', 'mygo.wotagei.bpm-hint-seen'])
      localStorage.setItem(k, '1');
    window.WebSocket = new Proxy(window.WebSocket, {construct(WS, args) {
      const u = new URL(args[0], location.href);
      if (u.protocol !== 'ws:' || u.host !== location.host || u.pathname !== '/realtime')
        throw Error('Only local room sockets allowed');
      return new WS(...args);
    }});
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { throw Error('No microphone'); };
  });
  const p = await ctx.newPage();
  if (legacy) await require('./legacy-song-picker.cjs')(p);
  p.setDefaultTimeout(18000);
  p.on('pageerror', e => errors.push(name + ' ' + e.message));
  await p.goto(url.href, {waitUntil: 'domcontentloaded'});
  if (await p.isVisible('#snCloseX')) await p.click('#snCloseX');
  await p.click('#hdModelBtn');
  await p.waitForFunction(() => window.__mygoBackend && window.RoomMedia && window.mayo?.active && mayo.camera,
    null, {timeout: 65000});
  await p.click('#roomBtn');
  await p.fill('#meName', name);
  return p;
}

async function join(p, code) {
  if (code) await p.fill('#roomCodeIn', code);
  await p.click(code ? '#roomJoinCodeBtn' : '#roomMake');
  await p.waitForFunction(() => window.__inRoom() && RoomMedia.state.ready);
  const room = await p.evaluate(() => ({code: RoomMedia.code, host: RoomMedia.state.host, pid: window.__myPid}));
  assert.equal(room.host, !code);
  assert.match(room.code, /^[a-z0-9]{4,12}$/);
  if (code) assert.equal(room.code, code);
  if (await p.isVisible('#roomPanel')) await p.click('#roomBtn');
  const titles = await p.locator('#bgmOptions .bgmOption').allTextContents();
  assert(titles.some(title => title.includes(tracks.mayoiuta)));
  assert.equal(titles.some(title => title.includes(tracks.tanebi)), room.host);
  return room;
}

async function menu(p) {
  if (!await p.isVisible('#bgmPanel')) await p.click('#bgmBtn');
  await p.locator('#bgmPanel').waitFor();
}

async function play(host, pages, key) {
  const title = tracks[key], file = title + '.mp3';
  await menu(host);
  await host.click('#bgmSel');
  await host.locator('#bgmOptions .bgmOption').filter({hasText: title}).click();
  assert.equal(await host.textContent('#bgmSelectedLabel'), title);
  await host.click('#bgmGo');
  await Promise.all(pages.map(async p => {
    await p.waitForFunction(f => RoomMedia.state.song?.file === f && RoomMedia.state.song.playing &&
      (!bgmAudio.paused || !bgmListen.hidden), file);
    if (await p.evaluate(() => !bgmListen.hidden)) {
      await menu(p);
      await p.click('#bgmListen');
    }
    await p.waitForFunction(k => practiceMusic.performance === k && !practiceMusic.idle &&
      !bgmAudio.paused && bgmAudio.currentTime > .4 && mayo.performing &&
      mayo.tanebi.active === (k === 'tanebi') && Math.abs(mayo.time - bgmAudio.currentTime) < .3, key);
  }));
  const state = await Promise.all(pages.map(p => p.evaluate(() => ({
    at: RoomMedia.state.song.at, time: bgmAudio.currentTime, view: mayo.view
  }))));
  assert.equal(state[0].at, state[1].at);
  assert(Math.abs(state[0].time - state[1].time) < 1, 'Audio drift exceeds one second');
  console.log('Playing', title, state);
}

async function stop(host, pages) {
  await menu(host);
  await host.click('#bgmStop');
  await Promise.all(pages.map(p => p.waitForFunction(() => {
    const song = RoomMedia.state.song;
    return (!song || (!song.playing && song.position === 0)) && bgmAudio.paused &&
      bgmAudio.currentTime < .1 && practiceMusic.idle && mayo.time === 0 && !mayo.tanebi.active;
  })));
}

async function checkSeek(host, guest) {
  const pages = [host, guest];
  await guest.click('#camPick');
  await guest.click('#viewSelect button[data-view="taki"]');
  assert.equal(await guest.locator('#viewSelect button[aria-checked="true"]').getAttribute('data-view'), 'taki');
  await guest.waitForFunction(() => mayo.view === 'taki' && mayo.performing && !bgmAudio.paused);
  assert.equal(await host.evaluate(() => mayo.view), 'auto');
  await menu(host);
  await host.click('#bgmPlay');
  await Promise.all(pages.map(p => p.waitForFunction(() => RoomMedia.state.song?.playing === false && bgmAudio.paused)));
  // Drag into the coda. The exact seek target depends on the native range thumb width.
  const slider = host.locator('#bgmSeek');
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  assert(box && box.width > 50);
  const y = box.y + box.height / 2;
  await host.mouse.move(box.x + 10, y);
  await host.mouse.down();
  await host.mouse.move(box.x + .95 * box.width, y, {steps: 8});
  await host.mouse.up();
  await host.waitForFunction(() => RoomMedia.state.song.position > 280);
  const target = await host.evaluate(() => RoomMedia.state.song.position);
  assert(target < 315, 'Drag should stay inside the song');
  await Promise.all(pages.map((p, i) => p.waitForFunction(({t, view}) => {
    const song = RoomMedia.state.song;
    return !song.playing && Math.abs(song.position - t) < .02 && bgmAudio.paused && !bgmAudio.seeking &&
      Math.abs(bgmAudio.currentTime - t) < .05 && Math.abs(mayo.time - t) < .05 &&
      mayo.performing && mayo.tanebi.active && mayo.view === view;
  }, {t: target, view: i ? 'taki' : 'auto'})));
  console.log('Synchronized seek', target, 'host auto, guest taki');
}

// A cue belongs to one player and one passage, even after a seek.
async function checkBumps(host,guest) {
  const pages=[host,guest];
  const duration=await host.evaluate(()=>bgmAudio.duration);
  async function seek(seconds,visible) {
    await menu(host);
    const value=Math.round(1000*seconds/duration);
    await host.locator('#bgmSeek').fill(String(value));
    await Promise.all(pages.map(async p=>{
      await p.waitForFunction(t=>!bgmAudio.seeking&&bgmAudio.paused&&Math.abs(mayo.time-t)<.03,value*duration/1000);
      await p.locator('#tomoriFist').waitFor({state:visible?'visible':'hidden'});
    }));
    await host.click('#bgmBtn');
  }
  function peerFist(expected) {
    const own=__playerRig.limbs[1].gripG;
    let found=false;
    __scene.traverseVisible(o=>{
      if(o!==own&&o.name==='Tomori fist')found=true;
    });
    return found===expected;
  }
  for(const [actor,peer,ready,meet,end] of [[host,guest,17.1,18.6,24],[guest,host,283.6,286,295]]){
    await seek(ready,true);
    for(const p of pages){
      assert.match(await p.textContent('#tomoriFist'),/对拳/);
      assert.equal(await p.getAttribute('#tomoriFist','aria-pressed'),'false');
    }
    await actor.click('#tomoriFist');
    await actor.waitForFunction(()=>{
      const l=__playerRig.limbs[1];
      return l.gripG.visible&&l.gripG.name==='Tomori fist'&&Math.abs(l.W.z-l.S.z+.28)<.01;
    });
    await peer.waitForFunction(peerFist,true);
    assert.equal(await peer.getAttribute('#tomoriFist','aria-pressed'),'false');
    await seek(meet,true);
    await actor.waitForFunction(()=>{
      const l=__playerRig.limbs[1];
      return l.W.z-l.S.z<-.48&&tomoriFist.classList.contains('contact');
    });
    await peer.waitForFunction(peerFist,true);
    await actor.waitForFunction(peerFist,false);
    await seek(end,false);
    await peer.waitForFunction(peerFist,false);
    assert.equal(await actor.getAttribute('#tomoriFist','aria-pressed'),'false');
  }
  console.log('Both forward fist cues, per-player feedback and release passed');
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.EDGE_PATH || '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    args: ['--disable-component-update', '--disable-background-networking', '--disable-sync', '--no-first-run',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--mute-audio', '--enable-gpu', '--use-angle=metal']
  });
  const pages = [];
  try {
    const host = await player(browser, '回环甲', true);
    pages.push(host);
    const room = await join(host);
    const guest = await player(browser, '回环乙');
    pages.push(guest);
    assert.notEqual((await join(guest, room.code)).pid, room.pid);
    await host.waitForFunction(() => document.querySelectorAll('#roomList li').length === 2);
    await play(host, pages, 'tanebi');
    await checkSeek(host, guest);
    await checkBumps(host, guest);
    await stop(host, pages);
    await play(host, pages, 'mayoiuta');
    await stop(host, pages);
    for (const p of [guest, host]) {
      if (!await p.isVisible('#roomPanel')) await p.click('#roomBtn');
      await p.click('#roomLeave');
      await p.waitForFunction(() => !window.__inRoom());
    }
    assert.deepEqual(errors, []);
    console.log('PASS', url.origin, browser.version());
  } catch (error) {
    for (const p of pages) console.error(await p.evaluate(() => ({
      host: RoomMedia.state.host, song: RoomMedia.state.song, audio: bgmAudio.currentTime,
      stage: mayo.time, view: mayo.view, status: bgmStat.textContent
    })).catch(() => null));
    console.error(errors);
    throw error;
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
