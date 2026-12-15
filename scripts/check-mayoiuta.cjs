// Local regression for shared color / cutout maps, playback, scene and camera switching.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const chrome=process.argv.includes('--chrome');
const app=chrome?'Google Chrome':'Microsoft Edge';
const fixture=new URL(process.env.SIM_URL||'http://127.0.0.1:18768/');
assert.equal(fixture.hostname,'127.0.0.1');
const out=process.env.CHECK_DIR||require('node:os').tmpdir();
function cameraError(){
 const ref=new THREE.PerspectiveCamera();
 ref.aspect=mayo.camera.aspect;
 liveCamera(mayo.time,ref);
 ref.position.add(new THREE.Vector3(0,1.04,-2.65));
 return Math.max(ref.position.distanceTo(mayo.camera.position),ref.quaternion.angleTo(mayo.camera.quaternion),
                 Math.abs(ref.fov-mayo.camera.fov));
}

// A normal screenshot can hide zero alpha depending on the browser compositor.
// Read back the same skinned meshes on an isolated layer, against sentinel pink.
async function inspect(){
 const {mayo,THREE:T}=window;
 const [renderer,scene]=await new Promise(resolve=>{
  const draw=mayo.draw;
  mayo.draw=(...args)=>{mayo.draw=draw;draw(...args);resolve(args)};
 });
 const gl=renderer.getContext(),cam=mayo.camera.clone(),w=1120,h=700;
 const target=new T.WebGLRenderTarget(w,h),pixels=new Uint8Array(w*h*4);
 const color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
 const background=scene.background,previous=renderer.getRenderTarget();
 const stats=[];
 cam.layers.set(28);
 try{
  scene.background=null;
  renderer.setRenderTarget(target);
  renderer.setClearColor(0xff00ff,1);
  for(const [name,part] of [['Soyo','hair'],['Raana','hair'],['Raana','body']]){
   const actor=mayo.cast[name];
   const mesh=actor.skins.find(s=>s.name.toLowerCase()===part+'_base_obj');
   const mask=actor.skins.find(s=>s.name.toLowerCase()===part+'_mask_obj');
   const layers=mesh.layers.mask;
   mesh.layers.enable(28);
   try{renderer.render(scene,cam)}finally{mesh.layers.mask=layers}
   renderer.readRenderTargetPixels(target,0,0,w,h,pixels);
   let n=0,opaque=0,sum=0;
   for(let i=0;i<pixels.length;i+=4){
    if(pixels[i]===255&&pixels[i+1]===0&&pixels[i+2]===255)continue;
    n++;sum+=pixels[i]+pixels[i+1]+pixels[i+2];
    if(pixels[i+3]===255)opaque++;
   }
   stats.push({name,part,n,opaque,mean:Math.round(sum/(3*n)),cutout:mask?.material.alphaTest});
  }
 }finally{
  renderer.setRenderTarget(previous);renderer.setClearColor(color,alpha);
  scene.background=background;target.dispose();
 }
 const info=gl.getExtension('WEBGL_debug_renderer_info');
 return {stats,glError:gl.getError(),gpu:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)};
}

