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
      const result=await page.evaluate(async({mobile,legacy})=>{
        const {stage,show}=BGM_LIST.find(t=>t.performance==='mayoiuta');
        const chosen=mobile?stage.mobile:stage;
        const motionParts=!legacy&&stage.idle?[stage.idle.url]:stage.motion;
        const expected=new Set([chosen.script,...chosen.textures,...motionParts]);
        // The new show requests the full motion on the first frame. A warm
        // cache may finish those requests before Playwright observes the rig.
        if(show && stage.idle && !legacy) {
          await mayo.ensureMayoMotion();
          stage.idle.targets.forEach(([,field],i)=>{
            if(field!=='off'||window.ikOn===false)expected.add(stage.motion[i]);
          });
        }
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

async function faults(browser,mode){
  const page=await browser.newPage({...devices['iPhone 13'],locale:'zh-CN',serviceWorkers:'block'});
  const errors=[];
  let navigations=0,manifests=0,parts=0,damaged='',attempts=0,legacy=0;
  let broken=true;
  const removed=new Set();
  page.on('pageerror',error=>errors.push(error.message));
  page.on('framenavigated',frame=>{if(frame===page.mainFrame())navigations++});
  await page.addInitScript(()=>{
    for(const key of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen'])localStorage.setItem(key,'1');
  });
  const missing=mode==='stage'||mode==='mobile';
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==base.origin)return route.abort();
    if(url.pathname==='/music/playlist.js'){
      manifests++;
      if(mode==='retired'&&manifests===2){
        const response=await route.fetch();
        return route.fulfill({response,body:await response.text()+
          '\ndelete window.BGM_LIST.find(t=>t.performance==="mayoiuta").stage.mobile;'});
      }
      if(broken&&missing){
        const response=await route.fetch();
        const key=mode==='stage'?'stage':'stage.mobile';
        return route.fulfill({response,body:await response.text()+
          '\ndelete window.BGM_LIST.find(t=>t.performance==="mayoiuta").'+key+';'});
      }
    }
    if(url.pathname==='/assets/mayoiuta.local.js')legacy++;
    if(url.pathname.startsWith('/assets/concert/')){
      parts++;
      if(mode==='concurrent'&&url.pathname.endsWith('.webp')){
        if(removed.size<3&&!removed.has(url.pathname)){
          removed.add(url.pathname);
          return route.fulfill({status:404,body:'Revalidate'});
        }
      }
      if(!missing&&mode!=='concurrent'&&url.pathname.endsWith('.bin')){
        if(!damaged)damaged=url.pathname;
        if(damaged===url.pathname){
          attempts++;
          if(broken){
            const gone=mode==='missing'||mode==='retired';
            if(mode==='once'||gone)broken=false;
            return route.fulfill({status:gone?404:503,headers:{'Retry-After':'1'},body:'Unavailable'});
          }
        }
      }
    }
    return route.continue();
  });
  try{
    await page.goto(base.href,{waitUntil:'domcontentloaded'});
    if(await page.isVisible('#snCloseX'))await page.click('#snCloseX');
    await page.click('#hdModelBtn');
    if(missing||mode==='persistent'||mode==='retired'){
      await page.waitForSelector('#hdModelBtn.err');
      if(mode==='retired'){
        assert.equal(manifests,2);
        assert.equal(attempts,1);
      }else if(missing){
        assert.equal(manifests,2);
        assert.equal(parts,0);
      }else{
        assert.equal(attempts,3);
        await page.waitForTimeout(1200);
        assert.equal(attempts,3);
      }
      assert.equal(await page.isVisible('#view canvas'),true);
      broken=false;
      await page.click('#hdModelBtn');
    }
    await page.waitForFunction(()=>window.mayo?.active&&mayo.camera);
    if(mode==='missing')assert.equal(manifests,2);
    if(mode==='concurrent'){
      assert.equal(removed.size,3);
      assert.equal(manifests,2);
    }else if(!missing)assert.equal(attempts,mode==='persistent'?4:2);
    assert.equal(legacy,0);
    assert.equal(navigations,1);
    assert.deepEqual(errors,[]);
    assert.equal(await page.evaluate(()=>Object.keys(mayo.cast).length),5);
    console.log('Mobile recovery',mode,{navigations,manifests,attempts});
  }finally{await page.close()}
}

