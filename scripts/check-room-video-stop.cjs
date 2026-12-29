'use strict';
// Two isolated clients, a real local relay and offline Bilibili responses.
// Run against a loopback simulator with the local Mayoiuta track installed.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = new URL(process.env.SIM_URL || 'http://127.0.0.1:18768/');
assert.match(base.href, /^http:\/\/127\.0\.0\.1:\d+\/$/);
const failures = [];
const live = {type:'live', room_id:'83211'};
const vod = {type:'vod', bv:'BV1234567890', p:1, dm:false, sec:1};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function client(browser, guest) {
  const page = await browser.newPage({locale:'zh-CN', serviceWorkers:'block'});
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => failures.push(error.message));
  await page.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== base.origin) {
      return req.resourceType() === 'document'
        ? route.fulfill({contentType:'text/html',body:'<!doctype html><title>Offline player</title>'})
        : route.abort();
    }
    if (url.pathname.startsWith('/bilibili/')) {
      if (guest && url.pathname.includes('BV0000000001') && url.pathname.endsWith('/source')) await wait(450);
      return route.fulfill({json:{src:new URL('music/迷星叫.mp3',base).href, duration:100, room_id:'83211'}});
    }
    return route.continue();
  });
  await page.addInitScript(() => {
    if (window !== top) return;
    for (const key of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen']) localStorage.setItem(key,'1');
    window.testVideos = [];
    const create = document.createElement.bind(document);
    document.createElement = (...args) => {
      const el = create(...args);
      if (el instanceof HTMLVideoElement) testVideos.push(el);
      return el;
    };
    window.sentVideo = [];
    window.WebSocket = new Proxy(WebSocket, {construct(WS,args) {
      const u = new URL(args[0]);
      if (u.protocol !== 'ws:' || u.host !== location.host || u.pathname !== '/realtime') throw Error('Loopback only');
      const ws = new WS(...args), send = ws.send.bind(ws);
      ws.send = data => {
        const m = JSON.parse(data);
        if (m.event === 'room_media' && m.payload.kind === 'video') sentVideo.push(m.payload.media);
        send(data);
      };
      ws.addEventListener('message', e => {
        const m = JSON.parse(e.data);
        if (m.event !== 'room_media_state') return;
        window.gameSocket = ws;
        if (m.payload.video) window.oldVideo = e.data;
        if (window.skipStop && m.payload.video === null) {
          window.skipStop = false;
          e.stopImmediatePropagation();
        } else if (window.snapshotDelay) {
          e.stopImmediatePropagation();
          setTimeout(() => ws.onmessage(e), window.snapshotDelay);
        }
      });
      return ws;
    }});
  });
  await page.goto(base.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window.__mygoBackend && window.RoomMedia);
  if (await page.isVisible('#snCloseX')) await page.click('#snCloseX');
  return page;
}
async function join(page, code) {
  if (!await page.isVisible('#roomPanel')) await page.click('#roomBtn');
  if (code) await page.fill('#roomCodeIn',code);
  await page.click(code ? '#roomJoinCodeBtn' : '#roomMake');
  await page.waitForFunction(() => RoomMedia.state.ready);
  if (await page.isVisible('#roomPanel')) await page.click('#roomBtn');
}
async function stopped(page, label) {
  const result = await page.evaluate(() => ({
    video:RoomMedia.state.video?.type || null,
    stage:biliStage.classList.contains('on'), nodes:biliScreen.childElementCount,
    retained:testVideos.filter(v=>v.hasAttribute('data-room-native-video')&&(!v.paused||v.hasAttribute('src'))).length,
  }));
  console.log(label, result);
  if (result.video || result.stage || result.nodes || result.retained) failures.push(label);
}
(async () => {
  const browser = await chromium.launch({
    executablePath:process.env.EDGE_PATH || '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    args:['--mute-audio','--disable-background-networking','--autoplay-policy=no-user-gesture-required',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  });
  try {
    const host = await client(browser,false), guest = await client(browser,true);
    await join(host);
    const code = await host.evaluate(()=>RoomMedia.code);
    await join(guest,code);
    async function play(media) {
      assert(await host.evaluate(m => RoomMedia.set('video',m), media));
      await Promise.all([host,guest].map(p=>p.waitForFunction(m =>
        RoomMedia.state.video?.type===m.type && biliStage.classList.contains('on') &&
        (m.type==='live' ? biliScreen.querySelector('iframe') : biliScreen.querySelector('video')?.currentTime>0), media)));
    }
    async function stop() {
      if (!await host.isVisible('#vidPanel')) await host.click('#vidBtn');
      await host.click('#biliClose');
      await host.waitForFunction(()=>!RoomMedia.state.video);
    }
    await play(live);
    await stop();
    await guest.waitForFunction(()=>!RoomMedia.state.video);
    await stopped(guest,'Normal live stop');
    await guest.evaluate(()=>gameSocket.onmessage({data:oldVideo}));
    await stopped(guest,'Late snapshot after stop');

    await play(vod);
    await stop();
    await guest.waitForFunction(()=>!RoomMedia.state.video);
    await stopped(guest,'Normal native stop');

    await play(vod);
    await host.waitForFunction(()=>!roomVideoSeek.disabled);
    await host.evaluate(()=>{
      window.snapshotDelay=300;
      sentVideo.length=0;
      roomVideoSeek.value='24';
      roomVideoSeek.dispatchEvent(new Event('input'));
      roomVideoSeek.dispatchEvent(new Event('change'));
      biliClose.click();
    });
    await wait(700);
    const sent = await host.evaluate(()=>{ window.snapshotDelay=0; return sentVideo; });
    console.log('Host commands after dragging and closing',sent);
    if (sent.length!==1 || sent[0]!==null) failures.push('Late seek after stop');
    await stopped(guest,'Stop while seek queued');
    if (await host.evaluate(()=>!!RoomMedia.state.video)) await stop();

    assert(await host.evaluate(m=>RoomMedia.set('video',m),{...vod,bv:'BV0000000001'}));
    await guest.waitForFunction(()=>RoomMedia.state.video?.bv==='BV0000000001');
    await stop();
    await wait(650);
    await stopped(guest,'Late native source after stop');

    await play(live);
    await guest.evaluate(()=>{ window.skipStop=true; });
    await stop();
    await guest.waitForFunction(()=>!window.skipStop);
    await guest.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await wait(700);
    await stopped(guest,'Missed stop recovered on foreground heartbeat');

    await play(vod);
    await guest.evaluate(()=>{ window.skipStop=true; });
    await stop();
    await guest.waitForFunction(()=>!window.skipStop && !RoomMedia.state.video, null, {timeout:7000});
    await stopped(guest,'Missed native stop recovered without user action');

    await play(live);
    await guest.evaluate(()=>gameSocket.close());
    await guest.waitForFunction(()=>!RoomMedia.state.ready);
    await stop();
    await stopped(guest,'Stop during reconnect');
    await guest.waitForFunction(()=>RoomMedia.state.ready);
    await stopped(guest,'Reconnect to stopped room');

    await play(vod);
    await guest.evaluate(()=>gameSocket.close());
    await guest.waitForFunction(()=>!RoomMedia.state.ready);
    await stopped(guest,'Native media released on disconnect');
    await guest.waitForFunction(()=>RoomMedia.state.ready && biliScreen.querySelector('video')?.currentTime>0);
    await stop();
    await guest.waitForFunction(()=>!RoomMedia.state.video);
    await stopped(guest,'Stop after resuming unchanged video');

    // The room directory can still have a prepared source at the instant
    // the user clicks Join, even though the host just stopped playback.
    await guest.evaluate(()=>roomLeave.click());
    const late = await client(browser,true);
    assert(await host.evaluate(m=>RoomMedia.set('video',m),vod));
    await host.waitForFunction(()=>RoomMedia.state.video?.type==='vod');
    await late.evaluate(c=>RoomNativeVideo.prepare(c),code);
    await stop();
    await join(late,code);
    assert(await late.evaluate(()=>testVideos.some(v=>v.hasAttribute('data-room-native-video'))));
    await stopped(late,'Discard preloaded video on empty first snapshot');
    await late.evaluate(()=>roomLeave.click());
    await host.evaluate(()=>roomLeave.click());
    assert.deepEqual(failures,[]);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
