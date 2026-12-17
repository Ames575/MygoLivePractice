'use strict';
// Run against the local simulator with the original concert installed.
// Exercise the actual WebGL uploads as well as the browser's HTTP cache.
const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright');
const base=new URL(process.argv[2] || process.env.SIM_URL || 'http://127.0.0.1:18771/');
assert.equal(base.hostname,'127.0.0.1');

async function check(browser, label, options, mobile, legacy=false) {
  const errors=[];
  const page=await browser.newPage({...options,locale:'zh-CN',serviceWorkers:'block'});
  page.on('pageerror', error=>errors.push(error.message));
  page.on('response', r=>{if(r.status()>=400)errors.push(new URL(r.url()).pathname+' '+r.status())});
  try {
    await page.addInitScript(legacy=>{
      if (legacy) window.DecompressionStream=undefined;
      for(const key of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen'])localStorage.setItem(key,'1');
      const stats=window.imageStats={count:0,side:0,bytes:0};
      for (const proto of [window.WebGLRenderingContext?.prototype,window.WebGL2RenderingContext?.prototype]) {
        if (!proto)continue;
        const upload=proto.texImage2D;
        proto.texImage2D=function(...args){
          const result=upload.apply(this,args), image=args[5];
          if (args.length===6 && args[1]===0 && (image instanceof HTMLImageElement || image instanceof ImageBitmap)){
            const w=image.naturalWidth||image.width, h=image.naturalHeight||image.height;
            stats.count++;
            stats.side=Math.max(stats.side,w,h);
            stats.bytes+=w*h*4;
          }
          return result;
        };
      }
    },legacy);
    for (const reload of (label==='iPhone' ? [false,true] : [false])) {
      if (reload) await page.reload({waitUntil:'domcontentloaded'});
      else await page.goto(base.href,{waitUntil:'domcontentloaded'});
      if (await page.isVisible('#snCloseX')) await page.click('#snCloseX');
      const startupRequests=await page.evaluate(()=>
        performance.getEntriesByType('resource').filter(r=>new URL(r.name).pathname.startsWith('/assets/concert/')).length
      );
      assert.equal(startupRequests,0);
      await page.click('#hdModelBtn');
      await page.waitForFunction(()=>window.mayo?.active&&mayo.camera||!document.querySelector('#stageRetry').hidden);
      const result=await page.evaluate(({mobile,legacy})=>{
        const stage=BGM_LIST.find(t=>t.performance==='mayoiuta').stage;
        const chosen=mobile?stage.mobile:stage;
        const motionParts=!legacy&&stage.idle?[stage.idle.url]:stage.motion;
        const expected=new Set([chosen.script,...chosen.textures,...motionParts]);
        const requests=performance.getEntriesByType('resource').filter(r=>new URL(r.name).pathname.startsWith('/assets/concert/'));
        const seen=new Set(requests.map(r=>new URL(r.name).pathname));
        return {
          ...imageStats, network:requests.reduce((bytes,r)=>bytes+r.transferSize,0),
          wrong:[...seen].filter(u=>!expected.has(u)), missing:[...expected].filter(u=>!seen.has(u)),
          legacy:performance.getEntriesByType('resource').some(r=>new URL(r.name).pathname==='/assets/mayoiuta.local.js'),
          people:Object.keys(window.mayo?.cast||{}).length
        };
      },{mobile,legacy});
      console.log(label, reload?'reload':'first', JSON.stringify(result));
      assert.deepEqual(errors,[]);
      assert.equal(result.people,5);
      assert.equal(result.legacy,false);
      assert.deepEqual(result.wrong,[]);
      assert.deepEqual(result.missing,[]);
      assert(result.count>=50);
      assert.equal(result.side,mobile?1024:2048);
      if (reload) assert.equal(result.network,0);
    }
  } finally {await page.close()}
}

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.EDGE_PATH||'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    args:['--enable-gpu','--mute-audio','--disable-background-networking','--disable-component-update',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  try{
    await check(browser,'iPhone',devices['iPhone 13'],true);
    await check(browser,'Android',devices['Pixel 7'],true);
    await check(browser,'iPad desktop UA, no stream decoder',{
      userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/16 Safari/605.1.15',
      hasTouch:true,viewport:{width:1024,height:768}
    },true,true);
    await check(browser,'desktop',{viewport:{width:1280,height:800}},false);
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
