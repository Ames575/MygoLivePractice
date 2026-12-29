// node scripts/check-show-idle.cjs [http://127.0.0.1:8080/] [output-directory]
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const {chromium} = require('playwright');
const url = new URL(process.argv[2] || 'http://127.0.0.1:8080/');
assert.match(url.href,/^http:\/\/127\.0\.0\.1:\d+\/$/,'Only a local simulator root is allowed');
const dir = path.resolve(process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(),'mygo-show-idle-')));
const tracks = {
  mayoiuta:{title:'迷星叫', members:['Anon','Raana','Soyo','Taki','Tomori'], seek:52.3},
  firebird:{title:'FIRE BIRD', members:['Ako','Lisa','Rinko','Sayo','Yukina'], seek:96.1}
};
const report = {url:url.href, samples:[], screenshots:[], issues:[]};

// Compare local bone matrices, not positions relative to a moving camera or
// world. Keep a separate screen-space test for cuts which hide a character.
function sample() {
  const {activeCast,camera,show,time,view,performing} = mayo;
  const actors = {};
  for (const [id,actor] of Object.entries(activeCast)) {
    const bones=actor.byName;
    const head=bones.Head.getWorldPosition(new THREE.Vector3()).project(camera).toArray();
    const pose=['Spine','Spine1','Spine2','Neck','Head'].flatMap(name=>bones[name].matrix.toArray());
    let visible=actor.skins.some(m=>m.visible && /^body/i.test(m.name));
    for (let obj=actor.group;obj;obj=obj.parent) visible=visible && obj.visible;
    actors[id]={visible,head,pose,hips:bones.Hips.quaternion.toArray()};
  }
  return {stamp:performance.now(),song:practiceMusic.performance,idle:practiceMusic.idle,
    show,time,view,performing,audio:bgmAudio.currentTime,paused:bgmAudio.paused,ended:bgmAudio.ended,
    camera:[...camera.position.toArray(),...camera.quaternion.toArray(),camera.fov],actors};
}

