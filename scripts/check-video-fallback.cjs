'use strict';
// Run against a loopback simulator with the Mayoiuta assets installed.
// No provider or screen-capture request leaves the test browser.
const assert = require('node:assert/strict');
const {chromium, devices} = require('playwright');
const base = new URL(process.argv[2] || process.env.SIM_URL || 'http://127.0.0.1:18771/');
assert.equal(base.hostname, '127.0.0.1');
const errors=[];

async function flat(page, label) {
  const metrics=await page.evaluate(async()=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const stage=document.getElementById('biliStage'), screen=document.getElementById('biliScreen');
    const box=stage.getBoundingClientRect(), frame=screen.getBoundingClientRect();
    const view=document.getElementById('view');
    const expected=Math.min(box.width/960,box.height/540);
    return {
      upright:new DOMMatrix(getComputedStyle(screen).transform).m22>0,
      visible:getComputedStyle(stage).visibility==='visible' && getComputedStyle(view).visibility==='hidden',
      errors:[frame.width-960*expected, frame.height-540*expected,
              frame.left+frame.right-box.left-box.right,frame.top+frame.bottom-box.top-box.bottom]
    };
  });
  assert(metrics.visible && metrics.upright && metrics.errors.every(x=>Math.abs(x)<1.1),label+JSON.stringify(metrics));
}

