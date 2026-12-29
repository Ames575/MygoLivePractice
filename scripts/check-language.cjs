// Local browser checks. Use --concert with the FIRE BIRD stage installed.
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
  await page.addInitScript(() => {
    if (!localStorage.getItem('masai.panel.tab')) localStorage.setItem('masai.panel.tab','mem');
  });
  await visit(page, '?song=tanebi');
  assert.equal(await page.locator('#bgmOptions .bgmOption').filter({hasText:'焚音打'}).count(), 0);
  assert.notEqual(await page.textContent('#bgmSelectedLabel'), '焚音打');
  await check(page, 'zh');
  await page.click('#setBtn');
  assert.equal(await page.locator('#panel [data-tab=mem], #memList').count(), 0);
  assert(await page.isVisible('#panel .tabp[data-tab=cam]'));
  assert.equal(await page.locator('#panel [data-tab=cam] :is(input,select), #viewControl select').count(), 0);
  for (const id of ['camCut', 'autoN', 'fppStab']) {
    assert.equal(await page.locator(`#${id} button[data-value][aria-pressed="true"]`).count(), 1);
  }
  for (const id of ['realPlayersOnly', 'autoCam', 'gyro']) {
    assert.match(await page.getAttribute(`button#${id}[role="switch"]`, 'aria-checked'), /^(true|false)$/);
  }
  await page.click('label[for=autoCam]');
  await page.click('#autoN [data-value="32"]');
  await page.click('#camCut [data-value="1"]');
  await page.click('#fppStab [data-value="high"]');
  await visit(page);
  assert.equal(await page.getAttribute('#autoCam', 'aria-checked'), 'true');
  for (const [id, value] of Object.entries({autoN:'32',camCut:'1',fppStab:'high'})) {
    assert.equal(await page.getAttribute(`#${id} [aria-pressed=true]`, 'data-value'), value);
  }
  await page.click('#setBtn');
  await page.click('#autoCam');
  await page.click('#setBtn');
  await page.focus('#camPick');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  assert.equal(new URL(page.url()).searchParams.get('view'), 'free');
  await page.keyboard.press('c');
  assert.equal(await page.evaluate(() => practiceViews.key), 'tpp');
  await page.click('#camPick');
  await page.keyboard.press('Escape');
  assert.equal(await page.getAttribute('#camPick', 'aria-expanded'), 'false');
  await page.click('#roomBtn');
  const nickname = page.locator('#meName');
  await nickname.fill('设置');
  await page.evaluate(() => {
    window.before = {input: document.querySelector('#meName'), canvas: document.querySelector('#view canvas')};
  });
  for (const lang of ['ja', 'zh', 'ja']) {
    await page.click('#langBtn');
    await check(page, lang);
    assert.equal(await nickname.inputValue(), '设置');
    assert(await page.evaluate(() => before.input === document.querySelector('#meName') &&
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
      await page.tap('#camPick');
      const menu = await page.locator('#viewSelect').boundingBox();
      assert(menu && menu.x >= 0 && menu.x + menu.width <= width);
      await page.tap('#viewSelect [data-view=side]');
      assert(await page.isHidden('#viewSelect'));
      await page.tap('#langBtn');
    }
  }
  await page.close();
  console.log('Touch toolbar passed at 320, 390, 720 and 768 px');
}

async function concert(browser) {
  const page = await open(browser, false);
  await visit(page, '?lang=ja&song=firebird&hd=1');
  await page.waitForFunction(() => window.mayo?.active && mayo.camera && mayo.show === 'firebird' && mayo.performing, null, {timeout: 65000});
  await page.click('#bgmBtn');
  assert.equal(await page.textContent('#bgmSelectedLabel'), 'FIRE BIRD');
  assert.equal(await page.locator('#bgmOptions .bgmOption').filter({hasText: '焚音打'}).count(), 0);
  await page.click('#bgmGo');
  await page.waitForFunction(() => !bgmAudio.paused && mayo.time > 0.1 && !practiceMusic.idle, null, {timeout: 60000});
  await page.click('#camPick');
  await page.click('#viewSelect button[data-view="sayo"]');
  // The stage copies both director and member views into the same camera.
  await page.waitForFunction(() => {
    if (mayo.views.memberId !== 'Sayo') return false;
    const bones = mayo.activeCast.Sayo.byName;
    const eye = bones.LEye_0_1.getWorldPosition(new THREE.Vector3());
    eye.lerp(bones.REye_0_1.getWorldPosition(new THREE.Vector3()), .5);
    return eye.distanceTo(mayo.camera.position) < .04;
  });
  await page.evaluate(() => {
    window.before = {audio: bgmAudio, src: bgmAudio.currentSrc, time: bgmAudio.currentTime, camera: mayo.camera};
  });
  for (const label of ['纱夜主观', '紗夜視点']) {
    await page.click('#langBtn');
    assert.equal(await page.textContent('#camName'), label);
    assert.equal(await page.locator('#viewSelect button[aria-checked="true"]').getAttribute('data-view'), 'sayo');
    assert.equal(new URL(page.url()).searchParams.get('song'), 'firebird');
    assert.deepEqual(await page.evaluate(() => ({
      audio: bgmAudio === before.audio && bgmAudio.currentSrc === before.src,
      playing: !bgmAudio.paused && bgmAudio.currentTime >= before.time,
      view: mayo.view, camera: mayo.camera === before.camera, song: practiceMusic.performance
    })), {audio: true, playing: true, view: 'sayo', camera: true, song: 'firebird'});
  }
  await page.waitForFunction(() => mayo.time > before.time + 0.3);
  await page.close();
  console.log('Playing FIRE BIRD, audio clock and member camera passed');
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
