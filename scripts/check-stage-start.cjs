// Compare the first Mayoiuta show draw with and without a slow FIRE BIRD
// preload. Run locally with both show packages installed via SIM_URL.
'use strict';
const assert = require('node:assert/strict');
const { setTimeout: sleep } = require('node:timers/promises');
const { chromium, devices } = require('playwright');
const target = new URL(process.env.SIM_URL || 'http://127.0.0.1:18787/');
assert.match(target.href, /^http:\/\/127\.0\.0\.1:\d+\/$/);
const optional = /^\/shows\/firebird\/[^/]+\/data\/camera\.bin$/;
const pause = 5000;
const pairs = 10;

async function visit(browser, scenario, check) {
  const page = await browser.newPage({...devices['iPhone 13'], locale:'zh-CN', serviceWorkers:'block'});
  const errors = [], stats = {parts:0, attempts:0, navigations:0, failing:scenario==='failure'};
  page.on('pageerror', error => errors.push(error.message));
  page.on('framenavigated', frame => {if (frame===page.mainFrame()) stats.navigations++});
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin!==target.origin) return route.abort();
    if (optional.test(url.pathname)) {
      stats.attempts++;
      if (stats.failing) return route.fulfill({status:503, headers:{'Retry-After':'1'},body:'Unavailable'});
      if (scenario==='delayed') await sleep(pause);
    } else if (url.pathname.startsWith('/assets/concert/') || url.pathname==='/assets/mayoiuta.local.js') {
      stats.parts++;
    }
    return route.continue();
  });
  await page.addInitScript(()=>{
    for (const key of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen']) localStorage.setItem(key,'1');
  });
  try {
    await page.goto(target.href,{waitUntil:'domcontentloaded'});
    if (await page.isVisible('#snCloseX')) await page.click('#snCloseX');
    await page.waitForFunction(()=>window.requestConcertStage && !document.querySelector('#view').hasAttribute('aria-busy'));
    assert(await page.evaluate(()=>['mayoiuta','firebird'].every(id=>BGM_LIST.some(t=>t.performance===id&&t.show))
      && practiceMusic.performance==='mayoiuta'));
    assert.equal(stats.parts+stats.attempts,0,'default entry downloaded concert assets');
    const result = await check(page,stats);
    assert.equal(stats.navigations,1);
    assert.deepEqual(errors,[]);
    return result;
  } finally { await page.close(); }
}

function timeStage(browser,scenario){
  return visit(browser,scenario,async (page,stats)=>{
    // loadShow needs the renderer from the first base frame. Request the
    // second show then, while the Mayoiuta stage is still being assembled.
    await page.evaluate(()=>{
      performance.setResourceTimingBufferSize(3000);
      document.getElementById('hdModelBtn').addEventListener('click',()=>{
        const start=performance.now();
        window.startCheck={start};
        requestAnimationFrame(function drawn(){
          if (!window.mayo?.active || !mayo.camera || Object.keys(mayo.cast).length!==5)
            return requestAnimationFrame(drawn);
          if (!startCheck.preloaded) {
            startCheck.preloaded=true;
            mayo.loadShow('firebird');
          }
          if (mayo.show!=='mayoiuta') return requestAnimationFrame(drawn);
          startCheck.draw=performance.now()-start;
        });
      },{once:true});
    });
    await page.click('#hdModelBtn');
    const camera = await page.evaluate(()=>new URL(BGM_LIST.find(t=>t.performance==='firebird').show.base
      +'data/camera.bin',location.href).href);
    await page.waitForFunction(url=>window.startCheck?.draw && performance.getEntriesByName(url).length,camera,{timeout:65000});
    const result = await page.evaluate(url=>{
      const [response]=performance.getEntriesByName(url);
      return {draw:Math.round(startCheck.draw),response:Math.round(response.responseEnd-startCheck.start),
              delay:Math.round(response.responseEnd-response.startTime),inactive:mayo.show==='mayoiuta'};
    },camera);
    assert.equal(stats.attempts,1);
    assert(stats.parts>0 && result.inactive);
    if (scenario==='delayed') {
      assert(result.delay>=pause-5);
      assert(result.draw<result.response,'Mayoiuta waited for the optional camera data');
    }
    return result;
  });
}