async function check(browser, scenario) {
  const phone=scenario==='failure';
  const page=await browser.newPage({...(phone?devices['iPhone 13']:{}),deviceScaleFactor:1,
    viewport:phone?{width:844,height:390}:{width:1280,height:720},locale:'zh-CN'});
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  let resume, frames=0, failures=0, dependency=0;
  const hold=new Promise(resolve=>{resume=resolve});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if (url.origin!==base.origin) {
      if (route.request().resourceType()!=='document') return route.abort();
      frames++;
      return route.fulfill({contentType:'text/html',body:'<body style="margin:0;background:linear-gradient(#15a,#fc7)">TOP</body>'});
    }
    if (url.pathname.startsWith('/bilibili/')) {
      // Drive the native video element's playback clock with the local soundtrack.
      return route.fulfill({json:{src:new URL('/music/迷星叫.mp3',base).href,duration:103}});
    }
    if (scenario==='failure' && url.pathname==='/assets/mayoiuta-contact.js' && ++dependency===1){
      return route.fulfill({status:404,body:'Missing contact helper'});
    }
    if (url.pathname==='/assets/mayoiuta.js') {
      if (scenario==='failure') {
        if (++failures<=2)return route.fulfill({status:404,body:'Not found'});
        return route.continue();
      }
      await hold;
    }
    return route.continue();
  });
  await page.addInitScript(()=>{
    if(window!==window.top)return;
    for(const key of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen'])localStorage.setItem(key,'1');
    navigator.mediaDevices.getDisplayMedia=async()=>{
      const frame=document.createElement('canvas');
      frame.width=640; frame.height=480;
      const stream=frame.captureStream();
      frame.getContext('2d').fillRect(0,0,320,240);
      return stream;
    };
  });
  try {
    await page.goto(base.href,{waitUntil:'commit'});
    await page.waitForFunction(()=>window.RoomMedia && window.__syncBili);
    if (await page.isVisible('#snCloseX')) await page.click('#snCloseX');
    const context=await page.evaluateHandle(()=>{
      const canvas=document.querySelector('#view canvas');
      const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
      return gl.getExtension('WEBGL_lose_context');
    });
    if (phone) {
      // WEBGL_lose_context delivers its event asynchronously. Do not race
      // the next draw when testing the layout after the loss.
      await context.evaluate(ext=>new Promise(resolve=>{
        document.querySelector('#view canvas').addEventListener('webglcontextlost',()=>resolve(),{once:true});
        ext.loseContext();
      }));
    }
    if (scenario==='native') {
      await page.click('#roomBtn');
      await page.fill('#meName','视频测试');
      await page.click('#roomMake');
      await page.waitForFunction(()=>RoomMedia.state.ready);
      if(!await page.isVisible('#chatIn'))await page.click('#chatBtn');
    }
    await page.evaluate(()=>{
      document.getElementById('biliIn').value='BV1xx411c7mD';
      document.getElementById('biliLoad').click();
    });
    const node=page.locator('#biliScreen '+(scenario==='native'?'video[data-room-native-video]':'iframe'));
    await node.waitFor();
    if (scenario==='native') {
      await page.waitForFunction(()=>document.querySelector('#biliScreen video')?.currentTime>.1);
      assert(await page.evaluate(()=>document.getElementById('biliStage').clientWidth<innerWidth));
      // Leave the panel closed and inject local drift without another room event.
      await node.evaluate(video=>{ video.currentTime+=1.5; });
      await page.waitForFunction(()=>{
        const video=document.querySelector('#biliScreen video'), media=RoomMedia.state.video;
        const target=media.sec+(RoomClock.now()-media.at)/1000;
        return !video.paused&&!video.seeking&&Math.abs(video.currentTime-target)<.25;
      });
    }
    if(phone) {
      await flat(page,scenario);
      await page.locator('#stageRetry').waitFor();
      const samePlayer=await node.elementHandle();
      await page.locator('#stageRetry').click();
      await page.waitForSelector('#stageRetry:enabled');
      assert.equal(failures,2);
      assert(await samePlayer.evaluate(el=>el===document.querySelector('#biliScreen iframe')));
      await page.setViewportSize({width:390,height:844});
      await flat(page,'portrait');
      await page.evaluate(()=>{
        document.documentElement.classList.add('chat-open');
        document.getElementById('capBtn').click();
      });
      await page.locator('#biliScreen video').waitFor();
      await flat(page,'capture with chat');
      await page.setViewportSize({width:844,height:390});
      await flat(page,'landscape with chat');
      await page.evaluate(()=>document.getElementById('biliClose').click());
      await page.locator('#biliStage').waitFor({state:'hidden'});
      assert(await page.isVisible('#stageRetry'));
      await page.click('#stageRetry');
      await page.waitForSelector('#stageRetry',{state:'hidden'});
      assert.equal(failures,3);
      assert.equal(dependency,2,'Recovered dependencies should not be reinstalled');
      assert(await page.evaluate(()=>typeof window.requestConcertStage==='function'));
    } else {
      await page.waitForSelector('#biliStage.projected');
      const player=await node.elementHandle();
      const start=await player.evaluate(el=>el.currentTime||0);
      resume();
      await page.waitForSelector('#hdModelBtn:not([hidden])');
      await page.click('#hdModelBtn');
      await page.waitForFunction(()=>window.mayo?.camera&&document.querySelector('#biliStage.projected'),null,{timeout:45000});
      assert(await player.evaluate(el=>el===document.querySelector('#biliScreen > :first-child')));
      if(scenario==='native')assert(await player.evaluate((el,t)=>!el.paused&&el.currentTime>t,start));
      else {
        await context.evaluate(ext=>ext.loseContext());
        await page.waitForSelector('#biliStage.on:not(.projected)');
        await flat(page,'lost WebGL context');
        await context.evaluate(ext=>ext.restoreContext());
        await page.waitForSelector('#biliStage.projected');
        assert.equal(frames,1);
      }
      assert(await page.evaluate(()=>{
        const camera=new DOMMatrix(getComputedStyle(document.getElementById('biliCam')).transform);
        const screen=new DOMMatrix(getComputedStyle(document.getElementById('biliScreen')).transform);
        return camera.m22<0&&screen.m22<0&&getComputedStyle(document.getElementById('view')).visibility==='visible';
      }));
    }
    console.log('Video fallback passed',scenario);
  } finally {
    resume();
    await page.close();
  }
}

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.EDGE_PATH||'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    args:['--mute-audio','--enable-gpu','--disable-background-networking','--disable-component-update',
      '--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  try {
    for(const scenario of ['failure','iframe','native'])await check(browser,scenario);
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