async function roomRecovery(browser){
  const page=await browser.newPage({...devices['iPhone 13'],locale:'zh-CN',serviceWorkers:'block'});
  const errors=[];
  let navigations=0, games=0, attempts=0, stageUrl=null;
  page.on('pageerror',err=>errors.push(err.message));
  // Creating a room also calls history.replaceState. Only count actual page loads.
  page.on('request',request=>{
    if(request.isNavigationRequest()&&request.frame()===page.mainFrame())navigations++;
  });
  page.on('websocket',ws=>{if(new URL(ws.url()).pathname==='/realtime')games++});
  await page.addInitScript(()=>{
    for(const key of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen'])localStorage.setItem(key,'1');
  });
  await page.route('**/assets/concert/*.bin',route=>{
    if(new URL(route.request().url()).pathname===stageUrl&&++attempts<=9){
      return route.fulfill({status:503,body:'Unavailable'});
    }
    return route.continue();
  });
  try{
    await page.goto(base.href,{waitUntil:'domcontentloaded'});
    if(await page.isVisible('#snCloseX'))await page.click('#snCloseX');
    stageUrl=await page.evaluate(()=>BGM_LIST.find(t=>t.performance==='mayoiuta').stage.idle.url);
    await page.click('#roomBtn');
    await page.click('#roomMake');
    await page.waitForFunction(()=>RoomMedia.state.ready&&RoomMedia.state.canControl);
    if(await page.isVisible('#roomPanel'))await page.click('#roomBtn');
    const code=await page.evaluate(()=>{
      chatIn.value='keep chat';
      chatSend.click();
      chatIn.value='unsent draft';
      window.stageProbe={player:bgmAudio,canvas:document.querySelector('#view canvas')};
      return RoomMedia.code;
    });
    await page.waitForFunction(()=>chatLog.textContent.includes('keep chat'));
    await page.click('#bgmBtn');
    await page.click('#bgmGo');
    await page.waitForFunction(()=>!bgmAudio.paused&&bgmAudio.currentTime>.25);
    const start=await page.evaluate(()=>bgmAudio.currentTime);
    for(let round=1;round<=3;round++){
      await page.waitForSelector('#hdModelBtn.err');
      assert.equal(attempts,3*round);
      await page.click('#hdModelBtn');
    }
    await page.waitForFunction(()=>window.mayo?.performing&&mayo.time>1&&!hdModelBtn.classList.contains('loading'));
    const end=await page.evaluate(code=>{
      const same=RoomMedia.code===code&&RoomMedia.state.ready&&bgmAudio===stageProbe.player&&!bgmAudio.paused&&
        chatLog.textContent.includes('keep chat')&&chatIn.value==='unsent draft'&&
        document.querySelectorAll('#view canvas').length===1&&document.querySelector('#view canvas')===stageProbe.canvas&&
        Object.keys(mayo.cast).length===5&&Math.abs(mayo.time-bgmAudio.currentTime)<.3;
      if(!same)throw Error('Lost room, chat, canvas or player during stage retry');
      return bgmAudio.currentTime;
    },code);
    assert(end>start+1);
    assert.deepEqual([attempts,games,navigations],[10,1,1]);
    assert.deepEqual(errors,[]);
    console.log('Three retries in room, original player, chat and canvas retained',{start,end,attempts,games,navigations});
  }finally{await page.close()}
}

async function motionSwap(browser){
  const page=await browser.newPage({...devices['iPhone 13'],locale:'zh-CN',serviceWorkers:'block'});
  const errors=[];
  let resume;
  const hold=new Promise(resolve=>{resume=resolve});
  page.on('pageerror',error=>errors.push(error.message));
  const camera='**/shows/firebird/*/data/camera.bin';
  await page.route(camera,async route=>{await hold;await route.continue()});
  await page.addInitScript(()=>{
    for(const key of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen'])localStorage.setItem(key,'1');
  });
  try{
    await page.goto(base.href,{waitUntil:'domcontentloaded'});
    if(await page.isVisible('#snCloseX'))await page.click('#snCloseX');
    const hasFire=await page.evaluate(()=>BGM_LIST.some(item=>item.performance==='firebird'&&item.show));
    // A full Mayoiuta show can start fetching motion on its very first frame.
    await page.evaluate(async()=>{
      const stage=await requestConcertStage();
      window.initialPose=stage.cast.Tomori.pose;
    });
    await page.waitForFunction(()=>window.mayo?.active&&mayo.camera);
    if(hasFire){
      const requested=page.waitForRequest(camera);
      await page.evaluate(()=>mayo.loadShow('firebird'));
      await requested;
      const response=page.waitForResponse(camera);
      resume();
      assert((await response).ok());
    }
    assert.equal(await page.evaluate(()=>practiceMusic.performance),'mayoiuta');
    const checks=await page.evaluate(async()=>{
      const stage=BGM_LIST.find(t=>t.performance==='mayoiuta').stage;
      if(!stage.idle)return null;
      await mayo.ensureMayoMotion();
      if(window.initialPose===mayo.cast.Tomori.pose)throw new Error('Motion not swapped');
      const verified=[];
      for(const [i,[actor,key]] of stage.idle.targets.entries()){
        if(key==='off'&&window.ikOn)continue;
        const response=await fetch(stage.motion[i]);
        const raw=await new Response(response.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
        const c=mayo.cast[actor],used=c[key],n=used.length;
        if(raw.byteLength!==used.byteLength)throw new Error('Invalid '+actor+' '+key+' size');
        if(key!=='goals'){
          const src=new Int16Array(raw);
          const stride=key==='pose'?c.stride:4*c.alt.length;
          // Reverse iteration verifies encoded deltas independently of the loader.
          for(let j=n-1;j>=0;j--){
            if(((used[j]-(j>=stride?used[j-stride]:0)-src[j])&65535)!==0)throw new Error(actor+' '+key+' '+j);
          }
        }else{
          const src=new Uint8Array(raw),dst=new Uint8Array(used.buffer,used.byteOffset,used.byteLength);
          for(let j=0;j<src.length;j++)if(src[j]!==dst[j])throw new Error(actor+' goals '+j);
        }
        verified.push(actor+' '+key);
      }
      return verified;
    });
    if(checks)assert(checks.length>=10);
    assert(await page.evaluate(()=>practiceMusic.performance==='mayoiuta' && mayo.show!=='firebird' &&
      mayo.activeCast===mayo.cast));
    if(hasFire)await page.click('#bgmBtn');
    // Render each cast after late installation, then switch back twice.
    for(const key of hasFire?['firebird','mayoiuta','firebird','mayoiuta']:[]){
      const track=await page.evaluate(key=>{
        const item=BGM_LIST.find(t=>t.performance===key);
        return {title:item.title,show:item.show?key:null};
      },key);
      await page.click('#bgmSel');
      await page.locator('#bgmOptions .bgmOption').filter({hasText:track.title}).click();
      await page.waitForFunction(({key,show})=>practiceMusic.performance===key&&mayo.show===show&&
        !!mayo.activeCast[key==='firebird'?'Yukina':'Tomori'],{key,show:track.show},{timeout:65000});
      await page.evaluate(async()=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const canvas=document.querySelector('#view canvas');
        const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
        if(gl.getError()!==gl.NO_ERROR)throw new Error('Invalid geometry after switching');
      });
    }
    assert.deepEqual(errors,[]);
    console.log('Active motion streams verified',checks?.length??'full installation','FIRE BIRD swaps',hasFire?2:0);
  }finally{resume();await page.close()}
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
    for(const mode of ['mobile','stage','once','missing','persistent','concurrent','retired'])await faults(browser,mode);
    await motionSwap(browser);
    await roomRecovery(browser);
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
