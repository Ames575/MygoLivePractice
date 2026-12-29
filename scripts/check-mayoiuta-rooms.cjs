'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path'), fs = require('node:fs');
const url = new URL(process.argv[2]||process.env.SIM_URL||'http://127.0.0.1:18768/');
assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(url.origin) && url.href===url.origin+'/', 'Specify http://127.0.0.1:PORT');
const baseline = process.argv.includes('--baseline');
const out = path.join(process.env.CHECK_DIR||require('node:os').tmpdir(),'rooms-'+url.port);
fs.mkdirSync(out,{recursive:true});
const edge='/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge';
const errors=[], blocked=new Set(), pages=[];
function clean(msg) { return msg.split('\n').slice(0,10).join('\n').slice(0,600); }
async function shot(actor,name) { await actor.p.screenshot({path:path.join(out,actor.name+'-'+name+'.png')}); }
async function launch(browser,name) {
  const ctx = await browser.newContext({locale:'zh-CN',viewport:{width:1370,height:790},serviceWorkers:'block',permissions:[]});
  await ctx.route('**/*',r=>{
    const parsed=new URL(r.request().url());
    if(parsed.origin === url.origin && !/^\/(bilibili|douyu)\//.test(parsed.pathname))return r.continue();
    blocked.add(parsed.hostname);
    return r.abort('blockedbyclient');
  });
  await ctx.addInitScript(()=>{
    for (const k of ['masai.tutorial.v2','masai.hero.v2','mygo.wotagei.bpm-hint-seen']) localStorage.setItem(k,'1');
    const WS=window.WebSocket;
    window.WebSocket=new Proxy(WS,{construct(T,args){
      const u=new URL(args[0],location.href);
      if(u.protocol!=='ws:'||u.host!==location.host||u.pathname!=='/realtime')throw Error('Non-local socket forbidden');
      return new T(...args);
    }});
    if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=async()=>{throw Error('Microphone disabled in this test')};
  });
  const p=await ctx.newPage();
  p.setDefaultTimeout(12000);
  const user={p,name,received:[],ws:[],color:name.endsWith("甲")?"#ce7281":"#88caad"};
  pages.push(user);
  p.on('response',r=>{if(r.status()>=400)console.error('HTTP',r.status(),new URL(r.url()).pathname)});
  p.on('pageerror',e=>{errors.push(name+': '+clean(e.message));console.error(errors.at(-1))});
  p.on('console',e=>{ if(e.type()==='error'&&!e.text().includes('ERR_BLOCKED_BY_CLIENT')) console.error(name,clean(e.text())) });
  p.on('websocket',ws=>{
    user.ws.push(ws.url());
    ws.on('framereceived',({payload})=>{
      if(typeof payload!=='string')return;
      const m=JSON.parse(payload);
      if(m.event==='player_actions') user.received.push(...m.payload.actions);
      if(m.event==='broadcast' && m.payload.event==='act') user.received.push(m.payload.payload);
    });
  });
  await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:50000});
  await p.waitForFunction(()=>window.__mygoBackend===true && window.RoomMedia && window.__playerRig);
  await p.locator('#snCloseX').click();
  assert.equal(await p.locator('#chatBtn').isVisible(),false);
  assert.equal(await p.locator('.roomVoiceStrip').isVisible(),false);
  for (const k of ['#roomBtn','#setBtn','#bgmBtn','#vidBtn','#fsBtn','#hudBtn','#bJ']) await p.locator(k).waitFor({state:'visible'});
  await p.click('#setBtn');await p.locator('#panel.open').waitFor();
  assert.equal(await p.locator('#panel .tabs .tab').count(),6);
  assert.equal(await p.locator('#panel [data-tab=mem], #memList').count(),0);
  await p.click('#setBtn');
  await p.click('#roomBtn');
  await p.fill('#meName',name);
  await p.locator('#meColor').evaluate((el,col)=>{el.value=col;el.dispatchEvent(new Event('input',{bubbles:true}))},user.color);
  return user;
}
async function joined(actor,host) {
  const {p}=actor;
  await p.waitForFunction(()=>window.__inRoom()&&RoomMedia.state.ready);
  const data=await p.evaluate(()=>({code:RoomMedia.code,pid:window.__myPid,host:RoomMedia.state.host}));
  assert.equal(data.host,host);
  assert(/^([a-z0-9]{4,12})$/.test(data.code));
  assert.equal(await p.isVisible('#vidBtn'),host);
  assert.equal(new URL(actor.ws[0]).host,url.host);
  actor.pid=data.pid;actor.code=data.code;
  if(await p.isVisible('#roomPanel'))await p.click('#roomBtn');
  if(!await p.isVisible('#chatIn'))await p.click('#chatBtn');
  return data.code;
}
async function voice(actor,peer) {
  const p=actor.p;
  await p.waitForFunction(other=>document.querySelectorAll('#roomList li').length===2&&document.querySelector('#roomList').textContent.includes(other),peer.name);
  for(const key of ['mic','sound','people']){
    const el=p.locator('[data-voice-control="'+key+'"]');await el.waitFor();
    if(key!=='people')assert.equal(await el.getAttribute('aria-pressed'),'false');
  }
  await p.click('[data-voice-control=people]');
  await p.locator('dialog.roomVoiceDialog[open] .roomVoiceName').filter({hasText:peer.name}).waitFor();
  await p.click('.roomVoiceClose');
}
async function chat(actor,peer,text) {
  const p=actor.p;
  await p.fill('#chatIn',text);await p.click('#chatSend');
  await peer.p.locator('#chatLog').filter({hasText:text}).waitFor();
  assert(peer.received.some(a=>a.f===actor.pid&&a.k==='msg'&&a.m===text));
}
async function jump(actor,peer) {
  const before=peer.received.length;
  await peer.p.evaluate(col=>{
    let mesh;
    __scene.traverse(o=>{
      if(o.isMesh&&o.geometry===__playerRig.torso.geometry&&o!==__playerRig.torso&&o.material.color?.getHexString()===col.slice(1))mesh=o;
    });
    if(!mesh)throw Error('Missing peer torso');
    const start=performance.now(),v=new THREE.Vector3();
    const data=window._peerHeight={low:1e5,high:-1e5,frames:0};
    function frame(){
      const y=mesh.getWorldPosition(v).y;
      data.frames++;data.low=Math.min(data.low,y);data.high=Math.max(data.high,y);
      if(performance.now()-start<1700)requestAnimationFrame(frame);
    }
    frame();
  },actor.color);
  await actor.p.locator('#bJ').click({delay:155});
  const end=Date.now()+5000;
  while(!peer.received.slice(before).some(a=>a.k==='j1'&&a.f===actor.pid)&&Date.now()<end)
    await new Promise(r=>setTimeout(r,80));
  const keys=peer.received.slice(before).filter(a=>a.f===actor.pid).map(a=>a.k);
  assert(keys.includes('j0')&&keys.includes('j1'),JSON.stringify(keys));
  await peer.p.waitForFunction(()=>window._peerHeight.high-window._peerHeight.low>.12,null,{timeout:2500});
  console.log(actor.name,'->',peer.name,'jump',keys,'observed torso movement',await peer.p.evaluate(()=>window._peerHeight.high-window._peerHeight.low));
}
async function panel(p,id,on) {
  const btn=p.locator('#'+id+'Btn');
  if ((await btn.getAttribute('aria-expanded')==='true')!==on)await btn.click();
  await p.locator('#'+id+'Panel').waitFor({state:on?'visible':'hidden'});
}
async function video(actor) {
  await panel(actor.p,'vid',true);
  await actor.p.locator('#biliIn').waitFor({state:'visible'});
  await actor.p.fill('#biliIn','');
  await panel(actor.p,'vid',false);
}
async function assertMode(page,live) {
  assert.equal(await page.evaluate(()=>mayo.performing),live);
  assert.equal(await page.getAttribute('#liveMode','aria-pressed'),String(live));
  assert.equal(await page.getAttribute('#normalMode','aria-pressed'),String(!live));
  assert.equal(await page.isVisible('#cam'),true);
}
async function visibleStage(page) {
  return page.evaluate(()=>{
    const stage=__scene.getObjectByName('迷星叫');
    if(!mayo.active||!stage?.visible)throw Error('Missing Mayoiuta stage');
    return [stage.uuid,...['Anon','Soyo','Tomori','Taki','Raana'].map(id=>{
      const {group,skins}=mayo.cast[id];
      if(!group.visible||!stage.getObjectById(group.id)||!skins.some(s=>s.isSkinnedMesh&&s.visible))
        throw Error('Missing visible model for '+id);
      return [group.uuid, ...skins.map(s=>s.uuid)];
    })];
  });
}
async function assertOrdinary(page) {
  assert.equal(await page.evaluate(()=>mayo.performing),false);
  assert.equal(await page.evaluate(()=>mayo.time),0);
  assert.equal(await page.isVisible('#modes'),false);
  assert.equal(await page.isVisible('#cam'),true);
}
function peerFistRaised(expected) {
  const own=__playerRig.limbs[1].gripG,point=new THREE.Vector3();
  let raised=false;
  __scene.traverseVisible(o=>{
    if(o!==own&&o.name==='Tomori fist'&&o.getWorldPosition(point).y>1.8)raised=true;
  });
  return raised===expected;
}
async function checkCleanViews(p,q) {
  const tag=q.locator('#names .nameTag').first();
  await tag.waitFor();
  const from=await q.evaluate(()=>mayo.camera.position.z);
  await q.keyboard.down('w');
  try {
    await q.waitForFunction(z=>mayo.camera.position.z<z-.15,from);
    assert.equal(await q.evaluate(()=>__playerRig.limbs[0].F.y),.05);
  } finally {await q.keyboard.up('w')}
  await q.click('#lookReset');
  await q.keyboard.press('h');
  await tag.waitFor();
  assert(await tag.textContent());
  for(const selector of ['#bar','#pad','#chatBox','#names .chatBub','#fsBtn','#lookReset']) {
    assert.equal(await q.isVisible(selector),false,selector);
  }
  await q.screenshot({path:path.join(out,'names-only.png')});
  await q.keyboard.press('h');
  assert.equal(await tag.isVisible(),false);
  assert.equal(await q.isVisible('#bar'),false);
  await q.screenshot({path:path.join(out,'no-hud.png')});
  await q.keyboard.press('h');
  await tag.waitFor();
  for (const selector of ['#bar','#pad','#chatBox']) assert(await q.isVisible(selector),selector);
  assert(await p.isVisible('#bar'));
  assert.equal(await p.evaluate(()=>mayo.view),'tpp');
  console.log('Free movement and all three local HUD states passed');
}
async function independentViews(p,q) {
  // Both clients are paused at the same frame. Switching views must not seek or resume.
  const position=await p.evaluate(()=>RoomMedia.state.song.position);
  async function check(page,view) {
    await page.waitForFunction(key=>mayo.view===key,view);
    await assertMode(page,true);
    assert(await page.evaluate(t=>{
      const song=RoomMedia.state.song,a=document.querySelector('#bgmAudio');
      return song&&!song.playing&&a.paused&&!a.seeking&&Math.abs(song.position-t)<.02&&
        Math.abs(a.currentTime-t)<.05&&Math.abs(mayo.time-t)<.05;
    },position));
  }
  await q.click('#liveMode');
  await p.click('#cam');
  await Promise.all([check(p,'tpp'),check(q,'auto')]);
  for(const key of ['tpp','fpp','side','stage','oshi','wide','tomori','anon','soyo','raana','taki','free','auto']){
    await q.keyboard.press('c');
    await Promise.all([check(p,'tpp'),check(q,key)]);
    if(key==='free')await checkCleanViews(p,q);
  }
  await p.click('#liveMode');
  await Promise.all([check(p,'auto'),check(q,'auto')]);
  await q.click('#normalMode');
  await Promise.all([assertMode(p,true),assertMode(q,false)]);
  console.log('Independent concert cameras and shared paused position passed');
}
async function fistCue(host,guest) {
  const p=host.p,q=guest.p;
  const duration=await p.locator('#bgmAudio').evaluate(a=>a.duration);
  async function seek(seconds,visible) {
    const value=Math.round(seconds/duration*1000);
    await panel(p,'bgm',true);
    await p.locator('#bgmSeek').fill(String(value));
    await Promise.all([p,q].map(async page=>{
      await page.waitForFunction(target=>{
        const song=RoomMedia.state.song,a=document.querySelector('#bgmAudio');
        return song&&!song.playing&&a.paused&&!a.seeking&&Math.abs(song.position-target)<.02&&
          Math.abs(a.currentTime-target)<.05&&Math.abs(mayo.time-target)<.05;
      },value*duration/1000);
      await page.locator('#tomoriFist').waitFor({state:visible?'visible':'hidden'});
      if(visible)assert.equal(await page.getAttribute('#tomoriFist','aria-pressed'),'false');
      await page.waitForFunction(peerFistRaised,false);
    }));
    await panel(p,'bgm',false);
  }
  async function raise(actor,peer) {
    const before=peer.received.length;
    await actor.p.click('#tomoriFist');
    await actor.p.waitForFunction(()=>{
      const arm=__playerRig.limbs[1];
      return document.querySelector('#tomoriFist').getAttribute('aria-pressed')==='true'&&
        arm.gripG.visible&&arm.W.y-arm.S.y>.55;
    });
    await peer.p.waitForFunction(peerFistRaised,true);
    assert.equal(peer.received.slice(before).filter(a=>a.f===actor.pid&&a.k==='fist').length,1);
  }
  await panel(p,'bgm',false);
  await p.click('#liveMode');
  await Promise.all([assertMode(p,true),assertMode(q,false)]);
  await seek(49.4,false); // Tomori raises an open hand here.
  await independentViews(p,q);
  await seek(75.7,false);
  await seek(76.1,true);
  await raise(host,guest);
  await raise(guest,host);
  await seek(81,false);
  await seek(77.4,true);
  await raise(host,guest);
  await seek(81,false);
  await p.click('#normalMode');
  await panel(p,'bgm',true);
  console.log('Tomori fist cue, two-way gestures and replay passed');
}
async function song(host,guest) {
  const p=host.p,q=guest.p;
  const stages=new Map();
  await panel(p,'bgm',true);
  if(!baseline){
    const expected=['迷星叫 (190 BPM)'];
    if(await p.evaluate(()=>BGM_LIST.some(t=>t.performance==='firebird')))expected.push('FIRE BIRD (75 BPM)');
    for(const page of [p,q])assert.deepEqual(await page.locator('#bgmOptions .bgmOption').allTextContents(),expected);
  }
  if(baseline){await p.click('#bgmSel');await p.click('#bgmOption-0')}
  const title=await p.locator('#bgmSelectedLabel').textContent();
  if(!baseline)assert(title.includes('迷星叫'),title);
  await p.click('#bgmGo');
  for(const page of [p,q]){
    await page.waitForFunction(()=>RoomMedia.state.song?.playing);
    const file=await page.evaluate(()=>RoomMedia.state.song.file);
    assert.equal(file,await p.evaluate(()=>RoomMedia.state.song.file));
    console.log('Track',file,'starts in',await page.evaluate(()=>Math.round(RoomMedia.state.song.at-RoomMedia.now())));
    await page.waitForFunction(()=>!document.querySelector('#bgmAudio').paused||!document.querySelector('#bgmListen').hidden,null,{timeout:16000});
    if(await page.evaluate(()=>!document.querySelector('#bgmListen').hidden)){
      await panel(page,'bgm',true);await page.click('#bgmListen');
    }
    await page.waitForFunction(()=>{const a=document.querySelector('#bgmAudio');return !a.paused&&a.currentTime>.35&&a.duration>90},null,{timeout:16000});
    if(!baseline)await page.waitForFunction(()=>!!window.mayo?.camera,null,{timeout:45000});
    await panel(page,'bgm',false);
  }
  const state=await Promise.all([p,q].map(page=>page.evaluate(()=>({at:RoomMedia.state.song.at,now:RoomMedia.now(),time:document.querySelector('#bgmAudio').currentTime,mayo:window.mayo?.time}))));
  console.log('Playing',state);
  assert.equal(state[0].at,state[1].at);assert(Math.abs(state[0].time-state[1].time)<1);
  if(!baseline){
    await Promise.all([assertMode(p,true),assertMode(q,true)]);
    await q.click('#normalMode');
    await Promise.all([assertMode(p,true),assertMode(q,false)]);
    await chat(host,guest,'联机演出验证');
    await jump(guest,host);
    await shot(host,'concert');
    await video(host);
    // Exercise each client's background switch without contacting a video provider.
    await Promise.all([p,q].map(async page=>{
      stages.set(page,await visibleStage(page));
      await page.evaluate(()=>window.__setBili3D(true,false,1,0,false,false));
      await page.waitForFunction(()=>document.querySelector('#modes').hidden);
      await assertOrdinary(page);
      assert.deepEqual(await visibleStage(page),stages.get(page));
      await page.evaluate(()=>window.__setBili3D(false,false,1,0,false,false));
      await page.waitForFunction(()=>!document.querySelector('#modes').hidden&&mayo.time>.28);
      await assertMode(page,page===p);
      assert.deepEqual(await visibleStage(page),stages.get(page));
    }));
    await p.click('#normalMode');
    await Promise.all([assertMode(p,false),assertMode(q,false)]);
    await chat(guest,host,'普通视角验证');
    await jump(host,guest);
    await shot(guest,'normal');
  }
  await panel(p,'bgm',true);await p.click('#bgmPlay');
  for(const page of [p,q])await page.waitForFunction(()=>RoomMedia.state.song?.playing===false&&document.querySelector('#bgmAudio').paused);
  if(!baseline)await fistCue(host,guest);
  await p.click('#bgmPlay');
  for(const page of [p,q])await page.waitForFunction(()=>RoomMedia.state.song?.playing===true&&!document.querySelector('#bgmAudio').paused);
  await p.click('#bgmStop');
  for(const page of [p,q])await page.waitForFunction(()=>(!RoomMedia.state.song||(!RoomMedia.state.song.playing&&RoomMedia.state.song.position===0))&&document.querySelector('#bgmAudio').paused&&document.querySelector('#bgmAudio').currentTime<.15);
  if(!baseline)await Promise.all([p,q].map(async page=>{
    await page.waitForFunction(()=>practiceMusic.idle&&mayo.time===0);
    const heads=()=>page.evaluate(()=>Object.values(mayo.cast).map(c=>c.byName.Neck.quaternion.toArray()));
    const before=await heads();await page.waitForTimeout(400);
    (await heads()).forEach((q,i)=>assert.notDeepEqual(q,before[i]));
  }));
  await panel(p,'bgm',false);console.log('Synchronized playback / pause / resume / stop passed');
  if(!baseline&&process.argv.includes('--transfer')){
    await p.click('#liveMode');
    await Promise.all([assertMode(p,true),assertMode(q,false)]);
    // Replaying the first shared song must preserve both users' independent cameras.
    await panel(p,'bgm',true);
    await p.click('#bgmSel');
    const options=p.locator('#bgmOptions .bgmOption');
    assert.equal(await options.filter({hasText:'焚音打'}).count(),0);
    assert.match(await options.first().textContent(),/^迷星叫/);
    await options.first().click();
    await p.click('#bgmGo');
    await Promise.all([p,q].map(async page=>{
      await page.waitForFunction(()=>RoomMedia.state.song?.file==='迷星叫.mp3'&&RoomMedia.state.song.playing);
      await page.waitForFunction(()=>{const a=document.querySelector('#bgmAudio');return !a.paused&&a.currentTime>.45&&a.duration>90},null,{timeout:16000});
      assert.deepEqual(await visibleStage(page),stages.get(page));
      await assertMode(page,page===p);
      await page.waitForFunction(()=>mayo.time>.28&&Math.abs(mayo.time-document.querySelector('#bgmAudio').currentTime)<.25);
      assert.equal(await page.evaluate(()=>Object.values(mayo.cast).filter(c=>c.group.visible).length),5);
    }));
    await shot(host,'back');
    console.log('Synced replay on both devices');
    await leave(host);
    await q.waitForFunction(()=>RoomMedia.state.host&&document.querySelectorAll('#roomList li').length===1);
    await q.waitForFunction(()=>RoomMedia.state.song?.playing&&mayo.active&&mayo.time>1);
    await assertMode(q,false);
    await video(guest);
    await panel(q,'bgm',true);
    await q.click('#bgmPlay');
    await q.waitForFunction(()=>RoomMedia.state.song?.playing===false&&document.querySelector('#bgmAudio').paused);
    await panel(q,'bgm',false);
    console.log('Host transfer, music permission and video controls passed');
  }
}
async function leave(actor) {
  const {p}=actor;
  await panel(p,'room',true);await p.click('#roomLeave');
  await p.waitForFunction(()=>!window.__inRoom()&&!RoomMedia.state.joined&&document.querySelector('#chatBtn').hidden);
  assert.equal(await p.isVisible('.roomVoiceStrip'),false);
  assert.equal(await p.isVisible('#vidBtn'),true);
  await panel(p,'room',false);
  assert.equal((await p.locator('#setBtn').isEnabled()),true);
  console.log(actor.name,'left room');
}
(async()=>{
  const browser=await chromium.launch({executablePath:edge,args:['--no-first-run','--disable-component-update','--disable-background-networking','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--mute-audio','--enable-gpu','--use-angle=metal']});
  try {
    const host=await launch(browser,'回环甲');
    await host.p.click('#roomMake');const code=await joined(host,true);
    console.log('Created local room',code);
    const guest=await launch(browser,'回环乙');
    await guest.p.fill('#roomCodeIn',code);await guest.p.click('#roomJoinCodeBtn');
    assert.equal(await joined(guest,false),code);assert.notEqual(host.pid,guest.pid);
    for (const [actor,peer] of [[host,guest],[guest,host]]) {
      await voice(actor,peer);await chat(actor,peer,'测试-'+actor.name);
    }
    console.log('Two peers, voice UI and two-way chat passed');
    await jump(host,guest);await video(host);
    await shot(host,'room');
    await song(host,guest);
    await leave(guest);
    if(!process.argv.includes('--transfer')){
      await host.p.waitForFunction(()=>document.querySelectorAll('#roomList li').length===1);
      await leave(host);
    }
    assert.deepEqual(errors,[]);console.log('PASS',browser.version(),out,'blocked external hosts:',[...blocked]);
  } catch(e) {
    for(const actor of pages){
      console.error(actor.name,await actor.p.evaluate(()=>({
        room:document.querySelector('#roomStat')?.textContent,
        audio:document.querySelector('#bgmAudio')?.currentTime,
        playing:window.RoomMedia?.state.song?.playing,
        stage:window.mayo?.time,status:document.querySelector('#bgmStat')?.textContent
      })).catch(()=>null));
      await shot(actor,'failure').catch(()=>{});
    }
    throw e;
  } finally {await browser.close()}
})().catch(e=>{console.error(clean(e.stack));process.exitCode=1});