(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||`/Applications/${app}.app/Contents/MacOS/${app}`,
  args:['--mute-audio','--enable-gpu','--disable-background-networking','--disable-component-update']});
 try{
  const p=await browser.newPage({viewport:{width:1320,height:790},locale:'zh-CN',serviceWorkers:'block'});
  p.setDefaultTimeout(14000);
  const errors=[];
  p.on('pageerror',e=>{if(!errors.length)console.error(e.message.slice(0,190));errors.push(e.message.slice(0,120))});
  p.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(0,145))});
  await p.route('**/*',r=>new URL(r.request().url()).origin===fixture.origin?r.continue():r.abort());
  await p.addInitScript(()=>{
   for(const k of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen'])localStorage.setItem(k,'1');
   localStorage.setItem('masai.lang.v1','zh');
  });
  const shot=id=>p.screenshot({path:path.join(out,(chrome?'chrome-':'edge-')+id+'.png')});
  const step=()=>p.evaluate(async()=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame)});
  const menu=async open=>{if(await p.locator('#bgmPanel.open').count()!==Number(open))await p.click('#bgmBtn')};
  const select=async i=>{
   await menu(true);await p.click('#bgmSel');await p.click('#bgmOption-'+i);
  };
  await p.goto(fixture.href,{waitUntil:'domcontentloaded'});
  await p.click('#snCloseX');
  await p.waitForFunction(()=>window.mayo?.active&&mayo.camera);
  const assertMode=async live=>{
   await step();
   assert.equal(await p.evaluate(()=>mayo.performing),live);
   assert.equal(await p.getAttribute('#liveMode','aria-pressed'),String(live));
   assert.equal(await p.getAttribute('#normalMode','aria-pressed'),String(!live));
   assert.equal(await p.isVisible('#cam'),!live);
  };
  await assertMode(true);
  assert(await p.evaluate(cameraError)<.001,'Initial frame must use the concert camera');
  const concert=await p.evaluate(()=>mayo.camera.uuid);
  await shot('default-concert');
  await p.click('#normalMode');await assertMode(false);
  const normal=await p.evaluate(()=>mayo.camera.uuid);
  assert.notEqual(normal,concert);
  await shot('practice');
  const result=await p.evaluate(inspect);
  console.log(app,browser.version(),JSON.stringify(result));
  assert.equal(result.glError,0);
  for(const s of result.stats){
   assert.ok(s.n>100&&s.mean>50,JSON.stringify(s));
   assert.equal(s.opaque,s.n,JSON.stringify(s));
   assert.ok(s.cutout>0&&s.cutout<1,JSON.stringify(s));
  }
  await menu(true);await shot('music');
  assert.equal(await p.textContent('#bgmSelectedLabel'),'迷星叫');
  await p.click('#bgmGo');
  await p.waitForFunction(()=>!bgmAudio.paused&&mayo.time>.05);
  await menu(true);await p.click('#bgmPlay');await menu(false);
  const duration=await p.evaluate(()=>bgmAudio.duration);
  console.log('Media duration',duration);
  assert(Math.abs(duration-6229/60)<.05);
  const seek=async t=>{
   await p.evaluate(t=>{bgmAudio.currentTime=t},t);
   await p.waitForFunction(t=>Math.abs(mayo.time-t)<.03&& !bgmAudio.seeking,t);
  };
  await assertMode(false);
  await p.click('#liveMode');await assertMode(true);
  assert.equal(await p.evaluate(()=>mayo.camera.uuid),concert);
  const cuts=await p.evaluate(()=>liveCuts);
  assert.equal(cuts.length,57);
  for(const [i,t] of cuts.entries()){
   await seek((t+(cuts[i+1]??duration))*.5);
   const error=await p.evaluate(cameraError);
   assert(error<.001,'Camera drift at cut '+i);
  }
  console.log(cuts.length,'cuts matched on the media timeline');
  for(const [id,t] of [['soyo',62.933],['raana',68.29]]){
   await seek(t);await shot(id);
  }
  // A media host drives this same setter when a background video opens.
  await p.evaluate(()=>window.__setBili3D(true,true,1,0,true,true));await step();
  assert(await p.evaluate(()=>!mayo.active&&!mayo.performing&&!__scene.getObjectByName('迷星叫').visible));
  await p.evaluate(()=>window.__setBili3D(false,false,1,0,false,false));await step();
  assert(await p.evaluate(()=>mayo.performing&&__scene.getObjectByName('迷星叫').visible));
  await p.click('#normalMode');await step();
  assert.equal(await p.evaluate(()=>mayo.camera.uuid),normal);
  await menu(true);await p.click('#bgmStop');await step();
  await select(1);await p.click('#bgmGo');await p.waitForFunction(()=>!mayo.active&&!bgmAudio.paused);
  assert(await p.evaluate(()=>__getBgmTitle()==='往欄印'));
  await shot('legacy');await menu(true);await p.click('#bgmStop');
  await select(0);await menu(false);await assertMode(false);
  assert(await p.evaluate(()=>mayo.active&&mayo.time===0));
  assert.equal(await p.evaluate(()=>mayo.camera.uuid),normal);
  await p.setViewportSize({width:390,height:844});await step();await shot('mobile');
  await menu(true);await step();await shot('mobile-menu');
  assert(await p.evaluate(()=>document.querySelector('#bgmPanel').getBoundingClientRect().top>=document.querySelector('#bar').getBoundingClientRect().bottom-1));
  await menu(false);await p.click('#liveMode');await step();
  await p.click('#normalMode');await step();
  assert(await p.evaluate(()=>!mayo.performing&&document.body.scrollWidth<=390));
  await p.setViewportSize({width:1300,height:770});
  await p.click('#actionConfigBtn');await p.waitForSelector('#actionConfigDialog[open]');
  await p.keyboard.press('Escape');await p.waitForSelector('#actionConfigDialog',{state:'hidden'});
  await p.click('#setBtn');await p.click('#panel .tab[data-tab="mem"]');
  await p.click('#memDec');await p.waitForFunction(()=>!mayo.active);
  assert.equal(await p.textContent('#memNV'),'4');
  await p.click('#memReset');await p.waitForFunction(()=>mayo.active);
  await p.click('#setBtn');await step();
  await p.click('#langBtn');await step();
  assert.equal(await p.textContent('#normalMode'),'通常');
  await p.click('#langBtn');await step();
  assert.equal(await p.textContent('#normalMode'),'普通');
  await menu(true);
  await p.setInputFiles('#bgmFileIn',{name:'local.mp3',mimeType:'audio/mpeg',buffer:fs.readFileSync(path.join(__dirname,'../music/迷星叫.mp3'))});
  await p.waitForFunction(()=>bgmSelectedLabel.textContent==='local'&&!mayo.active);
  await p.click('#bgmGo');await p.waitForFunction(()=>!bgmAudio.paused&&bgmAudio.currentTime>.05);
  assert(await p.evaluate(()=>__getBgmTitle()==='local'&&bgmAudio.src.startsWith('blob:')));
  console.log('Local MP3, lineup changes, controls and language passed');
  assert.deepEqual(errors,[]);
  console.log('OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,680));process.exitCode=1});
