// Hold a required cue sheet. The common set must remain usable without
// duplicate model downloads. --deadline exercises the real retry deadline.
// Usage: node scripts/check-stage-loading.cjs http://127.0.0.1:8080/ [out] [--deadline]
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const url=new URL(process.argv[2]||'http://127.0.0.1:8080/');
assert.match(url.href,/^http:\/\/127\.0\.0\.1:\d+\/$/);
const deadline=process.argv.includes('--deadline');
const dir=path.resolve((process.argv[3]!=='--deadline'&&process.argv[3])||fs.mkdtempSync(path.join(os.tmpdir(),'stage-loading-')));
fs.mkdirSync(dir,{recursive:true});

async function test(browser){
  const page=await browser.newPage({viewport:{width:1024,height:640},serviceWorkers:'block'});
  const failures=[];
  page.on('pageerror',e=>failures.push(e.message));
  await page.route(u=>u.origin!==url.origin,r=>r.abort());
  await page.routeWebSocket(u=>u.origin!=='ws://'+url.host,s=>s.close());
  await page.addInitScript(()=>{
    for(const k of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen']) localStorage.setItem(k,'1');
  });
  let release,attempts=0,models=0;
  const hold=new Promise(resolve=>{release=resolve});
  const mayoPath=u=>u.origin===url.origin&&u.pathname.startsWith('/shows/mayoiuta/');
  page.on('request',req=>{
    const u=new URL(req.url());
    if(mayoPath(u)&&u.pathname.endsWith('stage_shared.glb'))models++;
  });
  await page.route(u=>mayoPath(u)&&u.pathname.endsWith('/stage/monitors.json'),async route=>{
    if(++attempts===1)await hold;
    await route.continue();
  });
  const status=()=>page.evaluate(()=>{
    const common=__scene.getObjectByName('Universal stage');
    return {show:mayo.show,loading:mayo.loadingShow,view:mayo.view,common:common.visible,
      attached:__scene.children.filter(child=>child.name==='mayoiuta stage').length};
  });
  const shot=name=>page.screenshot({path:path.join(dir,name+'.png')});
  const marks=()=>page.evaluate(()=>performance.getEntriesByType('measure')
    .filter(e=>/^(mayoiuta|firebird):/.test(e.name)).map(e=>[e.name,Math.round(e.duration)]));
  await page.goto(new URL('?hd=1&song=mayoiuta&view=tpp',url).href,{waitUntil:'domcontentloaded'});
  if(await page.isVisible('#snCloseX'))await page.click('#snCloseX');
  await page.waitForFunction(()=>window.mayo?.active&&mayo.camera&&mayo.loadingShow&&
    performance.getEntriesByName('mayoiuta:GLB decode').length>0,null,{timeout:30000});
  assert.deepEqual(await status(),{show:null,loading:true,view:'tpp',common:true,attached:0});
  await shot('waiting');
  if(deadline){
    await page.waitForFunction(()=>!mayo.loadingShow&&document.querySelector('#hdModelBtn.err'),null,{timeout:75000});
    assert.deepEqual(await status(),{show:null,loading:false,view:'tpp',common:true,attached:0});
    assert.ok(await page.evaluate(()=>performance.getEntriesByName('mayoiuta:monitors:failed').length===1));
    assert.equal(attempts,1);
    assert.equal(models,1);
    await shot('retry');
    await page.click('#hdModelBtn');
  }else{
    // Select a different show while the first one still has no monitors.
    await page.click('#bgmBtn');
    await page.click('#bgmSel');
    await page.locator('#bgmOptions .bgmOption').filter({hasText:'FIRE BIRD'}).click();
    await page.waitForFunction(()=>mayo.show==='firebird',null,{timeout:60000});
    release();
    await page.waitForFunction(()=>performance.getEntriesByName('mayoiuta:band').length>0);
    assert.equal((await status()).show,'firebird');
    assert.equal((await status()).attached,0);
    if(!await page.isVisible('#bgmPanel'))await page.click('#bgmBtn');
    await page.click('#bgmSel');
    await page.locator('#bgmOptions .bgmOption').filter({hasText:'迷星叫'}).click();
    if(await page.isVisible('#bgmPanel'))await page.click('#bgmBtn');
  }
  await page.waitForFunction(()=>mayo.show==='mayoiuta'&&!mayo.loadingShow,null,{timeout:50000});
  release();
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const restored=await status();
  console.log('recovered',restored,'attempts',attempts,'models',models,'ms',await marks());
  assert.equal(attempts,deadline?2:1);
  assert.deepEqual(restored,{show:'mayoiuta',loading:false,view:'tpp',common:false,attached:1});
  await shot('recovered');
  assert.deepEqual(failures,[]);
}

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.CHROME||(process.platform==='darwin'
      ?'/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge':undefined),
    headless:true,args:['--enable-gpu','--mute-audio','--disable-background-networking',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  try{await test(browser);console.log('PASS',dir)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
