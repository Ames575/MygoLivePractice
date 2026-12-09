// Headless regression for the wotagei menu: click queues, double click cuts in.
// Usage: node scripts/check-double-tap.mjs [pageUrl]
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME_PATH || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].find(existsSync) || 'google-chrome';
const PAGE = process.argv[2] || 'http://127.0.0.1:8765/';
const PORT = 9333;
const profile = mkdtempSync(join(tmpdir(), 'cdp-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitJson(url, tries = 60, init = undefined) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, init);
      if (r.ok) return await r.json();
    } catch {}
    await sleep(300);
  }
  throw new Error('devtools not ready');
}

let ws;
try {
  await waitJson(`http://127.0.0.1:${PORT}/json/version`);
  const target = await waitJson(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(PAGE)}`, 60, { method: 'PUT' });

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0;
  const pending = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  };
  function send(method, params = {}) {
    const id = ++seq;
    return new Promise((resolve) => { pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  }
  async function evaluate(expression) {
    const reply = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (reply.error) throw new Error(JSON.stringify(reply.error));
    if (reply.result.exceptionDetails) throw new Error(reply.result.exceptionDetails.text + ' ' + JSON.stringify(reply.result.exceptionDetails.exception?.description));
    return reply.result.result.value;
  }

  await send('Runtime.enable');
  for (let i = 0; i < 40; i++) {
    const ready = await evaluate(`!!window.mygoWotagei && !!document.querySelector('#wotageiToggle')`);
    if (ready) break;
    await sleep(250);
  }
  const state = () => evaluate(`(() => {
    const s = document.querySelector('#wotageiStatus');
    const b = document.querySelector('#wotageiBeats');
    const extras = document.querySelectorAll('#wotageiExtras [data-technique]').length;
    return {status: s.textContent, beats: b.value || b.textContent, extras, techniques: document.querySelectorAll('#wotageiActions [data-technique]').length};
  })()`);

  await evaluate(`document.querySelector('#wotageiToggle').click()`);
  await sleep(300);
  console.log('menu open:', await state());

  await evaluate(`document.querySelector('[data-technique="raisnake"]').click()`);
  await sleep(400);
  console.log('click 雷蛇:', await state());

  await evaluate(`(() => { const b = document.querySelector('[data-technique="longmao"]'); b.click(); b.click(); })()`);
  await sleep(250);
  console.log('double click 龙茅:', await state());

  await evaluate(`document.querySelector('[data-technique="muramasa"]').click()`);
  await sleep(200);
  console.log('single click 村正 while playing:', await state());

  await evaluate(`(() => { const b = document.querySelector('[data-technique="romance"]'); b.click(); b.click(); })()`);
  await sleep(250);
  console.log('double click 罗曼斯 while queued:', await state());

  await evaluate(`document.querySelector('[data-technique="extra-村正式诸刃"]').click()`);
  await sleep(200);
  console.log('single click extra (queued):', await state());
  await evaluate(`(() => { const b = document.querySelector('[data-technique="extra-诸刃之剑"]'); b.click(); b.click(); })()`);
  await sleep(250);
  console.log('double click extra:', await state());

  const errors = await evaluate(`window.__errs || []`);
  console.log('page errors:', errors);
} finally {
  ws?.close();
  chrome.kill();
  rmSync(profile, { recursive: true, force: true });
}
process.exit(0);