async function check(page) {
  page.setDefaultTimeout(22000);
  const issue=msg=>{if (!report.issues.includes(msg)) report.issues.push(msg)};
  page.on('pageerror',error=>issue((error.stack||error.message).slice(0,700)));
  page.on('console',m=>{
    if (m.type()==='error' && /WebGL|shader|GL_INVALID/i.test(m.text())) issue(m.text().slice(0,500));
  });
  page.on('response',r=>{
    const u=new URL(r.url());
    if (u.origin===url.origin && r.status()>=400 && u.pathname!=='/favicon.ico') issue(r.status()+' '+u.pathname);
  });
  await page.route(u=>u.origin!==url.origin,r=>r.abort('blockedbyclient'));
  await page.routeWebSocket(u=>u.origin!=='ws://'+url.host,s=>s.close());
  await page.addInitScript(()=>{
    for (const k of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen']) localStorage.setItem(k,'1');
  });
  const tick=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  async function menu(on) {
    if (await page.isVisible('#bgmPanel')!==on) await page.click('#bgmBtn');
  }
  async function shot(label) {
    await page.keyboard.press('h');
    await page.keyboard.press('h');
    await page.waitForFunction(()=>document.body.classList.contains('hud2') && !document.body.classList.contains('hud-names'));
    await tick();
    await page.screenshot({path:path.join(dir,label+'.png')});
    report.screenshots.push(label+'.png');
    await page.keyboard.press('h');
  }
  async function select(song) {
    await menu(true);
    await page.click('#bgmSel');
    await page.locator('#bgmOptions .bgmOption').filter({hasText:tracks[song].title}).click();
    await menu(false);
  }
  async function probe(label,song,idle=true,save=false,practice=false) {
    await page.waitForFunction(s=>window.mayo?.active && mayo.camera && mayo.pass && mayo.activeCast &&
      practiceMusic.performance===s && mayo.show===s,song,{timeout:60000});
    await tick();
    const frames=[await page.evaluate(sample)];
    for (const delay of practice && idle ? [250,440,540,600] : [230,360]) {
      await page.waitForTimeout(delay);
      await tick();
      frames.push(await page.evaluate(sample));
    }
    const first=frames[0], last=frames.at(-1), expected=tracks[song].members;
    const entry={label,song,idle:first.idle,view:first.view,clock:frames.map(f=>f.time),
      audio:frames.map(f=>f.audio),camera:first.camera,elapsedMs:Math.round(last.stamp-first.stamp),actors:{}};
    report.samples.push(entry);
    const verify=(ok,msg)=>{if (!ok) issue(label+' '+msg)};
    for (const f of frames) {
      verify(f.song===song && f.show===song && f.performing===!practice &&
        f.view===(practice?'tpp':'auto'),'wrong show or camera');
      verify(f.idle===idle && f.paused,'unexpected transport state');
      verify(idle ? f.time===0 && (f.audio===0 || f.ended) : f.time>0 && Math.abs(f.time-f.audio)<.05,'clock out of sync');
      verify(f.camera.every(Number.isFinite),'invalid camera');
      verify(Object.keys(f.actors).sort().join()===expected.join(),'unexpected cast');
      if (!idle) verify(f.time===first.time && (practice || f.camera.every((v,i)=>Math.abs(v-first.camera[i])<1e-6)),'paused shot drifted');
    }
    for (const id of expected) {
      const states=frames.map(f=>f.actors[id]);
      if (!states.every(Boolean)) continue;
      const visible=states.every(s=>s.visible);
      const inFrame=states.every(s=>s.head.every(v=>Math.abs(v)<=1));
      const delta=Math.max(...states.flatMap(s=>s.pose.map((v,i)=>Math.abs(v-states[0].pose[i]))));
      const sway=Math.max(...states.flatMap(s=>s.hips.map((v,i)=>Math.abs(v-states[0].hips[i]))));
      entry.actors[id]={visible,inFrame,head:states[0].head,delta,sway};
      if (practice) verify(visible,id+' hidden in practice');
      if (idle) {
        verify(visible && (practice || inFrame),id+' hidden or out of frame');
        verify(delta>1e-6,id+' idle pose frozen');
        if (practice && song==='firebird') verify(sway>.001,id+' torso frozen after stop');
      } else verify(delta<1e-6 && sway<1e-6,id+' paused pose changed');
    }
    console.log(label,entry.clock,entry.view,Object.entries(entry.actors).map(([id,s])=>
      id+'='+s.delta.toExponential(2)+(s.visible && s.inFrame?'':' (hidden)')).join(' '));
    if (save) await shot(label);
  }
  async function playPauseStop(song,practice=false) {
    const label=song+(practice?'-practice':'');
    await menu(true);
    assert.equal(await page.textContent('#bgmSelectedLabel'),tracks[song].title);
    await page.click('#bgmGo');
    await page.waitForFunction(s=>!bgmAudio.paused && !practiceMusic.idle && mayo.show===s && mayo.time>.2 &&
      !bgmCd.classList.contains('show'),song,{timeout:45000});
    const start=await page.evaluate(()=>mayo.time);
    await page.waitForFunction(t=>mayo.time>t+.3 && Math.abs(mayo.time-bgmAudio.currentTime)<.4,start);
    await menu(true);
    await page.click('#bgmPlay');
    await page.waitForFunction(()=>bgmAudio.paused && !practiceMusic.idle);
    const duration=await page.evaluate(()=>bgmAudio.duration);
    const step=Math.round(tracks[song].seek/duration*1000);
    await page.locator('#bgmSeek').fill(String(step));
    await page.waitForFunction(t=>bgmAudio.paused && !bgmAudio.seeking && Math.abs(mayo.time-t)<.05,step*duration/1000);
    await menu(false);
    await probe(label+'-paused',song,false,true,practice);
    await menu(true);
    await page.click('#bgmStop');
    await menu(false);
    await page.waitForFunction(()=>practiceMusic.idle && bgmAudio.paused && mayo.time===0);
    await probe(label+'-stopped',song,true,true,practice);
  }
  await page.goto(new URL('?hd=1&song=mayoiuta',url).href,{waitUntil:'domcontentloaded'});
  if (await page.isVisible('#snCloseX')) await page.click('#snCloseX');
  await probe('mygo-opening','mayoiuta');
  await select('firebird');
  await probe('roselia-selected','firebird',true,true);
  await page.click('#hdModelBtn');
  await page.waitForFunction(()=>!mayo.active && !mayo.enabled && !mayo.pass && practiceMusic.idle);
  await tick();
  await page.click('#hdModelBtn');
  await probe('roselia-hd-restored','firebird');
  await playPauseStop('firebird');
  await select('mayoiuta');
  await probe('mygo-selected','mayoiuta',true,true);
  await playPauseStop('mayoiuta');
  await select('firebird');
  await probe('roselia-return','firebird');
  await page.click('#normalMode');
  await playPauseStop('firebird',true);
  // A natural end leaves currentTime at the duration, unlike the stop button.
  await menu(true);
  if (await page.isChecked('#bgmLoop')) await page.locator('#bgmLoop').evaluate(box=>box.click());
  await page.locator('#bgmSeek').fill('996');
  await page.waitForFunction(()=>!bgmAudio.seeking && !practiceMusic.idle && mayo.time>mayo.duration-1);
  await page.click('#bgmPlay');
  await menu(false);
  await page.waitForFunction(()=>bgmAudio.ended && practiceMusic.idle && mayo.time===0);
  await probe('firebird-ended','firebird',true,false,true);
  assert.deepEqual(report.issues,[]);
}

(async()=>{
  fs.mkdirSync(dir,{recursive:true});
  const browser=await chromium.launch({
    executablePath:process.env.CHROME || (process.platform === 'darwin'
      ? '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge' : undefined),
    headless:true,args:['--enable-gpu','--mute-audio','--disable-background-networking','--disable-component-update',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
  });
  report.edge=browser.version();
  try {
    const page=await browser.newPage({viewport:{width:960,height:540},locale:'zh-CN',serviceWorkers:'block'});
    await check(page);
    console.log('PASS',dir);
  } catch(error) {
    report.failure=error.message;
    throw error;
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
  }
})().catch(error=>{console.error(error);process.exitCode=1});
