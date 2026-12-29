// node scripts/check-universal-stage.cjs http://127.0.0.1:8080/ [output-directory]
// Exercise the common set in a real WebGL context, without external video.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {chromium}=require('playwright');
const base=new URL(process.argv[2]||'http://127.0.0.1:8080/');
assert.match(base.href,/^http:\/\/127\.0\.0\.1:\d+\/$/);
const dir=path.resolve(process.argv[3]||fs.mkdtempSync(path.join(os.tmpdir(),'universal-stage-')));
fs.mkdirSync(dir,{recursive:true});

async function check(browser){
  const page=await browser.newPage({viewport:{width:1152,height:680},locale:'zh-CN',serviceWorkers:'block'});
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|GL_INVALID/i.test(m.text()))errors.push(m.text())});
  await page.route(u=>u.origin!==base.origin,r=>r.abort());
  await page.routeWebSocket(u=>u.origin!=='ws://'+base.host,s=>s.close());
  page.on('request',req=>{if(new URL(req.url()).pathname.startsWith('/shows/'))requests.push(req.url())});
  await page.addInitScript(()=>{
    for(const key of ['masai.hero.v2','masai.tutorial.v2','mygo.wotagei.bpm-hint-seen'])localStorage.setItem(key,'1');
  });
  async function open(search=''){
    await page.goto(new URL(search,base).href,{waitUntil:'domcontentloaded'});
    if(await page.isVisible('#snCloseX'))await page.click('#snCloseX');
    await page.waitForFunction(()=>window.__scene?.getObjectByName('Universal stage')?.visible);
  }
  async function shot(label){
    await page.keyboard.press('h');
    await page.keyboard.press('h');
    await page.waitForFunction(()=>document.body.classList.contains('hud2')&&!document.body.classList.contains('hud-names'));
    await tick();
    await page.screenshot({path:path.join(dir,label+'.png')});
    await page.keyboard.press('h');
  }
  const tick=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  let identity;
  async function checkSet(common=true,wall=true,lights=true,deck=true){
    await tick();
    const info=await page.evaluate(()=>{
      const groups=__scene.children.filter(c=>c.name==='Universal stage');
      const root=groups[0];
      const visible=['LED backdrop','Stage lights','Stage deck'].map(name=>root.getObjectByName(name).visible);
      return {id:root.uuid,count:groups.length,visible:[root.visible,...visible],
        banner:!!__scene.getObjectByName('MyGO!!!!! stage banner')};
    });
    identity??=info.id;
    assert.equal(info.id,identity);
    assert.equal(info.count,1);
    assert.equal(info.banner,false);
    assert.equal(info.visible[0],common);
    if(common)assert.deepEqual(info.visible.slice(1),[wall,lights,deck]);
  }
  async function video(label){
    await page.evaluate(()=>__setBili3D(true,true,1,0,true,true));
    await checkSet(true,false,false,false);
    // Inspect alpha immediately after drawing, before the compositor clears it.
    const transparent=await page.evaluate(()=>new Promise(resolve=>{
      const canvas=document.querySelector('#view canvas');
      const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
      requestAnimationFrame(()=>{
        const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
        const data=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
        let pixels=0;
        for(let i=3;i<data.length;i+=4)if(!data[i])pixels++;
        resolve(pixels/(w*h));
      });
    }));
    assert(transparent>.12&&transparent<.96,'Video cutout '+transparent);
    console.log(label,'transparent',transparent);
    await page.evaluate(()=>__setBili3D(true,false,1,0,false,false));
    await checkSet(true,false,true,true);
    await page.evaluate(()=>__setBili3D(false,false,1,0,false,false));
    await tick();
  }
  await open();
  await checkSet();
  await shot('lite');
  await video('lite');
  await checkSet();
  assert.deepEqual(requests,[]);
  await page.click('#hdModelBtn');
  await page.waitForFunction(()=>window.mayo?.show==='mayoiuta',null,{timeout:60000});
  await checkSet(false);
  await video('hd');
  await page.waitForFunction(()=>mayo.show==='mayoiuta');
  await checkSet(false);
  await page.click('#hdModelBtn');
  await checkSet();
  await page.setViewportSize({width:390,height:844});
  await shot('mobile');
  await page.setViewportSize({width:1152,height:680});

  // Simulate an installation with only the two bundled performances.
  await page.route(u=>u.pathname==='/music/playlist.js',async route=>{
    const response=await route.fetch();
    const body=await response.text()+'\nwindow.BGM_LIST=window.BGM_LIST.filter(t=>t.performance!=="firebird");'+
      'for(const t of window.BGM_LIST)delete t.show;';
    await route.fulfill({response,body});
  });
  identity=null;
  requests.length=0;
  await open('?hd=1&song=mayoiuta&view=tpp');
  await page.waitForFunction(()=>window.mayo?.active&&mayo.camera&&mayo.pass&&!mayo.loadingShow,null,{timeout:60000});
  await checkSet();
  assert.deepEqual(requests,[]);
  await shot('practice');
  await page.selectOption('#viewSelect','wide');
  await tick();
  await shot('wide');
  await page.click('#bgmBtn');
  await page.click('#bgmSel');
  await page.locator('#bgmOptions .bgmOption').filter({hasText:'焚音打'}).click();
  if(await page.isVisible('#bgmPanel'))await page.click('#bgmBtn');
  await page.evaluate(async()=>{
    await requestConcertStage('tanebi');
    Object.defineProperties(practiceMusic,{idle:{get:()=>false},time:{get:()=>18.6}});
  });
  await page.waitForFunction(()=>mayo.tanebi?.active&&mayo.time===18.6);
  await page.click('#liveMode');
  await page.waitForFunction(()=>mayo.performing&&mayo.view==='auto');
  await checkSet();
  await shot('tanebi');
  await page.click('#normalMode');
  await checkSet();
  assert.deepEqual(errors,[]);
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||(process.platform==='darwin'?
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge':undefined),headless:true,
    args:['--enable-gpu','--mute-audio','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  try{await check(browser);console.log('PASS universal stage',dir)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
