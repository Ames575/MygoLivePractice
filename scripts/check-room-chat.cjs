'use strict';
// Two isolated clients, with one simulated relay failure on the guest.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = new URL(process.argv[2] || process.env.SIM_URL || 'http://127.0.0.1:18779/');
assert(/^http:\/\/127\.0\.0\.1:\d+\/$/.test(url.href));
const errors = [];

async function join(browser, code) {
  const p = await browser.newPage({locale: 'zh-CN', viewport: {width: 1360, height: 780}, serviceWorkers: 'block'});
  p.on('pageerror', error => errors.push(error.message));
  p.setDefaultTimeout(12000);
  await p.route('**/*', r => new URL(r.request().url()).origin === url.origin ? r.continue() : r.abort());
  await p.addInitScript(legacy => {
    for (const k of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen']) localStorage.setItem(k, '1');
    window.sent = [];
    window.timings = [];
    window.addEventListener('roomconnectiontiming', e => timings.push(e.detail));
    window.WebSocket = new Proxy(window.WebSocket, {construct(WS, args) {
      const u = new URL(args[0]);
      if (u.protocol !== 'ws:' || u.host !== location.host || u.pathname !== '/realtime') throw Error('Local only');
      const ws = new WS(...args);
      const send = ws.send.bind(ws);
      ws.send = data => {
        const packet = typeof data === 'string' ? JSON.parse(data) : {};
        if (packet.event === 'phx_join') {
          window.game = ws;
          if (legacy) {
            packet.payload.capabilities = packet.payload.capabilities.filter(c => c !== 'chat_ack');
            data = JSON.stringify(packet);
          }
        }
        if (packet.payload?.payload?.k === 'msg') {
          if (window.fail === 'throw') throw Error('Simulated socket error');
          if (window.fail) {
            const error = {topic: packet.topic, event: 'phx_reply', ref: packet.ref,
              payload: {status: 'error', response: {reason: window.fail}}};
            window.rejectChat = () => ws.dispatchEvent(new MessageEvent('message', {data: JSON.stringify(error)}));
            return;
          }
          sent.push(packet.payload.payload.m);
        }
        send(data);
      };
      return ws;
    }});
  }, !code);
  await p.goto(url.href, {waitUntil: 'domcontentloaded'});
  await p.waitForFunction(() => window.__mygoBackend && window.RoomMedia);
  if (await p.isVisible('#snCloseX')) await p.click('#snCloseX');
  await p.click('#roomBtn');
  await p.fill('#meName', code ? '本地乙' : '本地甲');
  if (code) await p.fill('#roomCodeIn', code);
  await p.click(code ? '#roomJoinCodeBtn' : '#roomMake');
  await p.waitForFunction(() => RoomMedia.state.ready && timings.some(t => t.result === 'ready'));
  if (await p.isVisible('#roomPanel')) await p.click('#roomBtn');
  return p;
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.EDGE_PATH || '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    args: ['--disable-component-update','--disable-background-networking','--enable-gpu','--mute-audio',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  try {
    const host = await join(browser);
    const peer = await join(browser, await host.evaluate(() => RoomMedia.code));
    const lines = p => p.locator('#chatLog .cx').allTextContents();
    const draft = () => peer.inputValue('#chatIn');
    const entry = await peer.evaluate(() => {
      chatIn.value = 'control';
      chatSend.click();
      chatIn.value = 'rate limited';
      chatSend.click();
      return {sent, draft: chatIn.value, echoed: document.querySelectorAll('#chatLog .cx').length};
    });
    assert.deepEqual(entry, {sent: ['control'], draft: 'rate limited', echoed: 0});
    for (const p of [host,peer]) await p.waitForFunction(() => document.querySelector('#chatLog .cx')?.textContent === 'control');
    await peer.waitForTimeout(550);
    await peer.evaluate(() => { window.fail = 'throw'; chatSend.click(); });
    assert.equal(await draft(), 'rate limited');
    await peer.evaluate(() => {
      window.fail = 'chat_storage_unavailable';
      chatIn.value = 'write failed';
      chatSend.click();
      chatIn.value = 'newer draft';
      rejectChat();
    });
    assert.equal(await draft(), 'newer draft');
    await peer.waitForTimeout(550);
    await peer.evaluate(() => { window.fail = 'chat_muted'; chatSend.click(); rejectChat(); });
    assert.equal(await draft(), 'newer draft');
    await peer.waitForTimeout(550);
    await peer.evaluate(() => {
      // Interrupt an in-flight message without any acceptance or rejection.
      window.fail = 'chat_storage_unavailable';
      chatIn.value = 'interrupted';
      chatSend.click();
      window.fail = '';
      game.close();
    });
    await peer.waitForFunction(() => !RoomMedia.state.ready && window.__inRoom());
    assert.equal(await draft(), 'interrupted');
    await peer.fill('#chatIn', 'retry once');
    await peer.press('#chatIn', 'Enter');
    assert.equal(await draft(), 'retry once');
    assert.deepEqual(await lines(peer), ['control']);
    await peer.waitForFunction(() => RoomMedia.state.ready && timings.filter(t => t.result === 'ready').length === 2);
    // A reply on the closed socket must not modify the new draft.
    await peer.evaluate(() => rejectChat());
    assert.equal(await draft(), 'retry once');
    await peer.click('#chatSend');
    for (const p of [host,peer]) {
      await p.waitForFunction(() => document.querySelectorAll('#chatLog .cx').length > 1);
      assert.deepEqual(await lines(p), ['control', 'retry once']);
    }
    assert.equal(await draft(), '');
    assert.deepEqual(await peer.evaluate(() => sent), ['control', 'retry once']);
    // A peer without success replies still sees its own message exactly once.
    await host.fill('#chatIn', 'legacy');
    await host.press('#chatIn', 'Enter');
    for (const p of [host,peer]) {
      await p.waitForFunction(() => document.querySelectorAll('#chatLog .cx').length === 3);
      assert.deepEqual(await lines(p), ['control', 'retry once', 'legacy']);
    }
    assert.deepEqual(errors, []);
    console.log('Chat drafts, acknowledgements, rejection and reconnect passed', await peer.evaluate(() => timings));
  } finally { await browser.close(); }
})().catch(err => { console.error(err, errors); process.exitCode = 1; });
