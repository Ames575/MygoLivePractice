// Local browser checks. Use --concert with both private performance packs installed.
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = new URL(process.env.SIM_URL || 'http://127.0.0.1:18789/');
assert.match(url.href, /^http:\/\/127\.0\.0\.1:\d+\/$/);
const errors = [];
const app = process.argv.includes('--chrome') ? 'Google Chrome' : 'Microsoft Edge';

async function visit(page, suffix = '') {
  await page.goto(new URL(suffix, url).href, {waitUntil: 'domcontentloaded'});
  if (await page.isVisible('#snCloseX')) await page.click('#snCloseX');
  await page.waitForSelector('#actionConfigBtn');
}
async function open(browser, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? {width: 390, height: 844} : {width: 1360, height: 780},
    isMobile: mobile, hasTouch: mobile, locale: 'zh-CN', serviceWorkers: 'block'
  });
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(12000);
  await page.route('**/*', r => new URL(r.request().url()).origin === url.origin ? r.continue() : r.abort());
  await page.addInitScript(() => {
    for (const key of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen']) localStorage.setItem(key, '1');
    window.WebSocket = new Proxy(window.WebSocket, {construct(WS, args) {
      const target = new URL(args[0], location.href);
      if (target.protocol !== 'ws:' || target.host !== location.host) throw Error('Local sockets only');
      return new WS(...args);
    }});
  });
  return page;
}
async function check(page, lang) {
  const ja = lang === 'ja';
  assert.equal(await page.locator('html').getAttribute('lang'), lang);
  assert.equal(await page.title(), ja ? 'ライブシミュレーター' : 'Live模拟器');
  assert.equal(await page.locator('#langBtn').count(), 1);
  assert.equal(await page.textContent('#topR > #langBtn'), ja ? '中文' : '日本語');
  assert.equal(await page.textContent('#setBtn'), ja ? '設定' : '设置');
  assert.equal(await page.textContent('#vidBtn'), ja ? '📺 背景動画' : '📺 背景视频');
  assert.equal(await page.textContent('#actionConfigBtn'), ja ? '操作設定' : '配置');
  assert.equal(await page.textContent('#layoutTitle'), ja ? '操作設定' : '动作配置');
  assert.equal(await page.locator('#layoutSearch').getAttribute('placeholder'), ja ? '動作を検索' : '搜索动作');
  assert.equal(await page.textContent('.tab[data-tab=help]'), ja ? '📖 ヘルプ' : '📖 帮助');
  assert.deepEqual(await page.evaluate(() => mygoActionControls.items().filter(x => !x.zh || !x.ja).map(x => x.id)), []);
  const covered = await page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const button = document.querySelector('#langBtn');
    const rect = button.getBoundingClientRect();
    const bad = [...document.querySelectorAll('#bar button, #topR button')].filter(el => {
      if (el === button || !el.offsetWidth) return false;
      const b = el.getBoundingClientRect();
      return b.left < rect.right && b.right > rect.left && b.top < rect.bottom && b.bottom > rect.top;
    }).map(el => el.id);
    if (rect.left < 0 || rect.right > innerWidth || rect.top < 0 || rect.bottom > innerHeight) bad.push('outside');
    return bad;
  });
  assert.deepEqual(covered, []);
}

async function controls(browser) {
  const page = await open(browser, false);
  await visit(page);
  await check(page, 'zh');
  await page.click('#setBtn');
  await page.click('.tab[data-tab=mem]');
  const member = page.locator('#memList input[type=text]').first();
  await member.fill('设置');
  await page.evaluate(() => {
    window.before = {input: document.querySelector('#memList input[type=text]'), canvas: document.querySelector('#view canvas')};
  });
  for (const lang of ['ja', 'zh', 'ja']) {
    await page.click('#langBtn');
    await check(page, lang);
    assert.equal(await member.inputValue(), '设置');
    assert(await page.evaluate(() => before.input === document.querySelector('#memList input[type=text]') &&
      before.canvas && before.canvas === document.querySelector('#view canvas')));
    assert.equal(await page.evaluate(() => localStorage.getItem('masai.lang.v1')), lang);
  }
  await visit(page);
  await check(page, 'ja');
  await visit(page, '?lang=zh&view=side#keep');
  await check(page, 'zh');
  await page.click('#langBtn');
  const updated = new URL(page.url());
  assert.equal(updated.searchParams.get('lang'), 'ja');
  assert.equal(updated.searchParams.get('view'), 'side');
  assert.equal(updated.hash, '#keep');
  await visit(page, updated.href);
  await check(page, 'ja');
  await page.click('#actionConfigBtn');
  assert(await page.isVisible('#actionConfigDialog'));
  assert.match(await page.innerText('#layoutTabs'), /すべて|全て/);
  await page.close();
  console.log('Desktop toolbar, settings, editor, saved preference and deep link passed');
}

async function touch(browser) {
  const page = await open(browser, true);
  await visit(page, '?lang=ja');
  for (const width of [390, 320, 720, 768]) {
    await page.setViewportSize({width, height: 844});
    for (const lang of ['ja', 'zh']) {
      await check(page, lang);
      await page.tap('#langBtn');
    }
  }
  await page.close();
  console.log('Touch toolbar passed at 320, 390, 720 and 768 px');
}

async function concert(browser) {
  const page = await open(browser, false);
  await visit(page, '?lang=ja&song=tanebi&hd=1');
  await page.waitForFunction(() => window.mayo?.active && mayo.camera && mayo.tanebi && mayo.performing, null, {timeout: 65000});
  await page.click('#bgmBtn');
  assert.equal(await page.textContent('#bgmSelectedLabel'), '焚音打');
  await page.click('#bgmGo');
  await page.waitForFunction(() => !bgmAudio.paused && mayo.time > 0.1 && !practiceMusic.idle, null, {timeout: 60000});
  await page.selectOption('#viewSelect', 'anon');
  // The selector updates immediately. The renderer installs the eye camera on its next frame.
  await page.waitForFunction(() => mayo.view === 'anon' && mayo.camera !== mayo.tanebi.camera);
  await page.evaluate(() => {
    window.before = {audio: bgmAudio, src: bgmAudio.currentSrc, time: bgmAudio.currentTime, camera: mayo.camera};
  });
  for (const label of ['爱音主观', '愛音視点']) {
    await page.click('#langBtn');
    assert.equal(await page.textContent('#camName'), label);
    assert.equal(new URL(page.url()).searchParams.get('song'), 'tanebi');
    assert.deepEqual(await page.evaluate(() => ({
      audio: bgmAudio === before.audio && bgmAudio.currentSrc === before.src,
      playing: !bgmAudio.paused && bgmAudio.currentTime >= before.time,
      view: mayo.view, camera: mayo.camera === before.camera, song: practiceMusic.performance
    })), {audio: true, playing: true, view: 'anon', camera: true, song: 'tanebi'});
  }
  await page.waitForFunction(() => mayo.time > before.time + 0.3);
  await page.close();
  console.log('Playing 焚音打, audio clock and member camera passed');
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || '/Applications/' + app + '.app/Contents/MacOS/' + app,
    args: ['--mute-audio', '--disable-background-networking', '--disable-component-update',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  try {
    await controls(browser);
    await touch(browser);
    if (process.argv.includes('--concert')) await concert(browser);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
