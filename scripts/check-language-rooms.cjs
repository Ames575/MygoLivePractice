'use strict';
// Independent locales in the same disposable room. Uses real joins, messages
// and acknowledgements, without opening a microphone or a remote connection.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = new URL(process.env.SIM_URL || 'http://127.0.0.1:18789/');
assert.match(base.href, /^http:\/\/127\.0\.0\.1:\d+\/$/, 'Use an isolated loopback service');
const errors = [];
const notice = '固定房间\nルームのお知らせ 🎤';
const names = ['编辑', '设置']; // Deliberately match UI translation keys.

async function join(browser, lang, code) {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: {width: 1440, height: 850}, serviceWorkers: 'block' });
  const sockets = [];
  let documents = 0;
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('websocket', socket => sockets.push(socket));
  await page.route('**/*', route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== base.origin || /^\/(bilibili|douyu)\//.test(url.pathname)) return route.abort();
    if (req.isNavigationRequest() && req.frame() === page.mainFrame()) documents++;
    return route.continue();
  });
  await page.addInitScript(() => {
    for (const key of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen']) localStorage.setItem(key,'1');
    window.WebSocket = new Proxy(WebSocket, {construct(WS, args) {
      const url = new URL(args[0], location.href);
      if (url.protocol !== 'ws:' || url.host !== location.host || url.pathname !== '/realtime') throw Error('Local relay only');
      return new WS(...args);
    }});
  });
  await page.goto(new URL('?lang=' + lang, base).href, {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window.__mygoBackend && window.RoomMedia);
  if (await page.isVisible('#snCloseX')) await page.click('#snCloseX');
  assert.equal(await page.getAttribute('html', 'lang'), lang);
  await page.click('#roomBtn');
  await page.fill('#meName', names[code ? 1 : 0]);
  if (code) await page.fill('#roomCodeIn', code);
  await page.click(code ? '#roomJoinCodeBtn' : '#roomMake');
  await page.waitForFunction(() => RoomMedia.state.ready && window.__inRoom() && window.__myPid);
  const info = await page.evaluate(() => ({id:window.__myPid, code:RoomMedia.code}));
  assert.match(info.code, /^[a-z0-9]{4,12}$/);
  if (code) assert.equal(info.code, code);
  if (await page.isVisible('#roomPanel')) await page.click('#roomBtn');
  await page.waitForSelector('#chatIn');
  return {page, ...info, checkConnection() {
    assert.equal(documents, 1, 'Language change reloaded the page');
    assert.equal(sockets.length, 1, 'Language change created another connection');
    assert.equal(sockets[0].isClosed(), false, 'Relay disconnected');
  }};
}

async function switchTo(page, lang) {
  await page.click('#topR > #langBtn');
  await page.waitForFunction(value => document.documentElement.lang === value, lang);
  assert.equal(await page.evaluate(() => localStorage.getItem('masai.lang.v1')), lang);
  assert.equal(new URL(page.url()).searchParams.get('lang'), lang);
}

async function verify(client, owner, lang, messages) {
  const {page, code, id} = client;
  const ja = lang === 'ja', host = id === owner;
  const state = await page.evaluate(() => ({
    id:window.__myPid, code:RoomMedia.code, owner:RoomMedia.state.host_id,
    canControl:RoomMedia.state.canControl, ready:RoomMedia.state.ready, lang:document.documentElement.lang
  }));
  assert.deepEqual(state, {id, code, owner, canControl:host, ready:true, lang});
  assert.deepEqual(await page.locator('#roomList .nm').allTextContents(),
    names.map((name,index) => name + (host === (index === 0) ? (ja ? '（自分）' : '（自己）') : '')));
  assert.equal(await page.textContent('#roomList button'), ja ? '場所を交換' : '交换位置');
  assert.equal(await page.textContent('#chatTitle'), ja ? '💬 ルームチャット' : '💬 房间聊天');
  assert.equal(await page.textContent('[data-voice-control=people]'), ja ? 'メンバー' : '成员');
  assert.equal(await page.textContent('#roomNoticeText'), notice);
  assert.equal(await page.locator('#roomNoticeEditor').evaluate(el => el.hidden), !host);
  assert.equal(await page.locator('#roomNoticeText').evaluate(el => el.hidden), host);
  const sys = await page.locator('#chatLog .sys').allTextContents();
  assert(sys.includes((ja ? 'ルームに参加しました: #' : '已加入联机房间：#') + code), JSON.stringify(sys));
  assert(sys.includes((ja ? 'ルームのお知らせ' : '房间公告') + ' · ' + notice), JSON.stringify(sys));
  assert.deepEqual(await page.locator('#chatLog .cx').allTextContents(), messages.map(msg => msg.text));
  assert.deepEqual(await page.locator('#chatLog .cn').allTextContents(), messages.map(msg => msg.sender));
  assert.equal(await page.inputValue('#chatIn'), host ? '房间公告' : '固定房间');
  if (host) {
    assert.equal(await page.inputValue('#roomNoticeInput'), '保留草稿');
    assert.equal(await page.textContent('#roomNoticeSave'), ja ? '投稿' : '发布');
  }
  client.checkConnection();
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    args: ['--enable-gpu','--mute-audio','--disable-background-networking','--disable-component-update',
           '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  try {
    const host = await join(browser, 'zh');
    const guest = await join(browser, 'ja', host.code);
    const clients = [host, guest];
    const both = (fn, arg) => Promise.all(clients.map(c => c.page.waitForFunction(fn, arg)));
    await both(() => document.querySelectorAll('#roomList .nm').length === 2);
    assert.notEqual(host.id, guest.id);
    const p = host.page, q = guest.page;
    const messages = [{sender: names[0], text: '发布'}];
    await p.fill('#chatIn', '发布');
    await p.press('#chatIn', 'Enter');
    await both(() => document.querySelector('#chatLog .cx')?.textContent === '发布');
    await p.fill('#chatIn', '房间公告');
    await q.fill('#chatIn', '固定房间');
    await p.click('#roomBtn');
    await p.click('#roomNoticeEdit');
    await p.fill('#roomNoticeInput', notice);
    await p.click('#roomNoticeSave');
    await both(text => RoomMedia.state.announcement === text && document.getElementById('roomNoticeText').textContent === text, notice);
    await p.click('#roomNoticeEdit');
    await p.fill('#roomNoticeInput', '保留草稿');
    await p.click('#roomBtn');
    await verify(host, host.id, 'zh', messages);
    await verify(guest, host.id, 'ja', messages);
    await switchTo(p, 'ja');
    await verify(host, host.id, 'ja', messages);
    await verify(guest, host.id, 'ja', messages);
    await switchTo(q, 'zh');
    await verify(guest, host.id, 'zh', messages);
    // Two opposite-language sends after switching also prove both sockets are live.
    await p.getByRole('button', {name:'跳べー！', exact:true}).click();
    await both(() => document.querySelectorAll('#chatLog .cx').length === 2);
    await q.getByRole('button', {name:'跳起来！', exact:true}).click();
    await both(() => document.querySelectorAll('#chatLog .cx').length === 3);
    messages.push({sender: names[0], text: '跳べー！'}, {sender: names[1], text: '跳起来！'});
    await verify(host, host.id, 'ja', messages);
    await verify(guest, host.id, 'zh', messages);
    await switchTo(p, 'zh');
    await switchTo(q, 'ja');
    await verify(host, host.id, 'zh', messages);
    await verify(guest, host.id, 'ja', messages);
    assert.deepEqual(errors, []);
    console.log('PASS two locales, chat and announcement drafts, roles, roster and localized quick replies');
    console.log('PASS independent round trips with one document and one relay connection per client', browser.version());
  } finally { await browser.close(); }
})().catch(error => { console.error(error, errors); process.exitCode = 1; });