function retrySong(browser){
  return visit(browser,'failure',async(page,stats)=>{
    await page.click('#hdModelBtn');
    await page.waitForFunction(()=>window.mayo?.active && mayo.camera && mayo.show==='mayoiuta',null,{timeout:65000});
    await page.click('#bgmBtn');
    await page.click('#bgmGo');
    await page.waitForFunction(()=>!bgmAudio.paused && bgmAudio.currentTime>.25 && mayo.performing);
    const before=await page.evaluate(()=>{
      window.originalStage=mayo;
      window.originalAudio=bgmAudio;
      window.interruptions=0;
      bgmAudio.addEventListener('pause',()=>interruptions++);
      return bgmAudio.currentTime;
    });
    const unavailable=page.waitForResponse(r=>optional.test(new URL(r.url()).pathname));
    await page.evaluate(()=>mayo.loadShow('firebird'));
    assert.equal((await unavailable).status(),503);
    await page.waitForTimeout(1300);
    assert.equal(stats.attempts,1,'unexpected background retry');
    const after=await page.evaluate(()=>{
      if (interruptions || bgmAudio.paused || practiceMusic.performance!=='mayoiuta' || !mayo.performing ||
          !mayo.enabled || mayo.show!=='mayoiuta' || Math.abs(mayo.time-bgmAudio.currentTime)>.3)
        throw new Error('Optional failure interrupted the first song');
      return bgmAudio.currentTime;
    });
    assert(after>before+1);
    // Finish the control playback deliberately. Retry from the same HD
    // button once the failed song is selected, without reloading the model.
    const loaded=stats.parts;
    if (!await page.isVisible('#bgmPanel')) await page.click('#bgmBtn');
    await page.click('#bgmStop');
    await page.click('#bgmSel');
    await page.locator('#bgmOptions .bgmOption').filter({hasText:'FIRE BIRD'}).click();
    await page.waitForSelector('#hdModelBtn.err');
    stats.failing=false;
    await page.click('#hdModelBtn');
    await page.waitForFunction(()=>mayo.show==='firebird' && !hdModelBtn.classList.contains('err'),null,{timeout:65000});
    assert.equal(stats.attempts,2);
    assert.equal(stats.parts,loaded);
    assert(await page.evaluate(()=>mayo===originalStage && bgmAudio===originalAudio && mayo.active));
    console.log('PASS optional camera failure and one manual retry',
      {mainSongSeconds:[before,after],navigations:stats.navigations});
  });
}

function summary(samples){
  const sorted=[...samples].sort((a,b)=>a-b), n=sorted.length;
  return {median:(sorted[n/2-1]+sorted[n/2])/2,p95:sorted[Math.ceil(.95*n)-1]};
}

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.EDGE_PATH||'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    args:['--enable-gpu','--mute-audio','--disable-background-networking','--disable-component-update',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  try {
    console.log('iPhone 13 emulation on Edge',browser.version(),target.href);
    await retrySong(browser);
    const normal=[], delayed=[];
    for(let i=0;i<pairs;i++){
      const data={};
      for(const scenario of (i%2 ? ['delayed','normal'] : ['normal','delayed'])){
        data[scenario]=await timeStage(browser,scenario);
      }
      console.log('Pair',i+1,JSON.stringify(data));
      normal.push(data.normal.draw);
      delayed.push(data.delayed.draw);
    }
    const control=summary(normal), slow=summary(delayed);
    console.log('HD first draw (ms)',JSON.stringify({pairs,control,slow,medianDelta:slow.median-control.median}));
    assert(slow.median-control.median<=200,'Delayed script increased median by >200 ms');
    console.log('PASS');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
