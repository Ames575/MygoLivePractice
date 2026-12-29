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
// Inspect the rendered canvas before the compositor clears the drawing buffer.
// The CSS video is behind the canvas and must have a transparent opening.
function videoWindow(){
 return new Promise(resolve=>{
  const draw=mayo.draw;
  mayo.draw=(...args)=>{
   mayo.draw=draw;
   draw(...args);
   const gl=args[0].getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
   const pixels=new Uint8Array(w*h*4);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   let clear=0;
   for(let i=3;i<pixels.length;i+=4)if(pixels[i]===0)clear++;
   resolve(clear/(w*h));
  };
 });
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
  });
  const shot=id=>p.screenshot({path:path.join(out,(chrome?'chrome-':'edge-')+id+'.png')});
  const step=()=>p.evaluate(async()=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame)});
  const menu=async open=>{if(await p.locator('#bgmPanel.open').count()!==Number(open))await p.click('#bgmBtn')};
  const pickView=async key=>{
   await p.click('#camPick');
   await p.click(`#viewSelect button[data-view="${key}"]`);
   assert(await p.locator('#viewSelect').evaluate(el=>el.hidden));
  };
  const select=async i=>{
   await menu(true);await p.click('#bgmSel');await p.click('#bgmOption-'+i);
  };
  // Lightweight stage renders immediately with zero concert downloads until requested.
  let release;
  const hold=new Promise(resolve=>{release=resolve});
  const dataRoute='**/*mayoiuta.local.js*';
  await p.route(dataRoute,async route=>{await hold;await route.fallback()},{times:1});
  try{
   await p.goto(fixture.href,{waitUntil:'domcontentloaded'});
   await p.click('#snCloseX');
   await step();
   assert.equal(await p.getAttribute('#view','aria-busy'),null);
   assert.equal(await p.isVisible('#view canvas'),true);
   assert.equal(await p.evaluate(()=>document.querySelectorAll('script[src*="mayoiuta.local.js"]').length),0);
   assert.equal(await p.getAttribute('#hdModelBtn','aria-pressed'),'false');
   const loading=p.waitForRequest(dataRoute);
   await p.click('#hdModelBtn');
   await loading;
   await step();
   assert.equal(await p.isVisible('#view canvas'),true);
   await menu(true);await menu(false);
   await shot('loading');
  }finally{release()}
  await p.waitForFunction(()=>window.mayo?.active&&mayo.camera);
  assert(await p.isVisible('#view canvas'));
  assert.equal(await p.getAttribute('#view','aria-busy'),null);
  const identity=()=>p.evaluate(()=>{
   const stage=__scene.getObjectByName('迷星叫');
   if(!mayo.active||!stage?.visible||!stage.getObjectByName('Mayoiuta stage')?.visible)return null;
   return [stage.uuid,...Object.values(mayo.cast).map(c=>c.group.visible&&c.group.uuid)];
  });
  const initial=await identity();
  assert(initial?.length===6&&initial.every(Boolean));
  const assertIdle=async reason=>{
   await step();
   const snapshot=()=>p.evaluate(()=>{
    if(!practiceMusic.idle||mayo.time!==0||!tomoriFist.hidden)throw Error('Idle cue leaked into the song');
    return Object.fromEntries(Object.entries(mayo.cast).map(([id,c])=>[id,c.byName.Head.matrixWorld.toArray()]));
   });
   const from=await snapshot();
   await p.waitForTimeout(410);await step();
   const to=await snapshot();
   for(const id in from){
    assert(to[id].every(Number.isFinite));
    assert.notDeepEqual(to[id],from[id],reason+' static head '+id);
   }
   assert.deepEqual(await identity(),initial);
   if(await p.evaluate(()=>mayo.performing))assert(await p.evaluate(cameraError)<.001);
   console.log('Five idle poses verified on '+reason);
  };
  const ordinary=async()=>{
   await step();
   assert.deepEqual(await identity(),initial);
   assert(await p.evaluate(()=>!mayo.performing&&mayo.time===0&&document.getElementById('modes').hidden));
   assert.equal(await p.evaluate(()=>mayo.camera.uuid),normal);
  };
  const assertMode=async live=>{
   await step();
   assert.equal(await p.evaluate(()=>mayo.performing),live);
   assert.equal(await p.getAttribute('#liveMode','aria-pressed'),String(live));
   assert.equal(await p.getAttribute('#normalMode','aria-pressed'),String(!live));
   assert.equal(await p.isVisible('#cam'),true);
  };
  await assertMode(true);
  assert(await p.evaluate(cameraError)<.001,'Initial frame must use the concert camera');
  const concert=await p.evaluate(()=>mayo.camera.uuid);
  await assertIdle('initial selection');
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
  const started=await p.evaluate(()=>bgmAudio.currentTime);
  await p.click('#liveMode');await p.keyboard.press('c');await step();
  assert.equal(await p.evaluate(()=>mayo.view),'tpp');
  await pickView('taki');await step();
  assert(await p.evaluate(t=>mayo.performing&&mayo.view==='taki'&&!bgmAudio.paused&&
    bgmAudio.currentTime>t&&Math.abs(mayo.time-bgmAudio.currentTime)<.25,started));
  await p.click('#normalMode');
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
  await seek(25);
  const eyes=['Tomori','Anon','Soyo','Raana','Taki'];
  const poses=()=>p.evaluate(()=>Object.values(mayo.cast).map(c=>c.byName.Head.quaternion.toArray()));
  const heldPose=await poses();
  for(const key of ['tpp','fpp','side','stage','oshi','wide',...eyes.map(id=>id.toLowerCase()),'free','auto']){
   await p.click('#cam');await step();
   assert.equal(await p.evaluate(()=>mayo.view),key);
   assert.equal(await p.locator('#viewSelect button[aria-checked="true"]').getAttribute('data-view'),key);
   assert(await p.evaluate(()=>mayo.performing&&bgmAudio.paused&&Math.abs(mayo.time-25)<.03));
   assert.deepEqual(await poses(),heldPose);
   const member=eyes.find(id=>id.toLowerCase()===key);
   if(member){
    const error=await p.evaluate(id=>{
     const b=mayo.cast[id].byName,eye=b.LEye_0_1.getWorldPosition(new THREE.Vector3());
     eye.lerp(b.REye_0_1.getWorldPosition(new THREE.Vector3()),.5);
     return eye.distanceTo(mayo.camera.position);
    },member);
    assert(error<.04,member+' eye distance '+error);
    assert.deepEqual(await identity(),initial);
    await shot('eyes-'+key);
   }else if(key!=='auto'){
    assert.equal(await p.evaluate(()=>mayo.camera.uuid),normal);
    assert.equal(await p.evaluate(()=>__playerRig.headM.visible),key!=='fpp');
   }
  }
  assert(await p.evaluate(cameraError)<.001);
  await pickView('anon');
  await seek(57.52);
  const beforeCut=await p.evaluate(()=>mayo.camera.position.toArray());
  await seek(57.55);
  assert(await p.evaluate(a=>mayo.camera.position.distanceTo(new THREE.Vector3(...a))<.25,beforeCut));
  await p.click('#liveMode');await step();
  assert.equal(await p.evaluate(()=>mayo.view),'auto');
  assert(await p.evaluate(cameraError)<.001);
  console.log('Concert camera cycle, playback, player FPP and five member viewpoints passed');
  const cuts=await p.evaluate(()=>liveCuts);
  assert.equal(cuts.length,57);
  for(const [i,t] of cuts.entries()){
   await seek((t+(cuts[i+1]??duration))*.5);
   const error=await p.evaluate(cameraError);
   assert(error<.001,'Camera drift at cut '+i);
  }
  console.log(cuts.length,'cuts matched on the media timeline');
  // A raised open palm should not trigger Tomori's later closed fist.
  const fist=p.locator('#tomoriFist');
  const raised=()=>p.evaluate(()=>{
    const arm=__playerRig.limbs.find(l=>l.s===1);
    return arm.gripG.visible&&arm.W.y-arm.S.y>.55&&!arm.finger.visible;
  });
  await seek(49.2);assert(!await fist.isVisible());
  await seek(75.89);assert(!await fist.isVisible());
  await seek(75.95);await fist.waitFor({state:'visible'});await shot('fist');
  await fist.click();await p.waitForTimeout(230);assert(await raised());
  await seek(77.1);assert(await raised());
  await p.click('#normalMode');await assertMode(false);assert(await raised());
  await shot('fist-raised');
  await seek(79.8);assert(!await fist.isVisible());
  await seek(81);assert(!await raised());
  await seek(77.1);assert.equal(await fist.getAttribute('aria-pressed'),'false');
  await p.setViewportSize({width:390,height:844});await step();
  const box=await fist.boundingBox(),chips=await p.locator('#chips').boundingBox();
  assert(box.y>0&&box.x>=0&&box.x+box.width<=390&&box.y+box.height<chips.y);
  await shot('fist-mobile');
  await p.setViewportSize({width:1320,height:790});await p.click('#liveMode');await assertMode(true);
  await seek(68.29);assert(!await fist.isVisible());
  for(const [id,t] of [['soyo',62.933],['raana',68.29]]){
   await seek(t);await shot(id);
  }
  // A media host drives this same setter when a background video opens.
  await p.evaluate(()=>window.__setBili3D(true,true,1,0,true,true));await step();
  assert(await p.evaluate(()=>mayo.active&&!mayo.performing&&mayo.time===0&&
   !__scene.getObjectByName('Stage lights').visible&&!__scene.getObjectByName('Stage deck').visible&&
   Object.values(mayo.cast).every(c=>!c.group.visible)));
  assert.equal(await p.evaluate(()=>mayo.view),'tpp');
  const opening=await p.evaluate(videoWindow);
  assert(opening>.12,'Missing transparent video window: '+opening);
  await p.evaluate(()=>window.__setBili3D(true,false,1,0,false,false));await ordinary();
  assert(await p.evaluate(()=>__scene.getObjectByName('Stage lights').visible&&__scene.getObjectByName('Stage deck').visible));
  await shot('video-band');
  await p.evaluate(()=>window.__setBili3D(false,false,1,0,false,false));await step();
  assert(await p.evaluate(()=>mayo.performing&&__scene.getObjectByName('迷星叫').visible));
  assert(await p.evaluate(videoWindow)<.01,'Video window remained open');
  await p.click('#normalMode');await step();
  assert.equal(await p.evaluate(()=>mayo.camera.uuid),normal);
  await menu(true);await p.click('#bgmStop');await assertIdle('concert stop');
  await p.locator('#bgmLoop').uncheck();
  await seek(duration-.5);await p.click('#bgmPlay');
  await p.waitForFunction(()=>bgmAudio.ended);
  await assertIdle('natural end');
  await seek(77.1);assert(await fist.isVisible());
  await p.click('#bgmStop');await assertIdle('stop during fist cue');
  // Exercise generic playback with a local import, independent of the built-in catalogue.
  const expected=['迷星叫 (190 BPM)'];
  if(await p.evaluate(()=>BGM_LIST.some(t=>t.performance==='firebird')))expected.push('FIRE BIRD (75 BPM)');
  assert.deepEqual(await p.locator('#bgmOptions .bgmOption').allTextContents(),expected);
  const audio=await p.request.get(new URL('music/迷星叫.mp3',fixture).href);
  assert.equal(audio.status(),200);
  const mp3=await audio.body();
  await p.setInputFiles('#bgmFileIn',{name:'practice.mp3',mimeType:'audio/mpeg',buffer:mp3});
  await p.waitForFunction(()=>bgmSelectedLabel.textContent==='practice');
  await ordinary();
  await p.click('#bgmGo');await p.waitForFunction(()=>!bgmAudio.paused&&bgmAudio.currentTime>.15);
  await ordinary();
  assert(await p.evaluate(()=>__getBgmTitle()==='practice'));
  await menu(false);await shot('other-song');
  await menu(true);await p.click('#bgmPlay');await p.waitForFunction(()=>bgmAudio.paused);
  const pose=()=>p.evaluate(()=>Object.values(mayo.cast).flatMap(c=>[
    ...c.byName.Hips.position.toArray(),...c.path.flatMap(b=>b.quaternion.toArray())
  ]));
  await step();const held=await pose();await step();assert.deepEqual(await pose(),held);
  await p.evaluate(()=>{bgmAudio.currentTime=1.5});await p.waitForFunction(()=>!bgmAudio.seeking);
  await ordinary();assert.notDeepEqual(await pose(),held);
  await p.click('#bgmStop');await ordinary();await assertIdle('other song stop');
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
  await p.click('#setBtn');
  assert.equal(await p.locator('#panel [data-tab=mem], #memList').count(),0);
  await p.click('#panel .tab[data-tab=cam]');
  const autoCam=p.locator('button#autoCam[role="switch"]');
  const previous=await autoCam.getAttribute('aria-checked');
  for(const value of [String(previous!=='true'),previous]){
   await autoCam.click();await step();
   assert.equal(await autoCam.getAttribute('aria-checked'),value);
   assert.deepEqual(await identity(),initial);
  }
  await p.click('#setBtn');await step();
  assert.deepEqual(await identity(),initial);
  assert.equal(await p.textContent('#normalMode'),'普通');
  await menu(true);
  await p.setInputFiles('#bgmFileIn',{name:'local.mp3',mimeType:'audio/mpeg',buffer:mp3});
  await p.waitForFunction(()=>bgmSelectedLabel.textContent==='local');
  await ordinary();
  await p.click('#bgmGo');await p.waitForFunction(()=>!bgmAudio.paused&&bgmAudio.currentTime>.05);
  await ordinary();
  assert(await p.evaluate(()=>__getBgmTitle()==='local'&&bgmAudio.src.startsWith('blob:')));
  console.log('Local MP3, stage continuity and camera controls passed');
  assert.deepEqual(errors,[]);
  console.log('OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack.slice(0,680));process.exitCode=1});
